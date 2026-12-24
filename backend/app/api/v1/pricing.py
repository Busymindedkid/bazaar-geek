from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy.orm import Session

from app.core.config import get_settings
from app.core.database import get_db
from app.core.deps import Permission, require_permission
from app.models.pricing import PricingResult
from app.models.product import Product
from app.models.user import User
from app.schemas.market import MarketLookupResponse
from app.schemas.pricing import ApplyPriceRequest, PricingRuleOut, PricingRuleUpdate
from app.schemas.product import ProductOut
from app.services.market_service import lookup_market_prices
from app.services.pricing_service import get_or_create_active_rule
from app.services.product_service import serialize_product
from app.services.settings_service import build_effective_settings, get_or_create_system_setting

router = APIRouter(prefix="/pricing", tags=["Pricing Engine & Market Research"])


@router.get("/rules", response_model=PricingRuleOut)
def get_pricing_rules(
    db: Session = Depends(get_db),
    _: User = Depends(require_permission(Permission.VIEW)),
) -> PricingRuleOut:
    rule = get_or_create_active_rule(db)
    return PricingRuleOut(
        id=rule.id,
        name=rule.name,
        mode=rule.mode,  # type: ignore[arg-type]
        is_active=rule.is_active,
        fixed_markup_percent=rule.fixed_markup_percent,
        market_strategy=rule.market_strategy,  # type: ignore[arg-type]
        market_adjustment_percent=rule.market_adjustment_percent,
        combined_markup_weight=rule.combined_markup_weight,
        min_margin_percent=rule.min_margin_percent,
        rounding_step=rule.rounding_step,
        updated_at=rule.updated_at,
    )


@router.put("/rules", response_model=PricingRuleOut)
def update_pricing_rules(
    payload: PricingRuleUpdate,
    db: Session = Depends(get_db),
    _: User = Depends(require_permission(Permission.ADMIN)),
) -> PricingRuleOut:
    rule = get_or_create_active_rule(db)
    rule.mode = payload.mode
    rule.fixed_markup_percent = payload.fixed_markup_percent
    rule.market_strategy = payload.market_strategy
    rule.market_adjustment_percent = payload.market_adjustment_percent
    rule.combined_markup_weight = payload.combined_markup_weight
    rule.min_margin_percent = payload.min_margin_percent
    rule.rounding_step = payload.rounding_step
    db.commit()
    db.refresh(rule)
    return PricingRuleOut(
        id=rule.id,
        name=rule.name,
        mode=rule.mode,  # type: ignore[arg-type]
        is_active=rule.is_active,
        fixed_markup_percent=rule.fixed_markup_percent,
        market_strategy=rule.market_strategy,  # type: ignore[arg-type]
        market_adjustment_percent=rule.market_adjustment_percent,
        combined_markup_weight=rule.combined_markup_weight,
        min_margin_percent=rule.min_margin_percent,
        rounding_step=rule.rounding_step,
        updated_at=rule.updated_at,
    )


@router.post("/lookup/{product_id}", response_model=MarketLookupResponse)
def market_lookup(
    product_id: str,
    force_refresh: bool = Query(default=False),
    db: Session = Depends(get_db),
    _: User = Depends(require_permission(Permission.VIEW)),
) -> MarketLookupResponse:
    product = db.query(Product).filter(Product.id == product_id).first()
    if not product:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="محصول یافت نشد.")
    base_settings = get_settings()
    sys_setting = get_or_create_system_setting(db, base_settings)
    effective_settings = build_effective_settings(base_settings, sys_setting)
    return lookup_market_prices(
        product=product,
        db=db,
        settings=effective_settings,
        force_refresh=force_refresh,
    )


@router.post("/apply", response_model=ProductOut)
def apply_selling_price(
    payload: ApplyPriceRequest,
    db: Session = Depends(get_db),
    _: User = Depends(require_permission(Permission.CREATE)),
) -> ProductOut:
    # Enforce Section 6: operator must explicitly confirm before applying selling price.
    if not payload.operator_confirmed:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="تأیید اپراتور (operator_confirmed=true) برای تغییر قیمت قطعی فروش الزامی است.",
        )

    product = db.query(Product).filter(Product.id == payload.product_id).first()
    if not product:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="محصول یافت نشد.")

    product.selling_price = payload.selling_price
    if payload.pricing_result_id:
        result = db.query(PricingResult).filter(PricingResult.id == payload.pricing_result_id).first()
        if result and result.product_id == product.id:
            result.recommended_price = payload.selling_price
            result.applied_to_product = True

    db.commit()
    db.refresh(product)
    return serialize_product(product)
