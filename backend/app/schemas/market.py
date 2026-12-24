from datetime import datetime
from typing import Literal
from pydantic import BaseModel

SourceStatus = Literal["ok", "not_found", "unavailable", "source_error"]


class MarketListingOut(BaseModel):
    source: str
    source_label: str
    source_url: str
    matched_title: str
    price_toman: int
    in_stock: bool
    match_score: float
    is_demo: bool
    fetched_at: datetime


class MarketLookupResponse(BaseModel):
    product_id: str
    product_name: str
    brand: str
    model: str
    purchase_price: int

    # Exact required fields from Section 5.3 of BACKEND_REQUIREMENTS.md
    digikala_status: SourceStatus
    digikala_display: str
    digikala_price: int | None

    torob_status: SourceStatus
    torob_display: str
    torob_lowest_price: int | None
    torob_highest_price: int | None
    torob_average_price: int | None

    # Kept nullable/manual when pricing mode is manual (Section 6)
    recommended_price: int | None
    formula_used: str
    pricing_notes: str
    is_demo: bool
    from_cache: bool
    ai_provider: str
    pricing_result_id: str
    sources: list[MarketListingOut]
    checked_at: datetime
