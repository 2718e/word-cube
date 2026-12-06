"""Check published puzzles against their geometry and curated vocabulary."""

import hashlib
import json
from pathlib import Path

from src.generate import load_words
from src.model import Cube


def test_catalog():
    root = Path(__file__).resolve().parents[1]
    puzzles = json.loads((root / "frontend/src/puzzles.json").read_text())
    vocabulary = set(load_words(root / "curated_wordlist.md"))
    cube = Cube.geometry("hollow-punched")
    assert len(puzzles) == 8
    assert len({p["id"] for p in puzzles}) == 8
    legacy = [p for p in puzzles if "theme" not in p]
    assert len(legacy) == 6
    for category in ("consistent", "mixed"):
        assert sum(p["category"] == category for p in legacy) == 3
    for puzzle in puzzles:
        assert puzzle["collection"] == "regular"
        if "theme" not in puzzle:
            assert puzzle["releaseDate"] == "2026-12-06"
            label = "Stable" if puzzle["category"] == "consistent" else "Twists"
            assert puzzle["name"] == f"{label} {int(puzzle['id'].split('-')[-1])}"
        letters = {tuple(c["position"]): c["letter"].lower() for c in puzzle["cells"]}
        assert set(letters) == set(cube.cells)
        assert len(puzzle["slots"]) == len(cube.lines)
        assert {frozenset(map(tuple, s["cells"])) for s in puzzle["slots"]} == {
            frozenset(line.cells) for line in cube.lines
        }
        answers = [
            "".join(letters[tuple(c)] for c in slot["cells"])
            for slot in puzzle["slots"]
        ]
        assert set(answers) <= vocabulary | {
            w.lower() for w in puzzle.get("theme", {}).get("words", [])
        }
        assert {w.lower() for w in puzzle.get("theme", {}).get("words", [])} <= set(
            answers
        )
        assert len(set(answers)) == len(answers)
        forward = [slot["cells"][0] < slot["cells"][-1] for slot in puzzle["slots"]]
        if puzzle["category"] == "consistent":
            assert all(forward)
        else:
            assert any(forward) and not all(forward)


def test_legacy_solutions_unchanged():
    puzzles = json.loads(
        (Path(__file__).resolve().parents[1] / "frontend/src/puzzles.json").read_text()
    )
    expected = {
        "consistent-001": "852c7e0baa91e82ad8cbd026518697d09cdcb61952cf0778ad9c9b847268c28d",
        "consistent-002": "82e2acbb659190b0e11c304decc976574ea4ade29bf83220abf1d981f56e9603",
        "consistent-003": "86692e5136ccd58453b2cfc3658516004c5cda263904080da739e0b4ae8a3d43",
        "mixed-001": "6ed3d8935441bd89e2c584d56e5375ae3528528c76b0be5aa422f463332bdd3f",
        "mixed-002": "afa601662265b6943608033346d4922fe48b79b5c2ec38bb68904fd5e9e49169",
        "mixed-003": "aa3dabaf4e65e2d525e0f633733500a8adeacaa619b85450332c9f44bd3ef7a0",
        "christmas-2026": "809cea632789e45189f04014a9868c474a2c7c7a91c681995aea4e27d84ca423",
        "halloween-2026": "96d8b940755da5375d20df777f606168160e40d1fb2e8f9e9f3a81afe33cb0db",
    }
    for puzzle in puzzles:
        if puzzle["id"] in expected:
            assert (
                hashlib.sha256(
                    json.dumps(
                        [puzzle["cells"], puzzle["slots"]], sort_keys=True
                    ).encode()
                ).hexdigest()
                == expected[puzzle["id"]]
            )


def test_holiday_generation_reproduces_published_fills():
    from src.build_puzzles import build_holidays

    published = json.loads(
        (Path(__file__).resolve().parents[1] / "frontend/src/puzzles.json").read_text()
    )
    generated = json.loads(json.dumps(build_holidays()))
    assert generated == [p for p in published if "theme" in p]
