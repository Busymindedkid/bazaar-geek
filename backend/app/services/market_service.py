from datetime import datetime, timedelta, timezone

from sqlalchemy.orm import Session

from app.agent.orchestrator import PricingAIAgent
from app.connectors.base import BaseMarketConnector, ConnectorResult, RateLimiter, RawMarketListing
from app.connectors.digikala import DigikalaConnector
from app.connectors.mock import MockMarketConnector
from app.connectors.torob import TorobConnector
from app.core.config import Settings
from app.models.pricing import MarketPriceReference, PricingResult
from app.models.product import Product
from app.schemas.market import MarketListingOut, MarketLookupResponse
from app.services.pricing_service import calculate_recommended_price, get_or_create_active_rule

_shared_rate_limiter = RateLimiter(min_interval_seconds=1.5)


def _build_connectors(settings: Settings) -> tuple[BaseMarketConnector, BaseMarketConnector]:
    if settings.market_data_mode.strip().lower() == "live":
        limiter = RateLimiter(min_interval_seconds=settings.market_min_request_interval_seconds)
        return (
            DigikalaConnector(rate_limiter=limiter, timeout_seconds=settings.market_request_timeout_seconds),
            TorobConnector(rate_limiter=limiter, timeout_seconds=settings.market_request_timeout_seconds),
        )
    return MockMarketConnector("digikala"), MockMarketConnector("torob")


def _status_display(status: str) -> str:
    return {
        "ok": "موجود",
        "not_found": "یافت نشد",
        "unavailable": "موقتاً در دسترس نیست",
        "source_error": "خطای منبع داده",
    }.get(status, "نامشخص")


def _deduplicate_listings(listings: list[tuple[RawMarketListing, float]]) -> list[tuple[RawMarketListing, float]]:
    seen: set[tuple[str, str, int]] = set()
    unique: list[tuple[RawMarketListing, float]] = []
    for listing, score in listings:
        key = (listing.source, listing.source_label.strip().lower(), listing.price_toman)
        if key in seen:
            continue
        seen.add(key)
        unique.append((listing, score))
    return unique


def lookup_market_prices(
    *,
    product: Product,
    db: Session,
    settings: Settings,
    force_refresh: bool = False,
) -> MarketLookupResponse:
    """
    Coordinates market connectors, caching, AI/rule matching, validation,
    and saves a PricingResult audit entry (Sections 5 & 6).
    """
    rule = get_or_create_active_rule(db)
    now = datetime.now(timezone.utc)
    ttl_cutoff = now - timedelta(minutes=max(1, settings.market_cache_ttl_minutes))

    # Return cached snapshot if fresh and not force-refreshed
    if not force_refresh:
        cached_result = (
            db.query(PricingResult)
            .filter(PricingResult.product_id == product.id, PricingResult.created_at >= ttl_cutoff)
            .order_by(PricingResult.created_at.desc())
            .first()
        )
        if cached_result:
            cached_refs = (
                db.query(MarketPriceReference)
                .filter(MarketPriceReference.product_id == product.id, MarketPriceReference.fetched_at >= ttl_cutoff)
                .order_by(MarketPriceReference.price_toman.asc())
                .all()
            )
            return MarketLookupResponse(
                product_id=product.id,
                product_name=product.persian_name,
                brand=product.brand,
                model=product.model,
                purchase_price=product.purchase_price,
                digikala_status=cached_result.digikala_status,  # type: ignore[arg-type]
                digikala_display=_status_display(cached_result.digikala_status),
                digikala_price=cached_result.digikala_price,
                torob_status=cached_result.torob_status,  # type: ignore[arg-type]
                torob_display=_status_display(cached_result.torob_status),
                torob_lowest_price=cached_result.torob_lowest_price,
                torob_highest_price=cached_result.torob_highest_price,
                torob_average_price=cached_result.torob_average_price,
                recommended_price=cached_result.recommended_price,
                formula_used=cached_result.formula_used,
                pricing_notes=cached_result.notes,
                is_demo=cached_result.is_demo,
                from_cache=True,
                ai_provider=settings.ai_agent_provider,
                pricing_result_id=cached_result.id,
                sources=[
                    MarketListingOut(
                        source=ref.source,
                        source_label=ref.source_label,
                        source_url=ref.source_url,
                        matched_title=ref.matched_title,
                        price_toman=ref.price_toman,
                        in_stock=ref.in_stock,
                        match_score=ref.match_score,
                        is_demo=ref.is_demo,
                        fetched_at=ref.fetched_at,
                    )
                    for ref in cached_refs
                ],
                checked_at=cached_result.created_at,
            )

    digikala_connector, torob_connector = _build_connectors(settings)
    agent = PricingAIAgent(settings)

    def _collect(connector: BaseMarketConnector) -> tuple[str, list[tuple[RawMarketListing, float]], bool]:
        result: ConnectorResult = connector.search(
            query=product.name,
            brand=product.brand,
            model=product.model,
        )
        if result.status != "ok":
            return result.status, [], result.is_demo

        accepted: list[tuple[RawMarketListing, float]] = []
        for listing in result.listings:
            # Exclude invalid/zero prices and out-of-stock offers (Section 5.3 & 5.5)
            if not listing.in_stock or listing.price_toman <= 0:
                continue
            score, is_match, _reason = agent.evaluate_listing(
                product_name=product.name,
                brand=product.brand,
                model=product.model,
                specifications=product.specifications,
                listing=listing,
            )
            if is_match:
                accepted.append((listing, score))

        unique = _deduplicate_listings(accepted)
        if not unique:
            return "not_found", [], result.is_demo
        return "ok", unique, result.is_demo

    dk_status, dk_listings, dk_demo = _collect(digikala_connector)
    tr_status, tr_listings, tr_demo = _collect(torob_connector)

    dk_price: int | None = min((l.price_toman for l, _ in dk_listings), default=None)
    torob_prices = sorted(l.price_toman for l, _ in tr_listings)
    tr_lowest = torob_prices[0] if torob_prices else None
    tr_highest = torob_prices[-1] if torob_prices else None
    tr_average = int(round(sum(torob_prices) / len(torob_prices))) if torob_prices else None

    recommended_price, formula_used, notes = calculate_recommended_price(
        product=product,
        rule=rule,
        torob_prices=torob_prices,
        digikala_price=dk_price,
    )

    is_demo = dk_demo or tr_demo or settings.market_data_mode.lower() == "mock"
    if is_demo:
        notes = f"[داده‌های بازار نمایشی هستند] {notes}"

    # Refresh cache rows for this product cleanly
    db.query(MarketPriceReference).filter(MarketPriceReference.product_id == product.id).delete()

    saved_refs: list[MarketPriceReference] = []
    for listing, score in dk_listings + tr_listings:
        ref = MarketPriceReference(
            product_id=product.id,
            source=listing.source,
            source_label=listing.source_label,
            source_url=listing.source_url,
            matched_title=listing.title,
            price_toman=listing.price_toman,
            in_stock=listing.in_stock,
            match_score=score,
            is_demo=listing.is_demo,
            fetched_at=now,
        )
        db.add(ref)
        saved_refs.append(ref)

    pricing_result = PricingResult(
        product_id=product.id,
        pricing_rule_id=rule.id,
        purchase_price_snapshot=product.purchase_price,
        digikala_status=dk_status,
        digikala_price=dk_price,
        torob_status=tr_status,
        torob_lowest_price=tr_lowest,
        torob_highest_price=tr_highest,
        torob_average_price=tr_average,
        recommended_price=recommended_price,
        applied_to_product=False,
        formula_used=formula_used,
        notes=notes,
        is_demo=is_demo,
        created_at=now,
    )
    db.add(pricing_result)
    db.commit()
    db.refresh(pricing_result)

    return MarketLookupResponse(
        product_id=product.id,
        product_name=product.persian_name,
        brand=product.brand,
        model=product.model,
        purchase_price=product.purchase_price,
        digikala_status=dk_status,  # type: ignore[arg-type]
        digikala_display=_status_display(dk_status),
        digikala_price=dk_price,
        torob_status=tr_status,  # type: ignore[arg-type]
        torob_display=_status_display(tr_status),
        torob_lowest_price=tr_lowest,
        torob_highest_price=tr_highest,
        torob_average_price=tr_average,
        recommended_price=recommended_price,
        formula_used=formula_used,
        pricing_notes=notes,
        is_demo=is_demo,
        from_cache=False,
        ai_provider=settings.ai_agent_provider,
        pricing_result_id=pricing_result.id,
        sources=[
            MarketListingOut(
                source=ref.source,
                source_label=ref.source_label,
                source_url=ref.source_url,
                matched_title=ref.matched_title,
                price_toman=ref.price_toman,
                in_stock=ref.in_stock,
                match_score=ref.match_score,
                is_demo=ref.is_demo,
                fetched_at=ref.fetched_at,
            )
            for ref in saved_refs
        ],
        checked_at=pricing_result.created_at,
    )
