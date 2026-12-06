"""Translate coordinates to Composer's shared letter IDs and call Rust once."""

import random

from .. import _native
from ..model import Cube, Solution


def solve(
    cube: Cube,
    words: list[str],
    *,
    distinct: bool,
    time_limit: float,
    seed: int,
    required_words: list[str] | None = None,
) -> tuple[str, Solution | None]:
    ids = {cell: i for i, cell in enumerate(cube.cells)}
    slots = [[ids[cell] for cell in line.cells] for line in cube.lines]
    required = required_words or []
    candidates = sorted(set(words) | set(required))
    random.Random(seed).shuffle(candidates)
    status, letters = _native.solve(candidates, slots, distinct, time_limit, required)
    if letters is None:
        return status, None
    solution = Solution(dict(zip(cube.cells, letters, strict=True)))
    filled = [solution.word(line) for line in cube.lines]
    if (
        not set(required).issubset(filled)
        or not all(word in candidates for word in filled)
        or (distinct and len(set(filled)) != len(filled))
    ):
        raise RuntimeError("Native solver returned an invalid fill")
    return status, solution
