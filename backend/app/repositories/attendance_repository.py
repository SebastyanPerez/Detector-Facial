from datetime import datetime
from typing import Optional
from sqlalchemy.orm import Session, joinedload
from app.models.attendance import Attendance
from app.models.user import User


class AttendanceRepository:
    def __init__(self, db: Session):
        self.db = db

    def get_recent_by_owner(self, owner_id: str, limit: int = 50):
        return (
            self.db.query(Attendance)
            .join(User)
            .options(joinedload(Attendance.user).joinedload(User.department))
            .filter(User.owner_id == owner_id)
            .order_by(Attendance.timestamp.desc())
            .limit(limit)
            .all()
        )

    def get_user_logs_between(
        self, user_id: str, start_utc: datetime, end_utc: datetime
    ):
        return (
            self.db.query(Attendance)
            .filter(
                Attendance.user_id == user_id,
                Attendance.timestamp >= start_utc,
                Attendance.timestamp < end_utc,
            )
            .order_by(Attendance.timestamp.asc())
            .all()
        )

    def get_by_owner_and_date_range(
        self,
        owner_id: str,
        start_utc: Optional[datetime] = None,
        end_utc: Optional[datetime] = None,
    ):
        query = (
            self.db.query(Attendance)
            .join(User)
            .options(joinedload(Attendance.user).joinedload(User.department))
            .filter(User.owner_id == owner_id)
        )
        if start_utc is not None:
            query = query.filter(Attendance.timestamp >= start_utc)
        if end_utc is not None:
            query = query.filter(Attendance.timestamp < end_utc)
        return query.order_by(Attendance.timestamp.desc()).all()

    def create(self, attendance_obj: Attendance):
        self.db.add(attendance_obj)
        self.db.commit()
        self.db.refresh(attendance_obj)
        return attendance_obj
