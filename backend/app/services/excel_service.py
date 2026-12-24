import io
import re
from openpyxl import load_workbook
from sqlalchemy.orm import Session

from app.models.product import Product
from app.schemas.excel import (
    ExcelConfirmResponse,
    ExcelImportRow,
    ExcelPreviewResponse,
)

# Flexible Persian/English header mapping (Section 4)
_HEADER_ALIASES: dict[str, set[str]] = {
    "product_name": {"product name", "product_name", "name", "english name", "نام انگلیسی", "نام محصول", "نام فنی"},
    "persian_name": {"persian name", "persian_name", "fa name", "نام فارسی", "عنوان فارسی"},
    "brand": {"brand", "برند"},
    "model": {"model", "مدل"},
    "category": {"category", "دسته", "دسته‌بندی", "دسته بندی"},
    "sku": {"sku", "code", "کد کالا", "کد محصول"},
    "specifications": {"specifications", "specs", "مشخصات", "مشخصات فنی"},
    "purchase_price": {"purchase price", "purchase_price", "buy price", "cost", "قیمت خرید"},
    "selling_price": {"selling price", "selling_price", "sale price", "price", "قیمت فروش"},
    "stock_quantity": {"stock quantity", "stock_quantity", "stock", "qty", "quantity", "موجودی", "تعداد", "تعداد موجودی"},
}


def _normalize_header(raw: object) -> str:
    text = str(raw or "").strip().lower()
    text = text.replace("\u200c", " ")
    return re.sub(r"\s+", " ", text)


def _normalize_digits(value: object) -> str:
    s = str(value or "").strip()
    persian = "۰۱۲۳۴۵۶۷۸۹"
    arabic = "٠١٢٣٤٥٦٧٨٩"
    for i, ch in enumerate(persian):
        s = s.replace(ch, str(i))
    for i, ch in enumerate(arabic):
        s = s.replace(ch, str(i))
    return s.replace(",", "").replace("٬", "").replace("،", "").strip()


def _parse_int(value: object) -> int | None:
    if value is None or str(value).strip() == "":
        return None
    cleaned = _normalize_digits(value)
    try:
        return int(round(float(cleaned)))
    except ValueError:
        return None


def _match_column(header_text: str) -> str | None:
    norm = _normalize_header(header_text)
    for field, aliases in _HEADER_ALIASES.items():
        if norm in aliases:
            return field
    return None


def preview_excel_import(file_bytes: bytes, filename: str, db: Session) -> ExcelPreviewResponse:
    workbook = load_workbook(filename=io.BytesIO(file_bytes), read_only=True, data_only=True)
    sheet = workbook.active
    rows_iter = sheet.iter_rows(values_only=True)

    try:
        header_row = next(rows_iter)
    except StopIteration:
        workbook.close()
        return ExcelPreviewResponse(
            filename=filename,
            detected_columns=[],
            total_rows=0,
            valid_count=0,
            duplicate_count=0,
            invalid_count=0,
            rows=[],
        )

    col_map: dict[int, str] = {}
    detected_columns: list[str] = []
    for idx, raw_header in enumerate(header_row):
        header_label = str(raw_header or "").strip()
        if header_label:
            detected_columns.append(header_label)
        matched = _match_column(header_label)
        if matched and matched not in col_map.values():
            col_map[idx] = matched

    # Load existing identifiers once to flag duplicates efficiently without overwriting
    existing_products = db.query(Product.sku, Product.name, Product.brand, Product.model).all()
    existing_skus = {p.sku.strip().lower() for p in existing_products if p.sku}
    existing_keys = {
        (p.name.strip().lower(), p.brand.strip().lower(), p.model.strip().lower())
        for p in existing_products
    }

    seen_skus: set[str] = set()
    seen_keys: set[tuple[str, str, str]] = set()
    preview_rows: list[ExcelImportRow] = []

    for row_idx, raw_row in enumerate(rows_iter, start=2):
        if raw_row is None or all(cell is None or str(cell).strip() == "" for cell in raw_row):
            continue

        extracted: dict[str, object] = {}
        for col_idx, field_name in col_map.items():
            if col_idx < len(raw_row):
                extracted[field_name] = raw_row[col_idx]

        product_name = str(extracted.get("product_name") or "").strip()
        persian_name = str(extracted.get("persian_name") or "").strip()
        # Allow single "نام محصول" column to populate both cleanly if only one is supplied
        if not product_name and persian_name:
            product_name = persian_name
        if not persian_name and product_name:
            persian_name = product_name

        brand = str(extracted.get("brand") or "").strip() or "متفرقه"
        model = str(extracted.get("model") or "").strip()
        category = str(extracted.get("category") or "").strip() or "لوازم جانبی"
        sku_raw = str(extracted.get("sku") or "").strip()
        sku = sku_raw or None
        specifications = str(extracted.get("specifications") or "").strip()

        purchase_price = _parse_int(extracted.get("purchase_price"))
        selling_price = _parse_int(extracted.get("selling_price"))
        stock_quantity = _parse_int(extracted.get("stock_quantity"))

        errors: list[str] = []
        if not product_name:
            errors.append("نام محصول خالی است.")
        if purchase_price is None or purchase_price < 0:
            errors.append("قیمت خرید نامعتبر یا خالی است.")
        if selling_price is not None and selling_price < 0:
            errors.append("قیمت فروش نمی‌تواند منفی باشد.")
        if stock_quantity is None or stock_quantity < 0:
            errors.append("تعداد موجودی نامعتبر یا منفی است.")

        status = "valid"
        if errors:
            status = "invalid"
        else:
            key = (product_name.lower(), brand.lower(), model.lower())
            sku_norm = sku.lower() if sku else None
            if (sku_norm and (sku_norm in existing_skus or sku_norm in seen_skus)) or (
                key in existing_keys or key in seen_keys
            ):
                status = "duplicate"
                errors.append("این محصول در دیتابیس یا در ردیف‌های قبلی فایل تکراری است.")
            else:
                if sku_norm:
                    seen_skus.add(sku_norm)
                seen_keys.add(key)

        preview_rows.append(
            ExcelImportRow(
                row_number=row_idx,
                product_name=product_name,
                persian_name=persian_name,
                brand=brand,
                model=model,
                category=category,
                sku=sku,
                specifications=specifications,
                purchase_price=purchase_price,
                selling_price=selling_price,
                stock_quantity=stock_quantity,
                status=status,  # type: ignore[arg-type]
                errors=errors,
            )
        )

    workbook.close()

    valid_count = sum(1 for r in preview_rows if r.status == "valid")
    duplicate_count = sum(1 for r in preview_rows if r.status == "duplicate")
    invalid_count = sum(1 for r in preview_rows if r.status == "invalid")

    return ExcelPreviewResponse(
        filename=filename,
        detected_columns=detected_columns,
        total_rows=len(preview_rows),
        valid_count=valid_count,
        duplicate_count=duplicate_count,
        invalid_count=invalid_count,
        rows=preview_rows,
    )


def confirm_excel_import(rows: list[ExcelImportRow], db: Session) -> ExcelConfirmResponse:
    existing_products = db.query(Product.sku, Product.name, Product.brand, Product.model).all()
    existing_skus = {p.sku.strip().lower() for p in existing_products if p.sku}
    existing_keys = {
        (p.name.strip().lower(), p.brand.strip().lower(), p.model.strip().lower())
        for p in existing_products
    }

    inserted_count = 0
    skipped_duplicate_count = 0
    failed_count = 0
    errors: list[str] = []

    for row in rows:
        if row.status == "duplicate":
            skipped_duplicate_count += 1
            continue
        if row.status == "invalid":
            failed_count += 1
            errors.append(f"ردیف {row.row_number}: " + " | ".join(row.errors))
            continue

        if not row.product_name.strip() or row.purchase_price is None or row.purchase_price < 0 or row.stock_quantity is None or row.stock_quantity < 0:
            failed_count += 1
            errors.append(f"ردیف {row.row_number}: اطلاعات ضروری نامعتبر است.")
            continue

        sku_val = row.sku.strip() if row.sku and row.sku.strip() else None
        key = (row.product_name.strip().lower(), row.brand.strip().lower(), row.model.strip().lower())
        if (sku_val and sku_val.lower() in existing_skus) or key in existing_keys:
            skipped_duplicate_count += 1
            continue

        selling_price = row.selling_price if (row.selling_price is not None and row.selling_price >= 0) else 0
        product = Product(
            name=row.product_name.strip(),
            persian_name=(row.persian_name or row.product_name).strip(),
            brand=row.brand.strip() or "متفرقه",
            model=row.model.strip(),
            category=row.category.strip() or "لوازم جانبی",
            sku=sku_val,
            specifications=row.specifications.strip(),
            purchase_price=row.purchase_price,
            selling_price=selling_price,
            stock=row.stock_quantity,
            low_stock_threshold=3,
        )
        db.add(product)
        if sku_val:
            existing_skus.add(sku_val.lower())
        existing_keys.add(key)
        inserted_count += 1

    db.commit()

    return ExcelConfirmResponse(
        inserted_count=inserted_count,
        skipped_duplicate_count=skipped_duplicate_count,
        failed_count=failed_count,
        errors=errors,
    )
