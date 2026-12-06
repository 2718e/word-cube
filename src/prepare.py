"""Download a pinned vocabulary and retain its upstream redistribution notice."""

import hashlib
import json
import re
from pathlib import Path
from urllib.request import urlopen

REVISION = "255b9469c4dad99a3b95cc4ddbe139b3d3747868"
BASE = f"https://raw.githubusercontent.com/tabatkins/wordle-list/{REVISION}/"


def normalize(raw):
    return sorted(
        {
            w.strip().lower()
            for w in raw.decode("utf-8").splitlines()
            if re.fullmatch("[a-z]{5}", w.strip().lower())
        }
    )


def main():
    from datetime import UTC, datetime

    target = Path("data")
    target.mkdir(exist_ok=True)
    raw = urlopen(BASE + "words", timeout=30).read()
    license_data = urlopen(BASE + "LICENSE", timeout=30).read()
    normalized = ("\n".join(normalize(raw)) + "\n").encode()
    (target / "upstream-words.txt").write_bytes(raw)
    (target / "LICENSE.wordle-list").write_bytes(license_data)
    (target / "words.txt").write_bytes(normalized)
    metadata = {
        "source": BASE + "words",
        "revision": REVISION,
        "retrieved_utc": datetime.now(UTC).isoformat(),
        "license": "MIT",
        "license_url": BASE + "LICENSE",
        "raw_sha256": hashlib.sha256(raw).hexdigest(),
        "normalized_sha256": hashlib.sha256(normalized).hexdigest(),
        "word_count": len(normalize(raw)),
        "normalization": "UTF-8 lines; strip whitespace; lowercase; retain ASCII [a-z]{5}; deduplicate; sort; final newline",
    }
    (target / "vocabulary.json").write_text(json.dumps(metadata, indent=2) + "\n")
    print(json.dumps(metadata, indent=2))


if __name__ == "__main__":
    main()
