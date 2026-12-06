# Puzzle metadata and required answers

Stage 1 retains the existing cells, ordered slots, ID, category, type and seed.
Optional JSON metadata is validated by Python's `validate_metadata` and the
frontend's `parsePuzzleMetadata`. The frontend validates catalog metadata at load.
The Python builder validates metadata before serialization.

- `collection`: currently only `"regular"`; omitted legacy values default to regular.
- `releaseDate`: optional real calendar date in YYYY-MM-DD format. Omission means
  a legacy undated puzzle; a later catalog migration can backfill dates.
- `name`: optional nonempty display name. Later UI can fall back to theme title.
- `theme`: optional object with nonempty `title`, explicit unique uppercase
  five-letter `words` (all must be answers in ordered slots),
  `titleStyle: {pattern: "solid" | "stripes", colors: [...]}` and
  `celebrationShape: "star" | "skull"`. Colors are #RRGGBB; solid requires one,
  stripes two. Metadata contains data, never CSS or HTML.

Christmas: title Christmas, words MERRY/JOLLY/SANTA/GIFTS/JESUS, stripes
#ff0000/#008000, star, releaseDate 2026-12-25.
Halloween: title Halloween, words GHOST/GHOUL/TRICK/TREAT, solid #ff8000,
skull, releaseDate 2026-10-31. These are contract examples, not generated fixtures.

The public Python solver accepts `required_words=[...]` with `encoding="composer"`;
CLI callers repeat `--required-word WORD`. ASCII answers normalize to lowercase,
deduplicate, and join the candidate vocabulary even if absent from the dictionary.
The Rust search tracks missing required candidate IDs, prunes insufficient remaining
slots, and accepts only complete fills containing every required word. Timeout
remains UNKNOWN, exhausted search INFEASIBLE. Other encodings reject nonempty
requirements explicitly; existing calls retain their behavior. Seeded candidate
ordering and distinct-answer constraints remain available.

Future stages own gameplay, presentation, catalog pagination/visibility and holiday
generation. Shields must be derived from history: one per newly completed themed
word plus max(0, newly completed word count - 1), including unthemed completions;
shields absorb misses. Catalog policy will sort descending by date, show seven
entries per page, and optionally expose future dates through debug controls.
Stage 4 activates this catalog policy as described below.

The title bar displays the centred theme title with a diagonal clipped solid or
striped progress fill. Numeric progress is exposed to assistive technology. The app updates it from `gameplayState` on initial
history load, submission and reset. Unthemed puzzles display the wordcube brand.
Word celebrations classify each newly completed slot by its ordered answer and
explicit theme membership, so crossing completions receive the same treatment.
Normal particles use a glowing spark sprite; theme particles use fewer, larger
stars or skulls. Moving points disable frustum culling (their initial bounds become
stale), render above tiles without depth writes, and dispose their sprite textures
alongside geometry/materials. Hidden-tab time pauses word effects; reduced motion,
reset and app disposal stop them. Whole-puzzle fireworks retain their own lifecycle.

Next stages can use the existing `name`, `releaseDate`, `collection` and `theme`
metadata for catalog dates/pagination and holiday fixtures. Stage 4 adds catalog policy; holiday puzzles remain deferred.

Stage 4 backfills the six original IDs with releaseDate 2026-12-06, collection
regular and Stable 1–3 / Twists 1–3 names; cells and ordered slots are unchanged.
The builder emits the same metadata on regeneration. Regular lists released
puzzles by descending date (stable source order for ties), seven per page, with
Newer/Older controls and labels containing the date and theme title or name. Release visibility uses the device's local calendar date.
Debug's Show future puzzles is session-only, survives puzzle switches and clears
when debug is disabled. The holiday entries below exercise both release states.

## Published holidays (stage 5)

The catalog now includes Christmas and Halloween 2026, both Regular puzzles with
24 distinct answers that can run either way along their axes on the existing hollow-punched geometry.
Every explicit theme word is an actual answer. Names are omitted to exercise the
theme-title fallback. The six legacy IDs, cells and ordered slots remain unchanged.

Reproduce just these entries without erasing the migrated legacy entries:

```sh
UV_PROJECT_ENVIRONMENT=$PWD/.venv-agent-container uv run python -m src.build_puzzles --holidays
```

Both use the checked-in curated vocabulary and its reversals plus required words,
distinct decoded answers and a 300-second timeout per seed. Seeds are tried in
ascending order starting at zero.
The CLI generator defaults to `--mode mixed` (twisty); use `--mode consistent`
for forward-only words. Printed words include their actual starting coordinate.

The catalog integration test regenerates both and compares their full serialized
content. Timing depends on the machine; seeded fills are deterministic.
Running the builder without `--holidays` regenerates both the original six and
the holidays; use the holiday-only mode to preserve an existing migration.

The specialized composer retains its original indexed search for unthemed calls.
For required words it uses crossing arc consistency and distinct-answer pruning,
then chooses the smallest slot domain or missing-required-word placement domain.
This avoids exploring complete ordinary fills before discovering that required
answers cannot fit. Exhaustion remains INFEASIBLE and deadline expiry UNKNOWN.
The required-word search is designed for the public five-letter composer input.

Main-level tests mock the WebGL app boundary and exercise saved hidden selection,
session flags across remounts, disposal and future-selection reconciliation.
Particle appearance remains covered structurally and by existing animation tests;
this stage does not include visual browser verification.
