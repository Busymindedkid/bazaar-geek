import httpx

from app.connectors.base import (
    BaseMarketConnector,
    ConnectorResult,
    RateLimiter,
    RawMarketListing,
    normalize_to_toman,
)


class DigikalaConnector(BaseMarketConnector):
    """
    Isolated Digikala connector for polite, on-demand host-PC price lookups.
    Never bypasses CAPTCHAs or aggressive bot protections: if blocked/changed,
    it reports 'unavailable' or 'source_error' cleanly without affecting sales/inventory.
    """

    source_name = "digikala"
    _SEARCH_URL = "https://api.digikala.com/v1/search/"

    def __init__(self, rate_limiter: RateLimiter, timeout_seconds: float = 10.0) -> None:
        self._rate_limiter = rate_limiter
        self._timeout = timeout_seconds

    def search(self, query: str, brand: str = "", model: str = "") -> ConnectorResult:
        search_text = " ".join(part for part in (brand, model) if part).strip() or query.strip()
        if not search_text:
            return ConnectorResult(source=self.source_name, status="not_found", message="عبارت جست‌وجو خالی است.")

        self._rate_limiter.wait(self.source_name)
        headers = {
            "User-Agent": "BazaarGeekShopAssistant/1.0 (polite single-shop lookup)",
            "Accept": "application/json",
        }

        try:
            with httpx.Client(timeout=self._timeout, follow_redirects=True) as client:
                response = client.get(self._SEARCH_URL, params={"q": search_text, "page": 1}, headers=headers)
        except httpx.TimeoutException:
            return ConnectorResult(source=self.source_name, status="unavailable", message="زمان پاسخ‌گویی دیجی‌کالا به پایان رسید.")
        except httpx.RequestError as exc:
            return ConnectorResult(source=self.source_name, status="source_error", message=f"خطای ارتباط با دیجی‌کالا: {exc}")

        if response.status_code in (403, 429, 503):
            return ConnectorResult(
                source=self.source_name,
                status="unavailable",
                message=f"دیجی‌کالا موقتاً در دسترس نیست (کد {response.status_code}).",
            )
        if response.status_code != 200:
            return ConnectorResult(
                source=self.source_name,
                status="source_error",
                message=f"پاسخ نامعتبر از دیجی‌کالا (کد {response.status_code}).",
            )

        try:
            payload = response.json()
            data_node = payload.get("data", {}) or {}
            products = data_node.get("products", []) or []
            # Support Digikala's newer widget-wrapped search payload as fallback
            if not products:
                for widget in data_node.get("widgets", []) or []:
                    if widget.get("type") == "product-list":
                        products.extend((widget.get("data") or {}).get("products", []) or [])
        except ValueError:
            return ConnectorResult(source=self.source_name, status="source_error", message="ساختار پاسخ دیجی‌کالا تغییر کرده است.")

        listings: list[RawMarketListing] = []
        for item in products[:8]:
            title = str(item.get("title_fa") or item.get("title_en") or "").strip()
            default_variant = item.get("default_variant") or {}
            price_obj = default_variant.get("price") or {}
            selling_rial = price_obj.get("selling_price") or 0
            status_val = str(item.get("status") or "").lower()
            explicit_stock = (item.get("data") or {}).get("is_in_stock")
            if explicit_stock is not None:
                in_stock = bool(explicit_stock) and selling_rial > 0
            else:
                in_stock = status_val == "marketable" and selling_rial > 0

            price_toman = normalize_to_toman(selling_rial, unit="rial")
            uri = (item.get("url") or {}).get("uri") or ""
            product_id = item.get("id")
            if uri:
                url = f"https://www.digikala.com{uri}" if uri.startswith("/") else uri
            elif product_id:
                url = f"https://www.digikala.com/product/dkp-{product_id}/"
            else:
                url = ""
            if title and price_toman > 0:
                listings.append(
                    RawMarketListing(
                        source=self.source_name,
                        source_label="دیجی‌کالا",
                        source_url=url,
                        title=title,
                        price_toman=price_toman,
                        in_stock=in_stock,
                        is_demo=False,
                    )
                )

        if not listings:
            return ConnectorResult(source=self.source_name, status="not_found", message="یافت نشد")

        return ConnectorResult(source=self.source_name, status="ok", listings=listings, is_demo=False)
