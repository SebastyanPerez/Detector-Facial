import logging
from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session
from app.core.database import get_db
from app.models.settings import SystemSettings
from app.schemas.settings import SettingUpdate, SettingsMap
from app.core.auth import verify_token, get_current_admin_user

logger = logging.getLogger(__name__)
router = APIRouter()

DEFAULTS = {
    "recognition_threshold": 0.6,
    "organization_name": "Mi Organización",
    "email_notifications": True,
    "realtime_alerts": True,
    "weekly_reports": False,
    "expected_check_in_time": "09:00",
    "late_tolerance_minutes": 10,
    "min_checkout_interval_minutes": 5,
    "timezone": "America/Lima",
}


@router.get("/", response_model=SettingsMap)
def get_settings(
    db: Session = Depends(get_db),
    current_user: dict = Depends(verify_token),
):
    """
    Obtiene las configuraciones DEL USUARIO ACTUAL.
    Si no existen, las crea con valores por defecto.
    """
    settings_rows = db.query(SystemSettings).filter(
        SystemSettings.owner_id == current_user["sub"]
    ).all()

    if not settings_rows:
        try:
            new_settings = []
            for key, val in DEFAULTS.items():
                new_setting = SystemSettings(
                    key=key,
                    value=val,
                    description=f"Default setting for {key}",
                    owner_id=current_user["sub"],
                )
                db.add(new_setting)
                new_settings.append(new_setting)
            db.commit()
            settings_rows = new_settings
        except Exception as exc:
            logger.exception(
                "Error initializing settings for user %s: %s",
                current_user["sub"],
                exc,
            )
            db.rollback()
            return DEFAULTS

    return {s.key: s.value for s in settings_rows}


@router.put("/{key}")
def update_setting(
    key: str,
    setting_in: SettingUpdate,
    db: Session = Depends(get_db),
    current_user: dict = Depends(get_current_admin_user),
):
    setting = db.query(SystemSettings).filter(
        SystemSettings.key == key,
        SystemSettings.owner_id == current_user["sub"],
    ).first()

    if not setting:
        setting = SystemSettings(
            key=key, value=setting_in.value, owner_id=current_user["sub"]
        )
        db.add(setting)
    else:
        setting.value = setting_in.value

    db.commit()
    db.refresh(setting)
    return {setting.key: setting.value}


@router.put("/", response_model=SettingsMap)
def update_settings_bulk(
    settings_in: SettingsMap,
    db: Session = Depends(get_db),
    current_user: dict = Depends(get_current_admin_user),
):
    """Actualiza múltiples configuraciones a la vez para el usuario actual."""
    for key, value in settings_in.items():
        setting = db.query(SystemSettings).filter(
            SystemSettings.key == key,
            SystemSettings.owner_id == current_user["sub"],
        ).first()

        if not setting:
            setting = SystemSettings(
                key=key, value=value, owner_id=current_user["sub"]
            )
            db.add(setting)
        else:
            setting.value = value

    db.commit()

    all_settings = db.query(SystemSettings).filter(
        SystemSettings.owner_id == current_user["sub"]
    ).all()
    return {s.key: s.value for s in all_settings}
