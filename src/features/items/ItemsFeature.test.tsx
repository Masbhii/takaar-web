import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { describe, expect, it } from 'vitest';
import type { CreateItemRequest, ItemResponse } from '../../api/types';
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
  it('renders live dashboard summary cards, active opname banner, and recent movements', async () => {
    seedAuthSession('ADMIN');
    renderApp(['/']);

    expect(
      await screen.findByText(/Active stock opname session: November Cycle Count/i),
    ).toBeInTheDocument();
    expect(screen.getByText('BOX-4030')).toBeInTheDocument();
    expect(screen.getByText('+50')).toBeInTheDocument();
    expect(screen.getByText('-12')).toBeInTheDocument();
  });

  it('filters items by search query and Low Stock Only, and loads next cursor page', async () => {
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

    expect(await screen.findByText('BOX-4030')).toBeInTheDocument();
    expect(screen.queryByText('TAPE-48MM')).not.toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Load more' }));
    expect(await screen.findByText('TAPE-48MM')).toBeInTheDocument();
    expect(screen.getByText('End of list')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Low Stock Only' }));
    await waitFor(() => {
      expect(screen.queryByText('BOX-4030')).not.toBeInTheDocument();
    });
    expect(screen.getByText('TAPE-48MM')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Low Stock Only' }));
    await user.type(screen.getByLabelText('Search items'), 'BOX');
    await waitFor(() => {
      expect(screen.getByText('BOX-4030')).toBeInTheDocument();
      expect(screen.queryByText('TAPE-48MM')).not.toBeInTheDocument();
    });
  });

  it('hides admin mutation buttons from VIEWER users', async () => {
    seedAuthSession('VIEWER', 'viewer1');
    renderApp(['/items']);

    expect(await screen.findByText('BOX-4030')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /New Item/i })).not.toBeInTheDocument();

    const user = userEvent.setup();
    await user.click(screen.getByRole('link', { name: 'BOX-4030' }));

    expect(await screen.findByText('Corrugated Box 40x30x20')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Edit' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Deactivate' })).not.toBeInTheDocument();
  });

  it('displays inline SKU error when creating an item returns 409 SKU_ALREADY_EXISTS', async () => {
    const user = userEvent.setup();
    seedAuthSession('ADMIN');

    server.use(
      http.post(`${API_BASE}/api/v1/items`, async ({ request }) => {
        const body = (await request.json()) as CreateItemRequest;
        if (body.sku === 'BOX-4030') {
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
    await user.click(await screen.findByRole('button', { name: /New Item/i }));

    await user.type(screen.getByLabelText('SKU'), 'BOX-4030');
    await user.type(screen.getByLabelText('Name'), 'Duplicate Box');
    await user.click(screen.getByRole('button', { name: 'Create item' }));

    expect(await screen.findByText('SKU BOX-4030 already exists.')).toBeInTheDocument();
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

    await user.click(screen.getByRole('tab', { name: 'Master-Data Audit Trail' }));
    expect(await screen.findByText(/20 -> 30/)).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Deactivate' }));
    const confirmButtons = screen.getAllByRole('button', { name: 'Deactivate' });
    const confirmButton = confirmButtons.at(-1);
    if (!confirmButton) {
      throw new Error('Confirm Deactivate button not found');
    }
    await user.click(confirmButton);

    expect(await screen.findByText('Inactive')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Reactivate' })).toBeInTheDocument();
  });
});
