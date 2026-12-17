import logging
from fastapi import APIRouter, Depends, HTTPException, status
from pydantic import ValidationError
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session
from app.core.database import get_db
from app.models.settings import SystemSettings
from app.schemas.settings import (
    ALLOWED_SETTING_KEYS,
    SettingUpdate,
    SettingsMap,
    TenantSettingsUpdate,
)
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
    "expected_check_out_time": "18:00",
    "late_tolerance_minutes": 10,
    "min_checkout_interval_minutes": 5,
    "timezone": "America/Lima",
}


def _filter_allowed_settings(rows: list[SystemSettings]) -> dict:
    raw = {s.key: s.value for s in rows}
    result = dict(DEFAULTS)
    if "organization_name" not in raw and isinstance(raw.get("hospital_name"), str):
        result["organization_name"] = raw["hospital_name"]
    for key in ALLOWED_SETTING_KEYS:
        if key in raw:
            result[key] = raw[key]
    return result


@router.get("/", response_model=SettingsMap)
def get_settings(
    db: Session = Depends(get_db),
    current_user: dict = Depends(verify_token),
):
    """
    Obtiene las configuraciones DEL USUARIO ACTUAL.
    Si no existen, las crea con valores por defecto de forma segura ante concurrencia.
    """
    owner_id = current_user["sub"]
    settings_rows = (
        db.query(SystemSettings)
        .filter(SystemSettings.owner_id == owner_id)
        .all()
    )

    if not settings_rows:
        try:
            new_settings = []
            for key, val in DEFAULTS.items():
                new_setting = SystemSettings(
                    key=key,
                    value=val,
                    description=f"Default setting for {key}",
                    owner_id=owner_id,
                )
                db.add(new_setting)
                new_settings.append(new_setting)
            db.commit()
            settings_rows = new_settings
        except IntegrityError:
            # Inicialización concurrente desde múltiples componentes al montar la app
            db.rollback()
            settings_rows = (
                db.query(SystemSettings)
                .filter(SystemSettings.owner_id == owner_id)
                .all()
            )
        except Exception as exc:
            logger.error("Error initializing settings for user %s: %s", owner_id, exc)
            db.rollback()
            return dict(DEFAULTS)

    return _filter_allowed_settings(settings_rows)


@router.put("/{key}")
def update_setting(
    key: str,
    setting_in: SettingUpdate,
    db: Session = Depends(get_db),
    current_user: dict = Depends(get_current_admin_user),
):
    if key not in ALLOWED_SETTING_KEYS:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail=f"Unknown setting key: '{key}'",
        )

    try:
        validated = TenantSettingsUpdate.model_validate({key: setting_in.value})
    except ValidationError as exc:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail=exc.errors(),
        )

    clean_value = getattr(validated, key)
    owner_id = current_user["sub"]
    setting = (
        db.query(SystemSettings)
        .filter(SystemSettings.key == key, SystemSettings.owner_id == owner_id)
        .first()
    )

    if not setting:
        setting = SystemSettings(key=key, value=clean_value, owner_id=owner_id)
        db.add(setting)
    else:
        setting.value = clean_value

    db.commit()
    db.refresh(setting)
    return {setting.key: setting.value}


@router.put("/", response_model=SettingsMap)
def update_settings_bulk(
    settings_in: TenantSettingsUpdate,
    db: Session = Depends(get_db),
    current_user: dict = Depends(get_current_admin_user),
):
    """Actualiza múltiples configuraciones tipadas y validadas para el usuario actual."""
    owner_id = current_user["sub"]
    updates = settings_in.model_dump(exclude_unset=True, exclude_none=True)

    for key, value in updates.items():
        setting = (
            db.query(SystemSettings)
            .filter(SystemSettings.key == key, SystemSettings.owner_id == owner_id)
            .first()
        )

        if not setting:
            setting = SystemSettings(key=key, value=value, owner_id=owner_id)
            db.add(setting)
        else:
            setting.value = value

    db.commit()

    all_settings = (
        db.query(SystemSettings)
        .filter(SystemSettings.owner_id == owner_id)
        .all()
    )
    return _filter_allowed_settings(all_settings)
