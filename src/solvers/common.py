"""The shared contract between a model builder and the solver runner."""

from collections.abc import Callable
from dataclasses import dataclass

from ortools.sat.python import cp_model

from ..model import Solution


@dataclass
class CompiledPuzzle:
    model: cp_model.CpModel
    decode: Callable[[cp_model.CpSolver], Solution]
