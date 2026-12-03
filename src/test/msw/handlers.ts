import { http, HttpResponse } from 'msw';
import type {
  AlertResponse,
  ItemAuditResponse,
  ItemResponse,
  LoginRequest,
  MovementLedgerResponse,
  OpnameSessionResponse,
  SkuPrefixResponse,
  UnitResponse,
} from '../../api/types';
import { createTestJwt } from '../jwtHelper';

export const API_BASE = 'http://localhost:8080';

export const SAMPLE_ITEMS: ItemResponse[] = [
  {
    id: 1,
    sku: 'BOX-4030',
    name: 'Corrugated Box 40x30x20',
    unit: 'pcs',
    quantity: 120,
    reorderLevel: 30,
    lowStock: false,
    active: true,
    createdAt: '2026-10-01T08:00:00Z',
    updatedAt: '2026-11-20T09:15:00Z',
  },
  {
    id: 2,
    sku: 'TAPE-48MM',
    name: 'Packing Tape 48mm Clear',
    unit: 'roll',
    quantity: 8,
    reorderLevel: 15,
    lowStock: true,
    active: true,
    createdAt: '2026-10-02T08:00:00Z',
    updatedAt: '2026-11-22T14:30:00Z',
  },
  {
    id: 3,
    sku: 'LBL-A4-OLD',
    name: 'Legacy Matte Label Sheet',
    unit: 'pack',
    quantity: 0,
    reorderLevel: 5,
    lowStock: true,
    active: false,
    createdAt: '2026-09-10T10:00:00Z',
    updatedAt: '2026-11-01T11:00:00Z',
  },
];

export const SAMPLE_MOVEMENTS: MovementLedgerResponse[] = [
  {
    id: 101,
    itemId: 1,
    sku: 'BOX-4030',
    type: 'IN',
    delta: 50,
    balanceAfter: 120,
    reason: 'Supplier delivery PO-882',
    reference: 'PO-882',
    actor: 'staff1',
    createdAt: '2026-11-27T08:30:00Z',
  },
  {
    id: 100,
    itemId: 2,
    sku: 'TAPE-48MM',
    type: 'OUT',
    delta: -12,
    balanceAfter: 8,
    reason: 'Dispatch batch #44',
    reference: 'SO-44',
    actor: 'staff1',
    createdAt: '2026-11-26T16:10:00Z',
  },
];

export const SAMPLE_ALERTS: AlertResponse[] = [
  {
    id: 501,
    itemId: 2,
    sku: 'TAPE-48MM',
    itemName: 'Packing Tape 48mm Clear',
    movementId: 100,
    quantity: 8,
    reorderLevel: 15,
    createdAt: '2026-11-26T16:10:00Z',
    acknowledgedAt: null,
    acknowledgedBy: null,
  },
];

export const SAMPLE_OPNAME_SESSIONS: OpnameSessionResponse[] = [
  {
    id: 10,
    name: 'November Cycle Count',
    status: 'OPEN',
    createdBy: 'staff1',
    createdAt: '2026-11-28T07:00:00Z',
    completedBy: null,
    completedAt: null,
  },
];

export const SAMPLE_AUDITS: ItemAuditResponse[] = [
  {
    id: 202,
    itemId: 1,
    action: 'UPDATE',
    actor: 'admin',
    changes: {
      reorderLevel: { from: 20, to: 30 },
    },
    createdAt: '2026-11-20T09:15:00Z',
  },
  {
    id: 201,
    itemId: 1,
    action: 'CREATE',
    actor: 'admin',
    changes: {
      sku: 'BOX-4030',
      name: 'Corrugated Box 40x30x20',
    },
    createdAt: '2026-10-01T08:00:00Z',
  },
];

export const SAMPLE_SKU_PREFIXES: SkuPrefixResponse[] = [
  {
    id: 1,
    code: 'MKR',
    name: 'Markers & Pens',
    nextNumber: 1,
    nextPreview: 'MKR-001',
    active: true,
    createdAt: '2026-11-01T08:00:00Z',
    updatedAt: '2026-11-01T08:00:00Z',
  },
  {
    id: 2,
    code: 'OLD',
    name: 'Legacy Archive',
    nextNumber: 12,
    nextPreview: 'OLD-012',
    active: false,
    createdAt: '2026-10-01T08:00:00Z',
    updatedAt: '2026-11-10T08:00:00Z',
  },
];

export const SAMPLE_UNITS: UnitResponse[] = [
  {
    id: 1,
    code: 'pcs',
    name: 'Pieces',
    active: true,
    createdAt: '2026-11-01T08:00:00Z',
    updatedAt: '2026-11-01T08:00:00Z',
  },
  {
    id: 2,
    code: 'roll',
    name: 'Roll',
    active: true,
    createdAt: '2026-11-01T08:00:00Z',
    updatedAt: '2026-11-01T08:00:00Z',
  },
  {
    id: 3,
    code: 'kg',
    name: 'Kilogram',
    active: true,
    createdAt: '2026-11-01T08:00:00Z',
    updatedAt: '2026-11-01T08:00:00Z',
  },
];

export const handlers = [
  http.get(`${API_BASE}/actuator/health`, () => {
    return HttpResponse.json({ status: 'UP' });
  }),

  http.post(`${API_BASE}/api/v1/auth/login`, async ({ request }) => {
    const body = (await request.json()) as Partial<LoginRequest>;
    const exp = Math.floor(Date.now() / 1000) + 3600;

    if (
      body.username === 'admin' &&
      (body.password === 'admin123' || body.password === 'admin-dev-password')
    ) {
      return HttpResponse.json({
        accessToken: createTestJwt({ sub: 'admin', role: 'ADMIN', exp }),
        tokenType: 'Bearer',
        expiresInSeconds: 3600,
      });
    }
    if (body.username === 'staff' && body.password === 'staff-dev-password') {
      return HttpResponse.json({
        accessToken: createTestJwt({ sub: 'staff', role: 'STAFF', exp }),
        tokenType: 'Bearer',
        expiresInSeconds: 3600,
      });
    }
    if (body.username === 'viewer' && body.password === 'viewer-dev-password') {
      return HttpResponse.json({
        accessToken: createTestJwt({ sub: 'viewer', role: 'VIEWER', exp }),
        tokenType: 'Bearer',
        expiresInSeconds: 3600,
      });
    }

    return HttpResponse.json(
      {
        type: 'about:blank',
        title: 'Invalid credentials',
        status: 401,
        detail: 'Username or password is incorrect.',
        code: 'UNAUTHENTICATED',
      },
      {
        status: 401,
        headers: { 'Content-Type': 'application/problem+json' },
      },
    );
  }),

  http.get(`${API_BASE}/api/v1/items`, ({ request }) => {
    const url = new URL(request.url);
    const q = url.searchParams.get('q')?.toLowerCase() ?? '';
    const active = url.searchParams.get('active');
    const lowStock = url.searchParams.get('lowStock');

    let filtered = [...SAMPLE_ITEMS];
    if (q) {
      filtered = filtered.filter(
        (item) => item.sku.toLowerCase().startsWith(q) || item.name.toLowerCase().startsWith(q),
      );
    }
    if (active === 'true') {
      filtered = filtered.filter((item) => item.active);
    } else if (active === 'false') {
      filtered = filtered.filter((item) => !item.active);
    }
    if (lowStock === 'true') {
      filtered = filtered.filter((item) => item.lowStock && item.active);
    }

    return HttpResponse.json({ items: filtered, nextCursor: null });
  }),

  http.get(`${API_BASE}/api/v1/items/:id`, ({ params }) => {
    const id = Number(params.id);
    const item = SAMPLE_ITEMS.find((entry) => entry.id === id);
    if (!item) {
      return HttpResponse.json(
        {
          type: 'about:blank',
          title: 'Item not found',
          status: 404,
          detail: `Item ${id} was not found.`,
          code: 'ITEM_NOT_FOUND',
        },
        { status: 404, headers: { 'Content-Type': 'application/problem+json' } },
      );
    }
    return HttpResponse.json(item);
  }),

  http.get(`${API_BASE}/api/v1/items/:id/movements`, ({ params }) => {
    const id = Number(params.id);
    return HttpResponse.json({
      items: SAMPLE_MOVEMENTS.filter((movement) => movement.itemId === id),
      nextCursor: null,
    });
  }),

  http.get(`${API_BASE}/api/v1/items/:id/audit`, ({ params }) => {
    const id = Number(params.id);
    return HttpResponse.json({
      items: SAMPLE_AUDITS.filter((audit) => audit.itemId === id),
      nextCursor: null,
    });
  }),

  http.get(`${API_BASE}/api/v1/movements`, () => {
    return HttpResponse.json({ items: SAMPLE_MOVEMENTS, nextCursor: null });
  }),

  http.get(`${API_BASE}/api/v1/alerts/low-stock`, () => {
    return HttpResponse.json({
      items: SAMPLE_ITEMS.filter((item) => item.active && item.lowStock),
      nextCursor: null,
    });
  }),

  http.get(`${API_BASE}/api/v1/alerts`, () => {
    return HttpResponse.json({ items: SAMPLE_ALERTS, nextCursor: null });
  }),

  http.get(`${API_BASE}/api/v1/opname/sessions`, () => {
    return HttpResponse.json({ items: SAMPLE_OPNAME_SESSIONS, nextCursor: null });
  }),

  http.get(`${API_BASE}/api/v1/sku-prefixes`, ({ request }) => {
    const url = new URL(request.url);
    const active = url.searchParams.get('active');
    const filtered =
      active === 'true'
        ? SAMPLE_SKU_PREFIXES.filter((p) => p.active)
        : active === 'false'
          ? SAMPLE_SKU_PREFIXES.filter((p) => !p.active)
          : SAMPLE_SKU_PREFIXES;
    return HttpResponse.json(filtered);
  }),

  http.get(`${API_BASE}/api/v1/units`, ({ request }) => {
    const url = new URL(request.url);
    const active = url.searchParams.get('active');
    const filtered =
      active === 'true'
        ? SAMPLE_UNITS.filter((u) => u.active)
        : active === 'false'
          ? SAMPLE_UNITS.filter((u) => !u.active)
          : SAMPLE_UNITS;
    return HttpResponse.json(filtered);
  }),
];
