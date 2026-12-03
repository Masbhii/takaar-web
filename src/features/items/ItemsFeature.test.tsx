import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { describe, expect, it } from 'vitest';
import type { CreateItemRequest, ItemResponse } from '../../api/types';
import { COPY } from '../../copy/id';
import { API_BASE, SAMPLE_ITEMS } from '../../test/msw/handlers';
import { server } from '../../test/msw/server';
import { renderApp, seedAuthSession } from '../../test/renderApp';

function getSampleItem(index: number): ItemResponse {
  const item = SAMPLE_ITEMS.at(index);
  if (!item) {
    throw new Error(`Sample item at index ${index} missing`);
  }
  return item;
}

describe('Dashboard and Items Management', () => {
  it('renders live dashboard Hari ini cards, combined low-stock card, active opname banner, and recent movements', async () => {
    seedAuthSession('ADMIN');
    renderApp(['/app']);

    expect(
      await screen.findByText(COPY.dashboard.openOpnameBanner('November Cycle Count')),
    ).toBeInTheDocument();
    expect(screen.getByText(COPY.dashboard.lowStockCombinedTitle('1'))).toBeInTheDocument();
    expect(screen.getByText(COPY.dashboard.lowStockUnacknowledged('1'))).toBeInTheDocument();
    expect(screen.getByText('BOX-4030')).toBeInTheDocument();
    expect(screen.getByText('+50')).toBeInTheDocument();
    expect(screen.getByText('-12')).toBeInTheDocument();
  });

  it('shows Mulai di sini onboarding checklist on Beranda when there are no items or movements', async () => {
    seedAuthSession('ADMIN');
    server.use(
      http.get(`${API_BASE}/api/v1/items`, () => HttpResponse.json({ items: [], nextCursor: null })),
      http.get(`${API_BASE}/api/v1/movements`, () =>
        HttpResponse.json({ items: [], nextCursor: null }),
      ),
      http.get(`${API_BASE}/api/v1/alerts/low-stock`, () =>
        HttpResponse.json({ items: [], nextCursor: null }),
      ),
      http.get(`${API_BASE}/api/v1/alerts`, () => HttpResponse.json({ items: [], nextCursor: null })),
      http.get(`${API_BASE}/api/v1/opname/sessions`, () =>
        HttpResponse.json({ items: [], nextCursor: null }),
      ),
    );

    renderApp(['/app']);
    expect(await screen.findByText(COPY.dashboard.checklistTitle)).toBeInTheDocument();
    expect(screen.getByText(COPY.dashboard.checklistSteps.addItem)).toBeInTheDocument();
  });

  it('filters items by search query and low-stock toggle, and loads next cursor page', async () => {
    const user = userEvent.setup();
    seedAuthSession('STAFF', 'staff1');

    const page1Item = getSampleItem(0);
    const page2Item = getSampleItem(1);

    server.use(
      http.get(`${API_BASE}/api/v1/items`, ({ request }) => {
        const url = new URL(request.url);
        const cursor = url.searchParams.get('cursor');
        const q = url.searchParams.get('q');
        const lowStock = url.searchParams.get('lowStock');

        if (lowStock === 'true') {
          return HttpResponse.json({ items: [page2Item], nextCursor: null });
        }
        if (q === 'BOX') {
          return HttpResponse.json({ items: [page1Item], nextCursor: null });
        }
        if (cursor === 'cursor-page-2') {
          return HttpResponse.json({ items: [page2Item], nextCursor: null });
        }
        return HttpResponse.json({ items: [page1Item], nextCursor: 'cursor-page-2' });
      }),
    );

    renderApp(['/items']);

    const table = await screen.findByRole('table');
    expect(await within(table).findByText('BOX-4030')).toBeInTheDocument();
    expect(within(table).queryByText('TAPE-48MM')).not.toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: COPY.common.loadMore }));
    expect(await within(table).findByText('TAPE-48MM')).toBeInTheDocument();
    expect(screen.getByText(COPY.common.endOfList)).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: COPY.items.filterLowStock }));
    await waitFor(() => {
      expect(within(screen.getByRole('table')).queryByText('BOX-4030')).not.toBeInTheDocument();
    });
    expect(within(screen.getByRole('table')).getByText('TAPE-48MM')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: COPY.items.filterAll }));
    await user.type(screen.getByLabelText(COPY.items.searchAria), 'BOX');
    await waitFor(() => {
      const currentTable = screen.getByRole('table');
      expect(within(currentTable).getByText('BOX-4030')).toBeInTheDocument();
      expect(within(currentTable).queryByText('TAPE-48MM')).not.toBeInTheDocument();
    });
  });

  it('hides admin mutation buttons from VIEWER users', async () => {
    seedAuthSession('VIEWER', 'viewer1');
    renderApp(['/items']);

    const table = await screen.findByRole('table');
    expect(await within(table).findByText('BOX-4030')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: COPY.items.newItem })).not.toBeInTheDocument();

    const user = userEvent.setup();
    await user.click(within(table).getByRole('link', { name: 'BOX-4030' }));

    expect(await screen.findByText('Corrugated Box 40x30x20')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: COPY.items.editAction })).not.toBeInTheDocument();
    expect(
      screen.queryByRole('button', { name: COPY.items.deactivateAction }),
    ).not.toBeInTheDocument();
  });

  it('displays inline SKU error when creating an item returns 409 SKU_ALREADY_EXISTS', async () => {
    const user = userEvent.setup();
    seedAuthSession('ADMIN');

    server.use(
      http.post(`${API_BASE}/api/v1/items`, async ({ request }) => {
        const body = (await request.json()) as CreateItemRequest;
        if ('sku' in body && body.sku === 'BOX-4030') {
          return HttpResponse.json(
            {
              type: 'about:blank',
              title: 'Duplicate SKU',
              status: 409,
              detail: 'SKU BOX-4030 already exists.',
              code: 'SKU_ALREADY_EXISTS',
            },
            { status: 409, headers: { 'Content-Type': 'application/problem+json' } },
          );
        }
        return HttpResponse.json(getSampleItem(0), { status: 201 });
      }),
    );

    renderApp(['/items']);
    await user.click(await screen.findByRole('button', { name: COPY.items.newItem }));

    await user.type(screen.getByLabelText(COPY.items.skuLabel), 'BOX-4030');
    await user.type(screen.getByLabelText(COPY.items.nameLabel), 'Kardus Duplikat');
    await user.click(screen.getByRole('button', { name: COPY.items.createSubmit }));

    expect(await screen.findByText(COPY.errors.byCode.SKU_ALREADY_EXISTS.detail)).toBeInTheDocument();
  });

  it('renders item audit diffs and lets ADMIN deactivate an item via confirmation dialog', async () => {
    const user = userEvent.setup();
    seedAuthSession('ADMIN');

    const baseItem = getSampleItem(0);
    let activeState = true;
    server.use(
      http.get(`${API_BASE}/api/v1/items/1`, () => {
        return HttpResponse.json({
          ...baseItem,
          active: activeState,
        });
      }),
      http.post(`${API_BASE}/api/v1/items/1/deactivate`, () => {
        activeState = false;
        return HttpResponse.json({
          ...baseItem,
          active: false,
        });
      }),
    );

    renderApp(['/items/1']);
    expect(await screen.findByText('Corrugated Box 40x30x20')).toBeInTheDocument();

    await user.click(screen.getByRole('tab', { name: COPY.items.tabAudit }));
    expect(
      await screen.findByText('admin mengubah batas minimum dari 20 menjadi 30.'),
    ).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: COPY.items.deactivateAction }));
    const confirmButtons = screen.getAllByRole('button', { name: COPY.items.deactivateAction });
    const confirmButton = confirmButtons.at(-1);
    if (!confirmButton) {
      throw new Error('Confirm Deactivate button not found');
    }
    await user.click(confirmButton);

    expect(await screen.findByText(COPY.stockStatus.inactive)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: COPY.items.reactivateAction })).toBeInTheDocument();
  });
});
