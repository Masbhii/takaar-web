import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { describe, expect, it } from 'vitest';
import type { MovementLedgerResponse } from '../../api/types';
import { API_BASE, SAMPLE_MOVEMENTS } from '../../test/msw/handlers';
import { server } from '../../test/msw/server';
import { renderApp, seedAuthSession } from '../../test/renderApp';

function getSampleMovement(index: number): MovementLedgerResponse {
  const entry = SAMPLE_MOVEMENTS.at(index);
  if (!entry) {
    throw new Error(`Sample movement at index ${index} missing`);
  }
  return entry;
}

describe('Stock Movements and Retry-Safe Idempotency', () => {
  it('preserves Idempotency-Key across retry and shows replayed toast when Idempotency-Replayed is true', async () => {
    const user = userEvent.setup();
    seedAuthSession('STAFF', 'staff1');

    const seenKeys: string[] = [];
    let attempt = 0;

    server.use(
      http.post(`${API_BASE}/api/v1/items/1/movements`, ({ request }) => {
        attempt += 1;
        const key = request.headers.get('Idempotency-Key');
        if (key) {
          seenKeys.push(key);
        }

        if (attempt === 1) {
          return HttpResponse.error();
        }

        return HttpResponse.json(
          {
            movementId: 505,
            itemId: 1,
            type: 'IN',
            delta: 15,
            balanceAfter: 135,
            createdAt: '2026-11-28T10:00:00Z',
          },
          {
            status: 200,
            headers: {
              'Idempotency-Replayed': 'true',
            },
          },
        );
      }),
    );

    renderApp(['/items/1']);

    await user.click(await screen.findByRole('button', { name: 'Record Movement' }));

    const qtyInput = screen.getByLabelText(/Quantity/i);
    await user.clear(qtyInput);
    await user.type(qtyInput, '15');

    await user.click(screen.getByRole('button', { name: 'Record movement' }));

    expect(await screen.findByText(/Network error — safe to retry/i)).toBeInTheDocument();
    const retryButton = screen.getByRole('button', { name: 'Retry' });
    await user.click(retryButton);

    expect(
      await screen.findByText('Request was already processed (replayed safely).'),
    ).toBeInTheDocument();

    expect(seenKeys).toHaveLength(2);
    expect(seenKeys[0]).toBe(seenKeys[1]);
    expect(seenKeys[0]?.length).toBeGreaterThanOrEqual(8);
  });

  it('displays exact available vs requested quantities on 409 INSUFFICIENT_STOCK', async () => {
    const user = userEvent.setup();
    seedAuthSession('STAFF', 'staff1');

    server.use(
      http.post(`${API_BASE}/api/v1/items/1/movements`, () => {
        return HttpResponse.json(
          {
            type: 'about:blank',
            title: 'Insufficient stock',
            status: 409,
            detail: 'Requested quantity (200) exceeds available stock (120).',
            code: 'INSUFFICIENT_STOCK',
            available: 120,
            requested: 200,
          },
          {
            status: 409,
            headers: { 'Content-Type': 'application/problem+json' },
          },
        );
      }),
    );

    renderApp(['/items/1']);
    await user.click(await screen.findByRole('button', { name: 'Record Movement' }));

    await user.click(screen.getByText('Stock OUT'));
    const qtyInput = screen.getByLabelText(/Quantity/i);
    await user.clear(qtyInput);
    await user.type(qtyInput, '200');
    await user.click(screen.getByRole('button', { name: 'Record movement' }));

    const alert = await screen.findByRole('alert');
    expect(alert).toHaveTextContent('INSUFFICIENT_STOCK');
    expect(alert).toHaveTextContent('Available');
    expect(alert).toHaveTextContent('120 pcs');
    expect(alert).toHaveTextContent('Requested');
    expect(alert).toHaveTextContent('200 pcs');
  });

  it('hides Record Movement for VIEWER and disables it for inactive items', async () => {
    seedAuthSession('VIEWER', 'viewer1');
    const { unmount } = renderApp(['/items/1']);

    expect(await screen.findByText('Corrugated Box 40x30x20')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Record Movement' })).not.toBeInTheDocument();
    unmount();

    seedAuthSession('STAFF', 'staff1');
    renderApp(['/items/3']);

    expect(await screen.findByText('Legacy Matte Label Sheet')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Record Movement' })).toBeDisabled();
  });

  it('filters global MovementsPage by type and date range and supports keyset Load more', async () => {
    const user = userEvent.setup();
    seedAuthSession('VIEWER', 'viewer1');

    const inMovement = getSampleMovement(0);
    const outMovement = getSampleMovement(1);
    let lastFromParam: string | null = null;

    server.use(
      http.get(`${API_BASE}/api/v1/movements`, ({ request }) => {
        const url = new URL(request.url);
        const type = url.searchParams.get('type');
        const cursor = url.searchParams.get('cursor');
        lastFromParam = url.searchParams.get('from');

        if (type === 'OUT') {
          return HttpResponse.json({ items: [outMovement], nextCursor: null });
        }
        if (cursor === 'mov-page-2') {
          return HttpResponse.json({ items: [outMovement], nextCursor: null });
        }
        return HttpResponse.json({ items: [inMovement], nextCursor: 'mov-page-2' });
      }),
    );

    renderApp(['/movements']);

    expect(await screen.findByText('BOX-4030')).toBeInTheDocument();
    expect(screen.queryByText('TAPE-48MM')).not.toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Load more' }));
    expect(await screen.findByText('TAPE-48MM')).toBeInTheDocument();

    await user.selectOptions(screen.getByLabelText('Type'), 'OUT');
    await waitFor(() => {
      expect(screen.queryByText('BOX-4030')).not.toBeInTheDocument();
    });
    expect(screen.getByText('TAPE-48MM')).toBeInTheDocument();

    await user.type(screen.getByLabelText('From (UTC)'), '2026-11-26');
    await waitFor(() => {
      expect(lastFromParam).toBe('2026-11-26T00:00:00Z');
    });
  });
});
