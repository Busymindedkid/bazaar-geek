# Bazaar Geek Backend (Phase 1)

FastAPI + SQLAlchemy + Alembic + SQLite (WAL) backend designed to run on the shop's **host PC** (no VPS required) and serve multiple **Electron `.exe`** clients over the local network (LAN).

## Quick Start (Windows PowerShell)

```powershell
cd backend
copy .env.example .env

# Run Alembic database migrations
.\.venv\Scripts\alembic.exe upgrade head

# Start API server (reachable on LAN via host IP)
.\.venv\Scripts\uvicorn.exe app.main:app --host 0.0.0.0 --port 8000 --reload
```

- Interactive Swagger API Docs: `http://127.0.0.1:8000/docs`
- Default bootstrap login (seeded when `users` table is empty; **change in `.env` before real use**):
  - Username: `admin`
  - Password: `ChangeMe123!`

## Run Tests

```powershell
cd backend
.\.venv\Scripts\pytest.exe -v
```

## Architecture Highlights
- **Relational Schema (`app/models/`)**: `users`, `user_permissions`, `products`, `customers`, `sales`, `sale_items`, `pricing_rules`, `pricing_results`, `market_price_references`.
- **RBAC Security (`app/core/deps.py`)**: Argon2 password hashing + JWT bearer auth. Granular permissions (`view`, `create`, `delete`, `admin`) enforced strictly on every endpoint.
- **Excel XLSX Import (`app/services/excel_service.py`)**: 2-step preview/validate/duplicate-detection → confirm workflow.
- **Atomic Sales (`app/services/sale_service.py`)**: Single transaction with stock verification, backend-computed profit/totals, and historical `purchase_price_at_sale` / `selling_price_at_sale` snapshots.
- **Market Research & AI Agent (`app/connectors/`, `app/agent/`)**:
  - Isolated `DigikalaConnector`, `TorobConnector`, and safe offline `MockMarketConnector` (`MARKET_DATA_MODE=mock|live`).
  - Hardware-aware fuzzy product matching (`rapidfuzz` + spec conflict detection such as `1TB` vs `2TB`).
  - TTL DB caching, polite rate limiting, out-of-stock exclusion, Rial-to-Toman normalization, and separate `ok / not_found / unavailable / source_error` states.
  - Optional AI provider (`AI_AGENT_PROVIDER=rules|ollama|openai_compatible`) consulted only for borderline candidates.
- **Manual-First Pricing Engine (`app/services/pricing_service.py`)**: Defaults to `manual` mode and requires `operator_confirmed: true` before updating `product.selling_price`.
