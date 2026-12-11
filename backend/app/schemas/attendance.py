from datetime import datetime
from typing import Optional
from pydantic import BaseModel


class AttendanceResponse(BaseModel):
    id: int
    user_id: str
    timestamp: datetime
    status: str
    event_type: str = "CHECK_IN"
    punctuality_status: Optional[str] = None
    late_minutes: int = 0
    worked_hours: Optional[float] = None
    user_name: str
    department_name: Optional[str] = None

    class Config:
        from_attributes = True
