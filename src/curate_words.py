"""Combine frequency scores and human overrides into an uppercase word list."""

import argparse
import re
from pathlib import Path

from src.word_review import read_scores

HUMAN = Path("data/word-review/from_human")


def read_overrides(paths: list[Path]) -> set[str]:
    words: set[str] = set()
    for path in paths:
        for number, line in enumerate(path.read_text().splitlines(), 1):
            word = line.strip().strip("`").upper()
            if not word:
                continue
            if re.fullmatch(r"[A-Z]+", word) and len(word) != 5:
                print(f"Ignoring non-five-letter entry {path}:{number}: {word}")
                continue
            if not re.fullmatch(r"[A-Z]{5}", word):
                raise ValueError(
                    f"{path}:{number}: expected a five-letter word: {line!r}"
                )
            words.add(word)
    return words


def curate(frequency: Path, includes: list[Path], excludes: list[Path], output: Path):
    scores = read_scores(frequency, "word", ["commonality"])
    included = read_overrides(includes)
    excluded = read_overrides(excludes)
    baseline = {word for word, values in scores.items() if values["commonality"] >= 2}
    words = sorted((baseline | included) - excluded)
    output.parent.mkdir(parents=True, exist_ok=True)
    output.write_text("\n".join(words) + ("\n" if words else ""))
    print(f"Wrote {len(words)} unique words to {output}")
    print(
        f"Baseline >= 2: {len(baseline)}; explicit inclusions: {len(included)}; exclusions: {len(excluded)}"
    )
    conflicts = included & excluded
    print(f"Inclusion/exclusion conflicts (excluded): {len(conflicts)}")
    if conflicts:
        print(" ".join(sorted(conflicts)))


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument(
        "--frequency", type=Path, default=Path("data/word-review/frequency.csv")
    )
    parser.add_argument(
        "--include",
        type=Path,
        nargs="+",
        default=[
            HUMAN / "included_below_2_common.txt",
            HUMAN / "included_discrepancy_words.txt",
        ],
    )
    parser.add_argument(
        "--exclude",
        type=Path,
        nargs="+",
        default=[HUMAN / "excluded_greater_2_common.txt"],
    )
    parser.add_argument("--output", type=Path, default=Path("curated_wordlist.md"))
    args = parser.parse_args()
    curate(args.frequency, args.include, args.exclude, args.output)


if __name__ == "__main__":
    main()
