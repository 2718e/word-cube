"""Checks for frequency cutoff behavior."""

from src import prepare_wordnik


def test_filter_keeps_cutoff_ties(monkeypatch):
    scores = {"alpha": 3.0, "bravo": 2.0, "charm": 2.0, "delta": 1.0}
    monkeypatch.setattr(prepare_wordnik, "zipf_frequency", lambda w, lang: scores[w])
    words, cutoff = prepare_wordnik.filter_by_frequency(list(scores), 50)
    assert words == ["alpha", "bravo", "charm"]
    assert cutoff == 2.0
