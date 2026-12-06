# Frontend architecture

This describes the current design, not a permanent constraint. Later decisions
can change these boundaries and choices; update this document alongside those
changes. Separate decision records are unnecessary at the current project size.

## Module ownership

`main.ts` loads styles and starts `app.ts`. The app owns guesses, draft input,
submission and coordination. `guess-storage.ts` owns persistence, JSON decoding
and validation of saved guesses. `ui/layout.ts` composes the page;
`ui/keyboard.ts`, `ui/dialogs.ts` and `ui/expanded-tile.ts` own their DOM behavior.
Menu, help and history stay together because they are small and share dialog
lifecycle behavior. Components communicate through explicit inputs and callbacks.

`cube/cube.ts` composes the Three.js scene and exposes its public operations.
`cube/feedback-model.ts` derives feedback and detects changes without DOM or Three.js
objects. `cube/feedback-renderer.ts` creates the visible feedback, while
`cube/draft-renderer.ts` owns temporary typed letters. `cube/markers.ts` owns lane
markers and history-dot visibility, `cube/interaction.ts` owns gestures and hit
testing, and `cube/animation.ts` owns scheduling, transitions and celebrations.
The extra draft and marker modules keep those independent resource lifetimes out
of the cube coordinator.

`createPuzzleEvaluator(puzzle)` binds gameplay evaluation to a puzzle.
The app creates one evaluator instance and passes it to cube collaborators. Existing
named guess-helper exports retain the default-puzzle API for compatibility.
`startApp` returns a disposer for listeners, rendering work and scene resources;
Vite hot replacement uses it. `main.ts` owns puzzle selection and remembers the
selected ID. The burger menu presents the dated Regular catalog with direction labels and pagination. Selecting a
puzzle disposes the current app and mounts a new evaluator, scene and independently
stored guess history. Plain TypeScript remains sufficient for these controls.

The evaluation algorithms are shared across puzzles, but feedback needs solution
letters and slot mapping needs ordered puzzle slots. Binding that input once
avoids components depending on a globally selected puzzle; gameplay rules do not
vary per puzzle.

`createGuessStorage(puzzle)` exposes typed `load`, `save` and `clear` operations.
Raw JSON and `unknown` values stay inside the storage decoder; the app and
puzzle evaluator receive `Guess[]`. Validation checks both the saved structure
and membership in the selected puzzle's cells. Malformed JSON yields an empty
history; malformed entries are discarded while valid entries are retained.
Existing keys, JSON format and acceptance policy remain unchanged. Storage access
failures yield an empty history on load and a failure result on save or clear;
the app uses the save result for its existing accessibility announcement.

Guess history remains authoritative. Feedback is still recalculated from history.
Performance instrumentation and visual changes are deferred. The
separate feedback derivation, scene application and animation functions provide
natural instrumentation points when richer visuals warrant measurements.

## Maintaining these boundaries

`frontend/AGENTS.md` points contributors to this document and records working
instructions. The proposed lint additions in `frontend/eslint.config.mjs` reject
cube imports of DOM UI components, UI imports of cube implementations, cube access
to storage and document-wide control queries, and DOM/Three.js dependencies in the
feedback model. These are concrete guardrails, not a complete architecture checker:
indirect imports, aliased globals and inappropriate state ownership still need
review.

Review changes by asking who owns each mutable value and resource, whether a
component can be understood through its inputs and callbacks, and whether pure
calculations have become coupled to rendering. A future review skill could use
those questions without requiring prescribed filenames. No review skill is added
in this refactor.

ESLint's `complexity`, `max-depth` and `max-nested-callbacks` rules could flag growing
functions or deeply nested parsing/rendering code. They are not enabled here:
thresholds should be calibrated against examples we actually want to change, and
line-count limits can reward mechanical splitting. Prefer named concepts and early
returns where they clarify intent; use human review to assess coherent ownership.

## Alpha help and debug controls

`ui/modal.ts` supplies a reusable title, close button and independently scrolling
content container for the burger menu and help. Dialog lifecycle and close listeners
remain owned by `ui/dialogs.ts`.
`ui/help.ts` builds manually scrollable help sections with a fixed close header
and previous/next footer. `ui/help-illustrations.ts` renders SVG examples using
the same letter palette, sizing, layout and dot proportions as the cube's canvas
textures, from `letter-art.ts`. The diagrams need no additional WebGL context.
`ui/attributions.ts` is independently reusable and bundles the actual
repository license notices and an adapted-vocabulary download. The vocabulary
comes from pinned Wordnik words scored with wordfreq, then human curation; see
`docs/word-list/pipeline.md`, `src/word_review.py` and `src/curate_words.py`.
The attribution includes the historical Wordle list notice and Three.js license.

The session catalog owns debug visibility; dialogs own cheat toggles. The app supplies the answer
for a selected history slot, and cube callbacks run debug animation previews.
Disabling debug also disables cheats. Debug state is not persisted.

The app detects the transition from incomplete to all slots complete, so loading
saved solved progress does not replay the celebration. Cube animation owns a
fixed five-second, two-turn spin and background fireworks with a fading tail;
`cube/puzzle-celebration.ts` owns their GPU resources and restores orientation on
cleanup. The duration slider does not affect it. Reduced-motion users receive
the completion announcement without motion. Reset, disposal and preference
changes release active effects. Yellow clues around green letters are always on.
Draft glyphs retain each face's solved-letter orientation even when input lanes
turn toward the screen. Word bounces follow each glyph's local up direction.
Puzzle fireworks use the camera plane and viewport proportions, with culling
disabled for their changing particle positions.

Yellow board clues check every puzzle word through the guessed cell, including
words perpendicular to the submitted guess. Dots indicate which physical axes
contain that misplaced letter, rather than which directions have been guessed.
Each face filters to axes lying in its plane before limiting recent letters.
Board clues describe letter membership; guess history retains duplicate-aware
feedback for the submitted word. Existing saved guesses are re-evaluated with
these rules when loaded. The CRANE/PLANT help example uses a shared small puzzle
fixture and the gameplay evaluator for its TONAL/LANDS result grid and dots.

## Shields and theme progress

`PuzzleEvaluator.gameplayState(guesses)` replays chronological history and returns
`{ misses, shields, theme: { completedWords, completed, total } }`. Theme words
use explicit metadata membership and answers read in each puzzle slot's order.
Completion through crossing letters counts; a theme word rewards only once.
Each turn earns one shield per newly completed theme word plus one per completed
slot after the first. A turn completing no new slots spends a shield before
adding a miss. `missCount` delegates to this state for compatibility.

`ui/theme-progress.ts` renders theme progress as a diagonal colour fill in the title bar, with accessible progress values.
`cube/word-particles.ts` owns ordered-answer shape selection and procedural sprite textures.
The evaluator remains independent of DOM and storage. No counters are persisted:
load, reset and puzzle selection derive all state from that puzzle's guesses.
`isValidGuess(word)` accepts the standard vocabulary or explicit theme words;
the app passes it to the keyboard so button and physical-key submissions agree.

## Dated catalog (stage 4)

`catalog.ts` owns Regular visibility, local calendar dates, descending release-date
ordering, seven-entry pages, selection reconciliation and session debug/future
flags. `main.ts` owns one catalog per session and passes it through the app to
dialogs. Switching puzzles disposes the app but retains that catalog. Dialogs
own page rendering and abort-scoped listeners; cheats remain local to each app.
Disabling debug clears future visibility. Hidden selections fall back to the first
released puzzle; hidden IDs cannot be selected. An empty catalog mounts an explicit
empty state without a cube. Dates are evaluated when catalog state is read.

## View-based guess selection

`guess-selection.ts` selects the physical word axis closest to the chosen screen
horizontal or vertical direction, then ranks parallel puzzle slots by camera-space
centre depth. The nearest three lines may span neighbouring faces. Equal depths
use puzzle order for deterministic corner views. `cube.ts` captures the rotation
at the first draft letter and retains it until the draft clears; switching direction
uses that captured view. Markers and keyboard exclusions share the same selection.
Marker fills switch immediately as selection changes. Triangle bases are anchored
to the block edge. Drafts appear on each surface touched by the selected lines,
using the puzzle's saved letter order and face glyph orientation.

`cube/triangle-appearance.ts` owns the internally illuminated fill and permanent
outline. Its `triangleStyle` values expose dimensions in cube units, outline colour,
interior edge/core colours, intensity and falloff. Increasing length relative to
half-base makes a triangle pointier. Concentric triangular geometry uses vertex
colours to shade from a pale centre to a saturated rim, entirely inside the outline;
there is no halo or glow texture. `createTriangleAppearance` returns a marker factory;
`markers.ts` owns placement on faces and calls each marker's `setActive`. Outlines
share the fill silhouette and retain the same colour in both states. Scene disposal
continues to release all geometry and materials.
