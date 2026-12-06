"""JSON metadata contract shared with frontend/src/puzzle-metadata.ts."""

import re
from datetime import date
from typing import Any


def validate_metadata(data: dict[str, Any], answers: set[str]) -> dict[str, Any]:
    """Validate serialized metadata; return a copy with legacy defaults."""
    result = dict(data)
    result.setdefault("collection", "regular")
    if result["collection"] != "regular":
        raise ValueError("collection must be regular")
    if "name" in result and (
        not isinstance(result["name"], str) or not result["name"].strip()
    ):
        raise ValueError("name must be nonempty")
    if "releaseDate" in result:
        value = result["releaseDate"]
        if not isinstance(value, str) or not re.fullmatch(r"\d{4}-\d{2}-\d{2}", value):
            raise ValueError("releaseDate must be YYYY-MM-DD")
        date.fromisoformat(value)
    if "theme" in result:
        theme = result["theme"]
        if not isinstance(theme, dict):
            raise ValueError("theme must be an object")
        if not isinstance(theme.get("title"), str) or not theme["title"].strip():
            raise ValueError("theme title must be nonempty")
        words = theme.get("words")
        if (
            not isinstance(words, list)
            or not words
            or any(
                not isinstance(w, str) or not re.fullmatch("[A-Z]{5}", w) for w in words
            )
            or len(set(words)) != len(words)
            or not set(words) <= answers
        ):
            raise ValueError("theme words must be unique uppercase puzzle answers")
        style = theme.get("titleStyle")
        if not isinstance(style, dict) or style.get("pattern") not in (
            "solid",
            "stripes",
        ):
            raise ValueError("titleStyle requires solid or stripes pattern")
        colors = style.get("colors")
        expected = 1 if style["pattern"] == "solid" else 2
        if (
            not isinstance(colors, list)
            or len(colors) != expected
            or any(
                not isinstance(c, str) or not re.fullmatch("#[0-9a-fA-F]{6}", c)
                for c in colors
            )
        ):
            raise ValueError("titleStyle colors must be hex RGB")
        if theme.get("celebrationShape") not in ("star", "skull", "cat", "paw"):
            raise ValueError("celebrationShape must be star, skull, cat or paw")
    return result
