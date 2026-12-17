from sqlalchemy import Boolean, Column, DateTime, Float, ForeignKey, Integer, String
from sqlalchemy.orm import relationship
from sqlalchemy.sql import func
from app.core.database import Base


class Attendance(Base):
    __tablename__ = "attendance"

    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(
        String,
        ForeignKey("users.id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )
    timestamp = Column(DateTime(timezone=True), server_default=func.now(), index=True)
    status = Column(String, default="present")
    event_type = Column(String, default="CHECK_IN", nullable=False)
    punctuality_status = Column(String, nullable=True)
    late_minutes = Column(Integer, default=0, nullable=False)
    worked_hours = Column(Float, nullable=True)
    is_manual = Column(Boolean, default=False, nullable=False)
    reason = Column(String, nullable=True)
    created_by = Column(String, nullable=True)

    user = relationship("User", back_populates="attendance_logs")
