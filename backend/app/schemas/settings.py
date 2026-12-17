import re
from typing import Any, Dict, Optional
from zoneinfo import ZoneInfo, ZoneInfoNotFoundError
from pydantic import BaseModel, ConfigDict, Field, field_validator


ALLOWED_SETTING_KEYS = {
    "recognition_threshold",
    "organization_name",
    "email_notifications",
    "realtime_alerts",
    "weekly_reports",
    "expected_check_in_time",
    "expected_check_out_time",
    "late_tolerance_minutes",
    "min_checkout_interval_minutes",
    "timezone",
}


class SettingCreate(BaseModel):
    key: str
    value: Any
    description: Optional[str] = None


class SettingUpdate(BaseModel):
    value: Any


class TenantSettingsUpdate(BaseModel):
    model_config = ConfigDict(extra="forbid")

    recognition_threshold: Optional[float] = Field(default=None, ge=0.3, le=0.99)
    organization_name: Optional[str] = Field(default=None, min_length=1, max_length=120)
    email_notifications: Optional[bool] = None
    realtime_alerts: Optional[bool] = None
    weekly_reports: Optional[bool] = None
    expected_check_in_time: Optional[str] = None
    expected_check_out_time: Optional[str] = None
    late_tolerance_minutes: Optional[int] = Field(default=None, ge=0, le=240)
    min_checkout_interval_minutes: Optional[int] = Field(default=None, ge=1, le=720)
    timezone: Optional[str] = Field(default=None, min_length=2, max_length=64)

    @field_validator("*", mode="before")
    @classmethod
    def reject_explicit_null(cls, v: Any) -> Any:
        if v is None:
            raise ValueError("Setting value cannot be null")
        return v

    @field_validator(
        "recognition_threshold",
        "late_tolerance_minutes",
        "min_checkout_interval_minutes",
        mode="before",
    )
    @classmethod
    def reject_bool_as_number(cls, v: Any) -> Any:
        if isinstance(v, bool):
            raise ValueError("Boolean value is not valid for a numeric setting")
        return v

    @field_validator("email_notifications", "realtime_alerts", "weekly_reports", mode="before")
    @classmethod
    def require_strict_bool(cls, v: Any) -> Any:
        if v is not None and not isinstance(v, bool):
            raise ValueError("Expected a boolean value")
        return v

    @field_validator("organization_name")
    @classmethod
    def strip_org_name(cls, v: Optional[str]) -> Optional[str]:
        if v is None:
            return None
        cleaned = v.strip()
        if not cleaned:
            raise ValueError("organization_name cannot be empty")
        return cleaned

    @field_validator("expected_check_in_time", "expected_check_out_time")
    @classmethod
    def validate_hhmm(cls, v: Optional[str]) -> Optional[str]:
        if v is None:
            return None
        cleaned = v.strip()
        if not re.match(r"^(?:[01]\d|2[0-3]):[0-5]\d$", cleaned):
            raise ValueError("Time setting must follow HH:MM format (00:00-23:59)")
        return cleaned

    @field_validator("timezone")
    @classmethod
    def validate_timezone(cls, v: Optional[str]) -> Optional[str]:
        if v is None:
            return None
        cleaned = v.strip()
        try:
            ZoneInfo(cleaned)
        except (ZoneInfoNotFoundError, ValueError):
            raise ValueError(f"Invalid IANA timezone: '{cleaned}'")
        return cleaned


class SettingResponse(BaseModel):
    key: str
    value: Any
    description: Optional[str] = None

    model_config = ConfigDict(from_attributes=True)


SettingsMap = Dict[str, Any]
