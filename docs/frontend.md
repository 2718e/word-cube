# Frontend

From the repository root, use Node.js 22.12+ (24 recommended) and pnpm:

```sh
pnpm --dir frontend install --frozen-lockfile
pnpm --dir frontend dev
pnpm --dir frontend check
```

`check` runs Prettier, ESLint (including browser API compatibility), Stylelint (including CSS compatibility), strict TypeScript, Vitest, and the production PWA build. Tests verify puzzle geometry, draft input behavior, nearest-face selection, rotated horizontal/vertical slot mapping, and screen-axis rotation; these are functional tests, not infrastructure-only smoke tests. Python and Rust retain their existing `./run_checks` command.

`pnpm --dir frontend build` produces `frontend/dist`. Serve that directory on HTTPS (or localhost); `pnpm --dir frontend preview` serves the production build locally. Offline support is enabled in production, not the development server. The first successful online load installs a service worker and precaches the app and bundled puzzle. Wait for “Available offline” before disconnecting. Automatic service-worker updates activate new builds and reload open clients; draft text is temporary and can be lost during an update; submitted guesses persist in localStorage. No fonts, APIs, or assets require a third-party network connection.

Puzzle sets live in `frontend/src/puzzles.json` and ship at build time. The initial puzzle is the feasible solution from `saved_logs/hollow-punched-wordnik-familiar-seed1.txt`. Coordinates retain the generator's orientation: front is z=0, top is y=0. Solution letters are bundled but intentionally concealed in this unplayed layout; submitted guesses reveal exact-position matches. The keyboard edits a five-letter draft drawn as blue letter blocks over three complete rows or columns of the nearest face. Starting a word captures the face and its nearest quarter-turn reading orientation without moving the cube. Dragging remains available throughout a guess, and letters stay attached to their original cells. The Horizontal/Vertical button changes the draft's direction on that captured face and orientation, retaining the typed letters. Clearing or submitting releases that anchor; the next word captures a new one. Guesses are validated against the full unfiltered `data/words-wordnik.txt` list bundled with the app. Invalid five-letter drafts turn red and cannot be submitted with either Enter key. Enter submits a valid five-letter word to all three slots and clears the draft. Attempts are stored per puzzle in browser localStorage with ordered cell coordinates for each slot, allowing future layouts to span faces. Exact matches accumulate by cell, with green block edges and glowing letters on every outer face of that block. Misplaced letters glow yellow and show side/below dots for their physical word direction on each face. Yellow letters appear only on faces containing that word direction, with up to four recent distinct letters per face; letters from perpendicular words are hidden. Storage failures are announced without preventing play. Earlier saved attempts remain compatible because their cell lists are authoritative. The top-left menu contains Reset view, Reset puzzle, and the animation-duration slider. Instructions live in the top-right circled-question-mark Help dialog. All dialogs close with a top-right ×.

The renderer uses one instanced cell mesh, shared geometry/materials, capped pixel density, and event-driven rendering. The cube has opaque black unlit faces and light grey edges. It does not animate when idle. The camera stays at a fixed position and orientation. Drag/touch rotates a group containing the cube and all its markings around screen-horizontal/vertical axes. A two-finger touch twist rotates that group around the screen normal; pinch distance does not zoom. Pointer capture and cancellation keep gestures bounded to the canvas. Each face shows shallow blue triangular start markers pointing along its words. Inactive markers are hollow; active markers are filled and glowing. The selected three rows or columns glow before typing and remain anchored during a draft. Hazy purple history dots fade in beyond the start markers only for lanes with past guesses and when their projected centres do not overlap cube blocks; hidden dots cannot be tapped. A pointer movement beyond eight CSS pixels or a second pointer cancels the tap. Reset view rotates the cube to its front orientation without changing an active guess anchor. Correct blocks use unlit materials and translucent edge halos, without adding lights. Active drafts animate blue outline shimmer; reduced-motion preferences disable shimmer. The cube and keyboard share the available viewport height, with a side-by-side layout on short landscape screens. WebGL is required for the cube and an explanatory fallback appears when unavailable.

Browser targets use the opinionated skill's latest-stable template. Resolved on setup: Chrome/Android Chrome 158, Edge 157, Firefox/Android Firefox 161, Safari/iOS Safari 27.2. These rolling targets approximate current support, not a Baseline guarantee. The CSS checker has a local exception for `touch-action: none`: its database flags partial support of other touch-action values. Specificity-order linting is disabled because component-scoped selectors do not overlap. Compatibility linting cannot establish WebGL driver quality, mobile performance, or PWA installation behavior; those need device testing. Browser interaction and offline/update lifecycle have not been exercised on physical devices.

## Tailscale phone access

Vite discovers this machine's MagicDNS hostname with `tailscale status --json` when starting the dev or preview server. Only `Self.DNSName` is added to `server.allowedHosts` (preview inherits that list). Restart Vite after changing the machine's Tailscale name. Detection has a two-second timeout and falls back to Vite's normal local/IP access if Tailscale is unavailable. No machine-specific hostname is committed.

For other Vite projects, the same discovery can happen in a shared launcher instead of each config:

```sh
__VITE_ADDITIONAL_SERVER_ALLOWED_HOSTS="$(tailscale status --json | jq -r '.Self.DNSName | rtrimstr(".")')" pnpm dev
```

Other frameworks have their own host/origin allowlists; there is no universal web-server setting. Avoid allowing all of `.ts.net` or disabling host checks.

Direct HTTP access over Tailscale works for layout testing. Phone service workers require a secure origin: build and start `pnpm --dir frontend preview`, then use `tailscale serve --bg http://localhost:4173` to expose that preview over tailnet HTTPS. Serve configuration is machine-wide; check `tailscale serve status` before changing an existing setup. This project does not automatically configure Serve.

## Puzzle word directions and expanded feedback

`puzzles.json` now contains `slots`: IDs and ordered five-cell coordinate lists. Their order defines each word independently of how a face appears on screen. The bundled puzzle retains the generator’s positive-axis word order. Reverse an individual slot’s cell list to reverse that word; face mapping, draft placement, start markers, and history follow the definition. Submitted guesses retain their own ordered coordinates, so existing saved guesses remain readable.

Tap a block face to enlarge that tile’s feedback. Expanded tiles always include any correct letter and up to eight recent distinct yellow letters for that face, independent of the mixed-feedback toggle. Yellow letters retain their direction dots. Up to four keep the normal tile layout (corner positions around a correct letter); five through seven yellow letters use regular polygon layouts; eight use the perimeter of a square. Normal cube tiles retain their four-letter limit. The next pointer or keyboard interaction dismisses the enlargement; a dismissal tap does not immediately reopen it.

## Architecture

See [Frontend architecture](frontend/architecture.md) for module ownership,
dependencies and the current design choices.
