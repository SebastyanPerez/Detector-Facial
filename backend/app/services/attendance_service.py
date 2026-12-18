import logging
import threading
from datetime import date, datetime, time, timedelta, timezone
from typing import Optional
from zoneinfo import ZoneInfo, ZoneInfoNotFoundError
from sqlalchemy.orm import Session
from app.models.attendance import Attendance
from app.models.settings import SystemSettings
from app.repositories.attendance_repository import AttendanceRepository
from app.repositories.user_repository import UserRepository
from app.schemas.attendance import ManualAttendanceRequest
from app.services.face_logic import FaceLogic
from app.services.user_service import verify_pin

logger = logging.getLogger(__name__)

# Locks particionados en memoria para serializar marcaciones concurrentes del mismo empleado
# incluso en motores sin soporte de SELECT ... FOR UPDATE (ej. SQLite local).
_ATTENDANCE_LOCK_STRIPES = tuple(threading.Lock() for _ in range(64))


def _user_stripe_lock(owner_id: str, name: str) -> threading.Lock:
    idx = hash((owner_id, name)) % len(_ATTENDANCE_LOCK_STRIPES)
    return _ATTENDANCE_LOCK_STRIPES[idx]


class AttendanceService:
    def __init__(self, db: Session):
        self.db = db
        self.user_repo = UserRepository(db)
        self.attendance_repo = AttendanceRepository(db)

    @staticmethod
    def _safe_bounded_int(raw_value: object, default: int, min_val: int, max_val: int) -> int:
        if isinstance(raw_value, bool) or raw_value is None:
            return default
        try:
            parsed = int(raw_value)
            if min_val <= parsed <= max_val:
                return parsed
        except (ValueError, TypeError):
            pass
        logger.warning("Invalid integer setting '%s', falling back to %d", raw_value, default)
        return default

    def _get_schedule_settings(self, owner_id: str) -> dict:
        rows = (
            self.db.query(SystemSettings)
            .filter(SystemSettings.owner_id == owner_id)
            .all()
        )
        settings_map = {row.key: row.value for row in rows}
        return {
            "expected_check_in_time": str(
                settings_map.get("expected_check_in_time") or "09:00"
            ),
            "expected_check_out_time": str(
                settings_map.get("expected_check_out_time") or "18:00"
            ),
            "late_tolerance_minutes": self._safe_bounded_int(
                settings_map.get("late_tolerance_minutes", 10),
                default=10,
                min_val=0,
                max_val=240,
            ),
            "min_checkout_interval_minutes": self._safe_bounded_int(
                settings_map.get("min_checkout_interval_minutes", 5),
                default=5,
                min_val=1,
                max_val=720,
            ),
            "timezone": str(settings_map.get("timezone") or "America/Lima"),
        }

    @staticmethod
    def _resolve_timezone(tz_name: str):
        try:
            return ZoneInfo(tz_name)
        except (ZoneInfoNotFoundError, ValueError):
            logger.warning("Invalid timezone '%s', falling back to UTC", tz_name)
            return timezone.utc

    @staticmethod
    def _parse_expected_time(time_str: str) -> time:
        try:
            parts = time_str.strip().split(":")
            return time(hour=int(parts[0]), minute=int(parts[1]))
        except Exception:
            logger.warning("Invalid expected_check_in_time '%s', using 09:00", time_str)
            return time(hour=9, minute=0)

    def process_attendance(self, image_base64: str, owner_id: str):
        # 1. Decode image
        frame = FaceLogic.decode_image(image_base64)
        if frame is None:
            return {"success": False, "message": "Invalid image data"}

        # 2. Recognize face
        recognized, name, confidence = FaceLogic.recognize_face(
            self.db, frame, owner_id=owner_id
        )

        if not (recognized and name):
            return {
                "success": False,
                "message": "User not recognized",
                "confidence": confidence,
            }

        with _user_stripe_lock(owner_id, name):
            # Asegurar lectura fresca tras adquirir el lock en hilos concurrentes
            self.db.expire_all()
            return self._evaluate_and_record_daily_state(name=name, confidence=confidence, owner_id=owner_id)

    def process_attendance_by_pin(self, pin: str, owner_id: str):
        users = self.user_repo.get_all(owner_id)
        matched_user = None
        for u in users:
            if u.pin_hash and verify_pin(pin, u.pin_hash):
                matched_user = u
                break

        if not matched_user or not matched_user.name:
            return {
                "success": False,
                "message": "PIN no reconocido",
                "confidence": 0.0,
            }

        with _user_stripe_lock(owner_id, matched_user.name):
            self.db.expire_all()
            return self._evaluate_and_record_daily_state(
                name=matched_user.name,
                confidence=1.0,
                owner_id=owner_id,
            )

    def _evaluate_and_record_daily_state(self, name: str, confidence: float, owner_id: str):
        user = self.user_repo.get_by_name_and_owner_for_update(name, owner_id)
        if not user:
            return {
                "success": False,
                "message": "User not recognized",
                "confidence": confidence,
            }

        # 3. Evaluate daily state machine (CHECK_IN / anti-bounce / CHECK_OUT)
        schedule = self._get_schedule_settings(owner_id)
        tz = self._resolve_timezone(schedule["timezone"])
        now_utc = datetime.now(timezone.utc)
        now_local = now_utc.astimezone(tz)

        day_start_local = datetime.combine(now_local.date(), time.min, tzinfo=tz)
        day_end_local = day_start_local + timedelta(days=1)
        day_start_utc = day_start_local.astimezone(timezone.utc)
        day_end_utc = day_end_local.astimezone(timezone.utc)

        today_logs = self.attendance_repo.get_user_logs_between(
            user.id, day_start_utc, day_end_utc
        )

        check_in_log = next(
            (log for log in today_logs if log.event_type == "CHECK_IN"), None
        )
        check_out_log = next(
            (log for log in today_logs if log.event_type == "CHECK_OUT"), None
        )

        # Case A: No CHECK_IN today -> register CHECK_IN + punctuality
        if check_in_log is None:
            expected_t = self._parse_expected_time(schedule["expected_check_in_time"])
            expected_dt_local = datetime.combine(
                now_local.date(), expected_t, tzinfo=tz
            )
            tolerance = timedelta(minutes=schedule["late_tolerance_minutes"])

            if now_local <= expected_dt_local + tolerance:
                punctuality_status = "ON_TIME"
                late_minutes = 0
            else:
                punctuality_status = "LATE"
                late_minutes = max(
                    1, int((now_local - expected_dt_local).total_seconds() // 60)
                )

            attendance = Attendance(
                user_id=user.id,
                timestamp=now_utc,
                status="present",
                event_type="CHECK_IN",
                punctuality_status=punctuality_status,
                late_minutes=late_minutes,
                worked_hours=None,
            )
            self.attendance_repo.create(attendance)

            return {
                "success": True,
                "name": name,
                "confidence": confidence,
                "status": "present",
                "event_type": "CHECK_IN",
                "punctuality_status": punctuality_status,
                "late_minutes": late_minutes,
                "worked_hours": None,
                "message": (
                    "Entrada registrada a tiempo"
                    if punctuality_status == "ON_TIME"
                    else f"Entrada registrada con {late_minutes} min de tardanza"
                ),
            }

        # Case B: Already checked in and checked out today
        if check_out_log is not None:
            return {
                "success": True,
                "name": name,
                "confidence": confidence,
                "status": "completed",
                "event_type": "CHECK_OUT",
                "punctuality_status": check_in_log.punctuality_status,
                "late_minutes": check_in_log.late_minutes,
                "worked_hours": check_out_log.worked_hours,
                "message": "Jornada diaria ya completada",
            }

        # Case C: Already checked in, check anti-bounce interval before CHECK_OUT
        check_in_ts = check_in_log.timestamp
        if check_in_ts.tzinfo is None:
            check_in_ts = check_in_ts.replace(tzinfo=timezone.utc)

        elapsed = now_utc - check_in_ts
        min_interval = timedelta(minutes=schedule["min_checkout_interval_minutes"])
        if elapsed < min_interval:
            remaining_min = max(
                1, int((min_interval - elapsed).total_seconds() // 60) + 1
            )
            return {
                "success": True,
                "name": name,
                "confidence": confidence,
                "status": "already_checked_in",
                "event_type": "CHECK_IN",
                "punctuality_status": check_in_log.punctuality_status,
                "late_minutes": check_in_log.late_minutes,
                "worked_hours": None,
                "message": (
                    f"Entrada ya registrada recientemente (espera {remaining_min} min para marcar salida)"
                ),
            }

        # Case D: Register CHECK_OUT and calculate worked hours + early exit
        worked_hours = round(elapsed.total_seconds() / 3600.0, 2)
        expected_out_t = self._parse_expected_time(schedule["expected_check_out_time"])
        expected_out_dt_local = datetime.combine(
            now_local.date(), expected_out_t, tzinfo=tz
        )
        out_punctuality = (
            "EARLY_EXIT" if now_local < expected_out_dt_local else "ON_TIME"
        )
        attendance = Attendance(
            user_id=user.id,
            timestamp=now_utc,
            status="present",
            event_type="CHECK_OUT",
            punctuality_status=out_punctuality,
            late_minutes=0,
            worked_hours=worked_hours,
        )
        self.attendance_repo.create(attendance)

        return {
            "success": True,
            "name": name,
            "confidence": confidence,
            "status": "present",
            "event_type": "CHECK_OUT",
            "punctuality_status": out_punctuality,
            "late_minutes": 0,
            "worked_hours": worked_hours,
            "message": (
                f"Salida anticipada registrada ({worked_hours:.2f} h trabajadas)"
                if out_punctuality == "EARLY_EXIT"
                else f"Salida registrada ({worked_hours:.2f} h trabajadas)"
            ),
        }

    def record_manual_attendance(
        self,
        request: ManualAttendanceRequest,
        owner_id: str,
        actor_id: str,
    ):
        user = self.user_repo.get_by_id_and_owner(request.user_id, owner_id)
        if not user:
            return {
                "success": False,
                "status_code": 404,
                "message": "Empleado no encontrado en esta organización",
            }

        schedule = self._get_schedule_settings(owner_id)
        tz = self._resolve_timezone(schedule["timezone"])

        day_start_local = datetime.combine(request.date, time.min, tzinfo=tz)
        day_end_local = day_start_local + timedelta(days=1)
        day_start_utc = day_start_local.astimezone(timezone.utc)
        day_end_utc = day_end_local.astimezone(timezone.utc)

        with _user_stripe_lock(owner_id, user.name or user.id):
            today_logs = self.attendance_repo.get_user_logs_between(
                user.id, day_start_utc, day_end_utc
            )

            if request.entry_type == "JUSTIFIED_ABSENCE":
                existing_abs = next(
                    (l for l in today_logs if l.event_type == "JUSTIFIED_ABSENCE"),
                    None,
                )
                if existing_abs:
                    return {
                        "success": False,
                        "status_code": 400,
                        "message": "Ya existe una ausencia justificada para esa fecha",
                    }

                abs_dt_utc = datetime.combine(
                    request.date, time(hour=9, minute=0), tzinfo=tz
                ).astimezone(timezone.utc)
                record = Attendance(
                    user_id=user.id,
                    timestamp=abs_dt_utc,
                    status="justified_absence",
                    event_type="JUSTIFIED_ABSENCE",
                    punctuality_status=None,
                    late_minutes=0,
                    worked_hours=None,
                    is_manual=True,
                    reason=request.reason,
                    created_by=actor_id,
                )
                created = self.attendance_repo.create(record)
                return {"success": True, "records": [created]}

            created_records = []
            existing_check_in = next(
                (l for l in today_logs if l.event_type == "CHECK_IN"), None
            )
            check_in_ts_utc: Optional[datetime] = None

            if request.check_in_time:
                in_parts = request.check_in_time.split(":")
                in_t = time(hour=int(in_parts[0]), minute=int(in_parts[1]))
                in_local = datetime.combine(request.date, in_t, tzinfo=tz)
                in_utc = in_local.astimezone(timezone.utc)
                check_in_ts_utc = in_utc

                expected_t = self._parse_expected_time(schedule["expected_check_in_time"])
                expected_dt_local = datetime.combine(request.date, expected_t, tzinfo=tz)
                tolerance = timedelta(minutes=schedule["late_tolerance_minutes"])

                if in_local <= expected_dt_local + tolerance:
                    punctuality_status = "ON_TIME"
                    late_minutes = 0
                else:
                    punctuality_status = "LATE"
                    late_minutes = max(
                        1, int((in_local - expected_dt_local).total_seconds() // 60)
                    )

                in_record = Attendance(
                    user_id=user.id,
                    timestamp=in_utc,
                    status="present",
                    event_type="CHECK_IN",
                    punctuality_status=punctuality_status,
                    late_minutes=late_minutes,
                    worked_hours=None,
                    is_manual=True,
                    reason=request.reason,
                    created_by=actor_id,
                )
                created_records.append(self.attendance_repo.create(in_record))
            elif existing_check_in is not None:
                ts = existing_check_in.timestamp
                check_in_ts_utc = (
                    ts.replace(tzinfo=timezone.utc) if ts.tzinfo is None else ts
                )

            if request.check_out_time:
                out_parts = request.check_out_time.split(":")
                out_t = time(hour=int(out_parts[0]), minute=int(out_parts[1]))
                out_local = datetime.combine(request.date, out_t, tzinfo=tz)
                out_utc = out_local.astimezone(timezone.utc)

                worked_hours: Optional[float] = None
                if check_in_ts_utc is not None:
                    if out_utc <= check_in_ts_utc:
                        return {
                            "success": False,
                            "status_code": 400,
                            "message": "La hora de salida debe ser posterior a la entrada registrada",
                        }
                    worked_hours = round(
                        (out_utc - check_in_ts_utc).total_seconds() / 3600.0, 2
                    )

                expected_out_t = self._parse_expected_time(
                    schedule["expected_check_out_time"]
                )
                expected_out_dt_local = datetime.combine(
                    request.date, expected_out_t, tzinfo=tz
                )
                out_punctuality = (
                    "EARLY_EXIT" if out_local < expected_out_dt_local else "ON_TIME"
                )

                out_record = Attendance(
                    user_id=user.id,
                    timestamp=out_utc,
                    status="present",
                    event_type="CHECK_OUT",
                    punctuality_status=out_punctuality,
                    late_minutes=0,
                    worked_hours=worked_hours,
                    is_manual=True,
                    reason=request.reason,
                    created_by=actor_id,
                )
                created_records.append(self.attendance_repo.create(out_record))

            return {"success": True, "records": created_records}
