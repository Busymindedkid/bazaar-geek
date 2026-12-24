from fastapi import APIRouter, Depends, File, HTTPException, Query, UploadFile, status
from sqlalchemy import or_
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.core.deps import Permission, require_permission
from app.models.product import Product
from app.models.sale import SaleItem
from app.models.user import User
from app.schemas.excel import ExcelConfirmRequest, ExcelConfirmResponse, ExcelPreviewResponse
from app.schemas.product import ProductCreate, ProductOut, ProductUpdate, StockAdjustmentRequest
from app.services.excel_service import confirm_excel_import, preview_excel_import
from app.services.product_service import serialize_product

router = APIRouter(prefix="/products", tags=["Products & Excel Import"])


@router.get("", response_model=list[ProductOut])
def list_products(
    search: str | None = Query(default=None),
    brand: str | None = Query(default=None),
    stock_status: str | None = Query(default=None, description="in_stock | low_stock | out_of_stock"),
    db: Session = Depends(get_db),
    _: User = Depends(require_permission(Permission.VIEW)),
) -> list[ProductOut]:
    query = db.query(Product)
    if search and search.strip():
        like_pattern = f"%{search.strip()}%"
        query = query.filter(
            or_(
                Product.name.ilike(like_pattern),
                Product.persian_name.ilike(like_pattern),
                Product.brand.ilike(like_pattern),
                Product.model.ilike(like_pattern),
                Product.sku.ilike(like_pattern),
            )
        )
    if brand and brand.strip() and brand != "all":
        query = query.filter(Product.brand == brand.strip())

    items = [serialize_product(p) for p in query.order_by(Product.updated_at.desc()).all()]
    if stock_status and stock_status in ("in_stock", "low_stock", "out_of_stock"):
        items = [item for item in items if item.stock_status == stock_status]
    return items


@router.get("/{product_id}", response_model=ProductOut)
def get_product(
    product_id: str,
    db: Session = Depends(get_db),
    _: User = Depends(require_permission(Permission.VIEW)),
) -> ProductOut:
    product = db.query(Product).filter(Product.id == product_id).first()
    if not product:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="محصول یافت نشد.")
    return serialize_product(product)


@router.post("", response_model=ProductOut, status_code=status.HTTP_201_CREATED)
def create_product(
    payload: ProductCreate,
    db: Session = Depends(get_db),
    _: User = Depends(require_permission(Permission.CREATE)),
) -> ProductOut:
    sku = payload.sku.strip() if payload.sku and payload.sku.strip() else None
    if sku and db.query(Product).filter(Product.sku == sku).first():
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="کد کالا (SKU) تکراری است.",
        )

    product = Product(
        name=payload.name.strip(),
        persian_name=payload.persian_name.strip(),
        brand=payload.brand.strip() or "متفرقه",
        model=payload.model.strip(),
        category=payload.category.strip() or "لوازم جانبی",
        sku=sku,
        specifications=payload.specifications.strip(),
        purchase_price=payload.purchase_price,
        selling_price=payload.selling_price,
        stock=payload.stock,
        low_stock_threshold=payload.low_stock_threshold,
    )
    db.add(product)
    db.commit()
    db.refresh(product)
    return serialize_product(product)


@router.patch("/{product_id}", response_model=ProductOut)
def update_product(
    product_id: str,
    payload: ProductUpdate,
    db: Session = Depends(get_db),
    _: User = Depends(require_permission(Permission.CREATE)),
) -> ProductOut:
    product = db.query(Product).filter(Product.id == product_id).first()
    if not product:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="محصول یافت نشد.")

    updates = payload.model_dump(exclude_unset=True)
    if "sku" in updates and updates["sku"]:
        cleaned_sku = updates["sku"].strip()
        dup = db.query(Product).filter(Product.sku == cleaned_sku, Product.id != product_id).first()
        if dup:
            raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail="کد کالا (SKU) تکراری است.")
        updates["sku"] = cleaned_sku

    for field, value in updates.items():
        setattr(product, field, value.strip() if isinstance(value, str) else value)

    db.commit()
    db.refresh(product)
    return serialize_product(product)


@router.post("/{product_id}/stock", response_model=ProductOut)
def adjust_stock(
    product_id: str,
    payload: StockAdjustmentRequest,
    db: Session = Depends(get_db),
    _: User = Depends(require_permission(Permission.CREATE)),
) -> ProductOut:
    product = db.query(Product).filter(Product.id == product_id).first()
    if not product:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="محصول یافت نشد.")

    next_stock = product.stock + payload.delta
    if next_stock < 0:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="موجودی انبار نمی‌تواند منفی شود.",
        )
    product.stock = next_stock
    db.commit()
    db.refresh(product)
    return serialize_product(product)


@router.delete("/{product_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_product(
    product_id: str,
    db: Session = Depends(get_db),
    _: User = Depends(require_permission(Permission.DELETE)),
) -> None:
    product = db.query(Product).filter(Product.id == product_id).first()
    if not product:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="محصول یافت نشد.")

    has_sales = db.query(SaleItem).filter(SaleItem.product_id == product_id).first()
    if has_sales:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="این محصول دارای سابقه فروش است و برای حفظ تاریخچه مالی قابل حذف نیست.",
        )

    db.delete(product)
    db.commit()


@router.post("/import/preview", response_model=ExcelPreviewResponse)
async def import_excel_preview(
    file: UploadFile = File(...),
    db: Session = Depends(get_db),
    _: User = Depends(require_permission(Permission.CREATE)),
) -> ExcelPreviewResponse:
    if not file.filename or not file.filename.lower().endswith(".xlsx"):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="فقط فایل‌های Excel با فرمت .xlsx پشتیبانی می‌شوند.",
        )

    content = await file.read()
    if len(content) == 0:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="فایل آپلودشده خالی است.")
    if len(content) > 10 * 1024 * 1024:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="حجم فایل بیش از ۱۰ مگابایت است.")

    try:
        return preview_excel_import(content, file.filename, db)
    except Exception as exc:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"خطا در خواندن فایل Excel: {exc}",
        )


@router.post("/import/confirm", response_model=ExcelConfirmResponse)
def import_excel_confirm(
    payload: ExcelConfirmRequest,
    db: Session = Depends(get_db),
    _: User = Depends(require_permission(Permission.CREATE)),
) -> ExcelConfirmResponse:
    return confirm_excel_import(payload.rows, db)
