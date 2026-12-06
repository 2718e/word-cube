# Cube generator

Run from the project root:

```sh
UV_PROJECT_ENVIRONMENT=.venv-agent-container uv run python src/generate.py --workers 4
```

The output contains five slices, front to back, and all 27 words with their axis and starting coordinate. A dot is a punched-out cell. Each slice has x increasing left to right and y increasing top to bottom. z increases from front to back; slices are not mirrored as an outside observer would see the back face.

Options: `--encoding compressed` (default) uses the crossing-pattern model; `--encoding original` retains the original full-word tables for experiments. `--log-search` enables CP-SAT progress and final search statistics. The CLI reports total elapsed time, including vocabulary loading and model construction. `--words PATH` selects another line-separated vocabulary; `--distinct` requires all 27 words to differ; `--time-limit 120` sets the solver's search budget in seconds; `--seed 1` changes its random seed; `--workers 4` enables parallel search. Default search uses one worker and seed zero. Seeds do not guarantee different solutions, and parallel runs are not reproducible. Model construction and solver setup add overhead beyond the search budget. Exit status is 0 for a solution, 1 for no solution found, and 2 for invalid arguments. UNKNOWN is not proof of impossibility.

## Geometry and constraints

`Cube.punched()` constructs the geometry without solver objects. A cell is an `(x, y, z)` tuple with each coordinate in 0..4. Punching four tunnels through each pair of opposite faces removes every cell with at least two odd coordinates. This leaves 81 cells. A `WordLine` is an ordered sequence of five remaining cells along one positive axis. There are nine such lines per axis, 27 total. Every remaining cell belongs to at least one line; cells with three even coordinates belong to three.

`solve()` offers two equivalent OR-Tools CP-SAT encodings:

- **Compressed (default):** For the original punched geometry, only positions 1, 3, and 5 intersect, leaving a 3×3×3 lattice of 27 letter variables. Words are grouped by these three letters. Each line has a table of supported crossing patterns. In distinct mode, each pattern also supplies the bounds of a disjoint interval of word IDs; the line chooses an ID within those bounds, and all 27 IDs must differ. Thus a pattern supported by k words can be used at most k times. After solving, the selected full words populate the private letters at positions 2 and 4. Without distinct mode, a deterministic representative word is chosen for each pattern.
- **Original:** Each of the 81 cells becomes an integer letter variable (a=0 through z=25). Each line gets a word ID and an allowed-assignment table containing `(word ID, letter 1, ..., letter 5)` for every vocabulary word. Distinct mode adds an all-different constraint on the word IDs.

The compressed reduction is exact: words in different pattern groups cannot be equal, and omitted positions impose no crossing constraints. The retained positions are now discovered from geometry. If a position intersects on any line, it is retained on every line, keeping the groups consistent for distinctness. Full cubes and full hollow cubes retain all five positions, so they do not benefit from pattern compression. Neither encoding imposes word preference, frequency scoring, or solution uniqueness.

The default `curated_wordlist.md` vocabulary is normalized to lowercase five-letter ASCII words and deduplicated. It includes rare words; vocabulary quality directly affects puzzle quality. Repeated words are allowed unless `--distinct` is set. This is a feasibility generator, not a uniform random sampler.

[example-solution.txt](example-solution.txt) is a full-vocabulary solution generated with four workers and a 45-second budget. It illustrates the default repeated-word mode.

OR-Tools reference: https://or-tools.github.io/docs/pdoc/ortools/sat/python/cp_model (allowed assignments and all-different constraints).

## Initial compressed-model experiment

The full vocabulary groups into 4,840 crossing patterns. A four-worker run with repeats allowed found a fill (saved in `example-compressed-solution.txt`). A distinct run with a 60-second search budget returned UNKNOWN, which does not establish infeasibility. These are individual exploratory runs, not a controlled performance benchmark. Search logging in a further distinct run showed a large internal symmetry graph during presolve; compact input tables do not necessarily produce a small internal SAT encoding.

## Crossword filling references

These solve the dictionary-and-crossings problem, as opposed to deriving answers from clues. They have not been integrated or benchmarked against this cube.

- [Crossword Composer](https://github.com/paulgb/crossword-composer/): Rust backtracking filler usable as a standalone library. Its input consists of ordered lists of shared letter IDs, independent of grid geometry, making it the most directly relevant integration candidate. Its documentation describes ordering constraints by overlap and indexing dictionary queries. Inspection of `src/solver.rs` confirms that its backtracking search rejects word IDs already used by previous lines.
- [Exet](https://github.com/viresh-ratnakar/exet): open-source crossword construction app. Autofill uses beam search and accounts for popularity, preferred fills, and duplicate avoidance. Useful for studying word-quality controls; failed beam search is not an impossibility proof. Adapting its grid assumptions would require work.
- [Harvard CS50 AI crossword project](https://cs50.harvard.edu/ai/projects/3/crossword/): clear specification of arc consistency (AC-3), backtracking, minimum-remaining-values selection, and least-constraining-value ordering. Educational starter material, not a ready-to-use high-performance library. A useful blueprint for a small Python solver over our existing word lines.

For this cube, a custom candidate-pattern search with crossing propagation and pattern-capacity tracking is a reasonable next independent experiment. Its performance remains unmeasured.

The diagnostic run (`--distinct --workers 4 --seed 1 --time-limit 30 --log-search`) stopped after presolve, before any search branches. It expanded to 262,170 variables and 656,992 constraints. See `compressed-distinct-search.log` for the full log. This specifically identifies encoding/presolve cost as a problem for that run, rather than evidence that the dictionary cannot fill the cube. The diagnostic run preceded removal of unused letter variables; those were unconstrained and did not change the feasible fills.


## Source layout and geometry experiments

- `src/model.py`: coordinates, word lines, geometry construction, and solution rendering; no solver dependency.
- `src/solvers/original.py`: full-word CP-SAT model builder.
- `src/solvers/compressed.py`: crossing-pattern CP-SAT model builder.
- `src/solvers/common.py`: compiled model and decoding contract.
- `src/solvers/__init__.py`: validation, encoding selection, common solver settings.
- `src/generate.py`: vocabulary loading and CLI.

Examples:

```sh
UV_PROJECT_ENVIRONMENT=.venv-agent-container uv run src/generate.py --geometry hollow-punched --distinct --workers 4
UV_PROJECT_ENVIRONMENT=.venv-agent-container uv run src/generate.py --geometry hollow-full --encoding original --workers 4
```

`--geometry` accepts `punched` (default), `full`, `hollow-punched`, or `hollow-full`. Hollowing retains precisely the cells where at least one coordinate equals 0 or 4. Complete surviving five-cell lines become word slots; interrupted lines and shorter fragments do not. All retained cells in these presets belong to complete word lines. This defines surface words, not words spanning the empty interior.

For another occupancy mask, use `Cube.from_cells(iterable_of_coordinates)` in Python. For example:

```python
from src.model import Cube
from src.solvers import solve

base = Cube.punched()
shell = Cube.from_cells(c for c in base.cells if any(v in (0, 4) for v in c))
# Supply your normalized vocabulary:
# status, solution = solve(shell, words, distinct=True)
```

The factory discovers word lines automatically. It rejects empty/out-of-range masks and cells that belong to no complete word line, rather than silently assigning unconstrained letters. Coordinates remain 0..4: variable cube sizes, shorter words, diagonals, or words jumping gaps would be separate rule changes.

## Calling Crossword Composer from Python

The repository is a Cargo package named `crossword`, configured to build Rust and shared libraries. However, its public `Solver` currently accepts JavaScript arrays and returns JavaScript values via `wasm-bindgen`. The dictionary, grid and core solver modules are private. It is not presently a Python extension or an ordinary native Rust API ready for a wrapper. The crates.io package named `crossword` points to a different repository (MatrixFrog/crossword); installing that name would not obtain this engine.

Two practical integration routes are:

1. **Native command-line adapter first.** Fork or vendor a pinned copy, separate the browser wrapper from the core, and add a Rust executable that reads JSON containing words and word-slot IDs, then writes JSON containing letters or a no-solution result. Python invokes it with `subprocess.run`, passing JSON on stdin. This is easy to debug and isolate; launch/serialization overhead is usually small relative to a substantial solve. Timeouts can terminate the child process. It requires no Python native-extension packaging.
2. **PyO3 and maturin for an importable module.** Expose the core through normal Rust types, then add a PyO3 function taking `Vec<String>` and `Vec<Vec<usize>>` and returning an optional letter vector/string. Maturin compiles the extension and installs it into the Python environment, or builds a wheel. Python then calls it like an ordinary function. Release the Python interpreter lock around the Rust search, and add explicit cancellation/time limits if needed. A persistent Rust solver object could retain dictionary indexes between calls.

Cargo can depend on a registry package, a pinned Git revision, or a local path; publication on crates.io is not required. The current private/browser-specific interface still needs changing regardless of dependency source. A shared library alone does not make Rust functions callable from Python: PyO3 supplies the Python interface and conversions. Another option is a deliberately designed C ABI plus ctypes/cffi, but that requires manual memory ownership and error conventions and offers little advantage here.

The bridge passes whole puzzles across the language boundary and leaves the tight search loop in Rust. That is the same broad architecture used by many native-backed Python packages; it does not automatically make a weak search algorithm fast.

Sources checked: [manifest](https://github.com/paulgb/crossword-composer/blob/master/Cargo.toml), [browser API](https://github.com/paulgb/crossword-composer/blob/master/src/lib.rs), [distinctness check](https://github.com/paulgb/crossword-composer/blob/master/src/solver.rs), [Cargo dependencies](https://doc.rust-lang.org/cargo/reference/specifying-dependencies.html), [PyO3](https://pyo3.rs/), [maturin](https://www.maturin.rs/).

## Native Composer solver and edges-only geometry

Composer is now vendored under `rust/src`, with MIT notice and source provenance in `rust/LICENSE.composer` and `rust/UPSTREAM.md`. `uv sync` builds a PyO3 extension via maturin; no separate manually built executable is needed. Python supplies the normalized vocabulary and lists of shared cell IDs. The entire indexed backtracking search runs in Rust with the Python interpreter lock released. Returned fills are checked again in Python. Composer shuffles candidates using `--seed` before its deterministic search; `--workers` and `--log-search` only affect CP-SAT. Shuffling removes fixed alphabetical preference but does not make fills or individual words equally likely. Composer supports `--distinct`; its deadline includes dictionary/index construction but is checked cooperatively, so preprocessing can overrun it. Exhaustion returns INFEASIBLE; deadline termination returns UNKNOWN.

```sh
UV_PROJECT_ENVIRONMENT=.venv-agent-container uv run src/generate.py --geometry edges-only --encoding composer --distinct --time-limit 60
UV_PROJECT_ENVIRONMENT=.venv-agent-container uv run src/generate.py --geometry edges-only --encoding compressed --distinct --workers 4 --time-limit 60
```

Edges-only retains cells with at least two boundary coordinates (0 or 4), giving the 12 cube edges and 44 cells. It is equivalent to drilling a central 3×3 tunnel along all three axes. Both of the commands above found distinct-word solutions using the checked-in vocabulary. Full slices and word listings are saved in `edges-composer-solution.txt` and `edges-compressed-solution.txt`. These establish feasibility for this geometry and vocabulary; they do not establish feasibility for a smaller familiar-word list, or benchmark performance across puzzles.

## Wordnik vocabulary experiment

Run `UV_PROJECT_ENVIRONMENT=.venv-agent-container uv run python src/prepare_wordnik.py` to download the pinned MIT-licensed Wordnik game list and extract five-letter ASCII words into `data/words-wordnik.txt`. The source, checksums and license are recorded alongside it. The default vocabulary is now `curated_wordlist.md`.

Run `UV_PROJECT_ENVIRONMENT=.venv-agent-container uv run python src/generate.py --words data/words-wordnik.txt --geometry hollow-punched --encoding composer --distinct --time-limit 60` to repeat the experiment. The 11,846-word list produced a 24-distinct-word fill in 0.10 seconds on this run; see [the result](hollow-punched-wordnik-solution.txt). Many words are obscure, so inclusion in this game list does not establish familiarity. This historical run used alphabetical candidate ordering, before seeded shuffling was added.

The preparation script also creates `data/words-wordnik-familiar.txt` using English Zipf scores from wordfreq 3.1.1 (data licensed CC BY-SA 4.0; [source and attribution](https://github.com/rspeer/wordfreq)). The default `--drop-percent 50` retains all ties at the cutoff, yielding 5,940 words at a score of at least 1.82. The percentage is configurable; frequency is an imperfect proxy for familiarity and the cutoff still includes obscure words. The filtered list is derived from CC BY-SA data; review its terms before distribution.

With the filtered list and seeded candidate order, hollow-punched distinct Composer searches produced UNKNOWN after 60 seconds for seed 0 and a fill in 0.76 seconds for seed 1. See [seed 0](hollow-punched-wordnik-familiar-solution.txt) and [seed 1](hollow-punched-wordnik-familiar-seed1.txt). The latter still includes less familiar words such as `taluk` and `creel`. These individual runs illustrate sensitivity to candidate order, not a performance benchmark. Wordfreq's attribution notice is included in `data/NOTICE.wordfreq`.

## Frontend puzzle catalog

Run `UV_PROJECT_ENVIRONMENT=.venv-agent-container uv run python -m src.build_puzzles`
to generate three consistent-direction and three mixed-direction hollow-punched
puzzles from `curated_wordlist.md` with Crossword Composer. The mixed search
includes reversed vocabulary candidates so the solver can choose each lane's
orientation. Exported slots are ordered in the answer's reading direction;
duplicate decoded answers and duplicate fills are rejected. Consistent slots run
along positive x, y and z. Each entry records its seed; output is replaced only
when all six fills have been found. The catalog validation test checks vocabulary,
unique answers, coverage and directions.
