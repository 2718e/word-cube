# Vendored Crossword Composer core

Source: https://github.com/paulgb/crossword-composer
Revision: 912c5eec86f88fa9fe9cd8a26562e47b35855c5e
MIT licence: LICENSE.composer (copyright Paul Butler, 2020).

Copied dictionary.rs, grid.rs, index.rs, solver.rs; omitted browser/UI code.
Local changes: rustfmt/clippy cleanup; remove unused helpers/fields; size the
constraint counts by word count (upstream used cell count); optional repeats;
cooperative deadline checks and timeout propagation. lib.rs is our PyO3 wrapper.
The search remains Composer's fixed-order indexed backtracking algorithm.
