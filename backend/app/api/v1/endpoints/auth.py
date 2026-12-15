import logging
from typing import Optional
from fastapi import APIRouter, Depends, HTTPException, status
from fastapi.security import HTTPAuthorizationCredentials
from sqlalchemy.orm import Session
from app.core.config import settings
from app.core.database import get_db
from app.core.auth import (
    create_stateless_auth_client,
    get_supabase_client,
    optional_security,
    verify_token,
)
from app.core.rate_limit import rate_limit
from app.models.user import User
from app.schemas.auth import SignUpRequest, SignInRequest, AuthResponse, UserResponse

logger = logging.getLogger(__name__)
router = APIRouter()

# Account owners registering a new organization tenant receive server-assigned admin role
DEFAULT_TENANT_OWNER_ROLE = "admin"


@router.post(
    "/signup",
    response_model=AuthResponse,
    summary="Registrar nuevo usuario",
    dependencies=[Depends(rate_limit(max_requests=5, window_seconds=60, scope="auth_signup"))],
)
def sign_up(request: SignUpRequest, db: Session = Depends(get_db)):
    """
    Registra un nuevo administrador de organización con email y contraseña.
    El rol es asignado exclusivamente por el servidor.
    """
    try:
        supabase = create_stateless_auth_client()

        auth_response = supabase.auth.sign_up({
            "email": request.email,
            "password": request.password,
        })

        if not auth_response or not auth_response.user:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Error creating user in authentication service",
            )

        user = auth_response.user
        session = auth_response.session

        existing_user = db.query(User).filter(User.id == user.id).first()
        if not existing_user:
            db_user = User(
                id=user.id,
                email=user.email,
                role=DEFAULT_TENANT_OWNER_ROLE,
            )
            db.add(db_user)
            db.commit()
            assigned_role = DEFAULT_TENANT_OWNER_ROLE
        else:
            assigned_role = existing_user.role or DEFAULT_TENANT_OWNER_ROLE

        return {
            "user": {
                "id": user.id,
                "email": user.email,
                "role": assigned_role,
            },
            "access_token": session.access_token if session else "",
        }

    except HTTPException:
        raise
    except Exception as exc:
        logger.warning("Sign up failed for %s: %s", request.email, exc)
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Could not complete sign up. Please verify your information.",
        )


@router.post(
    "/signin",
    response_model=AuthResponse,
    summary="Iniciar sesión",
    dependencies=[Depends(rate_limit(max_requests=10, window_seconds=60, scope="auth_signin"))],
)
def sign_in(request: SignInRequest, db: Session = Depends(get_db)):
    """
    Inicia sesión con email y contraseña.
    Retorna un token de acceso (JWT) de Supabase.
    """
    try:
        supabase = create_stateless_auth_client()

        auth_response = supabase.auth.sign_in_with_password({
            "email": request.email,
            "password": request.password,
        })

        if not auth_response or not auth_response.user:
            raise HTTPException(
                status_code=status.HTTP_401_UNAUTHORIZED,
                detail="Invalid email or password",
            )

        user = auth_response.user
        session = auth_response.session

        db_user = db.query(User).filter(User.id == user.id).first()
        app_metadata = getattr(user, "app_metadata", None) or {}
        role = (
            db_user.role
            if db_user and db_user.role
            else app_metadata.get("role", "user")
        )

        return {
            "user": {
                "id": user.id,
                "email": user.email,
                "role": role,
            },
            "access_token": session.access_token if session else "",
        }

    except HTTPException:
        raise
    except Exception as exc:
        logger.warning("Sign in failed for %s: %s", request.email, exc)
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid email or password",
        )


@router.post("/signout", summary="Cerrar sesión")
def sign_out(
    credentials: Optional[HTTPAuthorizationCredentials] = Depends(optional_security),
):
    """
    Cierra la sesión del usuario actual y revoca el token activo en Supabase si se envía.
    """
    if (
        credentials
        and credentials.credentials
        and settings.SUPABASE_URL
        and settings.SUPABASE_SERVICE_KEY
    ):
        try:
            supabase = get_supabase_client()
            supabase.auth.admin.sign_out(credentials.credentials)
        except Exception as exc:
            logger.warning("Server-side token revocation warning on signout: %s", exc)
    return {"message": "Signed out successfully"}


@router.get("/me", response_model=UserResponse, summary="Obtener usuario actual")
def get_current_user(token_data: dict = Depends(verify_token)):
    """
    Obtiene la información del usuario autenticado actual.
    Requiere un token Bearer válido.
    """
    return {
        "id": token_data.get("sub"),
        "email": token_data.get("email"),
        "role": token_data.get("role", "user"),
    }




