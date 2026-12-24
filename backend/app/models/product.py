from datetime import datetime, timezone
from uuid import uuid4

from sqlalchemy import BigInteger, DateTime, Integer, String, Text
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.core.database import Base


def _utcnow() -> datetime:
    return datetime.now(timezone.utc)


def _new_id() -> str:
    return str(uuid4())


class Product(Base):
    __tablename__ = "products"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=_new_id)
    name: Mapped[str] = mapped_column(String(200), index=True, nullable=False)
    persian_name: Mapped[str] = mapped_column(String(220), index=True, nullable=False)
    brand: Mapped[str] = mapped_column(String(100), index=True, default="متفرقه", nullable=False)
    model: Mapped[str] = mapped_column(String(120), index=True, default="", nullable=False)
    category: Mapped[str] = mapped_column(String(120), default="لوازم جانبی", nullable=False)
    sku: Mapped[str | None] = mapped_column(String(80), unique=True, index=True, nullable=True)
    specifications: Mapped[str] = mapped_column(Text, default="", nullable=False)

    purchase_price: Mapped[int] = mapped_column(BigInteger, nullable=False)
    selling_price: Mapped[int] = mapped_column(BigInteger, nullable=False)
    stock: Mapped[int] = mapped_column(Integer, default=0, nullable=False)
    low_stock_threshold: Mapped[int] = mapped_column(Integer, default=3, nullable=False)

    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=_utcnow, nullable=False)
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), default=_utcnow, onupdate=_utcnow, nullable=False
    )

    sale_items: Mapped[list["SaleItem"]] = relationship(back_populates="product")
    market_prices: Mapped[list["MarketPriceReference"]] = relationship(
        back_populates="product", cascade="all, delete-orphan"
    )
    pricing_results: Mapped[list["PricingResult"]] = relationship(
        back_populates="product", cascade="all, delete-orphan"
    )
