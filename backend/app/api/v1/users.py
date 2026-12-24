from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session, selectinload

from app.api.v1.auth import _serialize_user
from app.core.database import get_db
from app.core.deps import Permission, require_permission
from app.core.security import hash_password
from app.models.user import User, UserPermission
from app.schemas.auth import UserCreate, UserOut, UserUpdatePermissions

router = APIRouter(prefix="/users", tags=["Users & RBAC"])


@router.get("", response_model=list[UserOut])
def list_users(
    db: Session = Depends(get_db),
    _: User = Depends(require_permission(Permission.ADMIN)),
) -> list[UserOut]:
    users = db.query(User).options(selectinload(User.permissions)).order_by(User.created_at.desc()).all()
    return [_serialize_user(u) for u in users]


@router.post("", response_model=UserOut, status_code=status.HTTP_201_CREATED)
def create_user(
    payload: UserCreate,
    db: Session = Depends(get_db),
    _: User = Depends(require_permission(Permission.ADMIN)),
) -> UserOut:
    exists = db.query(User).filter(User.username == payload.username.strip()).first()
    if exists:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="این نام کاربری قبلاً ثبت شده است.",
        )

    unique_perms = sorted({p.value for p in payload.permissions})
    user = User(
        username=payload.username.strip(),
        full_name=payload.full_name.strip(),
        password_hash=hash_password(payload.password),
        is_active=True,
        permissions=[UserPermission(permission=perm) for perm in unique_perms],
    )
    db.add(user)
    db.commit()
    db.refresh(user)
    return _serialize_user(user)


@router.patch("/{user_id}/permissions", response_model=UserOut)
def update_user_permissions(
    user_id: str,
    payload: UserUpdatePermissions,
    db: Session = Depends(get_db),
    _: User = Depends(require_permission(Permission.ADMIN)),
) -> UserOut:
    user = (
        db.query(User)
        .options(selectinload(User.permissions))
        .filter(User.id == user_id)
        .first()
    )
    if not user:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="کاربر یافت نشد.")

    if payload.full_name is not None:
        user.full_name = payload.full_name.strip()
    if payload.is_active is not None:
        user.is_active = payload.is_active

    user.permissions.clear()
    db.flush()
    for perm in sorted({p.value for p in payload.permissions}):
        user.permissions.append(UserPermission(permission=perm))

    db.commit()
    db.refresh(user)
    return _serialize_user(user)
