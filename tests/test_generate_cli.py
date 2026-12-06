"""Direction defaults for the command-line generator."""

import sys
from unittest.mock import patch

import pytest

from src import generate


@pytest.mark.parametrize(
    ("arguments", "expected"),
    [([], ["abcde", "edcba"]), (["--mode", "consistent"], ["abcde"])],
)
def test_generation_direction_mode(tmp_path, monkeypatch, arguments, expected):
    words = tmp_path / "words.txt"
    words.write_text("abcde\n")
    monkeypatch.setattr(sys, "argv", ["generate", "--words", str(words), *arguments])
    with patch.object(generate, "solve", return_value=("UNKNOWN", None)) as solve:
        assert generate.main() == 1
    assert solve.call_args.args[1] == expected
