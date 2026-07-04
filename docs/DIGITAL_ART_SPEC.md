# Digital Art Specification — Painting & Illustration Features

> Companion to [PRODUCT_PLAN.md](./PRODUCT_PLAN.md) and [FEATURE_SPEC.md](./FEATURE_SPEC.md).
> This spec adds a full **digital painting/illustration capability** (Procreate/Krita-class ambitions,
> web-native scope) on top of the diagramming whiteboard. Tier tags: `[Free]` `[Pro]` `[Team]`.

---

## 1. Product Concept: One Canvas, Two Engines

The whiteboard's diagram elements are **vector** (shapes, arrows, text). Digital art needs a **raster**
engine (pixel brushes, layers, blend modes). We do NOT build two apps — we build **Art Mode** into the
same canvas:

- A board can contain **paint layers** (raster) alongside vector elements — a paint layer is itself an
  element in the scene graph (positioned, transformable, z-ordered with everything else).
- **Art Mode** is a UI mode switch (`Shift+A` or toolbar toggle): the toolbar swaps to brushes/layers,
  the layers panel docks open, color wheel replaces the diagram palette. The document is the same.
- **Art board preset:** "New → Illustration" creates a board with a fixed-size framed canvas (like a
  Procreate document) instead of infinite whiteboard — same tech, art-first defaults.
- Everything stays collaborative: two people can paint the same layer live (tile-based sync, §8).

Why this matters: sketchnotes, illustrated diagrams, storyboards, and "draw over a screenshot" are the
bridge use-cases no competitor serves well — Excalidraw can't paint, Procreate can't diagram or collaborate.

---

## 2. Brush Engine

The heart of the feature. GPU-accelerated (WebGL2/WebGPU), stamp-based brush pipeline with procedural
and texture brushes.

### 2.1 Brush Dynamics (inputs)

Every brush parameter can be driven by input dynamics:

- **Pressure** (Apple Pencil, Wacom, Surface, Huion — via PointerEvents `pressure`).
- **Tilt / altitude & azimuth** (Pencil tilt shading like a real pencil side).
- **Velocity** (speed-based thinning for expressive ink).
- **Direction** (calligraphy angle following stroke direction).
- **Random / jitter** per stamp.
- Configurable **pressure curve editor** per user AND per brush (soft/linear/firm presets + custom bezier).
- Fallback simulation for mouse/finger: velocity substitutes for pressure so brushes stay expressive.

### 2.2 Brush Parameters (per brush, editable in Brush Studio)

| Group | Parameters |
|---|---|
| **Stroke path** | Size (1–2000 px), spacing, streamline/stabilization (0–100), jitter (scatter along/around path), fall-off/taper (start & end, length + pressure-linked), snap-to-line assist |
| **Shape/stamp** | Tip shape (round, flat, texture image), hardness, angle, roundness, rotation dynamics (follow direction / random / fixed), count per stamp, flip jitter |
| **Grain** | Paper/canvas texture applied inside the stroke (moving vs. fixed grain), scale, depth, brightness |
| **Rendering** | Opacity, **flow** (build-up per pass), blend mode of the brush itself, **wet edges** (watercolor pooling), burnt edges, blending/dilution/charge (smudge-mix behavior), glaze mode |
| **Color dynamics** | Hue/saturation/lightness jitter per stamp or per stroke, dual-color mixing (paint with two loaded colors), pressure→darkness |
| **Dual brush** `[Pro]` | Second tip masks the first (Photoshop-style texture combos) |

### 2.3 Default Brush Library (curated, ~60 brushes at launch)

Organized in sets; favorites pin to the top. Recently-used strip always visible.

- **Sketching:** HB/2B/6B pencils (tilt shading), mechanical pencil, colored pencil, ballpoint.
- **Inking:** studio pen, technical pen, brush pen (velocity taper), dry ink, gel pen.
- **Painting:** round/flat acrylic, oil (bristle texture + smudge charge), gouache, wet & dry watercolor
  (edge pooling, dilution), palette knife.
- **Airbrushing:** soft/medium/hard airbrush, splatter.
- **Drawing/Chalk:** charcoal (willow/compressed), soft pastel, oil pastel, crayon, chalkboard chalk.
- **Markers:** felt tip, chisel marker, copic-style alcohol blender behavior, highlighter.
- **Texture/FX:** spray paint, stipple, hatching brush, clouds/smoke, foliage/grass scatter, star/bokeh,
  glitter, halftone/manga-tone `[Pro]`, pattern/rope/chain stamps `[Pro]`.
- **Erasers:** every brush usable as an eraser (hold `E` mode-switch keeps current brush shape).
- **Smudge set:** finger, wet blender, bristle smudge — smudge strength = pressure.

### 2.4 Brush Studio & Custom Brushes `[Pro]`

- Duplicate any brush → edit all §2.2 parameters with a **live stroke preview pad**.
- Create tip/grain from any image or from a selection on canvas ("make brush from this").
- Import: **`.brushset`/Procreate-style tips (image import path)** and **ABR (Photoshop) best-effort** `[Pro]`.
- Export/share brushes as files; **workspace shared brush library** `[Team]`; community brush marketplace
  (like template marketplace — growth loop).

### 2.5 Stroke Quality

- 120 Hz+ input sampling with `getCoalescedEvents` + `getPredictedEvents` (zero perceived lag on ProMotion).
- Stabilizer modes: none / streamline (pull) / moving-average / **rope stabilizer** `[Pro]` (Lazy-Nezumi feel).
- Predictive stroke rendering with correction; sub-pixel AA; no polygonal artifacts at speed.
- **QuickShape:** hold at stroke end → snap to line/arc/ellipse/quad; then hold a modifier to make it perfect.
- **QuickFill:** drag from a closed ink area with the fill tool → flood fill with gap tolerance ("gap close"
  slider — essential for line-art coloring).

---

## 3. Layer System

Full raster layer stack, per paint-canvas element.

- **Layer count:** Free 5 layers per art canvas · Pro 50 · Team/perf-permitting up to 100 (memory-guarded
  with per-device warnings).
- Operations: add, duplicate, delete, merge down, flatten, group (nested), reorder by drag, rename,
  color-tag, multi-select layers for bulk transform/merge.
- **Opacity** per layer + **~25 blend modes:** normal, multiply, screen, overlay, soft/hard light, vivid/
  linear/pin light, color/linear dodge & burn, darken/lighten, difference, exclusion, subtract, divide,
  hue, saturation, color, luminosity, add(glow), behind.
- **Alpha lock** (paint only where pixels exist — shading workflow), **clipping masks** (clip layer to the
  one below), **layer masks** `[Pro]` (non-destructive hide/reveal, paintable, invertible).
- **Reference layer:** mark a line-art layer as reference → fill tool on *other* layers reads its edges
  (color under the lines without touching them).
- **Adjustment layers** `[Pro]`: HSL, brightness/contrast, curves, color balance, gradient map — live,
  non-destructive, maskable.
- **Vector interop:** any vector element (text, shape, freedraw) can be **rasterized to a layer**; a paint
  layer can be **converted to an image element** for whiteboard use. "Draw-over layer" one-click: adds a
  paint layer above a screenshot/image for markup-painting.
- Layer panel extras: thumbnail live-updates, isolate layer (alt-click 👁), lock, "select pixels of layer"
  (Cmd-click thumbnail), background layer with checkerboard-transparent toggle & paper color.

---

## 4. Color for Painters

Everything in FEATURE_SPEC §3 plus painting-specific:

- **Color wheel** (HSB disc + triangle mode), compact & expanded; harmony guides `[Pro]`
  (complementary/analogous/triadic/split — overlays on the wheel).
- **Color mixing:** long-press on canvas = eyedropper (with magnified loupe ring); smudge/blender brushes
  mix physically; optional **pigment-style mixing** `[Pro]` (spectral/Kubelka-Munk-approx so blue+yellow→green,
  not gray — the Procreate "Dynamic Mixing" wow-feature).
- **Palettes from image:** drop a photo → auto-extract 5/10-swatch palette; palette library (create, import
  ASE/GPL `[Pro]`, share to workspace `[Team]`).
- **Gradient tool:** linear/radial/angular/mirrored on a layer with dithering; gradient editor with multi-stops.
- **Fill/bucket tool:** tolerance, gap-close (§2.5 QuickFill), sample all-layers vs. current, contiguous
  toggle, pattern fill `[Pro]`.
- Two-color well (primary/secondary, `X` to swap) + color history strip.

---

## 5. Selection, Transform & Retouch

### 5.1 Selections (raster)

- Marquee rect/ellipse, **freehand lasso**, polygonal lasso, **magic wand** (tolerance, sample-all-layers),
  **select by color** `[Pro]`, brush-a-selection (paint the mask).
- Boolean combine (add/subtract/intersect), invert, grow/shrink/feather/border, **save & reload selections** `[Pro]`.
- Selection visualization: marching ants + tinted overlay toggle; everything outside selection is protected
  while painting (masking workflow).

### 5.2 Transform

- Free transform: move/scale/rotate (multi-touch too), flip, with bilinear/bicubic/nearest resampling choice.
- **Distort & perspective transform**, **warp mesh (4×4)** `[Pro]`, **Liquify** `[Pro]`: push, pull, twirl
  L/R, pinch, expand, crystals, edge — with size/pressure/momentum; reconstruct brush.
- Transform applies to: selection, layer, multiple layers, or vector elements uniformly.

### 5.3 Adjustments & Filters

Destructive (on layer/selection) now; adjustment-layer versions `[Pro]` per §3.

- Color: HSL, brightness/contrast, curves (RGB + per channel), color balance, gradient map, invert,
  desaturate, posterize, threshold.
- Blur/sharpen: gaussian blur (with directional/motion variant `[Pro]`), unsharp mask.
- Stylize `[Pro]`: noise/grain, pixelate/halftone, bloom/glow, chromatic aberration, glitch, scanlines,
  outline-from-alpha (auto sticker-style border).

---

## 6. Drawing Assists & Guides

- **Symmetry:** vertical / horizontal / quadrant / **radial 3–16 slices** `[Pro]`, kaleidoscope mode;
  assist line draggable/rotatable; per-layer toggle ("assisted" badge).
- **Perspective guides:** 1/2/3-point vanishing points placed on canvas; strokes optionally **snap to
  perspective lines** `[Pro]`; isometric grid assist.
- **Pattern/tiling mode** `[Pro]`: canvas wraps — paint off one edge, it continues on the other; live
  tiled preview (seamless pattern & pixel-art tile authoring).
- Rulers & curved ruler `[Pro]` (virtual French curve you position and stroke along).
- **Reference panel:** float any image (or another board's frame!) in a corner window — pin, zoom, eyedrop
  colors from it without leaving your canvas; mirror-flip canvas view `H` (the classic "check your
  proportions" flip — view-only, non-destructive).
- Grids: pixel grid at ≥800% zoom, custom grids, golden-ratio/thirds overlay guides.

---

## 7. Art-Specific Canvas & Workflow

### 7.1 Art Documents

- Fixed-size canvases with presets: screen sizes, print (A5–A2 @ 300 DPI with physical-unit rulers),
  social (post/story/banner), custom + DPI setting. Max resolution device-guarded (e.g. 8k×8k on desktop).
- Crop & resize canvas (with anchor), resample artwork toggle; rotate canvas view (`R`+drag / two-finger
  twist) without rotating pixels — essential for natural drawing angles.
- Background: color / transparent / paper textures.

### 7.2 Workflow Features

- **Unlimited undo for painting** (memory-tiered: recent strokes in RAM, older as deltas), undo history
  panel `[Pro]` with stroke thumbnails.
- **Time-lapse recording** `[Pro]`: every art canvas silently records; export 15/30/60-s or full MP4/WebM —
  the single best social-sharing growth feature (Procreate proved it).
- Stroke replay export (the whiteboard GIF-replay feature works for art too).
- **Pixel-art mode** `[Pro]`: nearest-neighbor everything, pixel pen/eraser, pixel-perfect line algorithm,
  indexed palette lock, tile preview, export at Nx with crisp edges.
- Interface: **fullscreen zen mode** (`Tab` hides all UI), quick-menu radial popup on pen long-press
  (6 customizable slots), two-finger tap = undo / three-finger = redo (tablet gestures), pressure-tested
  on iPad Safari/PWA as a first-class target.
- **Export:** PNG (transparent), JPG, WebP, **layered PSD export** `[Pro]`, flattened PDF, print-ready
  CMYK-preview softproof `[Team]`. Import PSD (flattened Free / layered `[Pro]`).

### 7.3 Animation `[Pro]`

Frame-by-frame animation on any art canvas:

- Timeline bar: frames as thumbnails, add/duplicate/reorder/delete, hold-duration per frame, FPS 1–60.
- **Onion skinning:** N previous/next frames, tinted red/green, opacity fall-off, loop preview.
- Layers per frame (each frame is a layer group) + **static background/foreground layers** shared across frames.
- Playback: loop / ping-pong / one-shot; live-preview while painting.
- Export: animated GIF, WebM/MP4, PNG sequence, sprite sheet `[Pro]` (grid layout for game dev).
- Scope guard: this is a *flipbook* (Procreate-Animation-Assist class), not a full 2D rig — no bones/tweens v1.

---

## 8. Architecture & Sync Implications

- **Rendering:** WebGL2 (WebGPU when available) tile-based raster engine — canvas split into 256×256 px
  tiles; only dirty tiles re-composite; layers composited on GPU with blend-mode shaders. Falls back to
  2D-canvas software path with reduced blend modes on old devices.
- **Memory:** tiles allocated lazily (blank tiles cost nothing); LRU tile eviction to IndexedDB for huge
  canvases; per-document memory meter with graceful layer-limit enforcement.
- **Persistence:** layers stored as tile blobs (lossless WebP/PNG per tile) in object storage; scene graph
  stores layer metadata + tile manifest. Snapshots = manifest versions (cheap dedup — unchanged tiles shared).
- **Realtime co-painting:** strokes broadcast as **operations** (brush id, path, dynamics samples) via the
  same Yjs/WebSocket channel and re-rendered deterministically on peers; tile checksums reconcile drift;
  last-writer-wins per tile for conflicting simultaneous paint (acceptable for painting; strokes are fast).
  Presence shows collaborators' brush cursors with size preview ring.
- **Undo:** per-user stroke-op stack (replay-from-checkpoint) — consistent with diagram undo semantics.
- **New packages:** `packages/paint-engine` (tiles, brushes, compositor — pure TS/WGSL, headless-testable),
  `packages/brush-library` (versioned CDN packs like icon packs).
- **MCP additions:** `create_paint_layer`, `import_image_as_layer`, `apply_generated_image` (AI image →
  layer), `export_layer_png` — agents can e.g. drop a generated background under your sketch.

---

## 9. AI Assists for Artists (in-app ✨, all opt-in)

- **Colorize line art** `[Pro]` — flat colors onto a reference-layer workflow, respecting regions.
- **Sketch → cleaned line art** `[Pro]`; **shading suggestion layer** from a chosen light direction `[Pro]`.
- **Generative fill / expand canvas** `[Team]` (inpaint into a selection, outpaint at borders).
- **Style-consistent palette suggestions**; "name this color".
- **Background removal** on imported images (one-click cutout sticker).
- All AI output lands on a **new layer**, never destructive; provenance-tagged (`createdBy: ai`).

---

## 10. Tier Summary (art features)

| | Free | Pro | Team adds |
|---|---|---|---|
| Brushes | ~60 stock brushes, all dynamics | Brush Studio, custom/import/export, dual brush, texture FX packs | Shared workspace brush library |
| Layers | 5/canvas, blend modes, alpha lock, clipping | 50/canvas, layer & adjustment masks, saved selections | up to 100 (device-guarded) |
| Assists | Symmetry V/H/quadrant, rulers, QuickShape/Fill | Radial symmetry, perspective snap, tiling mode, curved ruler, pixel-art mode | — |
| Retouch | Transform, HSL/curves, blur | Liquify, warp, full filter set, adjustment layers | — |
| Workflow | Undo, replay export, PNG/JPG | Time-lapse, PSD in/out layered, animation, undo panel | CMYK softproof, priority render |
| AI art | Background removal (metered) | Colorize, line cleanup, shading | Generative fill/expand |

---

## 11. Roadmap Placement

Digital art is **Phase 8** (post paid-launch) with one early exception:

- **Phase 1 pull-forward (cheap wins):** better freedraw (stabilizer, pressure, QuickShape), highlighter,
  and the two-color well — these live in the vector engine and immediately upgrade sketching.
- **Phase 8a — Paint MVP (4–6 wks):** tile engine, 15 core brushes, 5-layer stack + blend modes + alpha
  lock, eyedropper/fill, symmetry V/H, art-document presets, PNG export. Single-player.
- **Phase 8b — Art Pro (4–6 wks):** Brush Studio, masks/adjustments, liquify/transforms, time-lapse,
  PSD interop, radial symmetry/perspective, co-painting sync.
- **Phase 8c — Animation & marketplace (3–4 wks):** flipbook animation, brush marketplace, pixel-art mode.

Rationale: art multiplies TAM (huge hobbyist market, Procreate has no web/collab story) but the diagram+
collab+MCP wedge must ship first; the tile engine is the only piece with real R&D risk, so 8a starts with
a 1-week rendering spike.
