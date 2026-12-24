from datetime import datetime, timezone
from uuid import uuid4

from sqlalchemy import DateTime, Integer, String, Text
from sqlalchemy.orm import Mapped, mapped_column

from app.core.database import Base


def _utcnow() -> datetime:
    return datetime.now(timezone.utc)


def _new_id() -> str:
    return str(uuid4())


class SystemSetting(Base):
    """Stores runtime admin-managed config (Market mode & AI provider) without editing .env."""

    __tablename__ = "system_settings"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=_new_id)
    key: Mapped[str] = mapped_column(String(64), unique=True, index=True, nullable=False)
    market_data_mode: Mapped[str] = mapped_column(String(24), default="mock", nullable=False)
    market_cache_ttl_minutes: Mapped[int] = mapped_column(Integer, default=30, nullable=False)
    ai_agent_provider: Mapped[str] = mapped_column(String(40), default="rules", nullable=False)
    ai_agent_base_url: Mapped[str] = mapped_column(Text, default="", nullable=False)
    ai_agent_model: Mapped[str] = mapped_column(String(120), default="", nullable=False)
    ai_agent_api_key: Mapped[str] = mapped_column(Text, default="", nullable=False)
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), default=_utcnow, onupdate=_utcnow, nullable=False
    )
