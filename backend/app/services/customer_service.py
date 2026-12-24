from datetime import datetime, timezone

from app.core.config import Settings
from app.models.customer import Customer
from app.models.sale import Sale
from app.schemas.customer import (
    CustomerDetailOut,
    CustomerOut,
    CustomerPurchaseItemOut,
    CustomerSaleOut,
)


def classify_customer(
    *,
    registration_date: datetime,
    total_purchases: int,
    total_profit: int,
    settings: Settings,
) -> str:
    """
    Configurable CRM classification based on the 3 criteria in Section 7:
    1. Tenure (duration as customer)
    2. Number of purchases
    3. Total profit generated
    """
    now = datetime.now(timezone.utc)
    reg = registration_date if registration_date.tzinfo else registration_date.replace(tzinfo=timezone.utc)
    days_as_customer = max(0, (now - reg).days)

    if total_profit >= settings.crm_vip_min_profit:
        return "VIP"
    if total_purchases >= settings.crm_loyal_min_purchases:
        return "وفادار"
    if days_as_customer <= settings.crm_new_max_days and total_purchases <= 1:
        return "جدید"
    return "عادی"


def _compute_metrics(customer: Customer, sales: list[Sale], settings: Settings) -> dict[str, object]:
    ordered = sorted(sales, key=lambda s: s.sale_date, reverse=True)
    total_purchases = len(ordered)
    total_amount = sum(s.total_amount for s in ordered)
    total_profit = sum(s.total_profit for s in ordered)
    last_purchase_date = ordered[0].sale_date if ordered else None
    first_purchase_date = ordered[-1].sale_date if ordered else None
    category = classify_customer(
        registration_date=customer.created_at,
        total_purchases=total_purchases,
        total_profit=total_profit,
        settings=settings,
    )
    return {
        "ordered": ordered,
        "total_purchases": total_purchases,
        "total_amount": total_amount,
        "total_profit": total_profit,
        "first_purchase_date": first_purchase_date,
        "last_purchase_date": last_purchase_date,
        "category": category,
    }


def serialize_customer(customer: Customer, sales: list[Sale], settings: Settings) -> CustomerOut:
    m = _compute_metrics(customer, sales, settings)
    return CustomerOut(
        id=customer.id,
        full_name=customer.full_name,
        phone=customer.phone,
        note=customer.note,
        registration_date=customer.created_at,
        first_purchase_date=m["first_purchase_date"],  # type: ignore[arg-type]
        last_purchase_date=m["last_purchase_date"],  # type: ignore[arg-type]
        total_purchases=m["total_purchases"],  # type: ignore[arg-type]
        total_purchase_amount=m["total_amount"],  # type: ignore[arg-type]
        total_profit_generated=m["total_profit"],  # type: ignore[arg-type]
        category=m["category"],  # type: ignore[arg-type]
    )


def serialize_customer_detail(customer: Customer, sales: list[Sale], settings: Settings) -> CustomerDetailOut:
    m = _compute_metrics(customer, sales, settings)
    ordered: list[Sale] = m["ordered"]  # type: ignore[assignment]
    sale_outs = [
        CustomerSaleOut(
            id=sale.id,
            invoice_number=sale.invoice_number,
            sale_date=sale.sale_date,
            total_amount=sale.total_amount,
            total_profit=sale.total_profit,
            note=sale.note,
            items=[
                CustomerPurchaseItemOut(
                    product_id=item.product_id,
                    product_name=item.product_name_snapshot,
                    quantity=item.quantity,
                    selling_price_at_sale=item.selling_price_at_sale,
                    line_total=item.line_total,
                    line_profit=item.line_profit,
                )
                for item in sale.items
            ],
        )
        for sale in ordered
    ]
    return CustomerDetailOut(
        id=customer.id,
        full_name=customer.full_name,
        phone=customer.phone,
        note=customer.note,
        registration_date=customer.created_at,
        first_purchase_date=m["first_purchase_date"],  # type: ignore[arg-type]
        last_purchase_date=m["last_purchase_date"],  # type: ignore[arg-type]
        total_purchases=m["total_purchases"],  # type: ignore[arg-type]
        total_purchase_amount=m["total_amount"],  # type: ignore[arg-type]
        total_profit_generated=m["total_profit"],  # type: ignore[arg-type]
        category=m["category"],  # type: ignore[arg-type]
        sales=sale_outs,
    )
