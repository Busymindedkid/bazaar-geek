from app.connectors.base import BaseMarketConnector, ConnectorResult, RawMarketListing

# Clearly labeled demonstration data for offline development and prototype testing.
# Never pretended to be live data from Digikala or Torob.
_MOCK_CATALOG: dict[str, dict[str, list[dict[str, object]]]] = {
    "g102": {
        "digikala": [
            {"title": "ماوس گیمینگ لاجیتک مدل G102 Lightsync", "price": 1_190_000, "in_stock": True},
        ],
        "torob": [
            {"title": "ماوس گیمینگ لاجیتک G102 Lightsync RGB", "price": 1_120_000, "in_stock": True, "label": "فروشگاه نمونه آلفا (دمو)"},
            {"title": "Logitech G102 Lightsync Gaming Mouse", "price": 1_160_000, "in_stock": True, "label": "مرجع نمایشی بتا (دمو)"},
            {"title": "ماوس لاجیتک G102 مشکی", "price": 1_210_000, "in_stock": True, "label": "فروشگاه دمو گاما (دمو)"},
            {"title": "ماوس لاجیتک G102 ناموجود", "price": 950_000, "in_stock": False, "label": "فروشگاه ناموجود (دمو)"},
        ],
    },
    "k552": {
        "digikala": [
            {"title": "کیبورد مکانیکال ردراگون مدل K552 Kumara RGB", "price": 2_390_000, "in_stock": True},
        ],
        "torob": [
            {"title": "کیبورد گیمینگ ردراگون K552 Kumara", "price": 2_280_000, "in_stock": True, "label": "فروشگاه نمونه آلفا (دمو)"},
            {"title": "Redragon K552 RGB Mechanical Keyboard", "price": 2_350_000, "in_stock": True, "label": "مرجع نمایشی بتا (دمو)"},
            {"title": "کیبورد ردراگون K552 سوییچ قرمز", "price": 2_420_000, "in_stock": True, "label": "فروشگاه دمو گاما (دمو)"},
        ],
    },
    "990 evo": {
        "digikala": [
            {"title": "اس اس دی سامسونگ مدل 990 EVO ظرفیت 1TB", "price": 5_650_000, "in_stock": True},
            # Intentionally wrong capacity to prove Product Matching drops mismatches!
            {"title": "اس اس دی سامسونگ مدل 990 EVO ظرفیت 2TB", "price": 9_900_000, "in_stock": True},
        ],
        "torob": [
            {"title": "Samsung 990 EVO 1TB NVMe SSD", "price": 5_480_000, "in_stock": True, "label": "فروشگاه نمونه آلفا (دمو)"},
            {"title": "اس‌اس‌دی سامسونگ 990 EVO یک ترابایت 1TB", "price": 5_550_000, "in_stock": True, "label": "مرجع نمایشی بتا (دمو)"},
            {"title": "Samsung 990 EVO 1TB PCIe", "price": 5_720_000, "in_stock": True, "label": "فروشگاه دمو گاما (دمو)"},
        ],
    },
    "archer c6": {
        "digikala": [],  # Demonstrates "یافت نشد" handling cleanly
        "torob": [
            {"title": "روتر بی‌سیم تی‌پی-لینک Archer C6 AC1200", "price": 1_690_000, "in_stock": True, "label": "فروشگاه نمونه آلفا (دمو)"},
            {"title": "TP-Link Archer C6 V4 Router", "price": 1_750_000, "in_stock": True, "label": "مرجع نمایشی بتا (دمو)"},
            {"title": "روتر TP-Link Archer C6", "price": 1_790_000, "in_stock": True, "label": "فروشگاه دمو گاما (دمو)"},
        ],
    },
}


class MockMarketConnector(BaseMarketConnector):
    """Safe offline connector returning clearly flagged demo listings."""

    def __init__(self, source_name: str) -> None:
        self.source_name = source_name

    def search(self, query: str, brand: str = "", model: str = "") -> ConnectorResult:
        haystack = f"{query} {brand} {model}".lower()
        matched_key = next((key for key in _MOCK_CATALOG if key in haystack), None)
        if not matched_key:
            return ConnectorResult(
                source=self.source_name,
                status="not_found",
                listings=[],
                message="داده نمایشی برای این محصول تعریف نشده است.",
                is_demo=True,
            )

        raw_items = _MOCK_CATALOG[matched_key].get(self.source_name, [])
        if not raw_items:
            return ConnectorResult(
                source=self.source_name,
                status="not_found",
                listings=[],
                message="یافت نشد",
                is_demo=True,
            )

        listings = [
            RawMarketListing(
                source=self.source_name,
                source_label=str(item.get("label") or f"{self.source_name} (دمو)"),
                source_url="",
                title=str(item["title"]),
                price_toman=int(item["price"]),  # type: ignore[arg-type]
                in_stock=bool(item.get("in_stock", True)),
                is_demo=True,
            )
            for item in raw_items
        ]
        return ConnectorResult(
            source=self.source_name,
            status="ok",
            listings=listings,
            message="داده‌های نمایشی (Demo)",
            is_demo=True,
        )
