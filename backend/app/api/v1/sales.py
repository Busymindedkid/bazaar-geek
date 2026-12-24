from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy import or_
from sqlalchemy.orm import Session, selectinload

from app.core.database import get_db
from app.core.deps import Permission, require_permission
from app.models.customer import Customer
from app.models.sale import Sale
from app.models.user import User
from app.schemas.sale import SaleCreate, SaleOut
from app.services.sale_service import create_sale_atomic, serialize_sale

router = APIRouter(prefix="/sales", tags=["Sales"])


@router.get("", response_model=list[SaleOut])
def list_sales(
    search: str | None = Query(default=None),
    db: Session = Depends(get_db),
    _: User = Depends(require_permission(Permission.VIEW)),
) -> list[SaleOut]:
    query = db.query(Sale).options(selectinload(Sale.customer), selectinload(Sale.items))
    if search and search.strip():
        pattern = f"%{search.strip()}%"
        query = query.join(Customer).filter(
            or_(
                Sale.invoice_number.ilike(pattern),
                Customer.full_name.ilike(pattern),
            )
        )
    sales = query.order_by(Sale.sale_date.desc()).all()
    return [serialize_sale(s) for s in sales]


@router.get("/{sale_id}", response_model=SaleOut)
def get_sale(
    sale_id: str,
    db: Session = Depends(get_db),
    _: User = Depends(require_permission(Permission.VIEW)),
) -> SaleOut:
    sale = (
        db.query(Sale)
        .options(selectinload(Sale.customer), selectinload(Sale.items))
        .filter(Sale.id == sale_id)
        .first()
    )
    if not sale:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="فاکتور یافت نشد.")
    return serialize_sale(sale)


@router.post("", response_model=SaleOut, status_code=status.HTTP_201_CREATED)
def create_sale(
    payload: SaleCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_permission(Permission.CREATE)),
) -> SaleOut:
    sale = create_sale_atomic(payload, current_user, db)
    loaded = (
        db.query(Sale)
        .options(selectinload(Sale.customer), selectinload(Sale.items))
        .filter(Sale.id == sale.id)
        .first()
    )
    assert loaded is not None
    return serialize_sale(loaded)
