"""Translate coordinates to Composer's shared letter IDs and call Rust once."""

import random

from .. import _native
from ..model import Cube, Solution


def solve(
    cube: Cube, words: list[str], *, distinct: bool, time_limit: float, seed: int
) -> tuple[str, Solution | None]:
    ids = {cell: i for i, cell in enumerate(cube.cells)}
    slots = [[ids[cell] for cell in line.cells] for line in cube.lines]
    candidates = sorted(set(words))
    random.Random(seed).shuffle(candidates)
    status, letters = _native.solve(candidates, slots, distinct, time_limit)
    if letters is None:
        return status, None
    solution = Solution(dict(zip(cube.cells, letters, strict=True)))
    filled = [solution.word(line) for line in cube.lines]
    if not all(word in words for word in filled) or (
        distinct and len(set(filled)) != len(filled)
    ):
        raise RuntimeError("Native solver returned an invalid fill")
    return status, solution
