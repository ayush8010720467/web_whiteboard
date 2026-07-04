# Web Whiteboard 2.0 — Product Plan & Detailed Requirements

> Evolving the current vanilla-JS whiteboard into an Excalidraw-class, realtime-collaborative,
> AI-native diagramming product with auth, projects, pricing, and a first-class MCP server.

**Working name ideas:** DoodleDeck · SketchSync · Scribbly · InkWell · WhiteSpace
**Tone:** Fun-loving, hand-drawn, playful — serious capability under a friendly skin (exactly the Excalidraw vibe).

**Companion docs:**
- [FEATURE_SPEC.md](./FEATURE_SPEC.md) — the exhaustive tool catalog, per-element styling options,
  color/typography system, and every end-user customization surface (themes, fonts, shortcuts, toolbar).
- [DIGITAL_ART_SPEC.md](./DIGITAL_ART_SPEC.md) — full digital painting/illustration capability: GPU brush
  engine, layers & blend modes, selections/liquify, symmetry & perspective assists, animation, time-lapse.

---

## 1. Vision

A zero-friction, hand-drawn-style whiteboard where:

1. **Anyone can draw instantly** — no signup wall for a scratch canvas (like excalidraw.com).
2. **Teams collaborate live** — shared canvas, live cursors, presence, comments.
3. **Work is organized** — accounts, workspaces, projects, boards, version history.
4. **AI is a collaborator** — an MCP server lets Claude (or any MCP-capable agent) create and edit
   flowcharts, sequence diagrams, architecture diagrams, wireframes, and mind maps directly on the canvas.
5. **It pays for itself** — freemium pricing with Pro and Team tiers (Stripe).

---

## 2. Where We Are Today (Current State)

| Aspect | Today | Target |
|---|---|---|
| Code | Single IIFE in `src/index.js`, no build step | TypeScript monorepo, Vite build, component architecture |
| Drawing model | 4 parallel arrays of points, full-canvas replay | Scene graph of element objects (shapes, text, arrows, freedraw) |
| Persistence | `localStorage` every 100ms | Postgres + realtime sync + local-first cache |
| Users | None | Full auth, workspaces, roles |
| Collaboration | None | CRDT-based realtime multiplayer |
| Undo | Drops last 10 points | Proper per-user undo/redo stack over operations |
| Pages | Vertical scroll "pages" | Infinite canvas with pan/zoom + frames |
| AI | None | MCP server + in-app AI panel |

The current repo becomes the seed of the **canvas engine rewrite**; almost everything else is greenfield.

---

## 3. Product Surfaces

### 3.1 Landing Page (marketing site)

**Goal:** communicate "fun + powerful + free to try" in 5 seconds; convert to "Try now" (no login) or "Sign up".

Requirements:

- **Hero:** hand-drawn headline font, animated doodle background (subtle, sketchy SVG line animations),
  primary CTA **"Start drawing — it's free"** (opens anonymous canvas instantly), secondary CTA "Sign in".
- **Live demo embed:** a real, interactive mini-canvas right on the landing page (not a video).
- **Feature sections** (each with a playful sketch illustration):
  1. Realtime collaboration (live cursors GIF/animation)
  2. AI diagramming via Claude/MCP ("Ask Claude to draw your architecture")
  3. Projects & workspaces
  4. Export anywhere (PNG/SVG/PDF/embed)
  5. Libraries & templates
- **Social proof strip**, pricing section (3 tiers), FAQ, footer (docs, changelog, privacy, terms, status).
- **Design language:**
  - Fonts: **Excalifont / Virgil-style** hand-drawn font for headings & canvas text,
    **Nunito** or **Assistant** for UI/body (this is literally Excalidraw's pairing).
  - Rounded corners, sketchy borders (rough.js-rendered UI accents), pastel accent palette,
    light & dark mode.
  - Micro-interactions: buttons wobble slightly on hover, confetti on signup, doodle mascot.
- **Tech:** static site (Astro or Next.js) for SEO; Lighthouse ≥ 95; OG images per page.
- Pages: `/` home, `/pricing`, `/blog` + changelog, `/docs` (incl. MCP setup guide), `/templates` gallery, legal pages.

### 3.2 Workspace Page (the app shell)

**Goal:** the "home" after login — organize and find work fast.

Requirements:

- **Left sidebar:** workspace switcher, Projects tree (projects → boards), Shared with me, Templates, Trash.
- **Main grid:** board cards with live thumbnail previews, last-edited time, collaborator avatars.
- **Actions:** new board (blank / from template / "Generate with AI" prompt box), rename, duplicate,
  move to project, star/favorite, archive, delete (soft-delete → 30-day trash).
- **Search:** global fuzzy search across board names AND text content inside boards.
- **Team surface:** members list, pending invites, role management (admin/member/viewer).
- **Settings:** profile, workspace settings, billing, API keys (for MCP), integrations.
- Empty states are illustrated and playful ("Nothing here yet — doodle something!").

### 3.3 The Editor (canvas page)

The core product. Route: `/board/:id` (auth) and `/scratch` (anonymous, localStorage-backed like today).

---

## 4. Feature Requirements — Canvas Editor

### 4.1 Tools & Elements

- **Selection tool** (V): click, shift-click multi-select, rubber-band select, drag to move.
- **Shapes:** rectangle (R), ellipse (O), diamond (D) — all with hand-drawn (rough.js) rendering,
  plus "architect/artist/cartoonist" sloppiness levels and a clean/precise mode.
- **Arrow & line** (A/L): straight, elbow (orthogonal), and curved; arrowheads (none/arrow/dot/bar/triangle);
  **arrows bind to shapes** and stay attached when shapes move; midpoint labels on arrows.
- **Freedraw** (P): pressure-sensitive smooth ink via **perfect-freehand**; supports Apple Pencil / stylus.
- **Text** (T): standalone text + double-click-inside-shape container text (auto-wraps, keeps centered);
  font family (hand-drawn / normal / code), size S/M/L/XL, alignment.
- **Image** (drag-drop, paste, or picker): PNG/JPG/SVG/GIF; stored in object storage; crop & flip.
- **Frame tool** (F): named frames that clip/group content — the replacement for today's "pages";
  frames are export targets and presentation slides.
- **Laser pointer** (K): temporary ink that fades — for live sessions.
- **Eraser** (E): stroke-level erase (not pixel).
- **Embeds:** YouTube, Figma, Google Docs, generic iframe (Pro), and **web link cards**.

### 4.2 Styling

- Stroke color, background fill (solid/hachure/cross-hatch — the signature Excalidraw fills),
  stroke width (thin/bold/extra), stroke style (solid/dashed/dotted), edge sharp/round, opacity slider.
- **Color palette:** curated playful default palette + custom hex + eyedropper; per-workspace brand palettes (Team tier).
- Copy/paste styles (Cmd+Alt+C/V); style is "sticky" per tool.

### 4.3 Canvas Behaviors

- **Infinite canvas** with pan (space-drag / two-finger), pinch & wheel **zoom 10%–3000%**, zoom-to-fit,
  zoom-to-selection, 100% shortcut.
- **Grid & snapping:** optional grid, snap-to-grid, **smart alignment guides** between objects, snap-to-object edges/centers.
- Align & distribute toolbar (left/center/right, top/middle/bottom, distribute H/V).
- Group/ungroup (Cmd+G), lock/unlock, z-order (bring/send forward/backward/front/back).
- Duplicate (Cmd+D, alt-drag), flip H/V, rotate with handle + shift for 15° steps.
- **Keyboard-first:** every tool and action has a shortcut; `?` opens shortcut overlay; command palette (Cmd+K).
- **Undo/redo:** operation-based, per-user in multiplayer (your undo doesn't undo my work), 500+ steps.
- Context menu (right-click) with full action set.
- Stats/debug panel (element count, canvas coords) — hidden behind alt-click like Excalidraw.

### 4.4 Performance Targets

- 60 fps pan/zoom with **10,000 elements** (viewport culling, layered canvases, offscreen static-layer caching,
  render-on-change not render-on-frame — this fixes the current "replay everything every mousemove" design).
- First interactive paint of editor < 1.5s on broadband; scratch mode works fully **offline** (PWA, service worker).

### 4.5 Export & Import

- Export selection/frame/canvas as **PNG** (1x/2x/3x, transparent bg option), **SVG**, **PDF** (Pro), clipboard copy.
- Export/import **`.whiteboard` JSON** (open format, documented — like `.excalidraw`).
- **Import from Excalidraw** (`.excalidraw` files) and Mermaid text → diagram conversion.
- Shareable **read-only link**, **embed snippet** (iframe), and public "publish to web" gallery page (optional).

---

## 5. Feature Requirements — Realtime Collaboration

### 5.1 Live Multiplayer

- **CRDT-based sync (Yjs)** — conflict-free concurrent editing; no "last write wins" data loss.
- **Live cursors** with name tags + user color; **live selections** (see what others have selected).
- **Presence bar:** avatars of everyone on the board; click an avatar to **follow their viewport** ("spotlight" mode);
  presenter can "bring everyone to me".
- Latency target: **< 150 ms** perceived echo for co-editing in-region.
- **Offline-tolerant:** edits queue locally and merge on reconnect (Yjs handles this natively).
- Anonymous collaborators supported on shared links (get animal names: "Anonymous Axolotl").

### 5.2 Sharing & Permissions

- Board share dialog: invite by email, or link sharing with levels — **view / comment / edit**;
  link can be workspace-only, anyone-with-link, or public.
- **Session-only collaboration mode** (like Excalidraw's live session): end-to-end room where nothing
  persists to our DB — the encrypted-room privacy story for anonymous users.
- Roles: workspace **Owner / Admin / Member / Guest(viewer)**; per-project overrides.

### 5.3 Communication Layer

- **Comments:** pin a comment thread to any element or canvas point; @mentions, emoji reactions,
  resolve/unresolve; comment-only permission level; email/notification on mention.
- **Reactions:** transient emoji bursts on canvas during live sessions (fun-factor requirement 🎉).
- (Later) voice huddle / follow-along presentation mode.

### 5.4 History

- **Version history:** automatic snapshots (every N min of activity + on significant events),
  named checkpoints, restore/duplicate-from-version. Retention: Free 7 days, Pro 90 days, Team unlimited.

---

## 6. Feature Requirements — Accounts, Projects & Data Model

### 6.1 Auth

- Email magic-link + **Google OAuth** + **GitHub OAuth** (target audience is devs); optional password.
- Anonymous → registered upgrade: scratch canvas migrates into the new account automatically.
- Sessions via secure httpOnly cookies; 2FA (TOTP) for Team tier; SSO/SAML = future Enterprise item.

### 6.2 Hierarchy

```
User ──< WorkspaceMember >── Workspace ──< Project ──< Board ──< BoardVersion
                                   │                      ├──< Comment ──< CommentReply
                                   │                      └── (Yjs doc + asset refs)
                                   ├──< Invite
                                   ├──< Subscription (Stripe)
                                   └──< LibraryItem (shared shape libraries)
```

Core tables (Postgres):

- `users` (id, email, name, avatar_url, auth_provider, created_at)
- `workspaces` (id, name, slug, owner_id, plan, stripe_customer_id)
- `workspace_members` (workspace_id, user_id, role)
- `projects` (id, workspace_id, name, emoji/color, sort_order, archived_at)
- `boards` (id, project_id, name, thumbnail_url, doc_state BYTEA/pointer, is_public, share_token,
  created_by, updated_at, deleted_at)
- `board_versions` (id, board_id, snapshot pointer, label, created_by, created_at)
- `comments` (id, board_id, element_id nullable, x, y, body, author_id, resolved_at)
- `assets` (id, board_id, kind, storage_key, mime, size) — images live in S3/R2, referenced by key
- `api_keys` (id, user_id, workspace_id, hashed_key, name, scopes, last_used_at) — **powers MCP auth**
- `audit_log` (workspace_id, actor, action, target, at) — Team tier

### 6.3 Templates & Libraries

- **Template gallery:** flowchart, sequence diagram, ERD, sprint retro, user journey, wireframe kit,
  brainstorm/mind-map, kanban, org chart, C4 architecture set.
- **Shape libraries:** save selections as reusable library items; personal + workspace-shared libraries;
  import Excalidraw `.excalidrawlib` files (instant huge ecosystem).

---

## 7. Feature Requirements — MCP Server ("Draw with Claude")

The differentiator: any MCP client (Claude Code, Claude Desktop, Claude.ai, other agents) can create
and manipulate diagrams on real boards.

### 7.1 Distribution & Auth

- Published as **`@<brand>/mcp-server`** on npm (stdio transport) **and** hosted remote MCP endpoint
  (`https://mcp.<domain>/mcp`, Streamable HTTP) so claude.ai web can connect too.
- Auth via **API key** (from workspace settings) or OAuth device flow for the hosted endpoint.
- Scopes: `boards:read`, `boards:write`, `projects:read`, `export`.

### 7.2 MCP Tools (initial set)

| Tool | Purpose |
|---|---|
| `list_projects` / `list_boards` | Discover the user's workspace content |
| `create_board` | New board in a project (name, template optional) |
| `get_board` | Return board scene as structured JSON (elements, frames, text) — lets Claude *read* diagrams |
| `create_elements` | Batch-add shapes/text/arrows/frames with explicit geometry |
| `update_elements` / `delete_elements` | Edit by element id |
| `create_diagram_from_mermaid` | **Killer tool**: accept Mermaid (flowchart, sequence, class, ER, state, gantt) and render as native hand-drawn elements — Claude already speaks Mermaid fluently |
| `create_diagram` | Higher-level semantic input: `{type: "sequence" \| "flowchart" \| "architecture" \| "mindmap", nodes, edges, lanes}` with server-side auto-layout (dagre/ELK) |
| `auto_layout` | Re-layout selected elements (tree / layered / force) |
| `export_board` | Return PNG/SVG (base64) so the agent can show the result inline |
| `add_comment` | Agent leaves review notes pinned to elements |

### 7.3 MCP Resources & Prompts

- Resources: `board://{id}` (scene JSON), `board://{id}/thumbnail.png`.
- Prompts: `sequence-diagram`, `architecture-diagram`, `flowchart-from-code`, `brainstorm-mindmap` —
  pre-baked prompt templates users can invoke from any client.

### 7.4 Behavior Requirements

- Elements created by agents appear **live** on the canvas (they go through the same Yjs pipeline —
  collaborators literally watch Claude draw).
- Agent-created elements are tagged (`createdBy: agent`) and arrive as a single undoable group.
- Rate limits per API key; write access respects board permissions.
- Docs page: copy-paste config for Claude Code (`claude mcp add`), Claude Desktop, and claude.ai connectors.

### 7.5 In-App AI (same engine, no MCP client needed)

- "✨ Generate" panel in the editor: type "sequence diagram for OAuth login" → calls our backend
  (Claude API) → renders via the same diagram engine. Free: 10 generations/mo; Pro: high limit.
- "Text to diagram", "Tidy this up" (auto-layout), "Summarize this board".

---

## 8. Pricing Module

### 8.1 Tiers

| | **Free** | **Pro** ~$8/user/mo | **Team** ~$14/user/mo |
|---|---|---|---|
| Boards | 3 boards, 1 project | Unlimited | Unlimited |
| Collaborators per board | 3 | 10 | Unlimited |
| Version history | 7 days | 90 days | Unlimited + named versions |
| Exports | PNG/SVG | + PDF, high-res, no watermark option | + bulk export |
| AI generations | 10/mo | 500/mo | Pooled team quota |
| MCP API access | Read-only, 1 key | Full, 5 keys | Full, unlimited + service keys |
| Libraries | Personal | Personal | Workspace-shared + brand palette |
| Admin | — | — | Roles, audit log, domain invite, 2FA enforcement |
| Support | Community | Email | Priority |

Annual = 2 months free. Education/OSS discount. **Scratch/anonymous mode stays 100% free forever** (top-of-funnel).

### 8.2 Billing Requirements

- **Stripe** Checkout + Customer Portal (don't build card UI); webhooks drive `subscription` state machine
  (trialing → active → past_due → canceled) with grace periods.
- Seat-based billing with proration on member add/remove; upgrade/downgrade self-serve.
- Feature gating via a single server-side `entitlements(workspace)` resolver — never scatter plan checks.
- Paywall UX: soft limits with friendly upgrade prompts ("Your doodles outgrew the free plan 🎨"),
  never data loss on downgrade (boards become read-only beyond quota, not deleted).
- Invoices, tax via Stripe Tax; 14-day Pro trial, no card required.

---

## 9. Architecture

```
┌─────────────┐   ┌──────────────────┐   ┌────────────────────┐
│ Landing site │   │  Web App (SPA)   │   │ MCP clients        │
│ Astro/Next   │   │  React + Vite    │   │ (Claude Code/…)    │
└─────────────┘   └───────┬──────────┘   └────────┬───────────┘
                    HTTPS  │  WebSocket             │ stdio / Streamable HTTP
                  ┌────────▼──────────┐   ┌────────▼───────────┐
                  │  API server       │   │  MCP server        │
                  │  Node + Hono/tRPC │◄──┤  (thin client of   │
                  │  auth, CRUD,      │   │   the same API)    │
                  │  billing, AI      │   └────────────────────┘
                  └───┬────────┬──────┘
                      │        │        ┌─────────────────────┐
              ┌───────▼──┐  ┌──▼─────┐  │ Sync server (Yjs)   │
              │ Postgres │  │ S3/R2  │  │ y-websocket/Hocuspo-│
              │ (Neon/   │  │ assets │  │ cus + Redis pubsub, │
              │ Supabase)│  └────────┘  │ persists snapshots  │
              └──────────┘              └─────────────────────┘
                      │  Stripe webhooks · Resend email · Claude API
```

**Stack decisions (recommended):**

- **Frontend:** React 19 + TypeScript + Vite; Zustand for UI state; canvas rendering with
  **rough.js** (sketchy shapes) + **perfect-freehand** (ink) on layered `<canvas>` elements.
  Seriously evaluate building on the **`@excalidraw/excalidraw` npm package** for the editor core
  (MIT-licensed) — months of canvas-engine work for free; fork-level control only if we outgrow it.
- **Sync:** **Yjs + Hocuspocus** (self-hosted, Redis-backed) — or **Liveblocks/PartyKit** if we prefer
  managed (faster to ship, per-MAU cost). Decision gate at Phase 2 start.
- **Backend:** Node + TypeScript (Hono), Postgres (Neon or Supabase — Supabase also gives auth + storage
  out of the box, biggest shortcut for a solo builder), Cloudflare R2 for assets.
- **MCP server:** TypeScript `@modelcontextprotocol/sdk`; shares types with the API via a monorepo package.
- **Monorepo:** pnpm + Turborepo → `apps/web`, `apps/landing`, `apps/api`, `apps/sync`, `packages/mcp-server`,
  `packages/schema` (element types + zod), `packages/diagram-engine` (mermaid→elements, auto-layout).
- **Infra:** Vercel (web/landing) + Fly.io or Railway (api/sync, needs sticky WebSockets) + Neon + R2;
  Sentry, PostHog (product analytics + feature flags), Resend (email).

---

## 10. Non-Functional Requirements

- **Security:** OWASP top-10 hygiene; share tokens ≥ 128-bit; API keys hashed at rest; rate limiting;
  signed asset URLs; E2E-encrypted session rooms for anonymous live mode; CSP; dependency audit in CI.
- **Privacy/compliance:** GDPR delete/export self-serve; DPA for Team tier; cookie-less analytics on landing.
- **Reliability:** 99.9% target; sync server horizontally scalable (Redis pubsub); DB PITR backups;
  status page.
- **Accessibility:** full keyboard operation, ARIA on all chrome, reduced-motion mode, color-contrast-safe
  default palette, screen-reader-labeled toolbar.
- **i18n-ready** string layer from day one (community translations later, like Excalidraw's Crowdin).
- **Testing:** Vitest unit (geometry, CRDT ops, entitlements), Playwright e2e (draw → collab → export),
  visual regression on renderer, load test 50 concurrent editors/board.
- **Docs:** public docs site, `.whiteboard` format spec, MCP setup guides, API reference.

---

## 11. Roadmap (phased, each phase shippable)

### Phase 0 — Foundation (1–2 wks)
Monorepo scaffold, CI, deploy pipeline, design tokens (fonts/colors/dark mode), decision spike:
build on `@excalidraw/excalidraw` package vs. own engine. **Exit:** hello-world app deployed on real domains.

### Phase 1 — Editor MVP (3–5 wks)
Full single-player editor (§4): shapes, arrows w/ binding, freedraw, text, images, frames, infinite
canvas, styling panel, undo/redo, export PNG/SVG/JSON, localStorage scratch mode (feature-parity+
with the old app → the old repo is retired). **Exit:** replaces excalidraw.com for solo use.

### Phase 2 — Realtime Collaboration (2–4 wks)
Yjs integration, sync server, live cursors/presence/selections, share links (view/edit),
session-only rooms, follow mode. **Exit:** two browsers co-draw < 150 ms.

### Phase 3 — Accounts & Workspace (3–4 wks)
Auth (Google/GitHub/magic link), workspaces/projects/boards CRUD, workspace page UI, thumbnails,
search, invites & roles, version history, comments, trash. **Exit:** a team runs a real retro in it.

### Phase 4 — Landing Page + Polish (1–2 wks, overlaps 3)
Marketing site (§3.1), templates gallery, onboarding tour, PWA/offline, perf pass to §4.4 targets.
**Exit:** public launch (HN/Product Hunt) with free tier.

### Phase 5 — MCP Server + AI (2–3 wks)
`packages/mcp-server`, tools from §7.2 (mermaid tool first — highest value/effort ratio), API keys UI,
hosted MCP endpoint, in-app ✨ Generate panel, docs. **Exit:** "Claude, draw the auth sequence diagram
for this repo" produces a live board. *This is the launch-moment demo.*

### Phase 6 — Pricing & Billing (2–3 wks)
Stripe integration, entitlements service, plan gating, upgrade flows, customer portal, trials.
**Exit:** first paying customer.

### Phase 7 — Growth & Team features (ongoing)
Audit log, 2FA, shared libraries, embeds, publish-to-web gallery, integrations (Slack unfurls,
Notion embed, GitHub README embeds), presentation mode, mobile/tablet polish, marketplace of templates.

### Phase 8 — Digital Art (post paid-launch; see [DIGITAL_ART_SPEC.md](./DIGITAL_ART_SPEC.md))
Tile-based GPU paint engine, brush library + Brush Studio, layer stack with blend modes/masks,
selections/liquify, symmetry & perspective assists, time-lapse, flipbook animation, co-painting sync.
Split into 8a Paint MVP → 8b Art Pro → 8c Animation & marketplace. A few cheap wins (stroke stabilizer,
pressure ink, QuickShape, two-color well) pull forward into Phase 1 since they live in the vector engine.

**Total to paid launch: roughly 4–6 months of focused solo/small-team work.**
Cut-line if needed: ship Phases 1-2-5 only ("collaborative canvas Claude can draw on") as the wedge.

---

## 12. Success Metrics

- Activation: % of landing visitors who draw ≥ 3 elements (target 40%+ — the no-signup canvas is the hook).
- Collaboration: % of boards with ≥ 2 editors within 7 days (target 20%).
- AI: MCP tool calls/week; % of new boards created via agent (north-star differentiator).
- Revenue: free→paid conversion ≥ 2.5%; churn < 3%/mo.
- Perf guardrails in CI: 10k elements @ 60fps; sync echo < 150 ms.

---

## 13. Key Risks & Mitigations

| Risk | Mitigation |
|---|---|
| Canvas engine is a multi-month rabbit hole | Phase-0 spike on `@excalidraw/excalidraw` package (MIT) — adopt unless a hard blocker is found |
| Realtime infra complexity | Start with managed (Liveblocks/PartyKit), swap to self-hosted Hocuspocus when cost justifies |
| Excalidraw itself is free & great | Differentiate on **projects/org layer + MCP/AI-native** — Excalidraw+ is the price umbrella that proves willingness to pay |
| Solo bandwidth | Every phase independently shippable; Supabase to outsource auth/storage/db early |
| AI cost blowout on free tier | Hard metering, mermaid-tool (cheap, deterministic) as free path; model-generation gated to Pro |
