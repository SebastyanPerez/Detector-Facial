import uuid
from sqlalchemy import Column, DateTime, ForeignKey, JSON, String, UniqueConstraint
from sqlalchemy.orm import relationship
from sqlalchemy.sql import func
from app.core.database import Base


class User(Base):
    __tablename__ = "users"
    __table_args__ = (
        UniqueConstraint("owner_id", "email", name="uq_users_owner_email"),
        UniqueConstraint("owner_id", "name", name="uq_users_owner_name"),
    )

    id = Column(String, primary_key=True, index=True, default=lambda: str(uuid.uuid4()))
    employee_id = Column(String, index=True, nullable=True)
    status = Column(String, default="active")
    profile_picture_url = Column(String, nullable=True)
    company_id = Column(String, index=True, nullable=True)
    department_id = Column(
        String,
        ForeignKey("departments.id", ondelete="SET NULL"),
        index=True,
        nullable=True,
    )

    email = Column(String, index=True, nullable=True)
    phone = Column(String, nullable=True)
    name = Column(String, index=True, nullable=True)
    role = Column(String, default="user")
    # Owner ID (Admin who registered this user) - Essential for Multi-Tenancy
    owner_id = Column(String, index=True, nullable=True)
    # Storing embedding as a JSON list of floats
    face_encoding = Column(JSON, nullable=True)
    # Salted PBKDF2-HMAC-SHA256 hash for optional 4-6 digit backup kiosk PIN
    pin_hash = Column(String, nullable=True)
    created_at = Column(DateTime(timezone=True), server_default=func.now())

    department = relationship("Department")
    attendance_logs = relationship(
        "Attendance",
        back_populates="user",
        cascade="all, delete-orphan",
        passive_deletes=True,
    )
