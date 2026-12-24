import io
import os
import sys
from pathlib import Path

# Ensure backend package imports resolve cleanly regardless of cwd
BACKEND_DIR = Path(__file__).resolve().parent.parent
if str(BACKEND_DIR) not in sys.path:
    sys.path.insert(0, str(BACKEND_DIR))

# Use an isolated temporary SQLite DB for tests
TEST_DB_PATH = BACKEND_DIR / "tests" / "_test_bazaar_geek.db"
os.environ["DATABASE_URL"] = f"sqlite:///{TEST_DB_PATH.as_posix()}"
os.environ["MARKET_DATA_MODE"] = "mock"
os.environ["AI_AGENT_PROVIDER"] = "rules"
os.environ["SEED_DEMO_DATA"] = "true"
os.environ["DEFAULT_ADMIN_USERNAME"] = "admin"
os.environ["DEFAULT_ADMIN_PASSWORD"] = "AdminPass123!"

import pytest
from fastapi.testclient import TestClient
from openpyxl import Workbook

from app.core.config import get_settings
from app.main import create_app


@pytest.fixture(scope="module")
def client():
    get_settings.cache_clear()
    for suffix in ("", "-wal", "-shm"):
        p = Path(str(TEST_DB_PATH) + suffix)
        if p.exists():
            p.unlink()

    app = create_app()
    with TestClient(app) as tc:
        yield tc

    # Clean up test database after module completes
    for suffix in ("", "-wal", "-shm"):
        p = Path(str(TEST_DB_PATH) + suffix)
        if p.exists():
            try:
                p.unlink()
            except OSError:
                pass


def _login(client: TestClient, username: str, password: str) -> str:
    resp = client.post("/api/v1/auth/login", json={"username": username, "password": password})
    assert resp.status_code == 200, resp.text
    return resp.json()["access_token"]


def _headers(token: str) -> dict[str, str]:
    return {"Authorization": f"Bearer {token}"}


def test_health(client: TestClient):
    resp = client.get("/api/v1/health")
    assert resp.status_code == 200
    body = resp.json()
    assert body["status"] == "ok"
    assert body["market_mode"] == "mock"


def test_auth_and_rbac_enforcement(client: TestClient):
    # Unauthenticated access rejected
    assert client.get("/api/v1/products").status_code == 401

    admin_token = _login(client, "admin", "AdminPass123!")

    # Create a View-Only user
    create_resp = client.post(
        "/api/v1/users",
        headers=_headers(admin_token),
        json={
            "username": "viewer1",
            "full_name": "کاربر مشاهده‌گر",
            "password": "ViewerPass123!",
            "permissions": ["view"],
        },
    )
    assert create_resp.status_code == 201, create_resp.text

    viewer_token = _login(client, "viewer1", "ViewerPass123!")
    # Viewer CAN read
    assert client.get("/api/v1/products", headers=_headers(viewer_token)).status_code == 200
    # Viewer CANNOT create, delete, or access admin endpoints
    forbidden_create = client.post(
        "/api/v1/products",
        headers=_headers(viewer_token),
        json={
            "name": "Blocked Mouse",
            "persian_name": "ماوس مسدود",
            "purchase_price": 100000,
            "selling_price": 150000,
            "stock": 2,
        },
    )
    assert forbidden_create.status_code == 403
    assert client.get("/api/v1/users", headers=_headers(viewer_token)).status_code == 403
    assert client.put(
        "/api/v1/pricing/rules",
        headers=_headers(viewer_token),
        json={"mode": "fixed_markup"},
    ).status_code == 403


def test_product_crud_and_stock_guard(client: TestClient):
    admin_token = _login(client, "admin", "AdminPass123!")
    create = client.post(
        "/api/v1/products",
        headers=_headers(admin_token),
        json={
            "name": "DeepCool AK400",
            "persian_name": "خنک‌کننده دیپ‌کول AK400",
            "brand": "DeepCool",
            "model": "AK400",
            "sku": "DC-AK400-TEST",
            "purchase_price": 1_490_000,
            "selling_price": 1_850_000,
            "stock": 2,
        },
    )
    assert create.status_code == 201, create.text
    prod = create.json()
    assert prod["unit_profit"] == 360_000
    assert prod["stock_status"] == "low_stock"

    # Cannot push stock below zero
    bad_stock = client.post(
        f"/api/v1/products/{prod['id']}/stock",
        headers=_headers(admin_token),
        json={"delta": -5},
    )
    assert bad_stock.status_code == 400

    # Delete succeeds for product with no sales
    del_resp = client.delete(f"/api/v1/products/{prod['id']}", headers=_headers(admin_token))
    assert del_resp.status_code == 204


def test_excel_import_preview_and_confirm(client: TestClient):
    admin_token = _login(client, "admin", "AdminPass123!")

    wb = Workbook()
    ws = wb.active
    ws.append(["Product Name", "Brand", "Model", "SKU", "Purchase Price", "Selling Price", "Stock Quantity"])
    ws.append(["WD Blue 2TB HDD", "WD", "WD20EZBX", "WD-2TB-NEW", 2_800_000, 3_350_000, 5])  # valid
    ws.append(["Logitech G102 Lightsync", "Logitech", "G102", "LG-G102-BLK", 920_000, 1_150_000, 10])  # duplicate
    ws.append(["Invalid Item", "Test", "X1", "INV-01", -500, 100_000, 2])  # invalid negative cost

    buf = io.BytesIO()
    wb.save(buf)
    buf.seek(0)

    preview = client.post(
        "/api/v1/products/import/preview",
        headers=_headers(admin_token),
        files={"file": ("products.xlsx", buf.getvalue(), "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet")},
    )
    assert preview.status_code == 200, preview.text
    p_data = preview.json()
    assert p_data["total_rows"] == 3
    assert p_data["valid_count"] == 1
    assert p_data["duplicate_count"] == 1
    assert p_data["invalid_count"] == 1

    confirm = client.post(
        "/api/v1/products/import/confirm",
        headers=_headers(admin_token),
        json={"rows": p_data["rows"]},
    )
    assert confirm.status_code == 200, confirm.text
    c_data = confirm.json()
    assert c_data["inserted_count"] == 1
    assert c_data["skipped_duplicate_count"] == 1
    assert c_data["failed_count"] == 1


def test_atomic_sale_and_historical_price_snapshot(client: TestClient):
    admin_token = _login(client, "admin", "AdminPass123!")
    products = client.get("/api/v1/products", headers=_headers(admin_token)).json()
    g102 = next(p for p in products if p["sku"] == "LG-G102-BLK")
    customers = client.get("/api/v1/customers", headers=_headers(admin_token)).json()
    customer = customers[0]

    initial_stock = g102["stock"]

    # Oversell rejected atomically
    oversell = client.post(
        "/api/v1/sales",
        headers=_headers(admin_token),
        json={
            "customer_id": customer["id"],
            "items": [{"product_id": g102["id"], "quantity": initial_stock + 5}],
        },
    )
    assert oversell.status_code == 400

    # Valid sale
    sale_resp = client.post(
        "/api/v1/sales",
        headers=_headers(admin_token),
        json={
            "customer_id": customer["id"],
            "items": [{"product_id": g102["id"], "quantity": 2}],
            "note": "تست تراکنش اتمیک",
        },
    )
    assert sale_resp.status_code == 201, sale_resp.text
    sale = sale_resp.json()
    assert sale["total_amount"] == g102["selling_price"] * 2
    assert sale["total_profit"] == (g102["selling_price"] - g102["purchase_price"]) * 2

    # Stock decremented
    after = client.get(f"/api/v1/products/{g102['id']}", headers=_headers(admin_token)).json()
    assert after["stock"] == initial_stock - 2

    # Editing product purchase price MUST NOT change historical sale profit!
    client.patch(
        f"/api/v1/products/{g102['id']}",
        headers=_headers(admin_token),
        json={"purchase_price": 1_050_000},
    )
    reloaded_sale = client.get(f"/api/v1/sales/{sale['id']}", headers=_headers(admin_token)).json()
    assert reloaded_sale["total_profit"] == sale["total_profit"]
    assert reloaded_sale["items"][0]["purchase_price_at_sale"] == g102["purchase_price"]

    # Product with sales cannot be deleted
    blocked_del = client.delete(f"/api/v1/products/{g102['id']}", headers=_headers(admin_token))
    assert blocked_del.status_code == 409


def test_market_matching_validation_and_manual_pricing_policy(client: TestClient):
    admin_token = _login(client, "admin", "AdminPass123!")
    products = client.get("/api/v1/products", headers=_headers(admin_token)).json()

    # 1. Samsung 990 EVO 1TB must reject the 2TB mismatch!
    evo = next(p for p in products if p["sku"] == "SM-990EVO-1T")
    evo_lookup = client.post(f"/api/v1/pricing/lookup/{evo['id']}", headers=_headers(admin_token))
    assert evo_lookup.status_code == 200, evo_lookup.text
    evo_data = evo_lookup.json()
    assert evo_data["digikala_price"] == 5_650_000  # NOT 9_900_000 (2TB)
    assert evo_data["torob_lowest_price"] == 5_480_000
    assert evo_data["torob_highest_price"] == 5_720_000
    assert evo_data["recommended_price"] is None  # Default manual mode per Section 6!
    assert evo_data["is_demo"] is True

    # Cached response on second lookup
    cached_lookup = client.post(f"/api/v1/pricing/lookup/{evo['id']}", headers=_headers(admin_token)).json()
    assert cached_lookup["from_cache"] is True

    # 2. Archer C6 returns "یافت نشد" for Digikala cleanly
    archer = next(p for p in products if p["sku"] == "TP-ARC6-V4")
    archer_data = client.post(f"/api/v1/pricing/lookup/{archer['id']}", headers=_headers(admin_token)).json()
    assert archer_data["digikala_status"] == "not_found"
    assert archer_data["digikala_display"] == "یافت نشد"
    assert archer_data["torob_status"] == "ok"

    # 3. G102 excludes out-of-stock 950_000 listing from Torob lowest!
    g102 = next(p for p in products if p["sku"] == "LG-G102-BLK")
    g102_data = client.post(f"/api/v1/pricing/lookup/{g102['id']}", headers=_headers(admin_token)).json()
    assert g102_data["torob_lowest_price"] == 1_120_000

    # 4. Operator confirmation MUST be true before applying price (Section 6)
    unconfirmed = client.post(
        "/api/v1/pricing/apply",
        headers=_headers(admin_token),
        json={"product_id": evo["id"], "selling_price": 5_590_000, "operator_confirmed": False},
    )
    assert unconfirmed.status_code == 400

    confirmed = client.post(
        "/api/v1/pricing/apply",
        headers=_headers(admin_token),
        json={
            "product_id": evo["id"],
            "selling_price": 5_590_000,
            "operator_confirmed": True,
            "pricing_result_id": evo_data["pricing_result_id"],
        },
    )
    assert confirmed.status_code == 200
    assert confirmed.json()["selling_price"] == 5_590_000


def test_admin_market_ai_settings_and_masking(client: TestClient):
    admin_token = _login(client, "admin", "AdminPass123!")
    viewer_token = _login(client, "viewer1", "ViewerPass123!")

    # Non-admin MUST be blocked from reading/updating Market & AI settings
    assert client.get("/api/v1/settings/market-ai", headers=_headers(viewer_token)).status_code == 403
    assert client.put(
        "/api/v1/settings/market-ai",
        headers=_headers(viewer_token),
        json={"market_data_mode": "live"},
    ).status_code == 403

    # Admin updates settings with an API key; response MUST mask it!
    save_resp = client.put(
        "/api/v1/settings/market-ai",
        headers=_headers(admin_token),
        json={
            "market_data_mode": "mock",
            "market_cache_ttl_minutes": 45,
            "ai_agent_provider": "openai_compatible",
            "ai_agent_base_url": "https://generativelanguage.googleapis.com/v1beta/openai",
            "ai_agent_model": "gemini-2.5-flash",
            "ai_agent_api_key": "sk-test-secret-key-9876",
        },
    )
    assert save_resp.status_code == 200, save_resp.text
    saved = save_resp.json()
    assert saved["has_api_key"] is True
    assert "sk-test-secret-key-9876" not in saved["api_key_preview"]
    assert saved["market_cache_ttl_minutes"] == 45

    # Leaving ai_agent_api_key as None preserves existing key
    keep_resp = client.put(
        "/api/v1/settings/market-ai",
        headers=_headers(admin_token),
        json={
            "market_data_mode": "mock",
            "market_cache_ttl_minutes": 30,
            "ai_agent_provider": "rules",
            "ai_agent_base_url": saved["ai_agent_base_url"],
            "ai_agent_model": saved["ai_agent_model"],
        },
    )
    assert keep_resp.status_code == 200
    assert keep_resp.json()["has_api_key"] is True

    # Test connection on 'rules' returns ok immediately
    test_resp = client.post(
        "/api/v1/settings/market-ai/test",
        headers=_headers(admin_token),
        json={"ai_agent_provider": "rules"},
    )
    assert test_resp.status_code == 200
    assert test_resp.json()["ok"] is True
