"""Select an encoding and run CP-SAT with common settings."""

import re

from ortools.sat.python import cp_model

from ..model import Cube, Solution
from . import compressed, original


def solve(
    cube: Cube,
    words: list[str],
    *,
    distinct: bool = False,
    required_words: list[str] | None = None,
    time_limit: float = 60,
    seed: int = 0,
    workers: int = 1,
    encoding: str = "compressed",
    log_search: bool = False,
) -> tuple[str, Solution | None]:
    required = sorted({word.lower() for word in (required_words or [])})
    if any(re.fullmatch("[a-z]{5}", word) is None for word in required):
        raise ValueError("Required words must be five ASCII letters")
    if required and encoding != "composer":
        raise ValueError("Required words are supported by the composer encoding")
    words = sorted(set(words) | set(required))
    if not words or any(re.fullmatch("[a-z]{5}", w) is None for w in words):
        raise ValueError("Expected nonempty vocabulary of lowercase five-letter words")
    if time_limit <= 0 or workers < 1:
        raise ValueError("Time limit and worker count must be positive")
    if encoding not in ("original", "compressed", "composer"):
        raise ValueError("Unknown encoding")
    # Re-discover geometry to reject invalid manually constructed masks/lines.
    if cube != Cube.from_cells(cube.cells):
        raise ValueError("Cube lines must match the complete lines in its cells")
    if encoding == "composer":
        from .composer import solve as solve_composer

        return solve_composer(
            cube,
            words,
            distinct=distinct,
            time_limit=time_limit,
            seed=seed,
            required_words=required,
        )
    compiled = (compressed if encoding == "compressed" else original).build(
        cube, sorted(set(words)), distinct
    )
    solver = cp_model.CpSolver()
    solver.parameters.max_time_in_seconds = time_limit
    solver.parameters.random_seed = seed
    solver.parameters.num_search_workers = workers
    solver.parameters.log_search_progress = log_search
    status = solver.solve(compiled.model)
    if status not in (cp_model.OPTIMAL, cp_model.FEASIBLE):
        return solver.status_name(status), None
    return solver.status_name(status), compiled.decode(solver)
