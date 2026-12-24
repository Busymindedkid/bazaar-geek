import httpx
from sqlalchemy.orm import Session

from app.core.config import Settings
from app.models.setting import SystemSetting
from app.schemas.settings import (
    AiConnectionTestRequest,
    AiConnectionTestResponse,
    MarketAiSettingsOut,
    MarketAiSettingsUpdate,
)

DEFAULT_SETTING_KEY = "market_ai"


def get_or_create_system_setting(db: Session, env_settings: Settings) -> SystemSetting:
    row = db.query(SystemSetting).filter(SystemSetting.key == DEFAULT_SETTING_KEY).first()
    if row:
        return row

    row = SystemSetting(
        key=DEFAULT_SETTING_KEY,
        market_data_mode=env_settings.market_data_mode if env_settings.market_data_mode in ("mock", "live") else "mock",
        market_cache_ttl_minutes=env_settings.market_cache_ttl_minutes,
        ai_agent_provider=(
            env_settings.ai_agent_provider
            if env_settings.ai_agent_provider in ("rules", "ollama", "openai_compatible")
            else "rules"
        ),
        ai_agent_base_url=env_settings.ai_agent_base_url,
        ai_agent_model=env_settings.ai_agent_model,
        ai_agent_api_key=env_settings.ai_agent_api_key,
    )
    db.add(row)
    db.commit()
    db.refresh(row)
    return row


def mask_api_key(raw_key: str) -> str:
    if not raw_key:
        return ""
    if len(raw_key) <= 8:
        return "••••••••"
    return f"{raw_key[:4]}••••{raw_key[-4:]}"


def serialize_market_ai_settings(row: SystemSetting) -> MarketAiSettingsOut:
    return MarketAiSettingsOut(
        market_data_mode=row.market_data_mode,  # type: ignore[arg-type]
        market_cache_ttl_minutes=row.market_cache_ttl_minutes,
        ai_agent_provider=row.ai_agent_provider,  # type: ignore[arg-type]
        ai_agent_base_url=row.ai_agent_base_url,
        ai_agent_model=row.ai_agent_model,
        has_api_key=bool(row.ai_agent_api_key),
        api_key_preview=mask_api_key(row.ai_agent_api_key),
        updated_at=row.updated_at,
    )


def update_market_ai_settings(
    db: Session,
    env_settings: Settings,
    payload: MarketAiSettingsUpdate,
) -> SystemSetting:
    row = get_or_create_system_setting(db, env_settings)
    row.market_data_mode = payload.market_data_mode
    row.market_cache_ttl_minutes = payload.market_cache_ttl_minutes
    row.ai_agent_provider = payload.ai_agent_provider
    row.ai_agent_base_url = payload.ai_agent_base_url.strip()
    row.ai_agent_model = payload.ai_agent_model.strip()
    if payload.ai_agent_api_key is not None:
        row.ai_agent_api_key = payload.ai_agent_api_key.strip()
    db.commit()
    db.refresh(row)
    return row


def build_effective_settings(base: Settings, row: SystemSetting) -> Settings:
    """Overlay DB-stored admin settings onto env defaults without mutating global cache."""
    return base.model_copy(
        update={
            "market_data_mode": row.market_data_mode,
            "market_cache_ttl_minutes": row.market_cache_ttl_minutes,
            "ai_agent_provider": row.ai_agent_provider,
            "ai_agent_base_url": row.ai_agent_base_url,
            "ai_agent_model": row.ai_agent_model,
            "ai_agent_api_key": row.ai_agent_api_key,
        }
    )


def test_ai_connection(payload: AiConnectionTestRequest, saved_row: SystemSetting) -> AiConnectionTestResponse:
    provider = payload.ai_agent_provider
    if provider == "rules":
        return AiConnectionTestResponse(
            ok=True,
            provider=provider,
            message="حالت قوانین آفلاین (rapidfuzz) بدون نیاز به اینترنت یا API Key آماده و فعال است.",
        )

    base_url = (payload.ai_agent_base_url or saved_row.ai_agent_base_url).strip().rstrip("/")
    model = (payload.ai_agent_model or saved_row.ai_agent_model).strip()
    api_key = (
        payload.ai_agent_api_key.strip()
        if payload.ai_agent_api_key is not None and payload.ai_agent_api_key.strip() != ""
        else saved_row.ai_agent_api_key
    )

    if not base_url:
        return AiConnectionTestResponse(
            ok=False,
            provider=provider,
            message="آدرس سرور (Base URL) را وارد کنید.",
        )

    if provider == "ollama":
        try:
            with httpx.Client(timeout=6.0) as client:
                resp = client.get(f"{base_url}/api/tags")
            if resp.status_code != 200:
                return AiConnectionTestResponse(
                    ok=False,
                    provider=provider,
                    message=f"Ollama پاسخ معتبر نداد (کد {resp.status_code}).",
                )
            models = [m.get("name", "") for m in (resp.json().get("models") or [])]
            if model and models and not any(model in name for name in models):
                return AiConnectionTestResponse(
                    ok=True,
                    provider=provider,
                    message=f"اتصال به Ollama برقرار شد، اما مدل «{model}» در لیست یافت نشد. مدل‌های نصب‌شده: {', '.join(models[:4])}",
                )
            return AiConnectionTestResponse(
                ok=True,
                provider=provider,
                message=f"اتصال به Ollama محلی موفق بود ({len(models)} مدل شناسایی شد).",
            )
        except Exception as exc:
            return AiConnectionTestResponse(
                ok=False,
                provider=provider,
                message=f"اتصال به Ollama برقرار نشد: {exc}",
            )

    # openai_compatible (Gemini OpenAI-compat, OpenAI, OpenRouter, LM Studio, etc.)
    if not model:
        return AiConnectionTestResponse(
            ok=False,
            provider=provider,
            message="نام مدل (Model) را وارد کنید.",
        )
    if not api_key and "127.0.0.1" not in base_url and "localhost" not in base_url:
        return AiConnectionTestResponse(
            ok=False,
            provider=provider,
            message="برای سرویس ابری وارد کردن API Key الزامی است.",
        )

    headers = {"Authorization": f"Bearer {api_key}"} if api_key else {}
    try:
        with httpx.Client(timeout=8.0) as client:
            resp = client.post(
                f"{base_url}/chat/completions",
                headers=headers,
                json={
                    "model": model,
                    "messages": [{"role": "user", "content": "Reply with OK"}],
                    "max_tokens": 5,
                    "temperature": 0,
                },
            )
        if resp.status_code == 200:
            return AiConnectionTestResponse(
                ok=True,
                provider=provider,
                message=f"اتصال موفق! مدل «{model}» پاسخ داد.",
            )
        if resp.status_code in (401, 403):
            return AiConnectionTestResponse(
                ok=False,
                provider=provider,
                message="API Key نامعتبر است یا دسترسی لازم را ندارد (401/403).",
            )
        return AiConnectionTestResponse(
            ok=False,
            provider=provider,
            message=f"خطای سرویس AI (کد {resp.status_code}). آدرس و نام مدل را بررسی کنید.",
        )
    except Exception as exc:
        return AiConnectionTestResponse(
            ok=False,
            provider=provider,
            message=f"ارتباط با سرویس AI برقرار نشد: {exc}",
        )
