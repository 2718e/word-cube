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
No such behavior is activated by this metadata change.

Stage 3 renders an optional theme heading with a clipped solid or striped title
and a live found/total count. The app updates it from `gameplayState` on initial
history load, submission and reset. Unthemed puzzles omit the heading.
Word celebrations classify each newly completed slot by its ordered answer and
explicit theme membership, so crossing completions receive the same treatment.
Normal particles use a glowing spark sprite; theme particles use fewer, larger
stars or skulls. Moving points disable frustum culling (their initial bounds become
stale), render above tiles without depth writes, and dispose their sprite textures
alongside geometry/materials. Hidden-tab time pauses word effects; reduced motion,
reset and app disposal stop them. Whole-puzzle fireworks retain their own lifecycle.

Next stages can use the existing `name`, `releaseDate`, `collection` and `theme`
metadata for catalog dates/pagination and holiday fixtures. No catalog policy or
holiday puzzles are introduced here.
