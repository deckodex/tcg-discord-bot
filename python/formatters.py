from __future__ import annotations

import re
from typing import Any, Optional, Sequence

ACCENT_COLOR = 0xFFA62E
_BRACKET_RE = re.compile(r"\[\[([^\[\]]{2,80})\]\]")


def extract_bracket_queries(text: str, limit: int = 3) -> list[str]:
    out: list[str] = []
    seen: set[str] = set()
    for match in _BRACKET_RE.finditer(text):
        q = match.group(1).strip()
        key = q.lower()
        if q and key not in seen:
            seen.add(key)
            out.append(q)
            if len(out) >= limit:
                break
    return out


def find_best_card(cards: Sequence[dict[str, Any]], query: str) -> Optional[dict[str, Any]]:
    q = query.strip().lower()
    if not q:
        return None
    for pred in (
        lambda c: c["cardNumber"].lower() == q,
        lambda c: c["name"].lower() == q,
        lambda c: c["name"].lower().startswith(q),
        lambda c: q in c["cardNumber"].lower() or q in c["name"].lower(),
        lambda c: q in (c.get("effect") or "").lower(),
    ):
        for card in cards:
            if pred(card):
                return card
    return None


def format_card_stats(card: dict[str, Any]) -> str:
    parts: list[str] = []
    if card.get("type"):
        parts.append(str(card["type"]))
    if card.get("color"):
        parts.append(str(card["color"]))
    if card.get("cost") is not None:
        parts.append(f"Cost {card['cost']}")
    if card.get("lv") is not None:
        parts.append(f"Lv {card['lv']}")
    if card.get("ap") is not None or card.get("hp") is not None:
        parts.append(f"AP {card.get('ap', '—')} / HP {card.get('hp', '—')}")
    if card.get("ram") is not None:
        parts.append(f"RAM {card['ram']}")
    if card.get("power") is not None:
        parts.append(f"Power {card['power']}")
    if card.get("isEddiable"):
        parts.append("Eddiable")
    if card.get("dmg") is not None or card.get("pow") is not None:
        parts.append(f"DMG {card.get('dmg', '—')} / POW {card.get('pow', '—')}")
    if card.get("life") is not None:
        parts.append(f"Life {card['life']}")
    return " · ".join(parts)
