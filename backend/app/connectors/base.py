import time
from abc import ABC, abstractmethod
from dataclasses import dataclass, field
from datetime import datetime, timezone
from threading import Lock
from typing import Literal

SourceStatus = Literal["ok", "not_found", "unavailable", "source_error"]


@dataclass
class RawMarketListing:
    source: str
    source_label: str
    source_url: str
    title: str
    price_toman: int
    in_stock: bool
    is_demo: bool = False
    fetched_at: datetime = field(default_factory=lambda: datetime.now(timezone.utc))


@dataclass
class ConnectorResult:
    source: str
    status: SourceStatus
    listings: list[RawMarketListing] = field(default_factory=list)
    message: str = ""
    is_demo: bool = False


class RateLimiter:
    """Thread-safe polite minimum interval limiter per external source."""

    def __init__(self, min_interval_seconds: float) -> None:
        self._min_interval = max(0.0, min_interval_seconds)
        self._last_call: dict[str, float] = {}
        self._lock = Lock()

    def wait(self, source_key: str) -> None:
        with self._lock:
            now = time.monotonic()
            last = self._last_call.get(source_key, 0.0)
            elapsed = now - last
            if elapsed < self._min_interval:
                time.sleep(self._min_interval - elapsed)
            self._last_call[source_key] = time.monotonic()


def normalize_to_toman(price: int | float, unit: Literal["toman", "rial"] = "toman") -> int:
    """Ensure every price stored and compared is in Toman (Section 5.5)."""
    if price is None or price <= 0:
        return 0
    if unit == "rial":
        return int(round(price / 10))
    return int(round(price))


class BaseMarketConnector(ABC):
    source_name: str

    @abstractmethod
    def search(self, query: str, brand: str = "", model: str = "") -> ConnectorResult:
        raise NotImplementedError
