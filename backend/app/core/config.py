from functools import lru_cache
from pathlib import Path
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(
        env_file=".env",
        env_file_encoding="utf-8",
        extra="ignore",
    )

    app_name: str = "Bazaar Geek API"
    app_version: str = "0.1.0"
    app_env: str = "development"
    app_host: str = "0.0.0.0"
    app_port: int = 8000

    database_url: str = "sqlite:///./data/bazaar_geek.db"

    jwt_secret_key: str = "dev-only-change-this-secret-key-bazaar-geek-32chars"
    jwt_algorithm: str = "HS256"
    jwt_expire_minutes: int = 720

    default_admin_username: str = "admin"
    default_admin_password: str = "ChangeMe123!"
    default_admin_full_name: str = "مدیر فروشگاه بازار گیک"
    seed_demo_data: bool = True

    cors_origins: str = "http://localhost:5173,http://127.0.0.1:5173"

    # Market Research Engine
    market_data_mode: str = "mock"  # "mock" | "live"
    market_cache_ttl_minutes: int = 30
    market_request_timeout_seconds: float = 10.0
    market_min_request_interval_seconds: float = 1.5

    # AI Agent Provider: "rules" | "ollama" | "openai_compatible"
    ai_agent_provider: str = "rules"
    ai_agent_base_url: str = ""
    ai_agent_api_key: str = ""
    ai_agent_model: str = ""

    # CRM Classification Defaults (configurable later via API/DB)
    crm_vip_min_profit: int = 3_000_000
    crm_loyal_min_purchases: int = 2
    crm_new_max_days: int = 30

    @property
    def cors_origin_list(self) -> list[str]:
        origins = [o.strip() for o in self.cors_origins.split(",") if o.strip()]
        return origins or ["*"]

    @property
    def is_sqlite(self) -> bool:
        return self.database_url.startswith("sqlite")

    def ensure_sqlite_dir(self) -> None:
        if not self.is_sqlite or ":memory:" in self.database_url:
            return
        raw_path = self.database_url.replace("sqlite:///", "", 1)
        db_path = Path(raw_path)
        db_path.parent.mkdir(parents=True, exist_ok=True)


@lru_cache
def get_settings() -> Settings:
    settings = Settings()
    settings.ensure_sqlite_dir()
    return settings
