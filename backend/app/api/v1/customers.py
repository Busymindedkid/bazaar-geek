from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy import or_
from sqlalchemy.orm import Session, selectinload

from app.core.config import get_settings
from app.core.database import get_db
from app.core.deps import Permission, require_permission
from app.models.customer import Customer
from app.models.sale import Sale
from app.models.user import User
from app.schemas.customer import CustomerCreate, CustomerDetailOut, CustomerOut, CustomerUpdate
from app.services.customer_service import serialize_customer, serialize_customer_detail

router = APIRouter(prefix="/customers", tags=["Customers (CRM)"])


@router.get("", response_model=list[CustomerOut])
def list_customers(
    search: str | None = Query(default=None),
    category: str | None = Query(default=None),
    db: Session = Depends(get_db),
    _: User = Depends(require_permission(Permission.VIEW)),
) -> list[CustomerOut]:
    settings = get_settings()
    query = db.query(Customer).options(selectinload(Customer.sales))
    if search and search.strip():
        pattern = f"%{search.strip()}%"
        query = query.filter(
            or_(Customer.full_name.ilike(pattern), Customer.phone.ilike(pattern))
        )

    results = [serialize_customer(c, c.sales, settings) for c in query.order_by(Customer.created_at.desc()).all()]
    if category and category != "all":
        results = [c for c in results if c.category == category]
    return results


@router.get("/{customer_id}", response_model=CustomerDetailOut)
def get_customer_detail(
    customer_id: str,
    db: Session = Depends(get_db),
    _: User = Depends(require_permission(Permission.VIEW)),
) -> CustomerDetailOut:
    settings = get_settings()
    customer = (
        db.query(Customer)
        .options(selectinload(Customer.sales).selectinload(Sale.items))
        .filter(Customer.id == customer_id)
        .first()
    )
    if not customer:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="مشتری یافت نشد.")
    return serialize_customer_detail(customer, customer.sales, settings)


@router.post("", response_model=CustomerOut, status_code=status.HTTP_201_CREATED)
def create_customer(
    payload: CustomerCreate,
    db: Session = Depends(get_db),
    _: User = Depends(require_permission(Permission.CREATE)),
) -> CustomerOut:
    phone = payload.phone.strip()
    if db.query(Customer).filter(Customer.phone == phone).first():
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="مشتری با این شماره تماس قبلاً ثبت شده است.",
        )

    customer = Customer(full_name=payload.full_name.strip(), phone=phone, note=payload.note.strip())
    db.add(customer)
    db.commit()
    db.refresh(customer)
    return serialize_customer(customer, [], get_settings())


@router.patch("/{customer_id}", response_model=CustomerOut)
def update_customer(
    customer_id: str,
    payload: CustomerUpdate,
    db: Session = Depends(get_db),
    _: User = Depends(require_permission(Permission.CREATE)),
) -> CustomerOut:
    customer = (
        db.query(Customer)
        .options(selectinload(Customer.sales))
        .filter(Customer.id == customer_id)
        .first()
    )
    if not customer:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="مشتری یافت نشد.")

    updates = payload.model_dump(exclude_unset=True)
    if "phone" in updates and updates["phone"]:
        cleaned_phone = updates["phone"].strip()
        dup = db.query(Customer).filter(Customer.phone == cleaned_phone, Customer.id != customer_id).first()
        if dup:
            raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail="این شماره تماس متعلق به مشتری دیگری است.")
        updates["phone"] = cleaned_phone

    for key, value in updates.items():
        setattr(customer, key, value.strip() if isinstance(value, str) else value)

    db.commit()
    db.refresh(customer)
    return serialize_customer(customer, customer.sales, get_settings())
