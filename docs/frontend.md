# Frontend

From the repository root, use Node.js 22.12+ (24 recommended) and pnpm:

```sh
pnpm --dir frontend install --frozen-lockfile
pnpm --dir frontend dev
pnpm --dir frontend check
```

`check` runs Prettier, ESLint (including browser API compatibility), Stylelint (including CSS compatibility), strict TypeScript, Vitest, and the production PWA build. Tests verify puzzle geometry, draft input behavior, and nearest-face selection; these are functional tests, not infrastructure-only smoke tests. Python and Rust retain their existing `./run_checks` command.

`pnpm --dir frontend build` produces `frontend/dist`. Serve that directory on HTTPS (or localhost); `pnpm --dir frontend preview` serves the production build locally. Offline support is enabled in production, not the development server. The first successful online load installs a service worker and precaches the app and bundled puzzle. Wait for “Available offline” before disconnecting. Automatic service-worker updates activate new builds and reload open clients; draft text is temporary and can be lost during an update. No fonts, APIs, or assets require a third-party network connection.

Puzzle sets live in `frontend/src/puzzles.json` and ship at build time. The initial puzzle is the feasible solution from `saved_logs/hollow-punched-wordnik-familiar-seed1.txt`. Coordinates retain the generator's orientation: front is z=0, top is y=0. Solution letters are bundled but intentionally concealed in this unplayed layout; there is no submission, scoring, persistence, or guessing logic yet. The keyboard edits a five-letter draft drawn as floating blue letter blocks over the top row of the nearest face. The first letter eases the view into alignment. Rotation and face shortcuts remain locked until backspacing the entire draft, pressing Clear, or pressing Escape. Enter remains disabled. The top-left menu contains instructions and Reset view.

The renderer uses one instanced cell mesh, shared geometry/materials, capped pixel density, and event-driven rendering. The cube has opaque black unlit faces and light grey edges. It does not animate when idle. Drag/touch rotates freely; six native buttons at the left provide animated face navigation. Active drafts animate blue outline shimmer; reduced-motion preferences disable shimmer and shorten camera transitions. The cube and keyboard share the available viewport height, with a side-by-side layout on short landscape screens. WebGL is required for the cube and an explanatory fallback appears when unavailable.

Browser targets use the opinionated skill's latest-stable template. Resolved on setup: Chrome/Android Chrome 158, Edge 157, Firefox/Android Firefox 161, Safari/iOS Safari 27.2. These rolling targets approximate current support, not a Baseline guarantee. The CSS checker has a local exception for `touch-action: none`: its database flags partial support of other touch-action values. Specificity-order linting is disabled because component-scoped selectors do not overlap. Compatibility linting cannot establish WebGL driver quality, mobile performance, or PWA installation behavior; those need device testing. Browser interaction and offline/update lifecycle have not been exercised on physical devices.

## Tailscale phone access

Vite discovers this machine's MagicDNS hostname with `tailscale status --json` when starting the dev or preview server. Only `Self.DNSName` is added to `server.allowedHosts` (preview inherits that list). Restart Vite after changing the machine's Tailscale name. Detection has a two-second timeout and falls back to Vite's normal local/IP access if Tailscale is unavailable. No machine-specific hostname is committed.

For other Vite projects, the same discovery can happen in a shared launcher instead of each config:

```sh
__VITE_ADDITIONAL_SERVER_ALLOWED_HOSTS="$(tailscale status --json | jq -r '.Self.DNSName | rtrimstr(".")')" pnpm dev
```

Other frameworks have their own host/origin allowlists; there is no universal web-server setting. Avoid allowing all of `.ts.net` or disabling host checks.

Direct HTTP access over Tailscale works for layout testing. Phone service workers require a secure origin: build and start `pnpm --dir frontend preview`, then use `tailscale serve --bg http://localhost:4173` to expose that preview over tailnet HTTPS. Serve configuration is machine-wide; check `tailscale serve status` before changing an existing setup. This project does not automatically configure Serve.
