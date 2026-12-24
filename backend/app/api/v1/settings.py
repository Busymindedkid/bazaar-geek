from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from app.core.config import get_settings
from app.core.database import get_db
from app.core.deps import Permission, require_permission
from app.models.user import User
from app.schemas.settings import (
    AiConnectionTestRequest,
    AiConnectionTestResponse,
    MarketAiSettingsOut,
    MarketAiSettingsUpdate,
)
from app.services.settings_service import (
    get_or_create_system_setting,
    serialize_market_ai_settings,
    test_ai_connection,
    update_market_ai_settings,
)

router = APIRouter(prefix="/settings", tags=["System Settings (Admin)"])


@router.get("/market-ai", response_model=MarketAiSettingsOut)
def get_market_ai_settings(
    db: Session = Depends(get_db),
    _: User = Depends(require_permission(Permission.ADMIN)),
) -> MarketAiSettingsOut:
    row = get_or_create_system_setting(db, get_settings())
    return serialize_market_ai_settings(row)


@router.put("/market-ai", response_model=MarketAiSettingsOut)
def save_market_ai_settings(
    payload: MarketAiSettingsUpdate,
    db: Session = Depends(get_db),
    _: User = Depends(require_permission(Permission.ADMIN)),
) -> MarketAiSettingsOut:
    row = update_market_ai_settings(db, get_settings(), payload)
    return serialize_market_ai_settings(row)


@router.post("/market-ai/test", response_model=AiConnectionTestResponse)
def test_market_ai_connection(
    payload: AiConnectionTestRequest,
    db: Session = Depends(get_db),
    _: User = Depends(require_permission(Permission.ADMIN)),
) -> AiConnectionTestResponse:
    row = get_or_create_system_setting(db, get_settings())
    return test_ai_connection(payload, row)
