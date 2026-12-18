import re
from datetime import datetime
from typing import Optional
from pydantic import BaseModel, ConfigDict, EmailStr, Field, field_validator


def _validate_pin_format(value: Optional[str]) -> Optional[str]:
    if value is None:
        return None
    cleaned = str(value).strip()
    if not cleaned:
        return None
    if not re.match(r"^\d{4,6}$", cleaned):
        raise ValueError("El PIN debe tener entre 4 y 6 dígitos numéricos")
    return cleaned


class FaceRegistrationRequest(BaseModel):
    name: str = Field(..., min_length=1, max_length=120)
    image: str = Field(..., min_length=10)
    employee_id: Optional[str] = Field(default=None, max_length=64)
    department_id: Optional[str] = None
    role: Optional[str] = Field(default="Staff", max_length=80)
    email: Optional[EmailStr] = None
    phone: Optional[str] = Field(default=None, max_length=40)
    pin: Optional[str] = None

    @field_validator("email", "employee_id", "department_id", "phone", "pin", mode="before")
    @classmethod
    def empty_str_to_none(cls, value):
        if isinstance(value, str) and not value.strip():
            return None
        return value

    @field_validator("pin")
    @classmethod
    def validate_pin(cls, value: Optional[str]) -> Optional[str]:
        return _validate_pin_format(value)


class FaceRecognitionRequest(BaseModel):
    image: str = Field(..., min_length=10)


class PinRecognitionRequest(BaseModel):
    pin: str = Field(..., min_length=4, max_length=6)

    @field_validator("pin")
    @classmethod
    def validate_pin(cls, value: str) -> str:
        validated = _validate_pin_format(value)
        if not validated:
            raise ValueError("El PIN es obligatorio")
        return validated


class UserPinUpdateRequest(BaseModel):
    pin: Optional[str] = None

    @field_validator("pin", mode="before")
    @classmethod
    def empty_to_none(cls, value):
        if isinstance(value, str) and not value.strip():
            return None
        return value

    @field_validator("pin")
    @classmethod
    def validate_pin(cls, value: Optional[str]) -> Optional[str]:
        return _validate_pin_format(value)


class FaceRecognitionResponse(BaseModel):
    recognized: bool
    name: Optional[str] = None
    confidence: float
    message: Optional[str] = None
    event_type: Optional[str] = None
    punctuality_status: Optional[str] = None
    late_minutes: Optional[int] = None
    worked_hours: Optional[float] = None


class UserResponse(BaseModel):
    id: str
    name: Optional[str] = None
    employee_id: Optional[str] = None
    department_id: Optional[str] = None
    department_name: Optional[str] = None
    email: Optional[str] = None
    phone: Optional[str] = None
    role: Optional[str] = "user"
    status: Optional[str] = "active"
    has_pin: bool = False
    created_at: Optional[datetime] = None

    model_config = ConfigDict(from_attributes=True)
