import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { describe, expect, it } from 'vitest';
import type { CreateMovementRequest, MovementLedgerResponse } from '../../api/types';
import { COPY } from '../../copy/id';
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

describe('Stock Movements, Catat Stok, Koreksi, and Retry-Safe Idempotency', () => {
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

    await screen.findByText('Corrugated Box 40x30x20');
    const recordButtons = screen.getAllByRole('button', { name: COPY.items.recordMovementAction });
    const detailRecordButton = recordButtons.at(-1);
    if (!detailRecordButton) throw new Error('Detail record button missing');
    await user.click(detailRecordButton);

    const qtyInput = screen.getByLabelText(/^Jumlah \(/i);
    await user.clear(qtyInput);
    await user.type(qtyInput, '15');

    expect(screen.getByText(COPY.movements.previewText(120, 135))).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: COPY.movements.submit }));

    expect(await screen.findByText(COPY.movements.networkErrorTitle)).toBeInTheDocument();
    const retryButton = screen.getByRole('button', { name: COPY.movements.retry });
    await user.click(retryButton);

    expect(await screen.findByText(COPY.movements.replayedToast)).toBeInTheDocument();

    expect(seenKeys).toHaveLength(2);
    expect(seenKeys[0]).toBe(seenKeys[1]);
    expect(seenKeys[0]?.length).toBeGreaterThanOrEqual(8);
  });

  it('disables Simpan and shows plain-Indonesian guidance when OUT exceeds available stock', async () => {
    const user = userEvent.setup();
    seedAuthSession('STAFF', 'staff1');

    renderApp(['/items/1']);
    await screen.findByText('Corrugated Box 40x30x20');
    const recordButtons = screen.getAllByRole('button', { name: COPY.items.recordMovementAction });
    const detailRecordButton = recordButtons.at(-1);
    if (!detailRecordButton) throw new Error('Detail record button missing');
    await user.click(detailRecordButton);

    await user.click(screen.getByRole('button', { name: /Barang Keluar/i }));
    const qtyInput = screen.getByLabelText(/^Jumlah \(/i);
    await user.clear(qtyInput);
    await user.type(qtyInput, '200');

    expect(screen.getByText(COPY.movements.exceedsStockError(120))).toBeInTheDocument();
    expect(screen.getByRole('button', { name: COPY.movements.submit })).toBeDisabled();
  });

  it('displays exact available vs requested quantities on concurrent 409 INSUFFICIENT_STOCK', async () => {
    const user = userEvent.setup();
    seedAuthSession('STAFF', 'staff1');

    server.use(
      http.post(`${API_BASE}/api/v1/items/1/movements`, () => {
        return HttpResponse.json(
          {
            type: 'about:blank',
            title: 'Insufficient stock',
            status: 409,
            detail: 'Requested quantity (50) exceeds available stock (12).',
            code: 'INSUFFICIENT_STOCK',
            available: 12,
            requested: 50,
          },
          {
            status: 409,
            headers: { 'Content-Type': 'application/problem+json' },
          },
        );
      }),
    );

    renderApp(['/items/1']);
    await screen.findByText('Corrugated Box 40x30x20');
    const recordButtons = screen.getAllByRole('button', { name: COPY.items.recordMovementAction });
    const detailRecordButton = recordButtons.at(-1);
    if (!detailRecordButton) throw new Error('Detail record button missing');
    await user.click(detailRecordButton);

    await user.click(screen.getByRole('button', { name: /Barang Keluar/i }));
    const qtyInput = screen.getByLabelText(/^Jumlah \(/i);
    await user.clear(qtyInput);
    await user.type(qtyInput, '50');
    await user.click(screen.getByRole('button', { name: COPY.movements.submit }));

    const alert = await screen.findByRole('alert');
    expect(alert).toHaveAttribute('data-error-code', 'INSUFFICIENT_STOCK');
    expect(alert).toHaveTextContent(COPY.movements.exceedsStockError(12));
    expect(alert).toHaveTextContent('12 pcs');
    expect(alert).toHaveTextContent('50 pcs');
  });

  it('opens Koreksi from MovementsPage and submits ADJUSTMENT with automatic reason', async () => {
    const user = userEvent.setup();
    seedAuthSession('STAFF', 'staff1');

    let capturedBody: CreateMovementRequest | null = null;

    server.use(
      http.post(`${API_BASE}/api/v1/items/1/movements`, async ({ request }) => {
        capturedBody = (await request.json()) as CreateMovementRequest;
        return HttpResponse.json(
          {
            movementId: 777,
            itemId: 1,
            type: 'ADJUSTMENT',
            delta: capturedBody.quantity,
            balanceAfter: 120 + capturedBody.quantity,
            createdAt: '2026-12-02T10:00:00Z',
          },
          { status: 201 },
        );
      }),
    );

    renderApp(['/movements']);
    expect(await screen.findByText('BOX-4030')).toBeInTheDocument();

    const table = screen.getByRole('table');
    const koreksiButtons = within(table).getAllByRole('button', {
      name: COPY.movements.correctionAction,
    });
    const firstKoreksi = koreksiButtons.at(0);
    if (!firstKoreksi) throw new Error('Koreksi button missing');
    await user.click(firstKoreksi);

    expect(await screen.findByText(COPY.movements.correctionNote)).toBeInTheDocument();
    expect(screen.getByDisplayValue(COPY.movements.correctionReasonPrefix(101))).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: COPY.movements.submit }));

    await waitFor(() => {
      expect(capturedBody).toEqual({
        type: 'ADJUSTMENT',
        quantity: -1,
        reason: COPY.movements.correctionReasonPrefix(101),
      });
    });
  });

  it('handles Barang Baru with Stok awal and honest partial-failure retry (D23)', async () => {
    const user = userEvent.setup();
    seedAuthSession('ADMIN');

    let movementAttempt = 0;
    const seenKeys: string[] = [];

    server.use(
      http.post(`${API_BASE}/api/v1/items`, () => {
        return HttpResponse.json(
          {
            id: 99,
            sku: 'NEW-ITEM-1',
            name: 'Lakban Cokelat',
            unit: 'roll',
            quantity: 0,
            reorderLevel: 5,
            lowStock: true,
            active: true,
            createdAt: '2026-12-02T10:00:00Z',
            updatedAt: '2026-12-02T10:00:00Z',
          },
          { status: 201 },
        );
      }),
      http.post(`${API_BASE}/api/v1/items/99/movements`, ({ request }) => {
        movementAttempt += 1;
        const key = request.headers.get('Idempotency-Key');
        if (key) seenKeys.push(key);
        if (movementAttempt === 1) {
          return HttpResponse.error();
        }
        return HttpResponse.json(
          {
            movementId: 808,
            itemId: 99,
            type: 'IN',
            delta: 25,
            balanceAfter: 25,
            createdAt: '2026-12-02T10:01:00Z',
          },
          { status: 201 },
        );
      }),
    );

    renderApp(['/items']);
    await user.click(await screen.findByRole('button', { name: COPY.items.newItem }));

    await user.type(screen.getByLabelText(COPY.items.skuLabel), 'NEW-ITEM-1');
    await user.type(screen.getByLabelText(COPY.items.nameLabel), 'Lakban Cokelat');
    await user.click(screen.getByRole('button', { name: 'roll' }));
    const initialStockInput = screen.getByLabelText(/Stok awal/i);
    await user.clear(initialStockInput);
    await user.type(initialStockInput, '25');

    await user.click(screen.getByRole('button', { name: COPY.items.createSubmit }));

    expect(await screen.findByText(COPY.items.partialFailureTitle)).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: COPY.items.retryInitialStock }));
    await waitFor(() => {
      expect(screen.queryByText(COPY.items.partialFailureTitle)).not.toBeInTheDocument();
    });

    expect(seenKeys).toHaveLength(2);
    expect(seenKeys[0]).toBe(seenKeys[1]);
  });

  it('hides Catat Stok for VIEWER and disables it for inactive items', async () => {
    seedAuthSession('VIEWER', 'viewer1');
    const { unmount } = renderApp(['/items/1']);

    expect(await screen.findByText('Corrugated Box 40x30x20')).toBeInTheDocument();
    expect(
      screen.queryByRole('button', { name: COPY.items.recordMovementAction }),
    ).not.toBeInTheDocument();
    unmount();

    seedAuthSession('STAFF', 'staff1');
    renderApp(['/items/3']);

    expect(await screen.findByText('Legacy Matte Label Sheet')).toBeInTheDocument();
    const recordButtons = screen.getAllByRole('button', { name: COPY.items.recordMovementAction });
    const detailRecordButton = recordButtons.at(-1);
    expect(detailRecordButton).toBeDisabled();
  });

  it('filters global MovementsPage by type chip, WIB timezone, and supports keyset Muat lagi', async () => {
    const user = userEvent.setup();
    seedAuthSession('VIEWER', 'viewer1');

    const inMovement: MovementLedgerResponse = {
      ...getSampleMovement(0),
      createdAt: '2026-11-26T23:30:00Z',
    };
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
    // 23:30 UTC on Nov 26 displays as Nov 27 06.30 WIB
    expect(screen.getByText(/27 Nov 2026/i)).toBeInTheDocument();
    expect(screen.queryByText('TAPE-48MM')).not.toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: COPY.common.loadMore }));
    expect(await screen.findByText('TAPE-48MM')).toBeInTheDocument();

    const typeGroup = screen.getByRole('group', { name: COPY.movements.filterTypeLabel });
    await user.click(within(typeGroup).getByRole('button', { name: COPY.movementTypes.OUT }));
    await waitFor(() => {
      expect(screen.queryByText('BOX-4030')).not.toBeInTheDocument();
    });
    expect(screen.getByText('TAPE-48MM')).toBeInTheDocument();

    await user.type(screen.getByLabelText(COPY.movements.filterFromLabel), '2026-11-26');
    await waitFor(() => {
      expect(lastFromParam).toBe('2026-11-25T17:00:00.000Z');
    });
  });
});
