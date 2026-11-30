"""Full five-letter table for every word line."""

from ortools.sat.python import cp_model

from ..model import Cube, Solution
from .common import CompiledPuzzle


def build(cube: Cube, vocabulary: list[str], distinct: bool) -> CompiledPuzzle:
    model = cp_model.CpModel()
    letters = {c: model.new_int_var(0, 25, f"letter_{c}") for c in cube.cells}
    # A table row is (word ID, first letter, ..., fifth letter).
    allowed = [
        (i, *(ord(c) - ord("a") for c in word)) for i, word in enumerate(vocabulary)
    ]
    word_ids = []
    for line in cube.lines:
        word_id = model.new_int_var(
            0, len(vocabulary) - 1, f"word_{line.axis}_{line.cells[0]}"
        )
        model.add_allowed_assignments(
            [word_id, *(letters[c] for c in line.cells)], allowed
        )
        word_ids.append(word_id)
    if distinct:
        model.add_all_different(word_ids)

    def decode(solver: cp_model.CpSolver) -> Solution:
        return Solution(
            {c: chr(ord("a") + solver.value(v)) for c, v in letters.items()}
        )

    return CompiledPuzzle(model, decode)
