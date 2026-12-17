import calendar
import csv
import io
from collections import Counter
from datetime import date, datetime, time, timedelta, timezone
from typing import Optional
from zoneinfo import ZoneInfo, ZoneInfoNotFoundError
from fpdf import FPDF
from openpyxl import Workbook
from openpyxl.styles import Font, PatternFill
from sqlalchemy.orm import Session
from app.models.settings import SystemSettings
from app.repositories.attendance_repository import AttendanceRepository
from app.repositories.department_repository import DepartmentRepository
from app.repositories.user_repository import UserRepository
from app.schemas.report import (
    DashboardSummaryResponse,
    DepartmentDistributionItem,
    MonthlyEmployeeSummaryItem,
    MonthlyReportResponse,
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

    def _month_window(self, owner_id: str, year: int, month: int):
        tz = self._get_timezone(owner_id)
        last_day = calendar.monthrange(year, month)[1]
        start_local = datetime(year, month, 1, 0, 0, 0, tzinfo=tz)
        if month == 12:
            end_local = datetime(year + 1, 1, 1, 0, 0, 0, tzinfo=tz)
        else:
            end_local = datetime(year, month + 1, 1, 0, 0, 0, tzinfo=tz)

        today_local = datetime.now(timezone.utc).astimezone(tz).date()
        cutoff_date = min(date(year, month, last_day), today_local)
        working_days = 0
        if cutoff_date >= date(year, month, 1):
            cur = date(year, month, 1)
            while cur <= cutoff_date:
                if cur.weekday() < 5:
                    working_days += 1
                cur += timedelta(days=1)

        return (
            tz,
            today_local,
            start_local.astimezone(timezone.utc),
            end_local.astimezone(timezone.utc),
            working_days,
        )

    def get_monthly_report(
        self,
        owner_id: str,
        year: int,
        month: int,
        user_id: Optional[str] = None,
    ) -> MonthlyReportResponse:
        tz, today_local, start_utc, end_utc, working_days = self._month_window(
            owner_id, year, month
        )
        users = self.user_repo.get_all(owner_id)
        if user_id:
            users = [u for u in users if u.id == user_id]

        logs = self.attendance_repo.get_by_owner_and_date_range(
            owner_id, start_utc=start_utc, end_utc=end_utc
        )

        logs_by_user: dict[str, list] = {u.id: [] for u in users}
        for log in logs:
            if log.user_id in logs_by_user:
                logs_by_user[log.user_id].append(log)

        items: list[MonthlyEmployeeSummaryItem] = []
        for u in sorted(users, key=lambda x: (x.name or "").lower()):
            u_logs = logs_by_user.get(u.id, [])
            check_in_days: set[date] = set()
            check_out_days: set[date] = set()
            justified_days: set[date] = set()
            total_hours = 0.0
            late_count = 0
            early_exit_count = 0

            for log in u_logs:
                ev = log.event_type or "CHECK_IN"
                log_date = self._ensure_aware_utc(log.timestamp).astimezone(tz).date()
                if ev == "CHECK_IN":
                    check_in_days.add(log_date)
                    if log.punctuality_status == "LATE":
                        late_count += 1
                elif ev == "CHECK_OUT":
                    check_out_days.add(log_date)
                    if log.worked_hours is not None:
                        total_hours += float(log.worked_hours)
                    if log.punctuality_status == "EARLY_EXIT":
                        early_exit_count += 1
                elif ev == "JUSTIFIED_ABSENCE":
                    justified_days.add(log_date)

            days_worked = len(check_in_days)
            justified_absences = len(justified_days - check_in_days)
            incomplete_days = sum(
                1 for d in check_in_days if d < today_local and d not in check_out_days
            )
            absences = max(0, working_days - days_worked - justified_absences)
            presentism_pct = (
                round(
                    min(100.0, ((days_worked + justified_absences) / working_days) * 100.0),
                    1,
                )
                if working_days > 0
                else 0.0
            )

            items.append(
                MonthlyEmployeeSummaryItem(
                    user_id=u.id,
                    name=u.name or "Desconocido",
                    employee_id=u.employee_id,
                    department=u.department.name if u.department else "Sin asignar",
                    days_worked=days_worked,
                    total_hours=round(total_hours, 2),
                    late_count=late_count,
                    early_exit_count=early_exit_count,
                    justified_absences=justified_absences,
                    absences=absences,
                    incomplete_days=incomplete_days,
                    presentism_pct=presentism_pct,
                )
            )

        return MonthlyReportResponse(
            year=year,
            month=month,
            working_days_in_period=working_days,
            employees=items,
        )

    def export_xlsx(
        self,
        owner_id: str,
        year: int,
        month: int,
        user_id: Optional[str] = None,
    ) -> bytes:
        report = self.get_monthly_report(owner_id, year, month, user_id=user_id)
        tz, _, start_utc, end_utc, _ = self._month_window(owner_id, year, month)
        logs = self.attendance_repo.get_by_owner_and_date_range(
            owner_id, start_utc=start_utc, end_utc=end_utc
        )
        if user_id:
            logs = [l for l in logs if l.user_id == user_id]

        wb = Workbook()
        ws = wb.active
        ws.title = "Resumen Mensual"

        header_fill = PatternFill(start_color="1C1917", end_color="1C1917", fill_type="solid")
        header_font = Font(color="FFFFFF", bold=True)

        headers = [
            "Empleado",
            "ID Empleado",
            "Departamento",
            "Dias Trabajados",
            "Horas Totales",
            "Tardanzas",
            "Salidas Anticipadas",
            "Ausencias Justificadas",
            "Faltas",
            "Dias a Revisar",
            "Presentismo (%)",
        ]
        ws.append(headers)
        for col_idx in range(1, len(headers) + 1):
            cell = ws.cell(row=1, column=col_idx)
            cell.fill = header_fill
            cell.font = header_font

        for emp in report.employees:
            ws.append(
                [
                    self._sanitize_csv_cell(emp.name),
                    self._sanitize_csv_cell(emp.employee_id or ""),
                    self._sanitize_csv_cell(emp.department),
                    emp.days_worked,
                    emp.total_hours,
                    emp.late_count,
                    emp.early_exit_count,
                    emp.justified_absences,
                    emp.absences,
                    emp.incomplete_days,
                    emp.presentism_pct,
                ]
            )

        ws_detail = wb.create_sheet("Detalle Marcaciones")
        detail_headers = [
            "Fecha",
            "Hora",
            "Empleado",
            "Evento",
            "Estado",
            "Horas",
            "Manual",
            "Motivo",
        ]
        ws_detail.append(detail_headers)
        for col_idx in range(1, len(detail_headers) + 1):
            cell = ws_detail.cell(row=1, column=col_idx)
            cell.fill = header_fill
            cell.font = header_font

        for log in logs:
            local_dt = self._ensure_aware_utc(log.timestamp).astimezone(tz)
            ws_detail.append(
                [
                    local_dt.strftime("%Y-%m-%d"),
                    local_dt.strftime("%H:%M:%S"),
                    self._sanitize_csv_cell(
                        log.user.name if log.user and log.user.name else "Desconocido"
                    ),
                    log.event_type or "CHECK_IN",
                    log.punctuality_status or log.status or "",
                    float(log.worked_hours) if log.worked_hours is not None else "",
                    "Si" if getattr(log, "is_manual", False) else "No",
                    self._sanitize_csv_cell(getattr(log, "reason", None) or ""),
                ]
            )

        buf = io.BytesIO()
        wb.save(buf)
        return buf.getvalue()

    @staticmethod
    def _pdf_safe(text: str) -> str:
        return text.encode("latin-1", errors="replace").decode("latin-1")

    def export_pdf(
        self,
        owner_id: str,
        year: int,
        month: int,
        user_id: Optional[str] = None,
    ) -> bytes:
        report = self.get_monthly_report(owner_id, year, month, user_id=user_id)
        org_row = (
            self.db.query(SystemSettings)
            .filter(
                SystemSettings.owner_id == owner_id,
                SystemSettings.key == "organization_name",
            )
            .first()
        )
        org_name = str(org_row.value) if org_row and org_row.value else "Atempo Control"

        pdf = FPDF(orientation="L", unit="mm", format="A4")
        pdf.set_auto_page_break(auto=True, margin=15)
        pdf.add_page()

        pdf.set_font("Helvetica", "B", 16)
        pdf.cell(
            0,
            10,
            self._pdf_safe(f"{org_name} - Reporte Mensual {month:02d}/{year}"),
            new_x="LMARGIN",
            new_y="NEXT",
        )
        pdf.set_font("Helvetica", "", 10)
        pdf.cell(
            0,
            7,
            self._pdf_safe(
                f"Dias habiles evaluados: {report.working_days_in_period} | Empleados: {len(report.employees)}"
            ),
            new_x="LMARGIN",
            new_y="NEXT",
        )
        pdf.ln(3)

        widths = [55, 42, 22, 24, 22, 26, 22, 22, 24]
        headers = [
            "Empleado",
            "Departamento",
            "Dias",
            "Horas",
            "Tardes",
            "Sal. Ant.",
            "Faltas",
            "Revisar",
            "Present. %",
        ]
        pdf.set_fill_color(28, 25, 23)
        pdf.set_text_color(255, 255, 255)
        pdf.set_font("Helvetica", "B", 9)
        for w, h in zip(widths, headers):
            pdf.cell(w, 8, h, border=1, align="C", fill=True)
        pdf.ln()

        pdf.set_text_color(28, 25, 23)
        pdf.set_font("Helvetica", "", 9)
        for emp in report.employees:
            row_vals = [
                self._pdf_safe(emp.name[:26]),
                self._pdf_safe(emp.department[:20]),
                str(emp.days_worked),
                f"{emp.total_hours:.2f}",
                str(emp.late_count),
                str(emp.early_exit_count),
                str(emp.absences),
                str(emp.incomplete_days),
                f"{emp.presentism_pct:.1f}%",
            ]
            aligns = ["L", "L", "C", "R", "C", "C", "C", "C", "R"]
            for w, val, al in zip(widths, row_vals, aligns):
                pdf.cell(w, 7, val, border=1, align=al)
            pdf.ln()

        return bytes(pdf.output())
