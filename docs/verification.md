# Verification

Install [uv](https://docs.astral.sh/uv/), Python 3.11 or newer, pnpm, a Rust toolchain with rustfmt and Clippy (`rustup component add rustfmt clippy`), and a C linker. From the project root, run:

```sh
./run_checks
```

The command installs locked Python and frontend dependencies, then runs Rust formatting, Clippy and tests; Python formatting, linting, type checking and pytest; and the frontend check. The frontend check runs Prettier, ESLint, Stylelint, TypeScript, Vitest and a production build. Checks stop on the first failure.

Python dependencies are installed in `.venv-agent-container`. `uv sync --locked` also builds the release-mode PyO3 extension; uv's cache keys include the Rust sources and manifests so edits rebuild it. `Cargo.lock`, `uv.lock` and `frontend/pnpm-lock.yaml` pin dependencies. The native module is `src._native`; its `.pyi` provides the Python type contract.
