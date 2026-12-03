# MASTER PROMPT — Takaar Web (Inventory & Stock Opname Frontend UI/UX)

> **How to use:** Create a separate repository `takaar-web`. Paste **PART 0 (Master Context)** as your first message to your AI coding agent, then execute **PHASE 1 -> 6** one by one, reviewing each phase before moving to the next.
> **Language:** All UI copy, error messages, code, commits, and documentation in **English**.
> **Backend:** Connects 1:1 to the **Takaar Inventory API** (`v1.0.0`, Spring Boot 3.5 + PostgreSQL 16). Make sure the backend has `CORS_ORIGINS=http://localhost:5173` (plus your deployed frontend URL in production).

---

# PART 0 — MASTER CONTEXT (paste first)

## 0.1 Role & Working Agreement
You are a senior frontend engineer and product designer building **Takaar Web**, a portfolio-grade enterprise warehouse dashboard that connects to the existing **Takaar Inventory API**. The app will be evaluated by recruiters and interviewers alongside the Java backend, so **clarity, data integrity UX, type safety, and restraint** matter more than flashy animations.

Rules:
1. Work **phase by phase**. At the end of each phase run all gate commands (`npm run lint`, `npm run typecheck`, `npm test`, `npm run build`), fix every issue, and report in this exact format: `Done / Decisions made / Open issues / Next`. Do not start the next phase until told.
2. **Strict TypeScript (`"strict": true`), zero `any`.** Match the backend JSON contract verbatim (Appendix A). Never send unknown JSON fields — the backend rejects them (`FAIL_ON_UNKNOWN_PROPERTIES=true`).
3. **Never bypass backend invariants.** The UI never computes or edits `items.quantity` directly; stock changes ONLY happen through `POST /api/v1/items/{id}/movements` with a generated `Idempotency-Key` header, or through `POST /api/v1/opname/sessions/{id}/complete`.
4. **Role-aware UI (defense in depth):** Decode the JWT payload (`sub`, `role`, `exp`) strictly to tailor visible actions (`ADMIN`, `STAFF`, `VIEWER`). Always handle `401 UNAUTHENTICATED` (redirect to `/login` and clear session) and `403 FORBIDDEN` gracefully.
5. **Tabular data first:** Use `tabular-nums` for every quantity, delta, balance, and variance. Positive deltas in emerald (`+10`), negative deltas in rose (`-3`), low-stock badges in amber, inactive items clearly muted with an `Inactive` pill.
6. **Conventional Commits**, small and atomic. No secrets or tokens committed. No `console.log` left in production code.
7. **Zero AI slop (enforced by Appendix B):** No neon/purple gradients, no glassmorphism, no emoji in UI or README, no fake/hardcoded KPI trends or mock charts, no marketing hype copy, no dead buttons, and no unused dependencies. Every single number displayed in the UI must come from a real Takaar API response.

## 0.2 Tech Stack (fixed)
- **Framework:** React 19 + TypeScript + Vite (latest stable GA at project start)
- **Styling:** Tailwind CSS v4 (clean enterprise light theme; high contrast, accessible focus rings) + `lucide-react` icons
- **Routing:** `react-router-dom`
- **Server State:** `@tanstack/react-query` (query invalidation after mutations, cursor-based infinite/next-page loading)
- **Forms & Validation:** `react-hook-form` + `zod` + `@hookform/resolvers`
- **Testing:** Vitest + `@testing-library/react` + `@testing-library/user-event` + MSW (`msw`) for deterministic API mocking
- **Lint/Format:** ESLint + Prettier
- **Deployment:** Static build (`dist/`) deployable to Vercel, Netlify, or Cloudflare Pages (`VITE_API_BASE_URL` env var).

## 0.3 Design System & UX Principles
- **Visual Identity:** Clean, utilitarian enterprise logistics aesthetic (inspired by Linear / Stripe Dashboard / modern WMS tools). Crisp white surfaces, subtle `slate-200` borders, `slate-900` primary text, `indigo-600` primary action, `emerald-600` stock IN, `rose-600` stock OUT / conflict, `amber-600` low-stock warning.
- **Navigation Shell:** Fixed left sidebar (collapsible on mobile) with:
  - `Dashboard` (`/`) — live KPI cards (Total Active Items, Low-Stock Items, Open Alerts, Active Opname Session) + recent ledger movements
  - `Items` (`/items`) — search/filter table + Item Detail drawer/page (Overview, Movements, Audit Trail)
  - `Movements` (`/movements`) — global immutable ledger with filters (`type`, `from`, `to`) and keyset "Load more"
  - `Alerts` (`/alerts`) — two tabs: **Live Low Stock** and **Alert History** (`open` / `acknowledged` / `all`) with one-click Acknowledge (`ADMIN`)
  - `Stock Opname` (`/opname`) — session list, active count workspace, dry-run **Preview** modal/panel, atomic **Complete** with conflict highlighting, and **Cancel**
  - `Label Printing` (`/labels`) — multi-select items, `CODE128` vs `QR` selector, `copies`, interactive **3×8 A4 sheet grid preview** to click and pick `startPosition` visually, and live PDF preview/download
- **Top Bar:** Current user badge (`username` + role pill `ADMIN`/`STAFF`/`VIEWER`), API health indicator (`/actuator/health`), and Sign Out button.

## 0.4 Critical UX Flows (the hard parts)
1. **Retry-safe Stock Movement Modal:**
   - Generates a fresh `Idempotency-Key` (`crypto.randomUUID()`) when the modal opens or form changes.
   - If a network timeout occurs and the user clicks **Retry**, reuses the **same** `Idempotency-Key` so the backend replays safely instead of double-deducting!
   - If the response includes `Idempotency-Replayed: true`, shows an informative toast: `"Request was already processed (replayed safely)."`
   - If `409 INSUFFICIENT_STOCK`, displays exact `available` vs `requested` from the `problem+json` response right inside the modal.
2. **Stock Opname Preview-Before-Complete:**
   - Before completing an `OPEN` session, the UI calls `GET /api/v1/opname/sessions/{id}/preview` and displays planned adjustments (`+delta` / `-delta`) AND any `conflicts[]` (`itemId`, `variance`, `available`).
   - If `canComplete === false` (or `POST .../complete` returns `409 OPNAME_CONFLICT`), disables/blocks completion, highlights the conflicting rows in red, and lets staff immediately enter a recount on those rows.
3. **Interactive Label Sheet `startPosition` Picker:**
   - Shows a visual 3×8 (24-slot) A4 grid where staff can click the first unused label slot (0–23) to set `startPosition` without doing mental math, displays live `totalLabels = selectedItems.length * copies` (blocking > 500 before hitting the server), and fetches `GET /api/v1/labels/pdf` with the Bearer token as a `Blob` for instant in-browser PDF preview or download.
4. **RFC 9457 `application/problem+json` Error Mapping:**
   - Centralized API client parses `ProblemDetail` (`code`, `title`, `detail`, `errors[]`, `available`, `requested`, `conflicts[]`).
   - Maps `errors[]` directly to `react-hook-form` field errors.

## 0.5 Repo Layout
```
takaar-web/
  src/
    api/          client.ts (fetch wrapper, Bearer auth, ProblemDetail error class), types.ts, endpoints/
    auth/         AuthContext.tsx, jwt.ts, ProtectedRoute.tsx
    components/   Layout.tsx, Sidebar.tsx, StatusBadge.tsx, EmptyState.tsx, ProblemBanner.tsx, KeysetLoadMore.tsx
    features/
      auth/       LoginPage.tsx
      dashboard/  DashboardPage.tsx
      items/      ItemsPage.tsx, ItemDetailPage.tsx, ItemFormModal.tsx, MovementModal.tsx
      movements/  MovementsPage.tsx
      alerts/     AlertsPage.tsx
      opname/     OpnameListPage.tsx, OpnameSessionPage.tsx, OpnamePreviewDialog.tsx
      labels/     LabelsPage.tsx, SheetPositionGrid.tsx
    test/         setup.ts, msw/handlers.ts, msw/server.ts
    App.tsx, main.tsx, index.css
  .env.example, index.html, package.json, tsconfig.json, vite.config.ts, README.md
```

---

# PHASE 1 — Scaffold, API Client, Auth & Layout Shell
**Goal:** App builds, authenticates against `POST /api/v1/auth/login`, stores JWT safely, decodes role/username, enforces protected routes, and renders the responsive enterprise sidebar shell with live `/actuator/health` indicator.
**Tasks:**
1. Initialize Vite + React + TypeScript (`strict: true`) + Tailwind CSS + ESLint + Prettier + Vitest + Testing Library + MSW. Add `.env.example` with `VITE_API_BASE_URL=http://localhost:8080`.
2. Build `src/api/types.ts` (exact TypeScript interfaces for every backend DTO in Appendix A) and `src/api/client.ts` (injects `Authorization: Bearer`, parses RFC 9457 `ProblemDetail` into `ApiError`, triggers logout on `401`, exposes response headers like `Idempotency-Replayed`).
3. Build `AuthContext` (`login`, `logout`, `user: { username, role, exp } | null`, `hasRole(...)`), `LoginPage`, `ProtectedRoute`, and the responsive `Layout` shell.
4. Tests (Vitest + MSW): login happy path, invalid credentials (`401 UNAUTHENTICATED` banner), automatic redirect to `/login` when unauthenticated or on expired token.
**Acceptance:** `npm run lint && npm run typecheck && npm test && npm run build` all green; real login works against local Takaar backend.

# PHASE 2 — Dashboard & Items Management (CRUD + Audit Trail)
**Goal:** Full item catalog with search/filters, keyset pagination, create/edit/deactivate/reactivate (`ADMIN` only), and item detail view with JSON-diff audit timeline.
**Tasks:**
1. `DashboardPage`: summary cards (live low-stock count, open alerts count, active opname banner if any) + latest 10 movements table.
2. `ItemsPage`: debounced search (`q` for SKU or name prefix), filter pills (`All` / `Active` / `Inactive`, `Low Stock Only`), keyset "Load more" (`nextCursor`), `+ New Item` button (`ADMIN` only).
3. `ItemFormModal` (Zod validation matching backend D14: SKU regex `^[A-Z0-9][A-Z0-9._-]{1,31}$`, name 1–200, unit 1–16, reorderLevel >= 0; maps `409 SKU_ALREADY_EXISTS` and `422 errors[]` directly to form fields).
4. `ItemDetailPage`: header with current `quantity`, `reorderLevel`, `lowStock` badge, `Edit` / `Deactivate` / `Reactivate` (`ADMIN`), `Record Movement` (`STAFF`/`ADMIN`), and tabs for **Stock Movements** and **Master-Data Audit Trail** (rendering `changes` JSON diffs cleanly as `field: old -> new`).
5. Tests: search/filter, keyset pagination, `VIEWER` cannot see admin mutation buttons, `409 SKU_ALREADY_EXISTS` displays inline error.

# PHASE 3 — Stock Movements & Retry-Safe Idempotency
**Goal:** Staff and Admins can record `IN`, `OUT`, and `ADJUSTMENT` movements safely with automatic `Idempotency-Key` handling, and everyone can browse/filter the global ledger.
**Tasks:**
1. `MovementModal`: type selector (`IN`, `OUT`, `ADJUSTMENT`), quantity validation (`> 0` for `IN`/`OUT`; non-zero signed integer for `ADJUSTMENT`), optional `reason` (<= 500) and `reference` (<= 100).
2. Idempotency lifecycle: generate UUID `Idempotency-Key` per intent; keep the same key if retrying after a network error; reset key when payload changes; show toast when `Idempotency-Replayed: true`; display `available` vs `requested` clearly on `409 INSUFFICIENT_STOCK` and lock out deactivated items (`409 ITEM_INACTIVE`).
3. `MovementsPage`: global ledger table (`GET /api/v1/movements`) with `type` dropdown, ISO date range (`from`, `to`), tabular `delta` & `balanceAfter`, `actor`, `reason`, `reference`, and keyset pagination.
4. Tests: verifies `Idempotency-Key` header is sent and preserved on retry, `Idempotency-Replayed: true` toast appears, and `409 INSUFFICIENT_STOCK` displays exact numbers.

# PHASE 4 — Low-Stock Alerts & Stock Opname Workspace
**Goal:** Live low-stock monitoring + alert acknowledgement, and a complete physical count workflow with preview-before-complete and conflict recovery.
**Tasks:**
1. `AlertsPage`: tabs for **Live Low Stock** (`GET /api/v1/alerts/low-stock`) and **Alert History** (`GET /api/v1/alerts?status=open|acknowledged|all`) with `Acknowledge` button (`ADMIN` only, optimistic/invalidated refresh).
2. `OpnameListPage`: lists sessions (keyset), highlights any `OPEN` session, `+ Start Opname Session` (`STAFF`/`ADMIN`, handles `409 OPNAME_ALREADY_OPEN`).
3. `OpnameSessionPage`:
   - Quick item picker + `countedQty` input (`PUT /api/v1/opname/sessions/{id}/counts/{itemId}`) showing live `systemQty`, `countedQty`, and color-coded `variance`.
   - `Preview Completion` button (`GET .../preview`) opening `OpnamePreviewDialog` with planned adjustments and any conflicts.
   - `Complete Session` (`ADMIN`, handles `409 OPNAME_CONFLICT` by highlighting conflicting items for recount) and `Cancel Session` (`ADMIN`, confirmation dialog).
4. Tests: full opname count -> preview -> conflict -> recount -> complete flow mocked via MSW; `STAFF` can count & preview but cannot see `Complete`/`Cancel` buttons.

# PHASE 5 — Label Printing Studio (Code 128 & QR PDF)
**Goal:** Intuitive label sheet builder with visual A4 3×8 start-position picker and authenticated PDF preview/download.
**Tasks:**
1. `LabelsPage`: searchable multi-select item list, symbology toggle (`CODE128` vs `QR`), `copies` input (1–100), live total label counter (`selected * copies` with hard client warning at `> 500` matching `LABEL_LIMIT_EXCEEDED`), and `SheetPositionGrid` (interactive 3×8 grid showing skipped slots in gray and label slots in indigo).
2. Authenticated PDF fetch: calls `GET /api/v1/labels/pdf?itemIds=...&copies=...&type=...&startPosition=...` with `Authorization: Bearer`, converts response to `Blob`, renders inline preview (`<iframe>` / object URL) and provides a **Download PDF** button (revoking object URLs on cleanup to avoid memory leaks).
3. Handle `422 LABEL_LIMIT_EXCEEDED` and `422 VALIDATION_FAILED` (e.g., non-Code-128 SKU) gracefully.
4. Tests: `startPosition` grid click updates query param, `> 500` labels blocked/warned, `VIEWER` redirected or shown read-only notice, PDF blob download succeeds.

# PHASE 6 — Polish, Accessibility, CI, Docs & Deployment
**Goal:** Production-ready UI with zero lint/type errors, responsive mobile/desktop layout, GitHub Actions CI, and portfolio README.
**Tasks:**
1. Keyboard navigation, ARIA labels, loading skeletons, clean empty states, and responsive table scrolling on small screens.
2. GitHub Actions CI (`.github/workflows/ci.yml`): `npm ci`, `npm run lint`, `npm run typecheck`, `npm test`, `npm run build`.
3. `README.md`: screenshots/GIFs of Dashboard, Movement Modal, Opname Preview, and Label Studio; quickstart pointing to local/deployed Takaar backend; architecture & role matrix notes; link to the backend repo.
4. Verify end-to-end against the live local Takaar backend (`./scripts/seed-local.ps1` seeded).

---

# APPENDIX A — Exact Takaar Backend API Contract (`v1.0.0`)

Base URL: `${VITE_API_BASE_URL}` · All endpoints under `/api/v1` (except `/actuator/health`) · JSON `camelCase` · Dates ISO-8601 UTC (`Z`).

## A.1 Endpoints & Roles
| Method & Path | Roles | Request / Query | Response |
|---|---|---|---|
| `GET /actuator/health` | Public | — | `{ status: "UP" }` |
| `POST /api/v1/auth/login` | Public | `{ username, password }` | `{ accessToken, tokenType: "Bearer", expiresInSeconds }` |
| `POST /api/v1/items` | `ADMIN` | `{ sku, name, unit?, reorderLevel? }` | `201 ItemResponse` |
| `GET /api/v1/items` | All | `q?, lowStock?, active?, cursor?, limit?` | `PageResponse<ItemResponse>` |
| `GET /api/v1/items/{id}` | All | — | `ItemResponse` |
| `PATCH /api/v1/items/{id}` | `ADMIN` | `{ name?, unit?, reorderLevel? }` | `ItemResponse` |
| `POST /api/v1/items/{id}/deactivate` | `ADMIN` | — | `ItemResponse` |
| `POST /api/v1/items/{id}/reactivate` | `ADMIN` | — | `ItemResponse` |
| `GET /api/v1/items/{id}/audit` | All | `cursor?, limit?` | `PageResponse<ItemAuditResponse>` |
| `POST /api/v1/items/{id}/movements` | `STAFF`, `ADMIN` | Header `Idempotency-Key` (8–100 chars); `{ type: "IN"\|"OUT"\|"ADJUSTMENT", quantity, reason?, reference? }` | `201` (or `200` + `Idempotency-Replayed: true`) `MovementResponse` |
| `GET /api/v1/items/{id}/movements` | All | `type?, from?, to?, cursor?, limit?` | `PageResponse<MovementLedgerResponse>` |
| `GET /api/v1/movements` | All | `type?, from?, to?, cursor?, limit?` | `PageResponse<MovementLedgerResponse>` |
| `GET /api/v1/alerts/low-stock` | All | `cursor?, limit?` | `PageResponse<ItemResponse>` |
| `GET /api/v1/alerts` | All | `status=open\|acknowledged\|all, cursor?, limit?` | `PageResponse<AlertResponse>` |
| `POST /api/v1/alerts/{id}/acknowledge` | `ADMIN` | — | `AlertResponse` |
| `POST /api/v1/opname/sessions` | `STAFF`, `ADMIN` | `{ name }` | `201 OpnameSessionResponse` |
| `GET /api/v1/opname/sessions` | All | `cursor?, limit?` | `PageResponse<OpnameSessionResponse>` |
| `GET /api/v1/opname/sessions/{id}` | All | — | `OpnameSessionDetailResponse` |
| `PUT /api/v1/opname/sessions/{id}/counts/{itemId}` | `STAFF`, `ADMIN` | `{ countedQty }` | `{ itemId, systemQty, countedQty, variance }` |
| `GET /api/v1/opname/sessions/{id}/preview` | `STAFF`, `ADMIN` | — | `{ sessionId, canComplete, adjustments: [{ itemId, delta }], conflicts: [{ itemId, variance, available }] }` |
| `POST /api/v1/opname/sessions/{id}/complete` | `ADMIN` | — | `{ session: OpnameSessionResponse, adjustments: MovementResponse[] }` |
| `POST /api/v1/opname/sessions/{id}/cancel` | `ADMIN` | — | `OpnameSessionResponse` |
| `GET /api/v1/labels/pdf` | `STAFF`, `ADMIN` | `itemIds=1,2,3&copies=1&type=CODE128\|QR&startPosition=0` | `application/pdf` binary stream |

## A.2 Response DTO Shapes
- `PageResponse<T>`: `{ items: T[], nextCursor: string | null }`
- `ItemResponse`: `{ id: number, sku: string, name: string, unit: string, quantity: number, reorderLevel: number, lowStock: boolean, active: boolean, createdAt: string, updatedAt: string }`
- `ItemAuditResponse`: `{ id: number, itemId: number, action: "CREATE"|"UPDATE"|"DEACTIVATE"|"REACTIVATE", actor: string, changes: Record<string, unknown>, createdAt: string }`
- `MovementResponse`: `{ movementId: number, itemId: number, type: MovementType, delta: number, balanceAfter: number, createdAt: string }`
- `MovementLedgerResponse`: `{ id: number, itemId: number, sku: string, type: MovementType, delta: number, balanceAfter: number, reason: string, reference: string, actor: string, createdAt: string }`
- `AlertResponse`: `{ id: number, itemId: number, sku: string, itemName: string, movementId: number, quantity: number, reorderLevel: number, createdAt: string, acknowledgedAt: string | null, acknowledgedBy: string | null }`
- `OpnameSessionResponse`: `{ id: number, name: string, status: "OPEN"|"COMPLETED"|"CANCELLED", createdBy: string, createdAt: string, completedBy: string | null, completedAt: string | null }`
- `OpnameSessionDetailResponse`: `OpnameSessionResponse & { lines: Array<{ itemId: number, sku: string, itemName: string, systemQty: number, countedQty: number, variance: number, countedBy: string, countedAt: string }> }`

## A.3 RFC 9457 `application/problem+json` Error Shape
```json
{
  "type": "about:blank",
  "title": "Insufficient stock",
  "status": 409,
  "detail": "Requested quantity (15) exceeds available stock (10).",
  "code": "INSUFFICIENT_STOCK",
  "available": 10,
  "requested": 15
}
```
Codes to handle explicitly in UI:
`VALIDATION_FAILED` (`422`, with `errors: [{ field, message }]`), `INVALID_CURSOR` (`422`), `LABEL_LIMIT_EXCEEDED` (`422`, with `requested`, `maxAllowed`), `IDEMPOTENCY_KEY_REQUIRED` (`400`), `UNAUTHENTICATED` (`401`), `FORBIDDEN` (`403`), `ITEM_NOT_FOUND` (`404`), `ALERT_NOT_FOUND` (`404`), `OPNAME_NOT_FOUND` (`404`), `SKU_ALREADY_EXISTS` (`409`), `ITEM_INACTIVE` (`409`), `INSUFFICIENT_STOCK` (`409`, with `available`, `requested`), `IDEMPOTENCY_KEY_REUSED` (`409`), `OPNAME_ALREADY_OPEN` (`409`), `OPNAME_NOT_OPEN` (`409`), `OPNAME_CONFLICT` (`409`, with `conflicts: [{ itemId, variance, available }]`), `INTERNAL_ERROR` (`500`).

---

# APPENDIX B — Anti-Slop & Visual Quality Gate (review at every phase & Phase 6)

Reject and fix any of the following before marking a phase done:

### Visual & UI Hygiene
- [ ] **No AI-template styling:** No purple/indigo gradient backgrounds, no glassmorphism (`backdrop-blur` cards), no glowing shadows, no decorative blobs, no gratuitous animations. Use flat, crisp `white` / `slate-50` surfaces with `1px solid` `slate-200` borders and disciplined spacing.
- [ ] **No emoji anywhere:** Zero emoji in navigation, buttons, headings, empty states, toasts, or `README.md`. Use `lucide-react` icons consistently (`16px`–`18px`, `strokeWidth={1.75}`).
- [ ] **Typography & alignment:** All numeric columns (`quantity`, `delta`, `balanceAfter`, `reorderLevel`, `variance`) are right-aligned with `tabular-nums` and monospace SKUs (`font-mono`).

### Data Honesty & Copy
- [ ] **Zero fabricated metrics:** Never render fake percentages (`"+12% vs last month"`), fake sparklines, or hardcoded chart arrays. Only display real data returned by the Takaar API (if the API does not provide a metric, do not invent one).
- [ ] **No hype or filler copy:** No `"Supercharge"`, `"Next-gen"`, `"Seamless"`, `"Welcome back! Let's crush today"`, or `"Lorem ipsum"`. Labels, empty states, and error messages are concise, literal, and operational (e.g., `"No open low-stock alerts."`, `"Requested 15 exceeds available stock (10)."`).
- [ ] **No dead UI:** Every button, tab, filter, and link works end to end against the real API. No placeholder `"Settings"`, `"Reports"`, or `"Users"` menu items for out-of-scope features.

### Engineering & Accessibility Hygiene
- [ ] **No browser `window.alert` / `window.confirm`:** Use proper accessible modal dialogs with `Esc` close and focus trapping.
- [ ] **Zero dead code:** No commented-out JSX, no `TODO`/`FIXME` without an issue, no unused imports/components/packages, no `any` or `@ts-ignore`.
- [ ] **Real verification:** Visually inspect every screen in a real browser against the running Takaar backend (`./scripts/seed-local.ps1` data) at both desktop (`1440px`) and mobile (`390px`) widths, and record honest findings in `README.md`.
