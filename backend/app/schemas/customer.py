from datetime import datetime
from pydantic import BaseModel, Field


class CustomerCreate(BaseModel):
    full_name: str = Field(..., min_length=2, max_length=150)
    phone: str = Field(..., min_length=8, max_length=32)
    note: str = Field(default="", max_length=1000)


class CustomerUpdate(BaseModel):
    full_name: str | None = Field(default=None, min_length=2, max_length=150)
    phone: str | None = Field(default=None, min_length=8, max_length=32)
    note: str | None = Field(default=None, max_length=1000)


class CustomerPurchaseItemOut(BaseModel):
    product_id: str
    product_name: str
    quantity: int
    selling_price_at_sale: int
    line_total: int
    line_profit: int


class CustomerSaleOut(BaseModel):
    id: str
    invoice_number: str
    sale_date: datetime
    total_amount: int
    total_profit: int
    note: str
    items: list[CustomerPurchaseItemOut]


class CustomerOut(BaseModel):
    id: str
    full_name: str
    phone: str
    note: str
    registration_date: datetime
    first_purchase_date: datetime | None
    last_purchase_date: datetime | None
    total_purchases: int
    total_purchase_amount: int
    total_profit_generated: int
    category: str  # "VIP" | "وفادار" | "عادی" | "جدید"


class CustomerDetailOut(CustomerOut):
    sales: list[CustomerSaleOut]
