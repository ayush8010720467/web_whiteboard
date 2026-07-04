# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Overview

Web Whiteboard is a zero-dependency, vanilla-JS canvas drawing app. There is **no build step, package manager, bundler, test runner, or linter** — the app is `index.html` plus `src/index.js` and `src/index.css`, served as static files. It is deployed via GitHub Pages (see the demo link in `README.md`).

## Running

Open `index.html` directly in a browser, or serve the directory (e.g. `python3 -m http.server`) and visit it. Paths in `index.html` are relative (`./src/...`, `./static/...`), so serving from the repo root is required.

## Architecture

All application logic lives in `src/index.js` as a **single IIFE assigned to the `window.web_whiteboard` global**. The IIFE returns only the handful of methods the HTML needs (`newPage`, `saveImage`, `undo`, `saveWork`, `clearAll`); the HTML wires them up via inline `onclick="web_whiteboard.*()"` attributes in `index.html`. `clearStorage` and the keyboard handler are plain globals defined outside the IIFE. **Adding a new toolbar action means both defining/exporting it in the IIFE and adding an `onclick` in `index.html`.**

Key design points:

- **Drawing state is four parallel arrays** — `clickX`, `clickY`, `clickDrag`, `clickColor` — indexed together. Each mouse event appends one entry to all four via `addClick()`. `redraw()` clears the canvas and replays the entire stroke history every frame; there is no incremental drawing.
- **Persistence via localStorage.** `getWork()` serializes canvas dimensions + the four arrays under the key `previous_parms`. `saveWork()` runs on a `setInterval` every 100ms, so state is continuously autosaved. On load, the IIFE reads `previous_parms` and either `redraw()`s the restored strokes or `fillCanvas()`s a blank board. `current_page` is a separate key tracking the multi-page scroll height.
- **Theme toggle repaints all strokes.** `curColor`/`currentColor` are the inverse pair (stroke vs. background). Toggling the checkbox calls `toggleColor()`, which overwrites the *entire* `clickColor` array with the new stroke color — so switching black/white board recolors all existing strokes rather than preserving per-stroke colors.
- **Undo is coarse.** `undo()` drops the last 10 points (not the last stroke) when >20 points exist, else clears everything. Bound to Ctrl+Z via a `keyup` listener.
- **New page** grows the canvas height by one `window.innerHeight` and scrolls down, giving a vertically-paged board.

## Gotchas

- `src/index.js` uses `"use strict"` but then assigns `web_whiteboard` without `var`/`let` after declaring `window.web_whiteboard = {}` — the initial `window.` assignment is what keeps this legal under strict mode.
- Because `redraw()` replays full history each mousemove, the stroke arrays grow unbounded; performance degrades on long sessions.
