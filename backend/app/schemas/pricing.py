from datetime import datetime
from typing import Literal
from pydantic import BaseModel, Field

PricingMode = Literal["manual", "fixed_markup", "market_based", "combined"]
MarketStrategy = Literal["average", "min", "median"]


class PricingRuleUpdate(BaseModel):
    mode: PricingMode = "manual"
    fixed_markup_percent: float = Field(default=20.0, ge=0.0, le=200.0)
    market_strategy: MarketStrategy = "average"
    market_adjustment_percent: float = Field(default=0.0, ge=-50.0, le=50.0)
    combined_markup_weight: float = Field(default=50.0, ge=0.0, le=100.0)
    min_margin_percent: float = Field(default=10.0, ge=0.0, le=90.0)
    rounding_step: int = Field(default=10000, ge=0)


class PricingRuleOut(PricingRuleUpdate):
    id: str
    name: str
    is_active: bool
    updated_at: datetime


class ApplyPriceRequest(BaseModel):
    product_id: str
    selling_price: int = Field(..., ge=1)
    operator_confirmed: bool = Field(
        default=False,
        description="Per Section 6, recommended prices must never become final without operator confirmation.",
    )
    pricing_result_id: str | None = None
