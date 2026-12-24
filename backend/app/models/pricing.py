from datetime import datetime, timezone
from uuid import uuid4

from sqlalchemy import BigInteger, Boolean, DateTime, Float, ForeignKey, String, Text
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.core.database import Base


def _utcnow() -> datetime:
    return datetime.now(timezone.utc)


def _new_id() -> str:
    return str(uuid4())


class PricingRule(Base):
    __tablename__ = "pricing_rules"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=_new_id)
    name: Mapped[str] = mapped_column(String(120), unique=True, nullable=False)
    # "manual" (default per Section 6), "fixed_markup", "market_based", "combined"
    mode: Mapped[str] = mapped_column(String(40), default="manual", nullable=False)
    is_active: Mapped[bool] = mapped_column(Boolean, default=True, nullable=False)
    fixed_markup_percent: Mapped[float] = mapped_column(Float, default=20.0, nullable=False)
    market_strategy: Mapped[str] = mapped_column(String(32), default="average", nullable=False)
    market_adjustment_percent: Mapped[float] = mapped_column(Float, default=0.0, nullable=False)
    combined_markup_weight: Mapped[float] = mapped_column(Float, default=50.0, nullable=False)
    min_margin_percent: Mapped[float] = mapped_column(Float, default=10.0, nullable=False)
    rounding_step: Mapped[int] = mapped_column(BigInteger, default=10000, nullable=False)
    config_json: Mapped[str] = mapped_column(Text, default="{}", nullable=False)
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), default=_utcnow, onupdate=_utcnow, nullable=False
    )


class MarketPriceReference(Base):
    __tablename__ = "market_price_references"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=_new_id)
    product_id: Mapped[str] = mapped_column(ForeignKey("products.id", ondelete="CASCADE"), index=True, nullable=False)
    # "digikala" | "torob"
    source: Mapped[str] = mapped_column(String(40), index=True, nullable=False)
    source_label: Mapped[str] = mapped_column(String(180), nullable=False)
    source_url: Mapped[str] = mapped_column(Text, default="", nullable=False)
    matched_title: Mapped[str] = mapped_column(String(250), default="", nullable=False)
    price_toman: Mapped[int] = mapped_column(BigInteger, nullable=False)
    in_stock: Mapped[bool] = mapped_column(Boolean, default=True, nullable=False)
    match_score: Mapped[float] = mapped_column(Float, default=100.0, nullable=False)
    is_demo: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)
    fetched_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=_utcnow, index=True, nullable=False)

    product: Mapped["Product"] = relationship(back_populates="market_prices")


class PricingResult(Base):
    __tablename__ = "pricing_results"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=_new_id)
    product_id: Mapped[str] = mapped_column(ForeignKey("products.id", ondelete="CASCADE"), index=True, nullable=False)
    pricing_rule_id: Mapped[str | None] = mapped_column(
        ForeignKey("pricing_rules.id", ondelete="SET NULL"), nullable=True
    )

    purchase_price_snapshot: Mapped[int] = mapped_column(BigInteger, nullable=False)
    digikala_status: Mapped[str] = mapped_column(String(32), default="not_found", nullable=False)
    digikala_price: Mapped[int | None] = mapped_column(BigInteger, nullable=True)

    torob_status: Mapped[str] = mapped_column(String(32), default="not_found", nullable=False)
    torob_lowest_price: Mapped[int | None] = mapped_column(BigInteger, nullable=True)
    torob_highest_price: Mapped[int | None] = mapped_column(BigInteger, nullable=True)
    torob_average_price: Mapped[int | None] = mapped_column(BigInteger, nullable=True)

    # Stays nullable in manual mode (Section 6) unless operator sets it
    recommended_price: Mapped[int | None] = mapped_column(BigInteger, nullable=True)
    applied_to_product: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)
    formula_used: Mapped[str] = mapped_column(String(120), default="manual", nullable=False)
    notes: Mapped[str] = mapped_column(Text, default="", nullable=False)
    is_demo: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=_utcnow, index=True, nullable=False)

    product: Mapped["Product"] = relationship(back_populates="pricing_results")
