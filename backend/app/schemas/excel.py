from typing import Literal
from pydantic import BaseModel, Field


class ExcelImportRow(BaseModel):
    row_number: int
    product_name: str = ""
    persian_name: str = ""
    brand: str = "متفرقه"
    model: str = ""
    category: str = "لوازم جانبی"
    sku: str | None = None
    specifications: str = ""
    purchase_price: int | None = None
    selling_price: int | None = None
    stock_quantity: int | None = None
    status: Literal["valid", "duplicate", "invalid"]
    errors: list[str] = Field(default_factory=list)


class ExcelPreviewResponse(BaseModel):
    filename: str
    detected_columns: list[str]
    total_rows: int
    valid_count: int
    duplicate_count: int
    invalid_count: int
    rows: list[ExcelImportRow]


class ExcelConfirmRequest(BaseModel):
    rows: list[ExcelImportRow]


class ExcelConfirmResponse(BaseModel):
    inserted_count: int
    skipped_duplicate_count: int
    failed_count: int
    errors: list[str] = Field(default_factory=list)
