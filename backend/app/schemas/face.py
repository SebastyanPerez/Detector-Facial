from datetime import datetime
from typing import Optional
from pydantic import BaseModel, Field


class FaceRegistrationRequest(BaseModel):
    name: str = Field(..., min_length=1, max_length=120)
    image: str = Field(..., min_length=10)


class FaceRecognitionRequest(BaseModel):
    image: str = Field(..., min_length=10)


class FaceRecognitionResponse(BaseModel):
    recognized: bool
    name: Optional[str] = None
    confidence: float
    message: Optional[str] = None


class UserResponse(BaseModel):
    id: str
    name: Optional[str] = None
    email: Optional[str] = None
    role: Optional[str] = "user"
    created_at: Optional[datetime] = None

    class Config:
        from_attributes = True
