from datetime import datetime
from typing import Literal
from pydantic import BaseModel, Field

MarketDataMode = Literal["mock", "live"]
AiProvider = Literal["rules", "ollama", "openai_compatible"]


class MarketAiSettingsOut(BaseModel):
    market_data_mode: MarketDataMode
    market_cache_ttl_minutes: int
    ai_agent_provider: AiProvider
    ai_agent_base_url: str
    ai_agent_model: str
    has_api_key: bool
    api_key_preview: str
    updated_at: datetime


class MarketAiSettingsUpdate(BaseModel):
    market_data_mode: MarketDataMode = "mock"
    market_cache_ttl_minutes: int = Field(default=30, ge=1, le=1440)
    ai_agent_provider: AiProvider = "rules"
    ai_agent_base_url: str = Field(default="", max_length=500)
    ai_agent_model: str = Field(default="", max_length=120)
    # None = keep existing key; "" = clear key; non-empty = update key
    ai_agent_api_key: str | None = Field(default=None, max_length=500)


class AiConnectionTestRequest(BaseModel):
    ai_agent_provider: AiProvider = "rules"
    ai_agent_base_url: str = Field(default="", max_length=500)
    ai_agent_model: str = Field(default="", max_length=120)
    ai_agent_api_key: str | None = Field(default=None, max_length=500)


class AiConnectionTestResponse(BaseModel):
    ok: bool
    provider: str
    message: str
