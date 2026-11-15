# Word cube project

Product context is in [brief.md](brief.md). The next implementation task has not been selected. The retained code prepares a pinned vocabulary; there is currently no solver or validator implementation.

Requires Python 3.11+ and uv. Run from the repository root:

```sh
UV_PROJECT_ENVIRONMENT=.venv-agent-container uv sync
./run_checks
```

`run_checks` creates or updates `.venv-agent-container` and runs unittest discovery in `tests/`. The current shared setup discovers zero tests; a successful check here verifies the entry point, not task acceptance. New tests should follow unittest discovery conventions (`test*.py`; nested test directories should be importable packages).

To refresh the vocabulary (requires network access and updates its retrieval timestamp):

```sh
UV_PROJECT_ENVIRONMENT=.venv-agent-container uv run python src/prepare.py
```

The existing checked-in data supports offline use. Preparation downloads an immutable revision of tabatkins/wordle-list, retains its MIT notice, and writes raw words, normalized words, and provenance/checksums to `data/`. Run it from this directory. The vocabulary includes obscure and inflected words; membership does not establish common usage or current game acceptance.
