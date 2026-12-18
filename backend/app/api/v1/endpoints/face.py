from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from app.core.database import get_db
from app.models.user import User
from app.schemas.face import (
    FaceRegistrationRequest,
    FaceRecognitionRequest,
    FaceRecognitionResponse,
    PinRecognitionRequest,
    UserPinUpdateRequest,
    UserResponse,
)
from app.schemas.attendance import AttendanceResponse, ManualAttendanceRequest
from app.core.auth import verify_token, get_current_admin_user
from app.core.rate_limit import rate_limit
from app.services.attendance_service import AttendanceService
from app.services.user_service import UserService
from app.repositories.attendance_repository import AttendanceRepository
from app.repositories.user_repository import UserRepository

router = APIRouter()


def _serialize_user(user: User) -> UserResponse:
    return UserResponse(
        id=user.id,
        name=user.name,
        employee_id=user.employee_id,
        department_id=user.department_id,
        department_name=user.department.name if user.department else None,
        email=user.email,
        phone=user.phone,
        role=user.role,
        status=user.status,
        has_pin=bool(getattr(user, "pin_hash", None)),
        created_at=user.created_at,
    )


@router.post(
    "/register",
    response_model=UserResponse,
    dependencies=[Depends(rate_limit(max_requests=20, window_seconds=60, scope="face_register"))],
)
def register_face(
    request: FaceRegistrationRequest,
    db: Session = Depends(get_db),
    current_user: dict = Depends(get_current_admin_user),
):
    service = UserService(db)
    result = service.register_user(
        name=request.name,
        image_base64=request.image,
        owner_id=current_user["sub"],
        employee_id=request.employee_id,
        department_id=request.department_id,
        role=request.role,
        email=str(request.email) if request.email else None,
        phone=request.phone,
        pin=request.pin,
    )
    if not result["success"]:
        raise HTTPException(status_code=400, detail=result["message"])
    return _serialize_user(result["user"])


@router.post(
    "/recognize",
    response_model=FaceRecognitionResponse,
    dependencies=[Depends(rate_limit(max_requests=30, window_seconds=60, scope="face_recognize"))],
)
def recognize_face(
    request: FaceRecognitionRequest,
    db: Session = Depends(get_db),
    current_user: dict = Depends(verify_token),
):
    service = AttendanceService(db)
    result = service.process_attendance(request.image, current_user["sub"])
    if not result["success"]:
        return FaceRecognitionResponse(
            recognized=False,
            name=None,
            confidence=result.get("confidence", 0.0),
            message=result["message"],
        )
    return FaceRecognitionResponse(
        recognized=True,
        name=result["name"],
        confidence=result["confidence"],
        message=result.get("message", "Face recognized"),
        event_type=result.get("event_type"),
        punctuality_status=result.get("punctuality_status"),
        late_minutes=result.get("late_minutes"),
        worked_hours=result.get("worked_hours"),
    )


@router.post(
    "/recognize-pin",
    response_model=FaceRecognitionResponse,
    dependencies=[Depends(rate_limit(max_requests=15, window_seconds=60, scope="face_recognize_pin"))],
)
def recognize_by_pin(
    request: PinRecognitionRequest,
    db: Session = Depends(get_db),
    current_user: dict = Depends(verify_token),
):
    """Permite marcar asistencia mediante PIN personal de respaldo si la cámara no está disponible."""
    service = AttendanceService(db)
    result = service.process_attendance_by_pin(request.pin, current_user["sub"])
    if not result["success"]:
        return FaceRecognitionResponse(
            recognized=False,
            name=None,
            confidence=0.0,
            message=result["message"],
        )
    return FaceRecognitionResponse(
        recognized=True,
        name=result["name"],
        confidence=result["confidence"],
        message=result.get("message", "PIN verificado"),
        event_type=result.get("event_type"),
        punctuality_status=result.get("punctuality_status"),
        late_minutes=result.get("late_minutes"),
        worked_hours=result.get("worked_hours"),
    )


def _serialize_attendance(log) -> AttendanceResponse:
    return AttendanceResponse(
        id=log.id,
        user_id=log.user_id,
        timestamp=log.timestamp,
        status=log.status,
        event_type=log.event_type or "CHECK_IN",
        punctuality_status=log.punctuality_status,
        late_minutes=log.late_minutes or 0,
        worked_hours=log.worked_hours,
        is_manual=bool(getattr(log, "is_manual", False)),
        reason=getattr(log, "reason", None),
        created_by=getattr(log, "created_by", None),
        user_name=log.user.name if log.user else "Unknown",
        department_name=(
            log.user.department.name
            if log.user and log.user.department
            else None
        ),
    )


@router.get("/attendance", response_model=list[AttendanceResponse])
def get_attendance_logs(
    db: Session = Depends(get_db),
    current_user: dict = Depends(verify_token),
):
    repo = AttendanceRepository(db)
    logs = repo.get_recent_by_owner(current_user["sub"])
    return [_serialize_attendance(log) for log in logs]


@router.post("/attendance/manual", response_model=list[AttendanceResponse])
def record_manual_attendance(
    request: ManualAttendanceRequest,
    db: Session = Depends(get_db),
    current_user: dict = Depends(get_current_admin_user),
):
    """Registra una marcación manual (entrada/salida) o justificación de ausencia con motivo."""
    service = AttendanceService(db)
    result = service.record_manual_attendance(
        request=request,
        owner_id=current_user["sub"],
        actor_id=current_user["sub"],
    )
    if not result["success"]:
        raise HTTPException(
            status_code=result.get("status_code", 400),
            detail=result["message"],
        )
    return [_serialize_attendance(record) for record in result["records"]]


@router.get("/users", response_model=list[UserResponse])
def get_users(
    db: Session = Depends(get_db),
    current_user: dict = Depends(verify_token),
):
    repo = UserRepository(db)
    return [_serialize_user(user) for user in repo.get_all(current_user["sub"])]


@router.put("/users/{user_id}/pin", response_model=UserResponse)
def update_user_pin(
    user_id: str,
    request: UserPinUpdateRequest,
    db: Session = Depends(get_db),
    current_user: dict = Depends(get_current_admin_user),
):
    """Asigna, actualiza o elimina el PIN de respaldo de un empleado."""
    service = UserService(db)
    result = service.update_user_pin(user_id, current_user["sub"], request.pin)
    if not result["success"]:
        raise HTTPException(
            status_code=result.get("status_code", 400),
            detail=result["message"],
        )
    return _serialize_user(result["user"])


@router.delete("/users/{identifier}")
def delete_user(
    identifier: str,
    db: Session = Depends(get_db),
    current_user: dict = Depends(get_current_admin_user),
):
    service = UserService(db)
    result = service.delete_user(identifier, current_user["sub"])
    if not result["success"]:
        raise HTTPException(status_code=404, detail=result["message"])
    return result
