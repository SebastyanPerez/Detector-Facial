import re
from datetime import date, datetime
from typing import Literal, Optional
from pydantic import BaseModel, ConfigDict, Field, field_validator, model_validator


class AttendanceResponse(BaseModel):
    id: int
    user_id: str
    timestamp: datetime
    status: str
    event_type: str = "CHECK_IN"
    punctuality_status: Optional[str] = None
    late_minutes: int = 0
    worked_hours: Optional[float] = None
    is_manual: bool = False
    reason: Optional[str] = None
    created_by: Optional[str] = None
    user_name: str
    department_name: Optional[str] = None

    model_config = ConfigDict(from_attributes=True)


class ManualAttendanceRequest(BaseModel):
    user_id: str = Field(..., min_length=1, max_length=120)
    date: date
    entry_type: Literal["CHECK_IN_OUT", "JUSTIFIED_ABSENCE"] = "CHECK_IN_OUT"
    check_in_time: Optional[str] = None
    check_out_time: Optional[str] = None
    reason: str = Field(..., min_length=3, max_length=300)

    @field_validator("check_in_time", "check_out_time", mode="before")
    @classmethod
    def validate_optional_hhmm(cls, value: Optional[str]) -> Optional[str]:
        if value is None:
            return None
        cleaned = str(value).strip()
        if not cleaned:
            return None
        if not re.match(r"^(?:[01]\d|2[0-3]):[0-5]\d$", cleaned):
            raise ValueError("La hora debe tener formato HH:MM (00:00 - 23:59)")
        return cleaned

    @field_validator("reason")
    @classmethod
    def strip_reason(cls, value: str) -> str:
        cleaned = value.strip()
        if len(cleaned) < 3:
            raise ValueError("El motivo debe tener al menos 3 caracteres")
        return cleaned

    @model_validator(mode="after")
    def validate_times_for_entry_type(self):
        if self.entry_type == "CHECK_IN_OUT":
            if not self.check_in_time and not self.check_out_time:
                raise ValueError(
                    "Debes indicar al menos la hora de entrada o de salida"
                )
            if (
                self.check_in_time
                and self.check_out_time
                and self.check_out_time <= self.check_in_time
            ):
                raise ValueError(
                    "La hora de salida debe ser posterior a la hora de entrada"
                )
        return self
