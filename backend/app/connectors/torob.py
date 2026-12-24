import httpx

from app.connectors.base import (
    BaseMarketConnector,
    ConnectorResult,
    RateLimiter,
    RawMarketListing,
    normalize_to_toman,
)


class TorobConnector(BaseMarketConnector):
    """
    Isolated Torob connector for polite, on-demand host-PC price lookups.
    Never bypasses CAPTCHAs or bot challenges: failures map cleanly to
    'unavailable' / 'source_error' so core shop operations stay unaffected.
    """

    source_name = "torob"
    _SEARCH_URL = "https://api.torob.com/v4/base-product/search/"
    _DETAILS_URL = "https://api.torob.com/v4/base-product/details/"

    def __init__(self, rate_limiter: RateLimiter, timeout_seconds: float = 10.0) -> None:
        self._rate_limiter = rate_limiter
        self._timeout = timeout_seconds

    def fetch_seller_offers(self, prk: str, search_id: str = "") -> list[RawMarketListing]:
        """
        Optional follow-up call to /v4/base-product/details/ to fetch individual
        in-stock shop offers for an exact matched product (min/max/avg across real sellers).
        Gracefully returns [] on any failure or rate limit.
        """
        if not prk:
            return []
        self._rate_limiter.wait(self.source_name)
        params = {"prk": prk}
        if search_id:
            params["search_id"] = search_id
        headers = {
            "User-Agent": "BazaarGeekShopAssistant/1.0 (polite single-shop lookup)",
            "Accept": "application/json",
        }
        try:
            with httpx.Client(timeout=self._timeout, follow_redirects=True) as client:
                response = client.get(self._DETAILS_URL, params=params, headers=headers)
            if response.status_code != 200:
                return []
            payload = response.json()
        except Exception:
            return []

        title = str(payload.get("name1") or payload.get("name2") or "").strip()
        products_info = (payload.get("products_info") or {}).get("result") or []
        offers: list[RawMarketListing] = []
        for shop in products_info[:25]:
            price_toman = normalize_to_toman(shop.get("price") or 0, unit="toman")
            in_stock = bool(shop.get("availability", True)) and price_toman > 0
            if not in_stock:
                continue
            shop_name = str(shop.get("shop_name") or shop.get("name") or "فروشگاه ترب").strip()
            page_url = str(shop.get("page_url") or "")
            if page_url.startswith("/"):
                page_url = f"https://torob.com{page_url}"
            offers.append(
                RawMarketListing(
                    source=self.source_name,
                    source_label=shop_name,
                    source_url=page_url,
                    title=title or str(shop.get("name1") or ""),
                    price_toman=price_toman,
                    in_stock=True,
                    is_demo=False,
                )
            )
        return offers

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
                response = client.get(
                    self._SEARCH_URL,
                    params={"q": search_text, "page": 0, "size": 10},
                    headers=headers,
                )
        except httpx.TimeoutException:
            return ConnectorResult(source=self.source_name, status="unavailable", message="زمان پاسخ‌گویی ترب به پایان رسید.")
        except httpx.RequestError as exc:
            return ConnectorResult(source=self.source_name, status="source_error", message=f"خطای ارتباط با ترب: {exc}")

        if response.status_code in (403, 429, 503):
            return ConnectorResult(
                source=self.source_name,
                status="unavailable",
                message=f"ترب موقتاً در دسترس نیست (کد {response.status_code}).",
            )
        if response.status_code != 200:
            return ConnectorResult(
                source=self.source_name,
                status="source_error",
                message=f"پاسخ نامعتبر از ترب (کد {response.status_code}).",
            )

        try:
            payload = response.json()
            results = payload.get("results", []) or []
        except ValueError:
            return ConnectorResult(source=self.source_name, status="source_error", message="ساختار پاسخ ترب تغییر کرده است.")

        listings: list[RawMarketListing] = []
        for item in results[:10]:
            title = str(item.get("name1") or item.get("name2") or "").strip()
            price_raw = item.get("price") or 0
            availability = item.get("availability", True)
            in_stock = bool(availability) and price_raw > 0
            price_toman = normalize_to_toman(price_raw, unit="toman")
            web_url = str(item.get("web_client_absolute_url") or "")
            if web_url.startswith("/"):
                web_url = f"https://torob.com{web_url}"

            shop_text = str(item.get("shop_text") or "ترب").strip()
            if title and price_toman > 0:
                listings.append(
                    RawMarketListing(
                        source=self.source_name,
                        source_label=shop_text,
                        source_url=web_url,
                        title=title,
                        price_toman=price_toman,
                        in_stock=in_stock,
                        is_demo=False,
                    )
                )

        if not listings:
            return ConnectorResult(source=self.source_name, status="not_found", message="یافت نشد")

        return ConnectorResult(source=self.source_name, status="ok", listings=listings, is_demo=False)
