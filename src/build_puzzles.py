"""Generate the six curated frontend puzzles using Crossword Composer."""

import json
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


if __name__ == "__main__":
    output = ROOT / "frontend/src/puzzles.json"
    output.write_text(json.dumps(build_puzzles(), indent=2) + "\n")
