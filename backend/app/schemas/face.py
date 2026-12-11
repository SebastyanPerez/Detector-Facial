from datetime import datetime
from typing import Optional
from pydantic import BaseModel, EmailStr, Field, field_validator


class FaceRegistrationRequest(BaseModel):
    name: str = Field(..., min_length=1, max_length=120)
    image: str = Field(..., min_length=10)
    employee_id: Optional[str] = Field(default=None, max_length=64)
    department_id: Optional[str] = None
    role: Optional[str] = Field(default="Staff", max_length=80)
    email: Optional[EmailStr] = None
    phone: Optional[str] = Field(default=None, max_length=40)

    @field_validator("email", "employee_id", "department_id", "phone", mode="before")
    @classmethod
    def empty_str_to_none(cls, value):
        if isinstance(value, str) and not value.strip():
            return None
        return value


class FaceRecognitionRequest(BaseModel):
    image: str = Field(..., min_length=10)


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
    created_at: Optional[datetime] = None

    class Config:
        from_attributes = True
