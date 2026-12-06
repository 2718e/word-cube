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
  `celebrationShape: "star" | "skull" | "cat" | "paw"`. Colors are #RRGGBB; solid requires one,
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

## Initial themed catalog

The catalog contains only Christmas, Halloween, Cats, Dogs and Birds. Cats, Dogs
and Birds are released on 2026-12-06; holidays retain their 2026 holiday dates.
Cats use orange cat-face outline particles with pointed ears and a :3 mouth;
Dogs use light brown paw particles; Birds use green star particles.

Regenerate the complete catalog with:

```sh
UV_PROJECT_ENVIRONMENT=.venv-agent-container uv run python -m src.build_puzzles
```

`--holidays` replaces the two holidays while retaining other themed entries.
Both the catalog builder and standalone generator default to the checked-in
`curated_wordlist.md`, including its current human exclusions. Required theme
words are added even when absent from that vocabulary. Generation uses the
hollow-punched geometry, 24 distinct decoded answers, mixed word directions,
and deterministic seeds starting at zero with a 300-second timeout per seed.
Tests regenerate the entire catalog and compare serialized content.

Shields are reconstructed from guess history. Completing a theme word earns one
shield, up to four theme-earned shields over the entire puzzle, including shields
already spent. Theme progress still counts every theme word. Completing multiple
words in one guess separately earns one shield per word after the first; these
bonuses stack with theme rewards and are not capped. A guess completing no new
words spends one shield, or adds a miss if none remain.

The title displays theme progress with solid or striped color. Completed theme
words use their theme particle shape, while ordinary words use glowing sparks.
Effects release GPU resources on disposal and respect reduced motion.

The catalog sorts by descending release date, with stable source order for ties,
and shows seven entries per page. Future puzzles are hidden unless the session's
debug controls enable them. Visibility follows the device's local calendar date.
