# Independent frequency and familiarity review

The existing source is the pinned Wordnik list (see data/vocabulary-wordnik.json), with usage scores from pinned wordfreq 3.1.1. No game vocabulary is replaced by this workflow.

Run from the repository root with the project environment:

```sh
UV_PROJECT_ENVIRONMENT=.venv-agent-container uv run python -m src.word_review frequency
UV_PROJECT_ENVIRONMENT=.venv-agent-container uv run python -m src.word_review merge
UV_PROJECT_ENVIRONMENT=.venv-agent-container uv run python -m src.word_review compare
```

`frequency` filters the source to exactly five ASCII letters, uppercases, deduplicates and writes `data/word-review/words-five-letter.txt`. It writes `frequency.csv` with `word,commonality`, descending score with alphabetical tie breaks. Commonality is wordfreq's English Zipf score (log10 occurrences per billion words), not a probability of knowing a word. Zero includes words absent from its data. Source licensing remains in data/LICENSE.wordnik and data/NOTICE.wordfreq.

The independent model annotation instructions are in llm-instructions.md. `llm.csv` has `words,p_avg,p_1sd`; these are subjective lexical recognition probabilities, not measured population statistics. The higher-literacy population is operationally defined as about the 84th percentile. Neither score is inferred from the frequency CSV. Alphabetical batches permit incremental annotation; metadata and the saved task rubric record model settings and limitations. Exact model outputs may vary across reruns.

`compare` requires the exact same word set in both inputs and rejects duplicates, malformed words, nonfinite/out-of-range scores, or p_1sd below p_avg. It writes `review.csv`, one row per flagged word with both scores, percentile ranks, absolute rank gaps, reasons and blank review_decision/review_notes columns.

A word is flagged if ANY rule holds:

- Zipf >= 4 (roughly 10 per million) and p_avg <= .60 or p_1sd <= .80.
- Zipf <= 2 (roughly .1 per million) and p_avg >= .85 or p_1sd >= .95.
- Its frequency percentile differs from either probability percentile by at least .30 (30 percentile points). Override this with `--rank-gap`.

Percentiles ascend from least to most common/known within this five-letter list, using average ranks for ties. All-identical values receive .5; a singleton receives .5. The review queue sorts by largest rank gap first, then alphabetically. Cutoffs are review heuristics, not validated psychometric boundaries. In particular specialist corpus usage, proper names, homographs, regional vocabulary and inflections may explain disagreement. Review reasons help prioritize these cases. A coarse annotation scale creates large tied groups; rank differences then have correspondingly limited precision.

Use `--output` with a new filename when regenerating a review after adding manual decisions, to preserve those edits. No review choice is applied to the application automatically.
