"""Generate the regular and holiday frontend puzzles using Crossword Composer."""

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


def build_puzzles() -> list[dict[str, Any]]:
    words = load_words(ROOT / "curated_wordlist.md")
    vocabulary = set(words)
    cube = Cube.geometry("hollow-punched")
    puzzles: list[dict[str, Any]] = []
    for mode in ("consistent", "mixed"):
        candidates = (
            words
            if mode == "consistent"
            else sorted(vocabulary | {word[::-1] for word in words})
        )
        count = 0
        for seed in range(100):
            status, solution = solve(
                cube,
                candidates,
                encoding="composer",
                distinct=True,
                seed=seed,
                time_limit=20,
            )
            print(f"{mode} seed {seed}: {status}", flush=True)
            if solution is None:
                continue
            slots = []
            answers = []
            reversed_count = 0
            for index, line in enumerate(cube.lines):
                cells = line.cells
                answer = solution.word(line)
                if answer not in vocabulary:
                    cells = cells[::-1]
                    answer = answer[::-1]
                    reversed_count += 1
                answers.append(answer)
                slots.append({"id": f"{line.axis}:{index}", "cells": cells})
            # Reversed candidates represent the same answer: reject duplicate
            # answers after decoding rather than publishing a repeated word.
            if len(set(answers)) != len(answers):
                continue
            if mode == "mixed" and not 0 < reversed_count < len(slots):
                continue
            signature = sorted(solution.letters.items())
            if any(
                p["cells"]
                == [
                    {"position": list(cell), "letter": letter.upper()}
                    for cell, letter in signature
                ]
                for p in puzzles
            ):
                continue
            count += 1
            puzzles.append(
                {
                    "id": f"{mode}-{count:03}",
                    "name": f"{'Stable' if mode == 'consistent' else 'Twists'} {count}",
                    "releaseDate": "2026-12-06",
                    "collection": "regular",
                    "category": mode,
                    "type": "hollow-punched",
                    "seed": seed,
                    "cells": [
                        {"position": list(cell), "letter": letter.upper()}
                        for cell, letter in signature
                    ],
                    "slots": slots,
                }
            )
            if count == 3:
                break
        if count != 3:
            raise RuntimeError(f"Could not generate three {mode} puzzles")
    for puzzle in puzzles:
        letters = {tuple(cell["position"]): cell["letter"] for cell in puzzle["cells"]}
        answers = {
            "".join(letters[tuple(cell)] for cell in slot["cells"])
            for slot in puzzle["slots"]
        }
        puzzle.update(validate_metadata(puzzle, answers))
    return puzzles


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


def build_holidays() -> list[dict[str, Any]]:
    words = load_words(ROOT / "curated_wordlist.md")
    cube = Cube.geometry("hollow-punched")
    result = []
    for identity, title, date, required, pattern, colors, shape in HOLIDAYS:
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
            slots = []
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


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument(
        "--holidays",
        action="store_true",
        help="Replace only holiday entries, preserving legacy migration",
    )
    args = parser.parse_args()
    output = ROOT / "frontend/src/puzzles.json"
    if args.holidays:
        existing = json.loads(output.read_text())
        identities = {holiday[0] for holiday in HOLIDAYS}
        puzzles = [p for p in existing if p["id"] not in identities] + build_holidays()
    else:
        puzzles = build_puzzles() + build_holidays()
    output.write_text(json.dumps(puzzles, indent=2) + "\n")
