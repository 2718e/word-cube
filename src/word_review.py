"""Export frequency rankings and flag disagreements with independent LLM estimates."""

import argparse
import csv
import hashlib
import json
import re
from pathlib import Path
from typing import Any

from wordfreq import zipf_frequency


def five_letter_words(path: Path) -> list[str]:
    return sorted(
        {
            w.upper()
            for line in path.read_text().splitlines()
            if re.fullmatch(r"[A-Za-z]{5}", w := line.strip())
        }
    )


def write_csv(path: Path, fields: list[str], rows: list[dict[str, Any]]):
    path.parent.mkdir(parents=True, exist_ok=True)
    with path.open("w", newline="") as stream:
        writer = csv.DictWriter(stream, fieldnames=fields)
        writer.writeheader()
        writer.writerows(rows)


def export(source: Path, output: Path, wordlist: Path):
    words = five_letter_words(source)
    if not words:
        raise ValueError("No five-letter ASCII words in input")
    rows: list[dict[str, Any]] = [
        {"word": w, "commonality": zipf_frequency(w.lower(), "en")} for w in words
    ]
    rows.sort(key=lambda row: (-row["commonality"], row["word"]))
    write_csv(output, ["word", "commonality"], rows)
    wordlist.parent.mkdir(parents=True, exist_ok=True)
    wordlist.write_text("\n".join(words) + "\n")


def read_scores(
    path: Path, key: str, columns: list[str]
) -> dict[str, dict[str, float]]:
    import math

    result: dict[str, dict[str, float]] = {}
    with path.open(newline="") as stream:
        reader = csv.DictReader(stream)
        if reader.fieldnames != [key, *columns]:
            raise ValueError(f"{path}: expected columns {[key, *columns]}")
        for row in reader:
            word = row[key]
            if word is None:
                raise ValueError(f"{path}: missing word")
            if not re.fullmatch(r"[A-Z]{5}", word) or word in result:
                raise ValueError(f"{path}: invalid or duplicate word {word!r}")
            scores = {c: float(row[c]) for c in columns}
            if any(
                not math.isfinite(v) or v < 0 or v > (8 if c == "commonality" else 1)
                for c, v in scores.items()
            ):
                raise ValueError(f"{path}: invalid scores for {word}")
            if "p_avg" in scores and scores["p_avg"] > scores["p_1sd"]:
                raise ValueError(f"{path}: p_1sd below p_avg for {word}")
            result[word] = scores
    if not result:
        raise ValueError(f"{path}: empty input")
    return result


def percentiles(scores: dict[str, float]) -> dict[str, float]:
    """Ascending midrank percentiles; ties share a rank, singleton gets .5."""
    groups: dict[float, list[str]] = {}
    for word, score in scores.items():
        groups.setdefault(score, []).append(word)
    result = {}
    offset = 0
    for score in sorted(groups):
        words = groups[score]
        rank = (
            (offset + (len(words) - 1) / 2) / (len(scores) - 1)
            if len(scores) > 1
            else 0.5
        )
        result.update({word: rank for word in words})
        offset += len(words)
    return result


def compare(frequency: Path, llm: Path, output: Path, rank_gap: float = 0.30):
    if not 0 < rank_gap <= 1:
        raise ValueError("rank-gap must be in (0,1]")
    freq = read_scores(frequency, "word", ["commonality"])
    estimates = read_scores(llm, "words", ["p_avg", "p_1sd"])
    if freq.keys() != estimates.keys():
        raise ValueError(
            f"Word sets differ: {len(freq.keys() - estimates.keys())} missing LLM, {len(estimates.keys() - freq.keys())} extra LLM"
        )
    ranks = {
        column: percentiles({w: values[column] for w, values in source.items()})
        for source, columns in [
            (freq, ["commonality"]),
            (estimates, ["p_avg", "p_1sd"]),
        ]
        for column in columns
    }
    rows: list[dict[str, Any]] = []
    for word, scores in freq.items():
        f = scores["commonality"]
        a, s = estimates[word]["p_avg"], estimates[word]["p_1sd"]
        gaps = {
            c: abs(ranks["commonality"][word] - ranks[c][word])
            for c in ["p_avg", "p_1sd"]
        }
        reasons = []
        if f >= 4 and a <= 0.60:
            reasons.append("common_but_low_avg")
        if f >= 4 and s <= 0.80:
            reasons.append("common_but_low_1sd")
        if f <= 2 and a >= 0.85:
            reasons.append("rare_but_known_avg")
        if f <= 2 and s >= 0.95:
            reasons.append("rare_but_known_1sd")
        reasons.extend(f"rank_gap_{c}" for c, gap in gaps.items() if gap >= rank_gap)
        if reasons:
            rows.append(
                {
                    "word": word,
                    **scores,
                    **estimates[word],
                    "frequency_percentile": ranks["commonality"][word],
                    "avg_percentile": ranks["p_avg"][word],
                    "1sd_percentile": ranks["p_1sd"][word],
                    "avg_rank_gap": gaps["p_avg"],
                    "1sd_rank_gap": gaps["p_1sd"],
                    "reasons": ";".join(reasons),
                    "review_decision": "",
                    "review_notes": "",
                }
            )
    rows.sort(
        key=lambda row: (-max(row["avg_rank_gap"], row["1sd_rank_gap"]), row["word"])
    )
    fields = [
        "word",
        "commonality",
        "p_avg",
        "p_1sd",
        "frequency_percentile",
        "avg_percentile",
        "1sd_percentile",
        "avg_rank_gap",
        "1sd_rank_gap",
        "reasons",
        "review_decision",
        "review_notes",
    ]
    write_csv(output, fields, rows)
    print(f"Flagged {len(rows)} of {len(freq)} words: {output}")


def merge(wordlist: Path, batches: Path, output: Path):
    """Merge complete batches only, rejecting overlap and missing words."""
    words = five_letter_words(wordlist)
    combined: dict[str, dict[str, float]] = {}
    manifest = []
    for source in sorted(batches.glob("[0-9][0-9].txt")):
        scores_path = source.with_suffix(".csv")
        expected = five_letter_words(source)
        scores = read_scores(scores_path, "words", ["p_avg", "p_1sd"])
        if list(scores) != expected:
            raise ValueError(f"{scores_path}: incomplete or unordered batch")
        if combined.keys() & scores.keys():
            raise ValueError(f"{scores_path}: overlapping batches")
        combined.update(scores)
        manifest.append(
            {
                "input": str(source),
                "input_sha256": hashlib.sha256(source.read_bytes()).hexdigest(),
                "output": str(scores_path),
                "output_sha256": hashlib.sha256(scores_path.read_bytes()).hexdigest(),
                "count": len(scores),
            }
        )
    if not words or set(words) != combined.keys():
        raise ValueError("Merged batches do not cover the full input exactly")
    write_csv(
        output,
        ["words", "p_avg", "p_1sd"],
        [{"words": w, **combined[w]} for w in words],
    )
    metadata = {
        "model": "gpt-6.1-terra",
        "reasoning_effort": "low",
        "instructions": "docs/word-list/llm-instructions.md",
        "instructions_sha256": hashlib.sha256(
            Path("docs/word-list/llm-instructions.md").read_bytes()
        ).hexdigest(),
        "input_sha256": hashlib.sha256(wordlist.read_bytes()).hexdigest(),
        "output_sha256": hashlib.sha256(output.read_bytes()).hexdigest(),
        "count": len(words),
        "batches": manifest,
        "limitations": "Subjective model estimates, not survey-calibrated; see individual batch metadata for scales and limitations.",
    }
    output.with_name(output.stem + "-metadata.json").write_text(
        json.dumps(metadata, indent=2) + "\n"
    )
    print(f"Merged {len(words)} annotated words: {output}")


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    commands = parser.add_subparsers(dest="command", required=True)
    export_parser = commands.add_parser("frequency")
    export_parser.add_argument(
        "--input", type=Path, default=Path("data/words-wordnik.txt")
    )
    export_parser.add_argument(
        "--output", type=Path, default=Path("data/word-review/frequency.csv")
    )
    export_parser.add_argument(
        "--wordlist", type=Path, default=Path("data/word-review/words-five-letter.txt")
    )
    merge_parser = commands.add_parser("merge")
    merge_parser.add_argument(
        "--wordlist", type=Path, default=Path("data/word-review/words-five-letter.txt")
    )
    merge_parser.add_argument(
        "--batches", type=Path, default=Path("data/word-review/batches")
    )
    merge_parser.add_argument(
        "--output", type=Path, default=Path("data/word-review/llm.csv")
    )
    review_parser = commands.add_parser("compare")
    review_parser.add_argument(
        "--frequency", type=Path, default=Path("data/word-review/frequency.csv")
    )
    review_parser.add_argument(
        "--llm", type=Path, default=Path("data/word-review/llm.csv")
    )
    review_parser.add_argument(
        "--output", type=Path, default=Path("data/word-review/review.csv")
    )
    review_parser.add_argument("--rank-gap", type=float, default=0.30)
    args = parser.parse_args()
    if args.command == "frequency":
        export(args.input, args.output, args.wordlist)
    elif args.command == "merge":
        merge(args.wordlist, args.batches, args.output)
    else:
        compare(args.frequency, args.llm, args.output, args.rank_gap)


if __name__ == "__main__":
    main()
