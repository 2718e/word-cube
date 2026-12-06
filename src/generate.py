"""Generate five-letter word cubes and print front-to-back slices."""

import argparse
import re
import sys
from pathlib import Path
from time import perf_counter

# Support both `python src/generate.py` and `python -m src.generate`.
if __package__ in (None, ""):
    sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from src.model import Cube, Solution
from src.solvers import solve

__all__ = ["Cube", "Solution", "load_words", "solve"]

DEFAULT_WORDS = Path(__file__).resolve().parents[1] / "curated_wordlist.md"


def load_words(path: Path) -> list[str]:
    words = sorted(
        {
            w.strip().lower()
            for w in path.read_text().splitlines()
            if re.fullmatch("[a-z]{5}", w.strip().lower())
        }
    )
    if not words:
        raise ValueError("Word list contains no five-letter ASCII words")
    return words


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--words", type=Path, default=DEFAULT_WORDS)
    parser.add_argument(
        "--required-word",
        action="append",
        default=[],
        help="Required five-letter answer (repeatable; composer only)",
    )
    parser.add_argument("--distinct", action="store_true")
    parser.add_argument(
        "--mode",
        choices=("mixed", "consistent"),
        default="mixed",
        help="mixed (default): words may run either way; consistent: forward only",
    )
    parser.add_argument("--time-limit", type=float, default=60)
    parser.add_argument("--seed", type=int, default=0)
    parser.add_argument("--workers", type=int, default=1)
    parser.add_argument(
        "--encoding",
        choices=("compressed", "original", "composer"),
        default="compressed",
    )
    parser.add_argument("--log-search", action="store_true")
    parser.add_argument(
        "--geometry",
        choices=("punched", "full", "hollow-punched", "hollow-full", "edges-only"),
        default="punched",
    )
    args = parser.parse_args()
    started = perf_counter()
    try:
        cube = Cube.geometry(args.geometry)
        words = load_words(args.words)
        vocabulary = set(words) | {word.lower() for word in args.required_word}
        if args.mode == "mixed":
            words = sorted(vocabulary | {word[::-1] for word in vocabulary})
        status, solution = solve(
            cube,
            words,
            distinct=args.distinct,
            required_words=args.required_word,
            time_limit=args.time_limit,
            seed=args.seed,
            workers=args.workers,
            encoding=args.encoding,
            log_search=args.log_search,
        )
    except (OSError, ValueError) as error:
        parser.error(str(error))
    print(f"Encoding: {args.encoding}; elapsed: {perf_counter() - started:.2f}s")
    print(f"{status}: {len(cube.cells)} cells, {len(cube.lines)} word lines")
    if solution is None:
        print(
            "No solution exists."
            if status == "INFEASIBLE"
            else "Search ended without a solution; this does not prove impossibility."
        )
        return 1
    print(solution.slices())
    print("\nWords (axis, starting coordinate):")
    for line in cube.lines:
        answer = solution.word(line)
        reverse = answer not in vocabulary
        print(
            f"{line.axis} {line.cells[-1] if reverse else line.cells[0]}: "
            f"{answer[::-1] if reverse else answer}"
        )
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
