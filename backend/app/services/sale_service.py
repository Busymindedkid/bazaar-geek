from datetime import datetime, timezone

from fastapi import HTTPException, status
from sqlalchemy import func
from sqlalchemy.orm import Session

from app.models.customer import Customer
from app.models.product import Product
from app.models.sale import Sale, SaleItem
from app.models.user import User
from app.schemas.sale import SaleCreate, SaleItemOut, SaleOut


def _generate_invoice_number(db: Session) -> str:
    year = datetime.now(timezone.utc).year
    count = db.query(func.count(Sale.id)).scalar() or 0
    return f"BG-{year}-{1001 + count}"


def create_sale_atomic(payload: SaleCreate, actor: User, db: Session) -> Sale:
    """
    Atomic sales transaction (Sections 8, 9, 11):
    - Verifies customer exists.
    - Combines duplicate product lines for accurate stock checking.
    - Prevents selling more than available stock.
    - Snapshots purchase & selling prices at sale time so future edits never mutate history.
    - Computes all totals and profits strictly on the backend.
    - Decrements stock and saves invoice in ONE transaction (rolls back on any error).
    """
    customer = db.query(Customer).filter(Customer.id == payload.customer_id).first()
    if not customer:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="مشتری انتخاب‌شده یافت نشد.",
        )

    # Verify stock sums even if the same product appears in multiple lines
    requested_qty_by_product: dict[str, int] = {}
    for item_in in payload.items:
        requested_qty_by_product[item_in.product_id] = (
            requested_qty_by_product.get(item_in.product_id, 0) + item_in.quantity
        )

    products = (
        db.query(Product)
        .filter(Product.id.in_(list(requested_qty_by_product.keys())))
        .all()
    )
    products_by_id = {p.id: p for p in products}

    for product_id, total_qty in requested_qty_by_product.items():
        product = products_by_id.get(product_id)
        if not product:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail=f"محصول با شناسه {product_id} یافت نشد.",
            )
        if product.stock < total_qty:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail=f"موجودی «{product.persian_name}» کافی نیست (موجودی فعلی: {product.stock}، درخواستی: {total_qty}).",
            )

    try:
        sale_items: list[SaleItem] = []
        total_amount = 0
        total_profit = 0

        for item_in in payload.items:
            product = products_by_id[item_in.product_id]
            unit_sale_price = item_in.unit_sale_price if item_in.unit_sale_price is not None else product.selling_price
            if unit_sale_price <= 0:
                raise HTTPException(
                    status_code=status.HTTP_400_BAD_REQUEST,
                    detail=f"قیمت فروش «{product.persian_name}» باید بیشتر از صفر باشد.",
                )

            line_total = unit_sale_price * item_in.quantity
            line_profit = (unit_sale_price - product.purchase_price) * item_in.quantity

            sale_items.append(
                SaleItem(
                    product_id=product.id,
                    product_name_snapshot=f"{product.persian_name} ({product.name})",
                    quantity=item_in.quantity,
                    purchase_price_at_sale=product.purchase_price,
                    selling_price_at_sale=unit_sale_price,
                    line_total=line_total,
                    line_profit=line_profit,
                )
            )
            total_amount += line_total
            total_profit += line_profit
            product.stock -= item_in.quantity

        sale = Sale(
            invoice_number=_generate_invoice_number(db),
            customer_id=customer.id,
            created_by_user_id=actor.id,
            total_amount=total_amount,
            total_profit=total_profit,
            note=payload.note.strip(),
            items=sale_items,
        )
        db.add(sale)
        db.commit()
        db.refresh(sale)
        return sale
    except HTTPException:
        db.rollback()
        raise
    except Exception:
        db.rollback()
        raise


def serialize_sale(sale: Sale) -> SaleOut:
    return SaleOut(
        id=sale.id,
        invoice_number=sale.invoice_number,
        customer_id=sale.customer_id,
        customer_name=sale.customer.full_name if sale.customer else "",
        created_by_user_id=sale.created_by_user_id,
        total_amount=sale.total_amount,
        total_profit=sale.total_profit,
        note=sale.note,
        sale_date=sale.sale_date,
        items=[
            SaleItemOut(
                id=item.id,
                product_id=item.product_id,
                product_name_snapshot=item.product_name_snapshot,
                quantity=item.quantity,
                purchase_price_at_sale=item.purchase_price_at_sale,
                selling_price_at_sale=item.selling_price_at_sale,
                line_total=item.line_total,
                line_profit=item.line_profit,
            )
            for item in sale.items
        ],
    )
