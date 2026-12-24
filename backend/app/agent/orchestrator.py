import json
import httpx

from app.agent.matcher import compute_match_score
from app.connectors.base import RawMarketListing
from app.core.config import Settings


class PricingAIAgent:
    """
    Independent orchestration & matching layer (Section 5.7).
    Numeric extraction, validation, and pricing math remain deterministic in Python.
    The optional AI provider ('ollama' local LLM or 'openai_compatible' cloud API)
    is only consulted for ambiguous borderline candidates when configured.
    """

    def __init__(self, settings: Settings) -> None:
        self.settings = settings
        self.provider = settings.ai_agent_provider.strip().lower() or "rules"

    def evaluate_listing(
        self,
        *,
        product_name: str,
        brand: str,
        model: str,
        specifications: str,
        listing: RawMarketListing,
    ) -> tuple[float, bool, str]:
        score, accepted, reason = compute_match_score(
            product_name=product_name,
            brand=brand,
            model=model,
            specifications=specifications,
            candidate_title=listing.title,
        )

        # Only consult optional LLM for borderline matches (45..70)
        if 45.0 <= score <= 70.0 and self.provider in ("ollama", "openai_compatible"):
            llm_verdict = self._ask_llm_if_same_product(
                product_name=product_name,
                brand=brand,
                model=model,
                specifications=specifications,
                candidate_title=listing.title,
            )
            if llm_verdict is not None:
                return score, llm_verdict, f"بررسی‌شده با AI ({self.provider})"

        return score, accepted, reason

    def _ask_llm_if_same_product(
        self,
        *,
        product_name: str,
        brand: str,
        model: str,
        specifications: str,
        candidate_title: str,
    ) -> bool | None:
        if not self.settings.ai_agent_base_url or not self.settings.ai_agent_model:
            return None

        prompt = (
            "Are these two computer retail listings the exact same product model and capacity/spec? "
            "Reply ONLY JSON: {\"same_product\": true} or {\"same_product\": false}.\n"
            f"Target: {brand} {model} {product_name} ({specifications})\n"
            f"Candidate: {candidate_title}"
        )

        try:
            base = self.settings.ai_agent_base_url.rstrip("/")
            if self.provider == "ollama":
                url = f"{base}/api/generate"
                payload = {"model": self.settings.ai_agent_model, "prompt": prompt, "stream": False}
                headers = {}
            else:
                url = f"{base}/chat/completions"
                payload = {
                    "model": self.settings.ai_agent_model,
                    "messages": [{"role": "user", "content": prompt}],
                    "temperature": 0,
                }
                headers = (
                    {"Authorization": f"Bearer {self.settings.ai_agent_api_key}"}
                    if self.settings.ai_agent_api_key
                    else {}
                )

            with httpx.Client(timeout=8.0) as client:
                resp = client.post(url, json=payload, headers=headers)
                if resp.status_code != 200:
                    return None
                data = resp.json()
                text = (
                    data.get("response", "")
                    if self.provider == "ollama"
                    else data.get("choices", [{}])[0].get("message", {}).get("content", "")
                )
                parsed = json.loads(text.strip())
                if isinstance(parsed.get("same_product"), bool):
                    return parsed["same_product"]
        except Exception:
            return None
        return None
