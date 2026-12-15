import logging
from typing import Optional
import jwt
from fastapi import Depends, HTTPException, status
from fastapi.security import HTTPBearer, HTTPAuthorizationCredentials
from sqlalchemy.orm import Session
from supabase import create_client, Client, ClientOptions
from app.core.config import settings
from app.core.database import get_db
from app.models.user import User

logger = logging.getLogger(__name__)

# HTTP Bearer token security scheme
security = HTTPBearer()
optional_security = HTTPBearer(auto_error=False)

# Initialize Supabase client for server-side JWT verification & admin operations
supabase_client: Optional[Client] = None


def _stateless_client_options() -> ClientOptions:
    return ClientOptions(persist_session=False, auto_refresh_token=False)


def get_supabase_client() -> Client:
    """Get or create stateless Supabase admin client for token verification."""
    global supabase_client
    if supabase_client is None:
        if not settings.SUPABASE_URL or not settings.SUPABASE_SERVICE_KEY:
            raise ValueError(
                "SUPABASE_URL and SUPABASE_SERVICE_KEY must be set in environment variables"
            )
        supabase_client = create_client(
            settings.SUPABASE_URL,
            settings.SUPABASE_SERVICE_KEY,
            options=_stateless_client_options(),
        )
    return supabase_client


def create_stateless_auth_client() -> Client:
    """Create an isolated ephemeral Supabase client for user sign-up/sign-in without mutating global auth state."""
    if not settings.SUPABASE_URL or not settings.SUPABASE_SERVICE_KEY:
        raise ValueError(
            "SUPABASE_URL and SUPABASE_SERVICE_KEY must be set in environment variables"
        )
    return create_client(
        settings.SUPABASE_URL,
        settings.SUPABASE_SERVICE_KEY,
        options=_stateless_client_options(),
    )


def _resolve_user_role(db: Session, user_id: str, app_metadata: Optional[dict] = None) -> str:
    """Resolve user role from trusted server-side sources (DB first, then app_metadata)."""
    db_user = db.query(User).filter(User.id == user_id).first()
    if db_user and db_user.role:
        return db_user.role
    if app_metadata and isinstance(app_metadata.get("role"), str):
        return app_metadata["role"]
    return "user"


def verify_token(
    credentials: HTTPAuthorizationCredentials = Depends(security),
    db: Session = Depends(get_db),
) -> dict:
    """Verify JWT token from Supabase Auth and resolve server-side role."""
    token = credentials.credentials

    if not settings.SUPABASE_URL or not settings.SUPABASE_SERVICE_KEY:
        if settings.ENVIRONMENT == "development" and settings.ALLOW_INSECURE_DEV_AUTH:
            logger.warning(
                "ALLOW_INSECURE_DEV_AUTH is enabled in development mode; decoding JWT without signature verification."
            )
            try:
                decoded_token = jwt.decode(
                    token,
                    options={"verify_signature": False, "verify_exp": False},
                )
                user_id = decoded_token.get("sub", "anonymous")
                role = _resolve_user_role(db, user_id, decoded_token.get("app_metadata"))
                return {
                    "sub": user_id,
                    "email": decoded_token.get("email", "anonymous@example.com"),
                    "role": role,
                }
            except Exception as exc:
                logger.warning("Failed to decode dev JWT: %s", exc)
                raise HTTPException(
                    status_code=status.HTTP_401_UNAUTHORIZED,
                    detail="Invalid authentication token",
                    headers={"WWW-Authenticate": "Bearer"},
                )

        logger.error("Authentication rejected: Supabase credentials are not configured.")
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="Authentication service is not configured",
        )

    try:
        supabase = get_supabase_client()
        user_response = supabase.auth.get_user(token)

        if user_response and user_response.user:
            user = user_response.user
            app_metadata = getattr(user, "app_metadata", None) or {}
            role = _resolve_user_role(db, user.id, app_metadata)
            return {
                "sub": user.id,
                "email": user.email or "",
                "role": role,
            }

        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid authentication token",
            headers={"WWW-Authenticate": "Bearer"},
        )

    except HTTPException:
        raise
    except Exception as exc:
        logger.warning("Token verification failed: %s", exc)
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid or expired authentication token",
            headers={"WWW-Authenticate": "Bearer"},
        )


def get_current_user(token_data: dict = Depends(verify_token)) -> dict:
    """Dependency to get the current authenticated user."""
    return token_data


def get_current_admin_user(current_user: dict = Depends(get_current_user)) -> dict:
    """Dependency to ensure the current user has admin privileges."""
    if current_user.get("role") != "admin":
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Admin access required",
        )
    return current_user
