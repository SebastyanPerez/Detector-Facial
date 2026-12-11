from datetime import date
from typing import Optional
from fastapi import APIRouter, Depends, HTTPException, Query
from fastapi.responses import StreamingResponse
from sqlalchemy.orm import Session
from app.core.auth import verify_token
from app.core.database import get_db
from app.schemas.report import DashboardSummaryResponse
from app.services.report_service import ReportService

router = APIRouter()


@router.get("/summary", response_model=DashboardSummaryResponse)
def get_dashboard_summary(
    db: Session = Depends(get_db),
    current_user: dict = Depends(verify_token),
):
    """Devuelve métricas reales de asistencia, puntualidad y personal para el dashboard."""
    service = ReportService(db)
    return service.get_summary(current_user["sub"])


@router.get("/export")
def export_attendance_csv(
    start_date: Optional[date] = Query(default=None, description="Fecha inicial (YYYY-MM-DD)"),
    end_date: Optional[date] = Query(default=None, description="Fecha final (YYYY-MM-DD)"),
    db: Session = Depends(get_db),
    current_user: dict = Depends(verify_token),
):
    """Exporta el historial de asistencia filtrado por fechas en formato CSV."""
    if start_date and end_date and start_date > end_date:
        raise HTTPException(
            status_code=400,
            detail="start_date cannot be greater than end_date",
        )

    service = ReportService(db)
    csv_content = service.export_csv(
        owner_id=current_user["sub"],
        start_date=start_date,
        end_date=end_date,
    )

    filename = "asistencia.csv"
    if start_date or end_date:
        filename = f"asistencia_{start_date or 'inicio'}_{end_date or 'hoy'}.csv"

    return StreamingResponse(
        iter([csv_content]),
        media_type="text/csv; charset=utf-8",
        headers={"Content-Disposition": f'attachment; filename="{filename}"'},
    )
