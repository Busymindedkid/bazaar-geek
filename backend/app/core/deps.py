from enum import Enum
from typing import Callable

import jwt
from fastapi import Depends, HTTPException, status
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from sqlalchemy.orm import Session, selectinload

from app.core.database import get_db
from app.core.security import decode_access_token
from app.models.user import User

bearer_scheme = HTTPBearer(auto_error=False)


class Permission(str, Enum):
    VIEW = "view"
    CREATE = "create"
    DELETE = "delete"
    ADMIN = "admin"


def get_current_user(
    credentials: HTTPAuthorizationCredentials | None = Depends(bearer_scheme),
    db: Session = Depends(get_db),
) -> User:
    if not credentials or credentials.scheme.lower() != "bearer":
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="احراز هویت انجام نشده است. لطفاً وارد حساب کاربری شوید.",
            headers={"WWW-Authenticate": "Bearer"},
        )

    try:
        payload = decode_access_token(credentials.credentials)
        user_id = payload.get("sub")
        if not user_id:
            raise ValueError("Missing sub claim")
    except (jwt.InvalidTokenError, ValueError):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="توکن ورود نامعتبر یا منقضی شده است.",
            headers={"WWW-Authenticate": "Bearer"},
        )

    user = (
        db.query(User)
        .options(selectinload(User.permissions))
        .filter(User.id == user_id)
        .first()
    )
    if not user or not user.is_active:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="حساب کاربری غیرفعال یا یافت نشد.",
        )
    return user


def user_has_permission(user: User, permission: Permission) -> bool:
    granted = {p.permission for p in user.permissions}
    # Admin implicitly grants every access level (Section 2.4 of requirements)
    if Permission.ADMIN.value in granted:
        return True
    if permission == Permission.VIEW:
        return Permission.VIEW.value in granted or Permission.CREATE.value in granted or Permission.DELETE.value in granted
    return permission.value in granted


def require_permission(permission: Permission) -> Callable[[User], User]:
    def _checker(current_user: User = Depends(get_current_user)) -> User:
        if not user_has_permission(current_user, permission):
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail=f"شما دسترسی لازم ({permission.value}) برای انجام این عملیات را ندارید.",
            )
        return current_user

    return _checker
