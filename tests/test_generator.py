"""Geometry and solver behavior, with independently checkable tiny vocabularies."""

from pathlib import Path

import pytest

from src.generate import load_words
from src.model import Cube
from src.solvers import solve


def test_geometry():
    cube = Cube.punched()
    assert len(cube.cells) == 81
    assert len(cube.lines) == 27
    assert {c for line in cube.lines for c in line.cells} == set(cube.cells)
    for z in (0, 4):
        assert [
            "".join("x" if (x, y, z) in cube.cells else " " for x in range(5))
            for y in range(5)
        ] == ["xxxxx", "x x x", "xxxxx", "x x x", "xxxxx"]
    assert all(
        len([line for line in cube.lines if line.axis == axis]) == 9
        for axis in ("x", "y", "z")
    )


@pytest.mark.parametrize("encoding", ["original", "compressed", "composer"])
def test_crossings_and_slice_order(encoding):
    # A nonconstant, symmetric word square extends along all three axes.
    cube = Cube.punched()
    words = ["abcde", "bcdea", "cdeab", "deabc", "eabcd"]
    status, solution = solve(cube, words, time_limit=5, encoding=encoding)
    assert status in ("OPTIMAL", "FEASIBLE")
    assert solution is not None
    assert all(solution.word(line) in words for line in cube.lines)
    slices = solution.slices().split("\n\n")
    assert len(slices) == 5
    for z, section in enumerate(slices):
        rows = section.splitlines()[1:]
        assert len(rows) == 5
        for y, row in enumerate(rows):
            assert len(row) == 5
            for x, letter in enumerate(row):
                assert letter == solution.letters.get((x, y, z), ".")


@pytest.mark.parametrize("encoding", ["original", "compressed", "composer"])
def test_distinct_and_impossible(encoding):
    cube = Cube.punched()
    assert solve(cube, ["aaaaa"], time_limit=5, encoding=encoding)[1] is not None
    assert solve(cube, ["aaaaa"], distinct=True, time_limit=5, encoding=encoding) == (
        "INFEASIBLE",
        None,
    )
    assert solve(cube, ["abcde"], time_limit=5, encoding=encoding) == (
        "INFEASIBLE",
        None,
    )


def test_load_words(tmp_path: Path):
    path = tmp_path / "words.txt"
    path.write_text("APPLE\napple\n abcde \nno\n12345\ncaféé\n")
    assert load_words(path) == ["abcde", "apple"]


@pytest.mark.parametrize("encoding", ["original", "compressed", "composer"])
def test_pattern_capacity(encoding):
    # All words share crossings aaa; only private letters distinguish them.
    words = [f"a{chr(97 + i // 26)}a{chr(97 + i % 26)}a" for i in range(27)]
    cube = Cube.punched()
    status, solution = solve(
        cube, words, distinct=True, encoding=encoding, time_limit=5
    )
    assert status in ("OPTIMAL", "FEASIBLE")
    assert solution is not None
    used = [solution.word(line) for line in cube.lines]
    assert len(set(used)) == 27
    assert set(used) == set(words)
    assert solve(cube, words[:26], distinct=True, encoding=encoding, time_limit=5) == (
        "INFEASIBLE",
        None,
    )


@pytest.mark.parametrize(
    "name,cells,lines",
    [
        ("edges-only", 44, 12),
        ("full", 125, 75),
        ("punched", 81, 27),
        ("hollow-full", 98, 48),
        ("hollow-punched", 74, 24),
    ],
)
@pytest.mark.parametrize("encoding", ["original", "compressed", "composer"])
def test_geometry_variants(name, cells, lines, encoding):
    cube = Cube.geometry(name)
    assert len(cube.cells) == cells
    assert len(cube.lines) == lines
    if name.startswith("hollow"):
        assert all(any(v in (0, 4) for v in cell) for cell in cube.cells)
    assert {c for line in cube.lines for c in line.cells} == set(cube.cells)
    # Nonconstant cyclic words exercise crossings at private and shared positions.
    words = ["abcde", "bcdea", "cdeab", "deabc", "eabcd"]
    status, solution = solve(cube, words, encoding=encoding, time_limit=5)
    assert status in ("OPTIMAL", "FEASIBLE")
    assert solution is not None
    assert set(solution.letters) == set(cube.cells)
    assert all(solution.word(line) in words for line in cube.lines)


@pytest.mark.parametrize("encoding", ["original", "compressed", "composer"])
def test_custom_single_line(encoding):
    cube = Cube.from_cells((x, 0, 0) for x in range(5))
    status, solution = solve(cube, ["apple"], distinct=True, encoding=encoding)
    assert status in ("OPTIMAL", "FEASIBLE")
    assert solution is not None
    assert solution.word(cube.lines[0]) == "apple"


def test_reject_uncovered_cells():
    with pytest.raises(ValueError, match="complete five-letter"):
        Cube.from_cells([(0, 0, 0)])


def test_edges_geometry():
    cube = Cube.geometry("edges-only")
    assert len(cube.cells) == 44 and len(cube.lines) == 12
    assert all(sum(v in (0, 4) for v in c) >= 2 for c in cube.cells)


def test_native_timeout_and_validation():
    from src import _native

    status, letters = _native.solve(["aaaaa"], [[0, 1, 2, 3, 4]], True, 1e-12)
    assert (status, letters) == ("UNKNOWN", None)
    with pytest.raises(ValueError):
        _native.solve(["bad"], [[0]], True, 1)


def test_composer_seed_randomizes_candidate_order():
    from src.solvers.composer import solve as solve_composer

    cube = Cube.from_cells((x, 0, 0) for x in range(5))
    words = ["apple", "bacon", "candy", "dream", "eagle", "flame"]
    first = solve_composer(cube, words, distinct=True, time_limit=5, seed=1)
    repeat = solve_composer(
        cube, list(reversed(words)), distinct=True, time_limit=5, seed=1
    )
    other = solve_composer(cube, words, distinct=True, time_limit=5, seed=3)
    assert first == repeat
    assert first[0] == other[0] == "FEASIBLE"
    assert first[1] != other[1]


def test_required_words_outside_dictionary():
    cube = Cube.from_cells((x, y, 0) for y in (0, 2) for x in range(5))
    status, solution = solve(
        cube, ["apple"], encoding="composer", required_words=["JOLLY", "SANTA", "jolly"]
    )
    assert status == "FEASIBLE"
    assert solution is not None
    assert {solution.word(line) for line in cube.lines} == {"jolly", "santa"}


def test_required_words_are_not_best_effort():
    cube = Cube.from_cells((x, 0, 0) for x in range(5))
    assert solve(
        cube, ["apple"], encoding="composer", required_words=["jolly", "santa"]
    ) == ("INFEASIBLE", None)
    for required in (["bad"], ["caféé"]):
        with pytest.raises(ValueError):
            solve(cube, ["apple"], encoding="composer", required_words=required)
    with pytest.raises(ValueError, match="composer"):
        solve(cube, ["apple"], required_words=["jolly"])
