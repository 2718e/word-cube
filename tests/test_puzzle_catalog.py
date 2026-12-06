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
    assert len(puzzles) == 5
    assert {p["theme"]["title"] for p in puzzles} == {
        "Christmas",
        "Halloween",
        "Cats",
        "Dogs",
        "Birds",
    }
    assert len({p["id"] for p in puzzles}) == 5
    for puzzle in puzzles:
        assert puzzle["collection"] == "regular"
        assert puzzle["category"] == "mixed"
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


def test_holiday_generation_reproduces_published_fills():
    from src.build_puzzles import build_themed_puzzles

    published = json.loads(
        (Path(__file__).resolve().parents[1] / "frontend/src/puzzles.json").read_text()
    )
    generated = json.loads(json.dumps(build_themed_puzzles()))
    assert generated == [p for p in published if "theme" in p]


def test_generator_defaults_to_curated_vocabulary():
    from src.generate import DEFAULT_WORDS

    assert DEFAULT_WORDS.name == "curated_wordlist.md"
