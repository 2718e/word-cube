# Verification

Install [uv](https://docs.astral.sh/uv/) and Python 3.11 or newer. From the project root, run:

```sh
./run_checks
```

The command synchronizes the locked development dependencies into `.venv-agent-container`, then checks formatting and lint with Ruff, types with ty, and discovers and runs tests with pytest. The current test is an infrastructure smoke test only; it does not verify application behavior.

## Native Rust solver

Prerequisites now include a Rust toolchain with rustfmt and Clippy (`rustup component add rustfmt clippy`) and a C linker. Rust was installed user-locally in this VM; install it again after VM recreation if necessary. No changes were made to read-only VM provisioning.

`./run_checks` runs `uv sync --locked` to build/install the release-mode PyO3 extension, then Rust formatting, Clippy (warnings are errors), Rust unit tests, Python formatting/linting, strict ty, and pytest. uv's cache keys include Rust source and manifests so source edits rebuild the extension. Cargo.lock pins Rust dependencies; uv.lock pins Python dependencies. Run this from the project root. The native module is `src._native`; its `.pyi` provides the Python type contract. Rust tests exercise dictionary indexing, repeated-word behavior and deadlines; pytest tests all three encodings and the native boundary. These are behavioral tests, not just smoke tests.

The full check command currently stops at the existing formatting failure in `src/prepare.py`. Rust checks and the separately executed Python checks/tests pass; the existing failure was not suppressed.
