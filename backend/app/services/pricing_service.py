from statistics import median
from sqlalchemy.orm import Session

from app.models.pricing import PricingRule
from app.models.product import Product


DEFAULT_RULE_NAME = "default"


def get_or_create_active_rule(db: Session) -> PricingRule:
    rule = db.query(PricingRule).filter(PricingRule.name == DEFAULT_RULE_NAME).first()
    if rule:
        return rule

    # Per Section 6 of BACKEND_REQUIREMENTS.md:
    # Default mode MUST be 'manual' so no unapproved formula auto-prices products.
    rule = PricingRule(
        name=DEFAULT_RULE_NAME,
        mode="manual",
        is_active=True,
        fixed_markup_percent=20.0,
        market_strategy="average",
        market_adjustment_percent=0.0,
        combined_markup_weight=50.0,
        min_margin_percent=10.0,
        rounding_step=10000,
    )
    db.add(rule)
    db.commit()
    db.refresh(rule)
    return rule


def _round_price(value: float, step: int) -> int:
    if not step or step <= 0:
        return int(round(value))
    return int(round(value / step) * step)


def calculate_recommended_price(
    *,
    product: Product,
    rule: PricingRule,
    torob_prices: list[int],
    digikala_price: int | None,
) -> tuple[int | None, str, str]:
    """
    Extensible Pricing Engine (Section 6).
    Returns: (recommended_price | None, formula_used, notes)
    In 'manual' mode, returns None so the operator enters/confirms the price manually.
    """
    if rule.mode == "manual":
        return (
            None,
            "manual",
            "فرمول خودکار غیرفعال است؛ قیمت پیشنهادی باید توسط اپراتور به‌صورت دستی تعیین و تأیید شود.",
        )

    cost = max(0, product.purchase_price)
    markup_target = cost * (1 + rule.fixed_markup_percent / 100.0)

    market_pool = list(torob_prices)
    if digikala_price and digikala_price > 0:
        market_pool.append(digikala_price)

    market_anchor: float | None = None
    if market_pool:
        if rule.market_strategy == "min":
            market_anchor = float(min(market_pool))
        elif rule.market_strategy == "median":
            market_anchor = float(median(market_pool))
        else:
            market_anchor = sum(market_pool) / len(market_pool)

    market_target = (
        market_anchor * (1 + rule.market_adjustment_percent / 100.0)
        if market_anchor is not None
        else markup_target
    )

    if rule.mode == "fixed_markup":
        raw = markup_target
        notes = f"سود ثابت {rule.fixed_markup_percent}٪ روی قیمت خرید"
    elif rule.mode == "market_based":
        raw = market_target
        notes = (
            f"مبتنی بر {rule.market_strategy} بازار با تعدیل {rule.market_adjustment_percent}٪"
            if market_anchor is not None
            else "داده معتبری از بازار یافت نشد؛ محاسبه بر اساس سود ثابت انجام شد."
        )
    else:  # combined
        weight = min(100.0, max(0.0, rule.combined_markup_weight)) / 100.0
        if market_anchor is not None:
            raw = markup_target * weight + market_target * (1.0 - weight)
            notes = f"ترکیبی: {int(weight * 100)}٪ سود ثابت + {int((1 - weight) * 100)}٪ بازار"
        else:
            raw = markup_target
            notes = "داده معتبری از بازار یافت نشد؛ محاسبه بر اساس سود ثابت انجام شد."

    min_guardrail = cost * (1 + max(0.0, rule.min_margin_percent) / 100.0)
    if raw < min_guardrail:
        raw = min_guardrail
        notes += f" (حداقل حاشیه سود {rule.min_margin_percent}٪ اعمال شد)"

    recommended = _round_price(raw, rule.rounding_step)
    return recommended, rule.mode, notes
