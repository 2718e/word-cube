"""Generate the themed frontend puzzles using Crossword Composer."""

import argparse
import json
import time
from pathlib import Path
from typing import Any

from src.generate import load_words
from src.model import Cube
from src.puzzle_metadata import validate_metadata
from src.solvers import solve

ROOT = Path(__file__).resolve().parents[1]


HOLIDAYS = [
    (
        "christmas-2026",
        "Christmas",
        "2026-12-25",
        ["MERRY", "JOLLY", "SANTA", "GIFTS", "JESUS"],
        "stripes",
        ["#ff0000", "#008000"],
        "star",
    ),
    (
        "halloween-2026",
        "Halloween",
        "2026-10-31",
        ["GHOST", "GHOUL", "TRICK", "TREAT"],
        "solid",
        ["#ff8000"],
        "skull",
    ),
]


THEMES = HOLIDAYS + [
    (
        "cats-2026",
        "Cats",
        "2026-12-06",
        ["MEOWS", "MIAOW", "CLAWS", "FLOOF"],
        "solid",
        ["#ff8000"],
        "cat",
    ),
    (
        "dogs-2026",
        "Dogs",
        "2026-12-06",
        ["WOOFS", "PUPPY", "BARKS", "BONES"],
        "solid",
        ["#c49a6c"],
        "paw",
    ),
    (
        "birds-2026",
        "Birds",
        "2026-12-06",
        ["WINGS", "FLIES", "CHIRP", "PECKS"],
        "solid",
        ["#008000"],
        "star",
    ),
]


def build_themed_puzzles(themes=THEMES) -> list[dict[str, Any]]:
    words = load_words(ROOT / "curated_wordlist.md")
    cube = Cube.geometry("hollow-punched")
    result = []
    for identity, title, date, required, pattern, colors, shape in themes:
        started = time.monotonic()
        vocabulary = set(words) | {word.lower() for word in required}
        candidates = sorted(vocabulary | {word[::-1] for word in vocabulary})
        for seed in range(100):
            status, solution = solve(
                cube,
                candidates,
                encoding="composer",
                distinct=True,
                seed=seed,
                time_limit=300,
                required_words=required,
            )
            print(
                f"{identity} seed {seed}: {status} in {time.monotonic() - started:.3f}s",
                flush=True,
            )
            if solution is None:
                continue
            slots: list[dict[str, Any]] = []
            answers = []
            for i, line in enumerate(cube.lines):
                answer = solution.word(line)
                reverse = answer not in vocabulary
                answers.append(answer[::-1] if reverse else answer)
                slots.append(
                    {
                        "id": f"{line.axis}:{i}",
                        "cells": line.cells[::-1] if reverse else line.cells,
                    }
                )
            if len(set(answers)) == len(answers) and any(
                slot["cells"][0] > slot["cells"][-1] for slot in slots
            ):
                break
        else:
            raise RuntimeError(f"Could not generate {identity}: {status}")
        assert solution is not None
        puzzle = {
            "id": identity,
            "releaseDate": date,
            "collection": "regular",
            "category": "mixed",
            "type": "hollow-punched",
            "seed": seed,
            "theme": {
                "title": title,
                "words": required,
                "titleStyle": {"pattern": pattern, "colors": colors},
                "celebrationShape": shape,
            },
            "cells": [
                {"position": list(cell), "letter": letter.upper()}
                for cell, letter in sorted(solution.letters.items())
            ],
            "slots": slots,
        }
        puzzle.update(validate_metadata(puzzle, {answer.upper() for answer in answers}))
        result.append(puzzle)
    return result


def build_holidays() -> list[dict[str, Any]]:
    return build_themed_puzzles(HOLIDAYS)


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument(
        "--holidays",
        action="store_true",
        help="Regenerate holidays while retaining other themed entries",
    )
    args = parser.parse_args()
    output = ROOT / "frontend/src/puzzles.json"
    if args.holidays:
        existing = json.loads(output.read_text())
        identities = {holiday[0] for holiday in HOLIDAYS}
        puzzles = [
            p for p in existing if "theme" in p and p["id"] not in identities
        ] + build_holidays()
    else:
        puzzles = build_themed_puzzles()
    output.write_text(json.dumps(puzzles, indent=2) + "\n")
