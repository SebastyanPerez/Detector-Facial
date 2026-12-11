import logging
import os
from pathlib import Path
from typing import List
from dotenv import load_dotenv

# Robustly find .env file
env_path = Path(__file__).resolve().parent.parent.parent / ".env"
load_dotenv(dotenv_path=env_path)

logging.basicConfig(
    level=os.getenv("LOG_LEVEL", "INFO").upper(),
    format="%(asctime)s [%(levelname)s] %(name)s: %(message)s",
)


def _parse_bool(value: str, default: bool = False) -> bool:
    if value is None:
        return default
    return value.strip().lower() in ("1", "true", "yes", "on")


def _parse_origins(value: str) -> List[str]:
    if not value:
        return [
            "http://localhost:5173",
            "http://localhost:3000",
            "http://localhost:3001",
        ]
    return [origin.strip() for origin in value.split(",") if origin.strip()]


class Settings:
    PROJECT_NAME: str = "DetectorFacial API"
    PROJECT_VERSION: str = "1.0.0"

    # Environment & Security
    ENVIRONMENT: str = os.getenv("ENVIRONMENT", "development").strip().lower()
    ALLOW_INSECURE_DEV_AUTH: bool = _parse_bool(
        os.getenv("ALLOW_INSECURE_DEV_AUTH", "false"), default=False
    )

    # CORS
    ALLOWED_ORIGINS: List[str] = _parse_origins(os.getenv("ALLOWED_ORIGINS", ""))

    # Image upload limits (Base64 encoded payload max bytes, default 5 MB)
    MAX_IMAGE_BASE64_BYTES: int = int(
        os.getenv("MAX_IMAGE_BASE64_BYTES", str(5 * 1024 * 1024))
    )

    # Database
    DATABASE_URL: str = os.getenv("DATABASE_URL", "")
    if not DATABASE_URL:
        raise ValueError("DATABASE_URL is not set. Check your .env file.")

    # Supabase Configuration
    SUPABASE_URL: str = os.getenv("SUPABASE_URL", "").strip()
    SUPABASE_SERVICE_KEY: str = os.getenv("SUPABASE_SERVICE_KEY", "").strip()


settings = Settings()
