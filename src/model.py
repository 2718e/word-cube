"""Solver-independent cube geometry and filled solutions."""

from collections.abc import Iterable
from dataclasses import dataclass
from itertools import product

Cell = tuple[int, int, int]


@dataclass(frozen=True)
class WordLine:
    axis: str
    cells: tuple[Cell, ...]


@dataclass(frozen=True)
class Cube:
    cells: tuple[Cell, ...]
    lines: tuple[WordLine, ...]

    @classmethod
    def from_cells(cls, cells: Iterable[Cell]) -> "Cube":
        """Discover complete positive-axis five-cell lines in an occupancy mask."""
        occupied = set(cells)
        if not occupied or any(
            len(c) != 3 or any(v not in range(5) for v in c) for c in occupied
        ):
            raise ValueError("Expected nonempty set of coordinates in 0..4")
        lines = []
        for axis, name in enumerate(("x", "y", "z")):
            for a, b in product(range(5), repeat=2):
                line = []
                for position in range(5):
                    coordinates = [a, b]
                    coordinates.insert(axis, position)
                    line.append((coordinates[0], coordinates[1], coordinates[2]))
                if all(c in occupied for c in line):
                    lines.append(WordLine(name, tuple(line)))
        covered = {c for line in lines for c in line.cells}
        if covered != occupied:
            raise ValueError(
                "Every occupied cell must belong to a complete five-letter line"
            )
        return cls(tuple(sorted(occupied)), tuple(lines))

    @classmethod
    def punched(cls) -> "Cube":
        return cls.geometry("punched")

    @classmethod
    def geometry(cls, name: str) -> "Cube":
        if name not in (
            "punched",
            "full",
            "hollow-punched",
            "hollow-full",
            "edges-only",
        ):
            raise ValueError(f"Unknown geometry: {name}")
        return cls.from_cells(
            (x, y, z)
            for x, y, z in product(range(5), repeat=3)
            if ("punched" not in name or sum(v % 2 for v in (x, y, z)) < 2)
            and (name != "edges-only" or sum(v in (0, 4) for v in (x, y, z)) >= 2)
            and (not name.startswith("hollow") or any(v in (0, 4) for v in (x, y, z)))
        )


@dataclass(frozen=True)
class Solution:
    letters: dict[Cell, str]

    def word(self, line: WordLine) -> str:
        return "".join(self.letters[c] for c in line.cells)

    def slices(self) -> str:
        return "\n\n".join(
            f"z={z} ({'front' if z == 0 else 'back' if z == 4 else 'interior'})\n"
            + "\n".join(
                "".join(self.letters.get((x, y, z), ".") for x in range(5))
                for y in range(5)
            )
            for z in range(5)
        )
