# Takaar Web

Enterprise warehouse inventory and stock opname dashboard built with React 19, TypeScript (`strict: true`), Tailwind CSS v4, and TanStack Query. Connects 1:1 to the **Takaar Inventory API** (`v1.0.0`, Spring Boot 3.5 + PostgreSQL 16).

## Architecture & Engineering Highlights

- **Strict API contract & invariants:** Exact TypeScript DTOs in `src/api/types.ts` matching the backend JSON contract (`FAIL_ON_UNKNOWN_PROPERTIES=true`). The UI never edits `items.quantity` directly — stock changes only occur through `POST /api/v1/items/{id}/movements` or `POST /api/v1/opname/sessions/{id}/complete`.
- **Retry-safe stock movements:** `MovementModal` generates a UUID `Idempotency-Key` per intent, preserves the exact same key across network retries so stock is never double-deducted, notifies the user when `Idempotency-Replayed: true`, and renders exact `available` vs `requested` stock on `409 INSUFFICIENT_STOCK`.
- **Stock opname preview-before-complete:** `OpnameSessionPage` and `OpnamePreviewDialog` run `GET /api/v1/opname/sessions/{id}/preview` before completion, disable completion when `canComplete === false` or `409 OPNAME_CONFLICT` is returned, highlight conflicting rows, and let staff immediately enter a recount.
- **Visual A4 3x8 label studio:** `LabelsPage` and `SheetPositionGrid` provide a 24-slot interactive grid for `startPosition` (`0`–`23`), enforce the 500-label client limit before requesting the server, and fetch `GET /api/v1/labels/pdf` with Bearer authentication as a `Blob` with proper object URL cleanup.
- **RFC 9457 error handling:** Centralized API client in `src/api/client.ts` parses `application/problem+json` into `ApiError`, maps field `errors[]` into `react-hook-form`, and automatically clears the session and redirects to `/login` on `401 UNAUTHENTICATED`.

## Role Permissions Matrix

| Feature / Action | `ADMIN` | `STAFF` | `VIEWER` |
|---|---|---|---|
| Dashboard, Items, Movements, Alerts (read) | Yes | Yes | Yes |
| Create / Edit / Deactivate / Reactivate items | Yes | No | No |
| Record stock movements (`IN` / `OUT` / `ADJUSTMENT`) | Yes | Yes | No |
| Acknowledge low-stock alerts | Yes | No | No |
| Start opname session, record counts, preview completion | Yes | Yes | No |
| Complete / Cancel opname session | Yes | No | No |
| Generate & download barcode / QR label PDFs | Yes | Yes | No |

## Local Quickstart

### Prerequisites
- Node.js `>= 22`
- Running **Takaar Inventory API** backend (default `http://localhost:8080`) with `CORS_ORIGINS=http://localhost:5173`

### Setup & Run
```bash
npm ci
cp .env.example .env
npm run dev
```

Open `http://localhost:5173`.

### Environment Variables
| Variable | Default | Description |
|---|---|---|
| `VITE_API_BASE_URL` | `http://localhost:8080` | Base URL of the Takaar Inventory API |

## Quality Gates

```bash
npm run lint
npm run typecheck
npm test
npm run build
```

All four gates run automatically on every push and pull request via [ci.yml](.github/workflows/ci.yml).

## Deployment

Build the static bundle (`dist/`):

```bash
VITE_API_BASE_URL=https://api.your-domain.com npm run build
```

- **Vercel:** SPA routing is configured in `vercel.json`.
- **Netlify / Cloudflare Pages:** SPA routing is configured in `public/_redirects`.
- Ensure the backend `CORS_ORIGINS` includes your deployed frontend origin.

## Verification Notes

- **Automated test suite (Vitest + Testing Library + MSW):** 23 tests across 5 test files covering JWT authentication and `401` handling, Dashboard and Items CRUD/audit trail, retry-safe `Idempotency-Key` movement lifecycle, Alerts and full Opname `count -> preview -> conflict -> recount -> complete` flow, and Label Printing Studio grid/PDF behavior.
- **Live backend check:** Before deploying to production, verify login, seeded catalog search, movement recording, opname completion, and PDF generation against a live Takaar Inventory API instance at both desktop (`1440px`) and mobile (`390px`) viewports.
