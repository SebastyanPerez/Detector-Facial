import csv
import io
from collections import Counter
from datetime import date, datetime, time, timedelta, timezone
from typing import Optional
from zoneinfo import ZoneInfo, ZoneInfoNotFoundError
from sqlalchemy.orm import Session
from app.models.settings import SystemSettings
from app.repositories.attendance_repository import AttendanceRepository
from app.repositories.department_repository import DepartmentRepository
from app.repositories.user_repository import UserRepository
from app.schemas.report import (
    DashboardSummaryResponse,
    DepartmentDistributionItem,
    RecentActivityItem,
    WeeklyAttendanceItem,
)

SPANISH_WEEKDAYS = ["Lun", "Mar", "Mie", "Jue", "Vie", "Sab", "Dom"]


class ReportService:
    FORMULA_TRIGGERS = ("=", "+", "-", "@", "\t", "\r")

    def __init__(self, db: Session):
        self.db = db
        self.user_repo = UserRepository(db)
        self.dept_repo = DepartmentRepository(db)
        self.attendance_repo = AttendanceRepository(db)

    @classmethod
    def _sanitize_csv_cell(cls, value: object) -> object:
        """Neutraliza prefijos de fórmulas (CSV Injection) al abrir reportes en Excel/LibreOffice."""
        if isinstance(value, str) and value:
            stripped = value.lstrip(" ")
            if value.startswith(cls.FORMULA_TRIGGERS) or stripped.startswith(cls.FORMULA_TRIGGERS):
                return f"'{value}"
        return value

    def _get_timezone(self, owner_id: str):
        tz_row = (
            self.db.query(SystemSettings)
            .filter(
                SystemSettings.owner_id == owner_id,
                SystemSettings.key == "timezone",
            )
            .first()
        )
        tz_name = str(tz_row.value) if tz_row and tz_row.value else "America/Lima"
        try:
            return ZoneInfo(tz_name)
        except (ZoneInfoNotFoundError, ValueError):
            return timezone.utc

    @staticmethod
    def _ensure_aware_utc(dt: datetime) -> datetime:
        if dt.tzinfo is None:
            return dt.replace(tzinfo=timezone.utc)
        return dt.astimezone(timezone.utc)

    def get_summary(self, owner_id: str) -> DashboardSummaryResponse:
        tz = self._get_timezone(owner_id)
        now_local = datetime.now(timezone.utc).astimezone(tz)
        today_local = now_local.date()

        users = self.user_repo.get_all(owner_id)
        departments = self.dept_repo.get_all(owner_id)

        # Last 7 days window (inclusive of today)
        week_start_local = datetime.combine(
            today_local - timedelta(days=6), time.min, tzinfo=tz
        )
        week_end_local = datetime.combine(
            today_local + timedelta(days=1), time.min, tzinfo=tz
        )
        week_logs = self.attendance_repo.get_by_owner_and_date_range(
            owner_id,
            start_utc=week_start_local.astimezone(timezone.utc),
            end_utc=week_end_local.astimezone(timezone.utc),
        )

        # Count unique employees checked in per day + early exits + incomplete days
        check_ins_by_date: dict[date, set[str]] = {
            today_local - timedelta(days=offset): set() for offset in range(6, -1, -1)
        }
        check_outs_by_date: dict[date, set[str]] = {
            today_local - timedelta(days=offset): set() for offset in range(6, -1, -1)
        }
        on_time_users_today: set[str] = set()
        late_users_today: set[str] = set()
        early_exits_today: set[str] = set()

        for log in week_logs:
            ev = log.event_type or "CHECK_IN"
            local_dt = self._ensure_aware_utc(log.timestamp).astimezone(tz)
            log_date = local_dt.date()

            if ev == "CHECK_IN":
                if log_date in check_ins_by_date:
                    check_ins_by_date[log_date].add(log.user_id)
                if log_date == today_local:
                    if log.punctuality_status == "LATE":
                        late_users_today.add(log.user_id)
                    else:
                        on_time_users_today.add(log.user_id)
            elif ev == "CHECK_OUT":
                if log_date in check_outs_by_date:
                    check_outs_by_date[log_date].add(log.user_id)
                if log_date == today_local and log.punctuality_status == "EARLY_EXIT":
                    early_exits_today.add(log.user_id)

        incomplete_days_count = sum(
            len(check_ins_by_date[d] - check_outs_by_date[d])
            for d in check_ins_by_date
            if d < today_local
        )

        weekly_attendance = [
            WeeklyAttendanceItem(
                date=day_date.isoformat(),
                day=SPANISH_WEEKDAYS[day_date.weekday()],
                count=len(user_ids),
            )
            for day_date, user_ids in check_ins_by_date.items()
        ]

        dept_counter = Counter(
            user.department.name if user.department else "Sin asignar"
            for user in users
        )
        department_distribution = [
            DepartmentDistributionItem(name=name, value=count)
            for name, count in dept_counter.most_common()
        ]

        recent_logs = self.attendance_repo.get_recent_by_owner(owner_id, limit=10)
        recent_activity = [
            RecentActivityItem(
                id=log.id,
                user_name=log.user.name if log.user and log.user.name else "Desconocido",
                department=(
                    log.user.department.name
                    if log.user and log.user.department
                    else "Sin asignar"
                ),
                timestamp=log.timestamp,
                event_type=log.event_type or "CHECK_IN",
                punctuality_status=log.punctuality_status,
                late_minutes=log.late_minutes or 0,
                worked_hours=log.worked_hours,
            )
            for log in recent_logs
        ]

        return DashboardSummaryResponse(
            total_employees=len(users),
            attendance_today=len(check_ins_by_date[today_local]),
            on_time_today=len(on_time_users_today),
            late_today=len(late_users_today),
            early_exits_today=len(early_exits_today),
            incomplete_days_count=incomplete_days_count,
            active_departments=len(departments),
            weekly_attendance=weekly_attendance,
            department_distribution=department_distribution,
            recent_activity=recent_activity,
        )

    def export_csv(
        self,
        owner_id: str,
        start_date: Optional[date] = None,
        end_date: Optional[date] = None,
    ) -> str:
        tz = self._get_timezone(owner_id)

        start_utc = None
        end_utc = None
        if start_date is not None:
            start_utc = datetime.combine(start_date, time.min, tzinfo=tz).astimezone(
                timezone.utc
            )
        if end_date is not None:
            end_utc = datetime.combine(
                end_date + timedelta(days=1), time.min, tzinfo=tz
            ).astimezone(timezone.utc)

        logs = self.attendance_repo.get_by_owner_and_date_range(
            owner_id, start_utc=start_utc, end_utc=end_utc
        )

        output = io.StringIO()
        # Add UTF-8 BOM so Excel opens Spanish characters cleanly
        output.write("\ufeff")
        writer = csv.writer(output)
        writer.writerow(
            [
                "Fecha",
                "Hora",
                "Empleado",
                "ID Empleado",
                "Departamento",
                "Evento",
                "Puntualidad",
                "Minutos Tardanza",
                "Horas Trabajadas",
            ]
        )

        for log in logs:
            local_dt = self._ensure_aware_utc(log.timestamp).astimezone(tz)
            user = log.user
            writer.writerow(
                [
                    local_dt.strftime("%Y-%m-%d"),
                    local_dt.strftime("%H:%M:%S"),
                    self._sanitize_csv_cell(
                        user.name if user and user.name else "Desconocido"
                    ),
                    self._sanitize_csv_cell(
                        user.employee_id if user and user.employee_id else ""
                    ),
                    self._sanitize_csv_cell(
                        user.department.name
                        if user and user.department
                        else "Sin asignar"
                    ),
                    log.event_type or "CHECK_IN",
                    log.punctuality_status or "",
                    log.late_minutes or 0,
                    f"{log.worked_hours:.2f}" if log.worked_hours is not None else "",
                ]
            )

        return output.getvalue()
