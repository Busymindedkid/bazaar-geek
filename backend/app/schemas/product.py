from datetime import datetime
from pydantic import BaseModel, Field


class ProductCreate(BaseModel):
    name: str = Field(..., min_length=1, max_length=200)
    persian_name: str = Field(..., min_length=1, max_length=220)
    brand: str = Field(default="متفرقه", max_length=100)
    model: str = Field(default="", max_length=120)
    category: str = Field(default="لوازم جانبی", max_length=120)
    sku: str | None = Field(default=None, max_length=80)
    specifications: str = Field(default="", max_length=4000)
    purchase_price: int = Field(..., ge=0)
    selling_price: int = Field(..., ge=0)
    stock: int = Field(default=0, ge=0)
    low_stock_threshold: int = Field(default=3, ge=1)


class ProductUpdate(BaseModel):
    name: str | None = Field(default=None, min_length=1, max_length=200)
    persian_name: str | None = Field(default=None, min_length=1, max_length=220)
    brand: str | None = Field(default=None, max_length=100)
    model: str | None = Field(default=None, max_length=120)
    category: str | None = Field(default=None, max_length=120)
    sku: str | None = Field(default=None, max_length=80)
    specifications: str | None = Field(default=None, max_length=4000)
    purchase_price: int | None = Field(default=None, ge=0)
    selling_price: int | None = Field(default=None, ge=0)
    stock: int | None = Field(default=None, ge=0)
    low_stock_threshold: int | None = Field(default=None, ge=1)


class StockAdjustmentRequest(BaseModel):
    delta: int = Field(..., description="Positive to add stock, negative to subtract")


class ProductOut(BaseModel):
    id: str
    name: str
    persian_name: str
    brand: str
    model: str
    category: str
    sku: str | None
    specifications: str
    purchase_price: int
    selling_price: int
    stock: int
    low_stock_threshold: int
    unit_profit: int
    stock_status: str  # "in_stock" | "low_stock" | "out_of_stock"
    created_at: datetime
    updated_at: datetime
