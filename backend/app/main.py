from contextlib import asynccontextmanager
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from app.core.config import settings
from app.core.database import engine, Base
from app.api.v1.endpoints import (
    face,
    auth,
    settings as settings_endpoints,
    department,
    reports,
)

# Import all models so SQLAlchemy metadata is complete
from app.models.user import User  # noqa: F401
from app.models.attendance import Attendance  # noqa: F401
from app.models.department import Department  # noqa: F401
from app.models.settings import SystemSettings  # noqa: F401

# Create database tables if they do not exist yet (migrations managed via Alembic)
Base.metadata.create_all(bind=engine)


@asynccontextmanager
async def lifespan(app: FastAPI):
    yield


app = FastAPI(
    title=settings.PROJECT_NAME,
    version=settings.PROJECT_VERSION,
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.ALLOWED_ORIGINS,
    allow_credentials=True,
    allow_methods=["GET", "POST", "PUT", "DELETE", "OPTIONS"],
    allow_headers=["Authorization", "Content-Type"],
)

app.include_router(face.router, prefix="/api/v1/face", tags=["face"])
app.include_router(auth.router, prefix="/api/v1/auth", tags=["auth"])
app.include_router(settings_endpoints.router, prefix="/api/v1/settings", tags=["settings"])
app.include_router(department.router, prefix="/api/v1/departments", tags=["departments"])
app.include_router(reports.router, prefix="/api/v1/reports", tags=["reports"])


@app.get("/")
def read_root():
    return {"message": "Welcome to DetectorFacial API"}
