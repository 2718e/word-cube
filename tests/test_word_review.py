"""Check independent ranking, input coverage, and review selection."""

import csv

import pytest

from src.word_review import compare, export, merge, percentiles, read_scores, write_csv


def test_export_normalizes_filters_and_sorts(tmp_path, monkeypatch):
    source = tmp_path / "words.txt"
    source.write_text("apple\nAPPLE\nBRAVE\nword\nabcdef\n12345\ncaféé\n")
    monkeypatch.setattr(
        "src.word_review.zipf_frequency", lambda w, lang: {"apple": 3, "brave": 4}[w]
    )
    output, words = tmp_path / "frequency.csv", tmp_path / "five.txt"
    export(source, output, words)
    assert words.read_text() == "APPLE\nBRAVE\n"
    assert list(read_scores(output, "word", ["commonality"])) == ["BRAVE", "APPLE"]


def test_midrank_ties():
    assert percentiles({"a": 0, "b": 0, "c": 2}) == {"a": 0.25, "b": 0.25, "c": 1}
    assert percentiles({"a": 0, "b": 0}) == {"a": 0.5, "b": 0.5}
    assert percentiles({"a": 0}) == {"a": 0.5}


def test_compare_flags_both_directions_and_leaves_review_fields(tmp_path):
    frequency, llm, output = [tmp_path / name for name in ["f.csv", "l.csv", "r.csv"]]
    write_csv(
        frequency,
        ["word", "commonality"],
        [
            {"word": "APPLE", "commonality": 5},
            {"word": "BRAVE", "commonality": 1},
            {"word": "CHARM", "commonality": 3},
        ],
    )
    write_csv(
        llm,
        ["words", "p_avg", "p_1sd"],
        [
            {"words": "APPLE", "p_avg": 0.2, "p_1sd": 0.5},
            {"words": "BRAVE", "p_avg": 0.95, "p_1sd": 0.99},
            {"words": "CHARM", "p_avg": 0.8, "p_1sd": 0.9},
        ],
    )
    compare(frequency, llm, output)
    with output.open() as stream:
        rows = {r["word"]: r for r in csv.DictReader(stream)}
    assert set(rows) == {"APPLE", "BRAVE"}
    assert "common_but_low_avg" in rows["APPLE"]["reasons"]
    assert "rare_but_known_1sd" in rows["BRAVE"]["reasons"]
    assert rows["BRAVE"]["review_decision"] == ""
    write_csv(
        llm,
        ["words", "p_avg", "p_1sd"],
        [{"words": "APPLE", "p_avg": 0.2, "p_1sd": 0.5}],
    )
    with pytest.raises(ValueError, match="Word sets differ"):
        compare(frequency, llm, output)


@pytest.mark.parametrize("values", [("nan", 0.5), (0.8, 0.2), (-0.1, 0.5), (0.5, 1.1)])
def test_reject_invalid_probabilities(tmp_path, values):
    path = tmp_path / "llm.csv"
    write_csv(
        path,
        ["words", "p_avg", "p_1sd"],
        [{"words": "APPLE", "p_avg": values[0], "p_1sd": values[1]}],
    )
    with pytest.raises(ValueError):
        read_scores(path, "words", ["p_avg", "p_1sd"])


def test_merge_rejects_missing_and_overlapping_batches(tmp_path):
    words = tmp_path / "words.txt"
    words.write_text("APPLE\nBRAVE\n")
    batches = tmp_path / "batches"
    batches.mkdir()
    (batches / "01.txt").write_text("APPLE\n")
    write_csv(
        batches / "01.csv",
        ["words", "p_avg", "p_1sd"],
        [{"words": "APPLE", "p_avg": 0.9, "p_1sd": 0.99}],
    )
    with pytest.raises(ValueError, match="full input"):
        merge(words, batches, tmp_path / "out.csv")
    (batches / "02.txt").write_text("APPLE\n")
    write_csv(
        batches / "02.csv",
        ["words", "p_avg", "p_1sd"],
        [{"words": "APPLE", "p_avg": 0.9, "p_1sd": 0.99}],
    )
    with pytest.raises(ValueError, match="overlapping"):
        merge(words, batches, tmp_path / "out.csv")
    (batches / "02.txt").write_text("BRAVE\n")
    with pytest.raises(ValueError, match="incomplete or unordered"):
        merge(words, batches, tmp_path / "out.csv")
    write_csv(
        batches / "02.csv",
        ["words", "p_avg", "p_1sd"],
        [{"words": "BRAVE", "p_avg": 0.8, "p_1sd": 0.95}],
    )
    merge(words, batches, tmp_path / "out.csv")
    assert list(read_scores(tmp_path / "out.csv", "words", ["p_avg", "p_1sd"])) == [
        "APPLE",
        "BRAVE",
    ]
    assert (tmp_path / "out-metadata.json").exists()
