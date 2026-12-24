from datetime import datetime
from pydantic import BaseModel, Field

from app.core.deps import Permission


class LoginRequest(BaseModel):
    username: str = Field(..., min_length=2, max_length=64)
    password: str = Field(..., min_length=4, max_length=128)


class UserCreate(BaseModel):
    username: str = Field(..., min_length=3, max_length=64, pattern=r"^[a-zA-Z0-9._-]+$")
    full_name: str = Field(..., min_length=2, max_length=120)
    password: str = Field(..., min_length=6, max_length=128)
    permissions: list[Permission] = Field(default_factory=lambda: [Permission.VIEW])


class UserUpdatePermissions(BaseModel):
    permissions: list[Permission]
    is_active: bool | None = None
    full_name: str | None = Field(default=None, min_length=2, max_length=120)


class UserOut(BaseModel):
    id: str
    username: str
    full_name: str
    is_active: bool
    permissions: list[str]
    created_at: datetime


class TokenResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"
    user: UserOut
