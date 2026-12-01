"""Prepare pinned Wordnik vocabularies, including a frequency-filtered list."""

import argparse
import hashlib
import json
import re
from datetime import UTC, datetime
from pathlib import Path
from urllib.request import urlopen

from wordfreq import zipf_frequency

REVISION = "46e6215d0f90356afe9c8ba4be347e7e98cb425c"
BASE = f"https://raw.githubusercontent.com/wordnik/wordlist/{REVISION}/"


def filter_by_frequency(
    words: list[str], drop_percent: float
) -> tuple[list[str], float]:
    """Keep the most frequent words, retaining all ties at the cutoff."""
    if not 0 <= drop_percent < 100 or not words:
        raise ValueError("Drop percentage must be at least 0 and less than 100")
    scored = [(word, zipf_frequency(word, "en")) for word in words]
    scores = sorted((score for _, score in scored), reverse=True)
    keep = max(1, int(len(words) * (100 - drop_percent) / 100))
    cutoff = scores[keep - 1]
    return sorted(word for word, score in scored if score >= cutoff), cutoff


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--drop-percent", type=float, default=50)
    args = parser.parse_args()
    if not 0 <= args.drop_percent < 100:
        parser.error("--drop-percent must be at least 0 and less than 100")
    target = Path("data")
    target.mkdir(exist_ok=True)
    raw = urlopen(BASE + "wordlist-20210729.txt", timeout=30).read()
    license_data = urlopen(BASE + "LICENSE", timeout=30).read()
    words = sorted(
        {
            match.group(1).lower()
            for line in raw.decode("utf-8").splitlines()
            if (match := re.fullmatch(r'"([A-Za-z]{5})"', line.strip()))
        }
    )
    filtered, cutoff = filter_by_frequency(words, args.drop_percent)
    normalized = ("\n".join(words) + "\n").encode()
    filtered_data = ("\n".join(filtered) + "\n").encode()
    (target / "words-wordnik.txt").write_bytes(normalized)
    (target / "words-wordnik-familiar.txt").write_bytes(filtered_data)
    (target / "LICENSE.wordnik").write_bytes(license_data)
    metadata = {
        "source": BASE + "wordlist-20210729.txt",
        "revision": REVISION,
        "retrieved_utc": datetime.now(UTC).isoformat(),
        "license": "MIT",
        "license_url": BASE + "LICENSE",
        "raw_sha256": hashlib.sha256(raw).hexdigest(),
        "normalized_sha256": hashlib.sha256(normalized).hexdigest(),
        "word_count": len(words),
        "normalization": "UTF-8 lines; strip whitespace; extract quoted five ASCII letters; lowercase; deduplicate; sort; final newline",
        "frequency": {
            "source": "wordfreq 3.1.1, English, zipf_frequency default wordlist",
            "data_license": "CC BY-SA 4.0",
            "source_url": "https://github.com/rspeer/wordfreq",
            "requested_drop_percent": args.drop_percent,
            "cutoff_zipf_inclusive": cutoff,
            "ties": "retain all words at cutoff",
            "word_count": len(filtered),
            "sha256": hashlib.sha256(filtered_data).hexdigest(),
        },
    }
    (target / "vocabulary-wordnik.json").write_text(
        json.dumps(metadata, indent=2) + "\n"
    )
    print(json.dumps(metadata, indent=2))


if __name__ == "__main__":
    main()
