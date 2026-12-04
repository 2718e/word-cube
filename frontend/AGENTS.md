# Frontend work

- Read [the frontend architecture](../docs/frontend/architecture.md) before
  changing module boundaries or state ownership. It describes the current design
  and can be revised by later decisions.
- Keep behavior changes explicit. In readability refactors, preserve behavior
  unless the task also authorizes changing it.
- Clean up listeners, observers, animation requests and GPU resources when adding
  lifecycle-owned behavior.
- Exercise changed behavior with focused tests and run `pnpm --dir frontend check`
  from the repository root.
