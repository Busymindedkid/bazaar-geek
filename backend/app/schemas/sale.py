from datetime import datetime
from pydantic import BaseModel, Field


class SaleItemCreate(BaseModel):
    product_id: str
    quantity: int = Field(..., ge=1)
    unit_sale_price: int | None = Field(
        default=None,
        ge=1,
        description="Optional override price confirmed by seller; defaults to product.selling_price",
    )


class SaleCreate(BaseModel):
    customer_id: str
    items: list[SaleItemCreate] = Field(..., min_length=1)
    note: str = Field(default="", max_length=1000)


class SaleItemOut(BaseModel):
    id: str
    product_id: str
    product_name_snapshot: str
    quantity: int
    purchase_price_at_sale: int
    selling_price_at_sale: int
    line_total: int
    line_profit: int


class SaleOut(BaseModel):
    id: str
    invoice_number: str
    customer_id: str
    customer_name: str
    created_by_user_id: str | None
    total_amount: int
    total_profit: int
    note: str
    sale_date: datetime
    items: list[SaleItemOut]
