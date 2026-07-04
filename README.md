# Whiteboard

A hand-drawn-style collaborative whiteboard — an Excalidraw-class editor with realtime
collaboration, workspaces, and an MCP server so Claude (or any agent) can draw diagrams
on your boards.

**Status:** Phase 0/1 — monorepo scaffold + custom canvas engine editor MVP in progress.
See [docs/PRODUCT_PLAN.md](docs/PRODUCT_PLAN.md) for the full product plan,
[docs/FEATURE_SPEC.md](docs/FEATURE_SPEC.md) and [docs/DIGITAL_ART_SPEC.md](docs/DIGITAL_ART_SPEC.md)
for feature specifications.

> The original zero-dependency vanilla-JS whiteboard lives at [`legacy/`](legacy/)
> ([demo](https://ayush8010720467.github.io/web_whiteboard/)) and is retired once the
> new editor reaches feature parity.

## Monorepo layout

| Path | Package | What |
|---|---|---|
| `apps/web` | `@whiteboard/web` | React 19 + Vite editor SPA |
| `apps/api` | `@whiteboard/api` | Hono API (health-check stub for now) |
| `packages/engine` | `@whiteboard/engine` | Headless canvas engine — no React, unit-testable in Node |
| `packages/schema` | `@whiteboard/schema` | Element types, zod schemas, `.whiteboard` format |
| `packages/tokens` | `@whiteboard/tokens` | Design tokens: fonts, colors, dark mode |
| `packages/config` | `@whiteboard/config` | Shared tsconfig bases |

Deferred until their phase: `apps/landing` (Phase 4), `packages/diagram-engine` + MCP server (Phase 5).

## Development

Requires Node 22+ and pnpm 10+.

```bash
pnpm install
pnpm dev                 # all dev servers (web on :5173, api on :3000)
pnpm test                # unit tests (Vitest, per package)
pnpm e2e                 # Playwright end-to-end tests
pnpm typecheck           # tsc --noEmit per package
pnpm lint                # biome
pnpm run ci              # everything CI runs
```

## Methodology

TDD: every engine/schema module gets failing Vitest specs before implementation
(the engine is headless specifically so geometry, history, binding, etc. run in
plain Node). Each milestone closes with a Playwright e2e spec; visual regression
uses deterministic rough.js seeds. Visual snapshot baselines are per-platform —
Linux baselines come from the CI artifact on first run.

## License

[MIT](LICENSE)
