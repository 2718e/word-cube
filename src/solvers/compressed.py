"""Group words by crossing letters and preserve distinct-word capacity."""

from collections import defaultdict

from ortools.sat.python import cp_model

from ..model import Cell, Cube, Solution
from .common import CompiledPuzzle


def build(cube: Cube, vocabulary: list[str], distinct: bool) -> CompiledPuzzle:
    """Solve only crossing letters; disjoint word-ID intervals preserve capacity."""
    uses: dict[Cell, int] = defaultdict(int)
    for line in cube.lines:
        for cell in line.cells:
            uses[cell] += 1
    # Use a common signature layout across lines so word-ID groups stay disjoint.
    # Including a private position is safe, though it reduces compression.
    positions = tuple(
        i for i in range(5) if any(uses[line.cells[i]] > 1 for line in cube.lines)
    )
    # A lone word has no crossings; retain one position for a nonempty table.
    positions = positions or (0,)
    groups: dict[str, list[str]] = defaultdict(list)
    for word in vocabulary:
        groups["".join(word[i] for i in positions)].append(word)
    model = cp_model.CpModel()
    letters = {
        c: model.new_int_var(0, 25, f"crossing_{c}")
        for c in sorted(
            {
                cell
                for line in cube.lines
                for cell in tuple(line.cells[i] for i in positions)
            }
        )
    }
    ordered_words: list[str] = []
    rows = []
    for pattern, group in sorted(groups.items()):
        start = len(ordered_words)
        ordered_words.extend(group)
        row = tuple(ord(c) - ord("a") for c in pattern)
        rows.append((*row, start, len(ordered_words) - 1) if distinct else row)
    selections = []
    for index, line in enumerate(cube.lines):
        crossing = [letters[c] for c in tuple(line.cells[i] for i in positions)]
        if distinct:
            lower = model.new_int_var(0, len(vocabulary) - 1, f"lower_{index}")
            upper = model.new_int_var(0, len(vocabulary) - 1, f"upper_{index}")
            choice = model.new_int_var(0, len(vocabulary) - 1, f"choice_{index}")
            model.add_allowed_assignments([*crossing, lower, upper], rows)
            model.add(choice >= lower)
            model.add(choice <= upper)
            selections.append(choice)
        else:
            model.add_allowed_assignments(crossing, rows)
    if distinct:
        model.add_all_different(selections)

    def decode(solver: cp_model.CpSolver) -> Solution:
        result = {c: chr(ord("a") + solver.value(v)) for c, v in letters.items()}
        for index, line in enumerate(cube.lines):
            pattern = "".join(result[line.cells[i]] for i in positions)
            word = (
                ordered_words[solver.value(selections[index])]
                if distinct
                else groups[pattern][0]
            )
            for cell, letter in zip(line.cells, word, strict=True):
                result[cell] = letter
        return Solution(result)

    return CompiledPuzzle(model, decode)
