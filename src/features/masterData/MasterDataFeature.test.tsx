import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { describe, expect, it } from 'vitest';
import type {
  CreateItemRequest,
  CreateSkuPrefixRequest,
  CreateUnitRequest,
  SkuPrefixResponse,
  UnitResponse,
  UpdateSkuPrefixRequest,
} from '../../api/types';
import { COPY } from '../../copy/id';
import { API_BASE, SAMPLE_SKU_PREFIXES, SAMPLE_UNITS } from '../../test/msw/handlers';
import { server } from '../../test/msw/server';
import { renderApp, seedAuthSession } from '../../test/renderApp';

describe('Master Data Management and New Item Prefix/Unit Integration', () => {
  it('allows ADMIN to create, edit, and toggle SKU Prefixes and Units on /master-data', async () => {
    const user = userEvent.setup();
    seedAuthSession('ADMIN');

    let prefixes: SkuPrefixResponse[] = [...SAMPLE_SKU_PREFIXES];
    let units: UnitResponse[] = [...SAMPLE_UNITS];

    server.use(
      http.get(`${API_BASE}/api/v1/sku-prefixes`, () => HttpResponse.json(prefixes)),
      http.post(`${API_BASE}/api/v1/sku-prefixes`, async ({ request }) => {
        const body = (await request.json()) as CreateSkuPrefixRequest;
        const created: SkuPrefixResponse = {
          id: 99,
          code: body.code,
          name: body.name,
          nextNumber: 1,
          nextPreview: `${body.code}-001`,
          active: true,
          createdAt: '2026-12-02T08:00:00Z',
          updatedAt: '2026-12-02T08:00:00Z',
        };
        prefixes = [...prefixes, created];
        return HttpResponse.json(created, { status: 201 });
      }),
      http.patch(`${API_BASE}/api/v1/sku-prefixes/:id`, async ({ params, request }) => {
        const id = Number(params.id);
        const body = (await request.json()) as UpdateSkuPrefixRequest;
        prefixes = prefixes.map((p) => (p.id === id ? { ...p, name: body.name } : p));
        const updated = prefixes.find((p) => p.id === id);
        return HttpResponse.json(updated);
      }),
      http.get(`${API_BASE}/api/v1/units`, () => HttpResponse.json(units)),
      http.post(`${API_BASE}/api/v1/units/:id/deactivate`, ({ params }) => {
        const id = Number(params.id);
        units = units.map((u) => (u.id === id ? { ...u, active: false } : u));
        const updated = units.find((u) => u.id === id);
        return HttpResponse.json(updated);
      }),
    );

    renderApp(['/master-data']);

    expect(await screen.findByText('MKR-001')).toBeInTheDocument();
    expect(screen.getByText('Kilogram')).toBeInTheDocument();

    // Create new SKU prefix
    await user.type(screen.getByLabelText('Prefix Code'), 'box');
    await user.type(screen.getByLabelText('Prefix Name'), 'Shipping Boxes');
    await user.click(screen.getByRole('button', { name: /Add Prefix/i }));

    expect(await screen.findByText('BOX-001')).toBeInTheDocument();

    // Edit prefix name
    await user.click(screen.getByRole('button', { name: 'Edit prefix MKR' }));
    const editInput = screen.getByLabelText('Name');
    await user.clear(editInput);
    await user.type(editInput, 'Permanent Markers');
    await user.click(screen.getByRole('button', { name: 'Save changes' }));

    expect(await screen.findByText('Permanent Markers')).toBeInTheDocument();

    // Deactivate unit kg
    await user.click(screen.getByRole('button', { name: 'Deactivate unit kg' }));
    const confirmBtn = screen.getAllByRole('button', { name: 'Deactivate' }).at(-1);
    if (!confirmBtn) throw new Error('Confirm Deactivate button missing');
    await user.click(confirmBtn);

    await waitFor(() => {
      expect(screen.getByRole('button', { name: 'Reactivate unit kg' })).toBeInTheDocument();
    });
  });

  it('restricts /master-data from STAFF and hides Master Data sidebar link', async () => {
    seedAuthSession('STAFF', 'staff1');
    renderApp(['/master-data']);

    expect(await screen.findByText(COPY.common.accessRestrictedTitle)).toBeInTheDocument();
    expect(screen.queryByRole('link', { name: 'Master Data' })).not.toBeInTheDocument();
  });

  it('creates an item using Auto-generate from Prefix and inline + Add unit in ItemFormModal', async () => {
    const user = userEvent.setup();
    seedAuthSession('ADMIN');

    let units: UnitResponse[] = [...SAMPLE_UNITS];
    let capturedItemPayload: CreateItemRequest | null = null;

    server.use(
      http.get(`${API_BASE}/api/v1/units`, () => HttpResponse.json(units.filter((u) => u.active))),
      http.post(`${API_BASE}/api/v1/units`, async ({ request }) => {
        const body = (await request.json()) as CreateUnitRequest;
        const created: UnitResponse = {
          id: 55,
          code: body.code,
          name: body.name,
          active: true,
          createdAt: '2026-12-02T09:00:00Z',
          updatedAt: '2026-12-02T09:00:00Z',
        };
        units = [...units, created];
        return HttpResponse.json(created, { status: 201 });
      }),
      http.post(`${API_BASE}/api/v1/items`, async ({ request }) => {
        capturedItemPayload = (await request.json()) as CreateItemRequest;
        return HttpResponse.json(
          {
            id: 200,
            sku: 'MKR-001',
            name: capturedItemPayload.name,
            unit: capturedItemPayload.unit ?? 'pcs',
            quantity: 0,
            reorderLevel: capturedItemPayload.reorderLevel ?? 0,
            lowStock: false,
            active: true,
            createdAt: '2026-12-02T09:05:00Z',
            updatedAt: '2026-12-02T09:05:00Z',
          },
          { status: 201 },
        );
      }),
    );

    renderApp(['/items']);
    await user.click(await screen.findByRole('button', { name: COPY.items.newItem }));

    // Dynamic unit pills loaded from /api/v1/units?active=true
    expect(await screen.findByRole('button', { name: 'kg' })).toBeInTheDocument();

    // Switch to Auto-generate from Prefix
    await user.click(screen.getByRole('button', { name: 'Auto-generate from Prefix' }));
    expect(await screen.findByText('MKR-001')).toBeInTheDocument();

    // Add a new unit inline
    await user.click(screen.getByRole('button', { name: /\+ Add unit/i }));
    await user.type(screen.getByLabelText('New unit code'), 'liter');
    await user.type(screen.getByLabelText('New unit name'), 'Liter');
    await user.click(screen.getByRole('button', { name: 'Save unit' }));

    await waitFor(() => {
      expect(screen.getByLabelText<HTMLInputElement>(COPY.items.unitLabel).value).toBe('liter');
    });

    await user.type(screen.getByLabelText(COPY.items.nameLabel), 'Tinta Refill');
    await user.click(screen.getByRole('button', { name: COPY.items.createSubmit }));

    await waitFor(() => {
      expect(capturedItemPayload).toEqual({
        prefixId: 1,
        name: 'Tinta Refill',
        unit: 'liter',
        reorderLevel: 0,
      });
    });
  });
});
