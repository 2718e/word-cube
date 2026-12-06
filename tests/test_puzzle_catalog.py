"""Check published puzzles against their geometry and curated vocabulary."""

import json
from pathlib import Path

from src.generate import load_words
from src.model import Cube


def test_catalog():
    root = Path(__file__).resolve().parents[1]
    puzzles = json.loads((root / "frontend/src/puzzles.json").read_text())
    vocabulary = set(load_words(root / "curated_wordlist.md"))
    cube = Cube.geometry("hollow-punched")
    assert len(puzzles) == 6
    assert len({p["id"] for p in puzzles}) == 6
    for category in ("consistent", "mixed"):
        assert sum(p["category"] == category for p in puzzles) == 3
    for puzzle in puzzles:
        assert puzzle["releaseDate"] == "2026-12-06"
        assert puzzle["collection"] == "regular"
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
        assert set(answers) <= vocabulary
        assert len(set(answers)) == len(answers)
        forward = [slot["cells"][0] < slot["cells"][-1] for slot in puzzle["slots"]]
        if puzzle["category"] == "consistent":
            assert all(forward)
        else:
            assert any(forward) and not all(forward)
