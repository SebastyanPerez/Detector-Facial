from datetime import datetime
from typing import List, Optional
from pydantic import BaseModel


class WeeklyAttendanceItem(BaseModel):
    date: str
    day: str
    count: int


class DepartmentDistributionItem(BaseModel):
    name: str
    value: int


class RecentActivityItem(BaseModel):
    id: int
    user_name: str
    department: str
    timestamp: datetime
    event_type: str
    punctuality_status: Optional[str] = None
    late_minutes: int = 0
    worked_hours: Optional[float] = None


class DashboardSummaryResponse(BaseModel):
    total_employees: int
    attendance_today: int
    on_time_today: int
    late_today: int
    early_exits_today: int = 0
    incomplete_days_count: int = 0
    active_departments: int
    weekly_attendance: List[WeeklyAttendanceItem]
    department_distribution: List[DepartmentDistributionItem]
    recent_activity: List[RecentActivityItem]
