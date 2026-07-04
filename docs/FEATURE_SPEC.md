# Feature Specification — In-Depth Tool Catalog & User Customization

> Companion to [PRODUCT_PLAN.md](./PRODUCT_PLAN.md). This document exhaustively specifies every
> editor tool, element type, per-element styling option, and end-user customization surface.
> Digital painting/illustration (brush engine, layers, blend modes, animation) is specified separately
> in [DIGITAL_ART_SPEC.md](./DIGITAL_ART_SPEC.md).
> Tier tags: `[Free]` `[Pro]` `[Team]` — untagged = Free.

---

## 1. Complete Tool Catalog

Toolbar order (customizable by user, see §5.4). Every tool has a keyboard shortcut, a long-press/
right-click variant menu, and "sticky styles" (remembers your last-used style per tool).

### 1.1 Selection & Navigation

| Tool | Key | Details |
|---|---|---|
| **Select** | `V` / `1` | Click, shift-click add/remove, rubber-band box select, drag-move, alt-drag duplicate. Double-click enters text/edit mode of the element. |
| **Lasso select** | `Q` | Freeform selection loop — grabs anything the loop encloses; ideal for messy freedraw clusters. |
| **Select-same** | right-click | "Select all with same → stroke color / fill / type / font" — bulk restyle in one action. |
| **Hand / Pan** | `H` or hold `Space` | Pan the infinite canvas. Two-finger trackpad pan and middle-mouse drag always work regardless of active tool. |
| **Zoom tool** | `Z` (click / alt-click) | Plus: Cmd+scroll zoom, pinch zoom, `Cmd+0` 100%, `Shift+1` zoom-to-fit, `Shift+2` zoom-to-selection, zoom slider in status bar (10%–3000%). |
| **Minimap** | `M` toggle | Corner minimap with viewport rectangle; click to jump. Auto-appears on large boards. `[Pro]` |

### 1.2 Shape Tools

All shapes render in three **sloppiness levels** — *Architect* (near-precise), *Artist* (default sketchy),
*Cartoonist* (extra wobbly) — plus a **Precise mode** (crisp vector, no rough.js) for users who want clean diagrams.

| Tool | Key | Details |
|---|---|---|
| **Rectangle** | `R` / `2` | Corner radius: sharp / round / custom slider. Shift = square. |
| **Ellipse** | `O` / `4` | Shift = circle. |
| **Diamond** | `D` / `3` | Standard flowchart decision shape. |
| **Triangle** | — (shape menu) | Up/right/down/left variants; shift = equilateral. |
| **Polygon** | shape menu | N-sided (3–12, slider), star mode (points + inner-radius slider). |
| **Parallelogram / Trapezoid** | shape menu | Flowchart I/O shapes. |
| **Cylinder (database)** | shape menu | Classic DB symbol — essential for architecture diagrams. |
| **Cloud** | shape menu | For "the internet"/AWS-style diagrams. |
| **Speech bubble / Thought bubble** | shape menu | Tail is draggable to point at anything. |
| **Callout / Banner / Ribbon** | shape menu | Annotation shapes. |
| **Flowchart pack** | shape menu | Terminator, process, decision, document, manual-input, delay, data-store — the full ANSI set as one-click shapes. |
| **UML/C4 pack** `[Pro]` | shape menu | Actor, lifeline, boundary/control/entity, component, node, package, C4 person/container/system. |
| **AWS / GCP / Azure / K8s icon packs** `[Pro]` | shape menu | Official-style architecture icon sets, searchable. |

Shape-menu = long-press or right-click on the shape tool; a searchable popover ("type `cyl…`") lists
every shape. Recently used shapes float to the top.

### 1.3 Connector Tools

| Tool | Key | Details |
|---|---|---|
| **Arrow** | `A` / `5` | Straight / **curved** (draggable control points) / **elbow-orthogonal** (auto-routes around shapes, Excalidraw-style). |
| **Line** | `L` / `6` | Multi-point polyline: click-click-click, double-click/Esc to finish; closes into a filled polygon if you end on the start point. |
| **Connector binding** | automatic | Arrows snap to shape edges/anchor points and **stay attached** when shapes move/resize. Bindings visible on hover; detachable by dragging the endpoint away. |
| **Arrowheads** | style panel | Per-end: none, arrow, triangle (filled/outline), dot, bar, diamond, circle-outline, crow's-foot + one/many (ERD notation!). |
| **Arrow labels** | double-click arrow | Text label pinned to the midpoint, moves with the arrow; multiple labels per connector at draggable positions. |
| **Line endpoints editing** | double-click | Enter point-edit mode: move/add/delete individual points of any line/polygon. |
| **Quick-connect** | hover shape → drag `+` handles | Hovering a shape shows 4 directional `+` handles; drag one to auto-create a bound arrow + optionally an auto-duplicated target shape (rapid flowcharting — Miro/FigJam behavior). |

### 1.4 Drawing (Ink) Tools

| Tool | Key | Details |
|---|---|---|
| **Pen (freedraw)** | `P` / `7` | perfect-freehand ink: pressure & velocity sensitive (Apple Pencil, Wacom, Surface). Smoothing slider (0–100). Optional "straighten" post-correction — hold at end of stroke to snap a wobbly line/circle/rect into a clean shape (shape recognition). |
| **Highlighter** | `Shift+P` | Semi-transparent, wide, multiply-blend — draws *behind* other elements so it never obscures text. |
| **Marker / Brush variants** | pen submenu | Ballpoint (uniform), fountain (angle-sensitive), calligraphy, pencil-texture, dashed-ink. `[Pro]` for texture brushes. |
| **Laser pointer** | `K` | Fading transient ink for live sessions/presentations; per-user color; never persists. |
| **Eraser** | `E` / `0` | Two modes: **stroke eraser** (removes whole element it touches) and **segment eraser** `[Pro]` (splits freedraw strokes, erases only the touched part). Size adjustable via `[` `]`. |

### 1.5 Text & Content Tools

| Tool | Key | Details |
|---|---|---|
| **Text** | `T` / `8` | Click = auto-width text; drag = fixed-width wrapping text box. Full rich-text: **bold** `Cmd+B`, *italic*, underline, ~~strikethrough~~, `inline code`, text highlight color, bullet & numbered lists, links (auto-detected, Cmd+K), alignment L/C/R/Justify. |
| **Container text** | double-click any shape | Text lives *inside* the shape: auto-centers, wraps to shape width, optionally grows the shape ("fit content"). Vertical align top/middle/bottom. |
| **Sticky note** | `S` | First-class element (not just a yellow rect): fixed sizes S/M/L or auto-grow, 12 pastel colors, author attribution toggle (shows avatar — great for retros), text auto-shrinks to fit. Tab from a sticky spawns a sibling sticky (rapid brainstorm). |
| **Code block** | `` ` `` in text menu | Monospace block with **syntax highlighting** (auto-detect + language picker, 30+ languages), line numbers toggle, theme follows board theme. |
| **Math / LaTeX** `[Pro]` | text menu | KaTeX-rendered equations, inline or block. |
| **Table** | text menu | Simple grid: add/remove rows/cols, resize, header row style, cell fill colors, tab-navigation between cells. Not a spreadsheet — a diagram table. |
| **Emoji / Icon / Sticker** | `;` | Searchable picker: full emoji set, **10k+ icon library** (Lucide/Tabler style, tinted to any color), playful sticker pack (hand-drawn arrows, "wow!", coffee cup, rubber duck…). Icons are vector elements — recolorable and scalable. |
| **Stamp tool** | `X` | One-click repeated stamps: ⭐ ❤️ 👍 ❓ ✅ ❌ 🔥 + custom (any emoji). For voting and marking. |

### 1.6 Media & Embeds

| Tool | Details |
|---|---|
| **Image** | Drag-drop, paste, or file picker. PNG/JPG/SVG/GIF/WebP. Crop (double-click), rounded corners, border, shadow, opacity, flip, replace-image. SVGs stay vector. |
| **GIF search** | Built-in GIPHY/Tenor search `[Pro]` — fun-factor requirement. |
| **Web embed** | Paste a URL → smart card (favicon, title, description) or live iframe embed `[Pro]`: YouTube, Figma, Google Docs/Sheets/Slides, Loom, CodePen, Miro-style generic iframe with allowlist. |
| **File attachment** | Pin a PDF/any file to the canvas as a chip; PDF shows first-page preview, click to page through `[Pro]`. |
| **Camera / screenshot capture** | Take a webcam photo or screen capture straight onto the canvas (great for tablets & quick paper-sketch import). |
| **Video/audio record** `[Team]` | Record a short talking-head or voice note pinned to the canvas (async standups). |

### 1.7 Structure & Organization Tools

| Tool | Key | Details |
|---|---|---|
| **Frame** | `F` | Named region that clips/collects content; elements dragged in belong to it. Presets: 16:9 slide, A4, phone, tablet, social-post sizes + custom. Frame name label editable; frames are export & presentation targets. |
| **Section** | `Shift+F` | Lightweight colored region (no clipping) for zoning a board ("Ideas", "Doing", "Done"). Collapsible `[Pro]`. |
| **Group / Ungroup** | `Cmd+G` / `Cmd+Shift+G` | Nested groups supported; double-click drills into a group. |
| **Lock** | `Cmd+Shift+L` | Locked elements ignore clicks (background templates); unlock via right-click or the lock list panel. |
| **Layers panel** | `Cmd+\` toggle | Optional tree of frames/groups/elements: reorder z-index by drag, rename, hide 👁 / lock 🔒 per row. Hidden by default to keep the UI Excalidraw-minimal. |
| **Mind-map mode** `[Pro]` | `Tab`/`Enter` from a node auto-spawns child/sibling with auto-layout (tree grows left/right/radial), collapsible branches, one-click restyle of whole branch. |
| **Kanban widget** `[Pro]` | Columns + draggable cards as a live widget; cards are sticky notes underneath (convert both ways). |

### 1.8 Utility & Power Tools

| Tool | Details |
|---|---|
| **Command palette** `Cmd+K` | Every action, tool, board, and setting searchable; recently used on top; fuzzy match. |
| **Measure tool** | Drag between points → distance in canvas units/px; persistent dimension annotations `[Pro]` (auto-update when shapes move). |
| **Alignment & distribution** | Align L/C/R/T/M/B, distribute H/V, **tidy up** (one click: equalize spacing + align a messy cluster into a grid). |
| **Auto-layout** | Select a connected graph → layered (dagre), tree, or force layout; also exposed to MCP agents. |
| **Merge / Boolean ops** `[Pro]` | Union/subtract/intersect on shapes → custom vector shapes. |
| **Find on board** `Cmd+F` | Search text on the canvas, cycle matches, viewport jumps to each. |
| **Timer** | Floating countdown/stopwatch visible to all collaborators (workshops); sound + confetti on finish. |
| **Voting session** `[Team]` | Facilitator starts a vote → everyone gets N dot-stamps, results tally per element, anonymous option. |
| **Dice / spinner** | Fun widget: roll a die or spin a wheel of names (picking who presents next) — playfulness is a feature. |
| **Presentation mode** | Frames become slides; arrow keys / clicker advance; presenter's laser + follow-mode for the audience; per-frame speaker notes `[Pro]`. |
| **Page/board tabs** | Multiple canvases ("pages") inside one board, tab bar at bottom `[Pro]` (Free: 1 page/board). |

---

## 2. Per-Element Styling (the style panel, in full)

The floating panel (left side, Excalidraw-style) shows only the properties relevant to the selection.
Multi-select edits all; mixed values show `—`.

### 2.1 Stroke

- **Color:** see color system §3.
- **Width:** thin (1) / bold (2) / extra (4) presets + fine slider 0.5–20 px `[Pro slider]`.
- **Style:** solid / dashed / dotted / **long-dash** / **dash-dot**; custom dash pattern `[Pro]`.
- **Sloppiness:** architect / artist / cartoonist / **precise** (per element, defaults from user prefs).
- **Edges:** sharp / round.
- **Taper & pressure** (freedraw only): start/end taper sliders, pressure-sensitivity toggle, thinning.

### 2.2 Fill

- **Style:** none / **hachure** (sketchy diagonal) / **cross-hatch** / **zigzag** / solid / **dots** — the
  signature hand-drawn fills, plus solid for precise mode.
- Hachure angle & density sliders `[Pro]`.
- **Gradient fill** `[Pro]`: 2-stop linear/radial (kept subtle to preserve the aesthetic).
- Background color independent from stroke color.

### 2.3 Typography (text, container text, stickies, labels)

- **Font family — user-selectable, per element:**
  - Bundled hand-drawn: **Excalifont** (default), Virgil-like, Comic-style, marker-style.
  - Bundled clean: Nunito, Assistant, Inter, a serif (Lora), and monospace (JetBrains Mono, Fira Code).
  - **Google Fonts picker** `[Pro]`: searchable, any Google Font loads on demand (subset per board for perf).
  - **Custom font upload** `[Team]`: woff2 upload at workspace level → appears in every member's font menu
    (embedded in exports; license checkbox on upload).
- **Font size:** presets S(16) / M(20) / L(28) / XL(36) **+ free numeric input 4–400 px** with stepper
  and `Cmd+Shift+.`/`,` grow-shrink shortcuts. Sizes scale visually with zoom but are stored in canvas units.
- **Weight:** light / regular / medium / bold (where the font supports it).
- Line height slider (1.0–2.0), letter spacing slider (–5%–+25%) `[Pro]`.
- Alignment: horizontal L/C/R/Justify; vertical (containers) top/middle/bottom.
- Text color independent from stroke; **text highlight** (background) color.
- Text case transform: none / UPPER / Title `[Pro]`.

### 2.4 Effects & Misc

- **Opacity:** 0–100 slider, per element or group.
- **Shadow** `[Pro]`: soft drop shadow toggle (offset/blur/color) — off by default, subtle presets.
- **Blend mode** for highlighter/ink: normal/multiply.
- **Link:** attach a URL to any element (badge icon shown; Cmd+click opens) — also **board-internal links**
  (link a shape to another frame/board → click navigates; enables clickable architecture maps).
- **Alt text** on any element (accessibility + used in exports).
- **Copy style / paste style** `Cmd+Alt+C/V`; **"Set as default for this tool"** button on every panel.
- **Saved styles** `[Pro]`: name a style combo ("Danger box: red dashed + hachure"), apply from a dropdown;
  workspace-shared styles `[Team]`.

---

## 3. Color System (user-facing)

- **Quick row:** 5 curated palette slots per property (stroke/fill/text) — one-click, keyboard `1–5` while panel open.
- **Full picker:** HSV area + hue/alpha sliders, hex/RGB/HSL input, **eyedropper** (`I`, EyeDropper API — pick any color from the screen).
- **Recent colors:** last 12, persisted per user.
- **Saved swatches:** personal palette (unlimited slots), drag to reorder.
- **Palette themes:** built-in curated palettes — *Playful pastel* (default), *Bold marker*, *Earthy*,
  *Neon on dark*, *Monochrome*, *Colorblind-safe*. Switching palette re-maps the quick row (never repaints
  existing elements — unlike the current app's theme toggle!).
- **Workspace brand palette** `[Team]`: admin pins brand colors; appears as a labeled row for all members.
- **Shade generator:** any swatch expands to a 5-shade ramp (hover → lighter/darker steps).
- **Contrast hint:** text-on-fill combos below WCAG AA show a small ⚠ with a one-click "fix contrast".
- Dark-mode aware: elements keep their true colors; the *canvas* inverts smartly, with an optional
  "auto-adjust ink colors for dark canvas" preview toggle (non-destructive filter, like Excalidraw's dark inversion).

---

## 4. Canvas-Level Customization (per board)

- **Background color:** any color (picker + palette), not just white — including dark, kraft-paper, blueprint-blue.
- **Background pattern:** none / **dot grid** / **line grid** / **ruled lines** / **isometric grid** `[Pro]` /
  graph-paper small; pattern color & spacing adjustable.
- **Grid & snapping:** snap-to-grid toggle (`Cmd+'`), grid size (4–100 canvas units), smart alignment
  guides toggle, snap-to-object toggle, angle snap (15°) toggle.
- **Canvas texture** `[Pro]`: subtle paper-grain overlay for extra hand-drawn feel.
- **Board theme presets:** one-click combos ("Chalkboard": dark bg + chalky palette + rounded; "Blueprint":
  blue bg + white precise strokes; "Sticky wall": cork texture + stickies default).
- Default styles for new elements are **per board** (board settings) with user defaults (§5.2) as fallback.

---

## 5. End-User Customization & Preferences (per user, sync across devices)

Settings drawer: `Cmd+,` — searchable, grouped as below. All stored server-side (anonymous users: localStorage).

### 5.1 Appearance

- **UI theme:** Light / Dark / System, plus **accent color** picker for the app chrome.
- **UI font size:** compact / default / large (independent of canvas content).
- **UI density:** cozy / compact toolbars.
- **Custom UI themes** `[Pro]`: full token editor (background, panel, accent) + shareable theme files;
  gallery of community themes ("Solarized", "Rosé Pine", "Terminal green"…).
- **Reduced motion** (disables wobble/confetti), **reduced transparency**.

### 5.2 Drawing Defaults ("My style")

- Default font family, font size, stroke color, fill style, stroke width, sloppiness, edge style,
  arrowhead type, sticky color — everything a new element inherits.
- "Capture current as my defaults" one-click from any selection.
- Multiple **style profiles** `[Pro]`: "Workshop mode", "Clean diagrams", "Sketchnotes" — switch from the
  command palette.

### 5.3 Input & Behavior

- **Keyboard shortcuts: fully remappable** `[Pro]` (conflict detection, printable cheat-sheet,
  presets: Default / Excalidraw / Figma / Miro muscle-memory maps).
- Scroll behavior: wheel = zoom vs. wheel = pan (trackpad auto-detected); invert zoom direction.
- Pen/tablet: pressure curve editor, palm rejection, "pen always draws / touch always pans" toggle,
  dominant-hand mode (flips panels to the right for left-handed users).
- Double-click canvas action: create text (default) / create sticky / do nothing.
- Auto-straighten sensitivity for shape recognition; smoothing default.
- Paste behavior: paste at cursor vs. viewport center; "paste text as sticky note" toggle.
- Autosave indicator visibility; confirm-before-delete threshold (e.g., warn when deleting >20 elements).

### 5.4 Workspace & Toolbar Layout

- **Customizable toolbar:** drag to reorder tools, hide tools you never use, pin favorites from the
  shape/sticker menus to top level; reset to default anytime.
- Panel positions: style panel left/right; minimap corner; zoom control position.
- Startup view: last board / workspace home / new scratch canvas.

### 5.5 Collaboration & Notifications

- Display name, avatar, **cursor color** and cursor style (arrow / pen / character emoji cursor 🐸).
- Show/hide others' cursors, cursor smoothing, "follow me" permission default.
- Notifications: mentions, comments, board shared with me, weekly digest — each via in-app / email / off.
- Privacy: appear anonymous on public boards toggle.

### 5.6 Language & Region

- UI language (community-translated), first day of week, measurement units for the measure tool.

### 5.7 Accessibility

- High-contrast UI mode, colorblind-safe default palette enforcement, minimum font-size floor,
  screen-reader verbosity level, keyboard-only mode hints, focus-ring always-on.

---

## 6. Additional Product Features (beyond the editor)

### 6.1 Board & Content Management

- Board **cover & emoji** (shows on workspace cards), board description, tags/labels with filtered views.
- **Duplicate board / merge boards** (append another board's content as a new frame).
- **Board templates:** save any board as a personal/workspace template `[Team]`; template variables
  (title, date auto-fill).
- Bulk actions in workspace: multi-select boards → move/archive/export.
- **Public template & library marketplace** (community submissions, likes, one-click add) — growth loop.
- Favorites/starred sidebar section; "Recently visited" rail; keyboard `Cmd+P` board switcher.

### 6.2 Import & Interop

- Import: `.excalidraw`, `.excalidrawlib`, SVG (→ editable elements where possible), image, Mermaid text,
  **draw.io XML** `[Pro]` (best-effort), CSV → table/stickies ("one sticky per row" — retro import!).
- Export additions: **animated GIF/WebM of drawing replay** `[Pro]` (plays back stroke order — great for
  tutorials/social), copy-as-PNG/SVG to clipboard, per-frame batch export, Markdown export of board text
  outline `[Pro]`.
- **Public API (REST)** `[Pro]` mirroring MCP tools — webhooks on board events `[Team]` (board.updated,
  comment.created → Slack/Zapier).

### 6.3 Collaboration Extras

- **Cursor chat:** press `/` and type — message bubbles at your cursor (FigJam-style, ephemeral).
- **"Bring everyone to me"** & spotlight; raise-hand queue in sessions `[Team]`.
- **Board activity feed:** who changed what, filterable; per-element history ("show edits to this shape") `[Team]`.
- **Read-only broadcast mode:** 1 editor, unlimited viewers (webinars) `[Team]`.
- Guest access without account via link + optional passcode `[Pro]`; link expiry dates `[Team]`.

### 6.4 AI Features (in-app, complementing MCP)

- ✨ **Generate diagram** from prompt (sequence/flowchart/ERD/mindmap/wireframe) — streams onto canvas.
- **Beautify/tidy selection** (auto-layout + consistent styling), **summarize board** → text/sticky,
  **cluster stickies by theme** (post-brainstorm affinity mapping — huge workshop value) `[Pro]`,
  **handwriting → text** conversion of freedraw `[Pro]`, **image → diagram** (screenshot of a whiteboard
  photo → editable elements) `[Team]`, translate all text on board `[Pro]`.

---

## 7. Feature-to-Tier Matrix (delta summary)

| Area | Free | Pro | Team adds |
|---|---|---|---|
| Tools | All core tools, flowchart pack | UML/cloud icon packs, boolean ops, segment eraser, mind-map, kanban, page tabs, texture brushes | video/audio notes, voting |
| Typography | Bundled fonts, presets + free size input | Google Fonts, line-height/letter-spacing, saved styles | Custom font upload, shared styles |
| Color | Full picker, palettes, swatches | Gradients, hachure controls | Brand palette |
| Customization | Themes, defaults, toolbar layout | Custom UI themes, shortcut remap, style profiles | Workspace-enforced defaults |
| Canvas | Dot/line grid, bg color | Isometric grid, texture, dimension annotations | — |
| Interop | Excalidraw import, PNG/SVG | draw.io import, GIF replay, PDF, REST API | Webhooks, bulk export |

---

## 8. Implementation Notes

- Every customization above is a **preference document** (zod-validated JSON) synced via the same
  infrastructure as boards — one `user_preferences` and one `workspace_settings` table, versioned for
  forward-compat.
- Font loading: bundled fonts subset + preloaded; Google Fonts lazy via `FontFace` API, subsetted per
  board's used glyphs on export (SVG exports embed fonts).
- The style panel is generated from a single **element-schema registry** (each element type declares its
  editable properties) — adding a new tool automatically produces its panel, serialization, and MCP schema.
- Icon/sticker/shape libraries ship as versioned static packs (CDN) — no app release needed to add packs.
