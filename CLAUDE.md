# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Overview

pnpm + Turborepo monorepo for an Excalidraw-class whiteboard with a **custom canvas engine**
(no @excalidraw/excalidraw). Product plan: `docs/PRODUCT_PLAN.md`; feature specs:
`docs/FEATURE_SPEC.md`, `docs/DIGITAL_ART_SPEC.md`; implementation plan milestones M1–M9 cover
the Phase 1 editor MVP. The old vanilla-JS app lives untouched at `legacy/` (see `legacy/CLAUDE.md`).

## Commands

- `pnpm dev` / `pnpm test` / `pnpm typecheck` / `pnpm build` — turbo-fanned per package
- `pnpm e2e` — Playwright (config at root, specs in `e2e/`)
- `pnpm lint` — Biome (NOT ESLint/Prettier)
- `pnpm run ci` — full local CI parity
- Filter one package: `pnpm turbo run test --filter=@whiteboard/engine`
- `pnpm db:migrate` — apply `packages/db/migrations/*.sql` to `DATABASE_URL`
  (default `postgres://localhost:5432/whiteboard_dev`)

## Architecture rules (load-bearing)

- **TDD is mandatory**: write failing Vitest specs before implementation for every
  engine/schema module. Milestones close with a Playwright e2e spec.
- **`packages/engine` is headless** — zero React imports, DOM only in `src/render/`.
  Everything else (geometry, scene, history, binding) must run in plain Node for tests.
- **All element mutations go through `Scene.mutate()`** — it bumps
  `version`/`versionNonce`/`updated` and notifies subscribers. Never edit an element object
  in place; elements are immutable snapshots. History, dirty-rendering and future Yjs sync
  all hang off this one choke point.
- **`packages/schema` depends only on zod** (+ nanoid/fractional-indexing) — it is shared
  with the future API/MCP server. New element types = new member of the
  `ElementSchema` discriminated union in `src/index.ts`.
- **Z-order is the fractional `index` string** (sort ascending), never array order.
- **Elements keep true colors in dark mode** — dark canvas is a renderer filter.
  UI chrome themes via `--ui-*` CSS vars under `[data-theme]`; the engine paints raw hex
  from `@whiteboard/tokens` `palette.ts`, never CSS vars.
- **React never draws**: `apps/web` renders chrome around the engine host div. The engine
  owns everything inside `.engine-host`.
- Internal packages export raw TS (`./src/index.ts`) — no build step, no project references.
  Vite/tsx transpile workspace source directly.
- rough.js `seed` on every element keeps sketchy wobble stable; e2e visual snapshots rely
  on fixed seeds (see `apps/web` demo scene).

## Gotchas

- Visual snapshot baselines are per-platform (`-darwin` committed; `-linux` generated in CI
  with `--update-snapshots=missing`).
- Before visual e2e assertions, wait for `document.fonts.ready` + one rAF — font swap
  reflow shifts the canvas origin sub-pixel otherwise.
- `pnpm-workspace.yaml` has `allowBuilds` for esbuild (pnpm 11 build-script approval).
- `packages/db` specs run against `TEST_DATABASE_URL` (default local `whiteboard_test`) and
  **wipe that database**; they skip (not fail) when Postgres is unreachable. Spec files run
  sequentially (`fileParallelism: false`) because they share one database. Migrations are
  append-only — never edit an applied `.sql` file, add a new one.
