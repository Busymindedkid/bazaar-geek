import re
from rapidfuzz import fuzz

# Critical hardware spec tokens that must NOT be mismatched (Section 5.4)
_SPEC_PATTERNS = [
    r"\b\d+(?:tb|gb|mb|hz|w|mm|inch)\b",
    r"\bddr[345]\b",
    r"\bpcie\s*[345]\b",
    r"\brtx\s*\d{4}(?:\s*ti|\s*super)?\b",
    r"\bgtx\s*\d{4}(?:\s*ti|\s*super)?\b",
    r"\brx\s*\d{4}(?:\s*xt)?\b",
    r"\bi[3579]-\d{4,5}[a-z]*\b",
    r"\bryzen\s*[3579]\s*\d{4}[a-z]*\b",
]


def _normalize_text(text: str) -> str:
    value = text.lower()
    value = value.replace("یک ترابایت", "1tb").replace("۲ ترابایت", "2tb").replace("2 ترابایت", "2tb")
    value = value.replace("۵۰۰ گیگابایت", "500gb").replace("500 گیگابایت", "500gb")
    value = value.replace("۵۱۲ گیگابایت", "512gb").replace("512 گیگابایت", "512gb")
    value = value.replace("۱۶ گیگابایت", "16gb").replace("16 گیگابایت", "16gb")
    value = value.replace("۸ گیگابایت", "8gb").replace("8 گیگابایت", "8gb")
    value = re.sub(r"[\u200c\-\_\./]+", " ", value)
    return re.sub(r"\s+", " ", value).strip()


def extract_spec_tokens(text: str) -> set[str]:
    normalized = _normalize_text(text)
    tokens: set[str] = set()
    for pattern in _SPEC_PATTERNS:
        for match in re.findall(pattern, normalized):
            tokens.add(re.sub(r"\s+", "", match))
    return tokens


def compute_match_score(
    product_name: str,
    brand: str,
    model: str,
    specifications: str,
    candidate_title: str,
) -> tuple[float, bool, str]:
    """
    Deterministic hardware-aware product matching (Section 5.4).
    Returns: (score 0..100, is_accepted, reason)
    """
    target_norm = _normalize_text(f"{product_name} {brand} {model}")
    candidate_norm = _normalize_text(candidate_title)

    if not candidate_norm:
        return 0.0, False, "عنوان نامعتبر"

    # Reject if critical spec tokens (e.g. 1TB vs 2TB, DDR4 vs DDR5) explicitly conflict
    target_specs = extract_spec_tokens(f"{product_name} {model} {specifications}")
    candidate_specs = extract_spec_tokens(candidate_title)

    def _by_unit(specs: set[str]) -> dict[str, set[str]]:
        grouped: dict[str, set[str]] = {}
        for token in specs:
            unit_match = re.search(r"(tb|gb|mb|hz|ddr|pcie)$", token)
            if token.startswith("ddr"):
                key = "ddr"
            elif token.startswith("pcie"):
                key = "pcie"
            elif unit_match:
                key = unit_match.group(1)
            else:
                key = "model"
            grouped.setdefault(key, set()).add(token)
        return grouped

    t_grouped = _by_unit(target_specs)
    c_grouped = _by_unit(candidate_specs)
    for unit_key, t_vals in t_grouped.items():
        if unit_key in ("tb", "gb", "ddr", "hz") and unit_key in c_grouped:
            if not (t_vals & c_grouped[unit_key]):
                return 15.0, False, f"عدم تطابق مشخصات ({unit_key.upper()})"

    # Model token check if model string is present (e.g. G102, K552, C6, AK400)
    model_norm = _normalize_text(model)
    model_bonus = 0.0
    if model_norm:
        model_tokens = [tok for tok in model_norm.split() if len(tok) >= 2]
        if model_tokens and all(tok in candidate_norm for tok in model_tokens):
            model_bonus = 20.0
        elif model_tokens and not any(tok in candidate_norm for tok in model_tokens):
            return 25.0, False, "مدل اصلی در عنوان یافت نشد"

    fuzzy_score = fuzz.token_set_ratio(target_norm, candidate_norm)
    brand_norm = _normalize_text(brand)
    brand_bonus = 8.0 if brand_norm and brand_norm in candidate_norm else 0.0

    final_score = min(100.0, round(fuzzy_score * 0.78 + model_bonus + brand_bonus, 1))
    accepted = final_score >= 58.0
    reason = "تطابق معتبر" if accepted else "امتیاز شباهت کافی نیست"
    return final_score, accepted, reason
