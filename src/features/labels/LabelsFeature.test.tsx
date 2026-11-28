import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { API_BASE } from '../../test/msw/handlers';
import { server } from '../../test/msw/server';
import { renderApp, seedAuthSession } from '../../test/renderApp';

describe('Label Printing Studio', () => {
  const createObjectUrlSpy = vi.fn<(obj: Blob | MediaSource) => string>();
  const revokeObjectUrlSpy = vi.fn<(url: string) => void>();

  beforeEach(() => {
    createObjectUrlSpy.mockReturnValue('blob:http://localhost:5173/mock-labels-pdf');
    vi.stubGlobal('URL', Object.assign(URL, {
      createObjectURL: createObjectUrlSpy,
      revokeObjectURL: revokeObjectUrlSpy,
    }));
  });

  afterEach(() => {
    createObjectUrlSpy.mockReset();
    revokeObjectUrlSpy.mockReset();
  });

  it('updates startPosition from grid click and downloads authenticated PDF blob', async () => {
    const user = userEvent.setup();
    seedAuthSession('STAFF', 'staff1');

    let capturedQuery: Record<string, string | null> = {};
    let capturedAuth: string | null = null;

    server.use(
      http.get(`${API_BASE}/api/v1/labels/pdf`, ({ request }) => {
        const url = new URL(request.url);
        capturedAuth = request.headers.get('Authorization');
        capturedQuery = {
          itemIds: url.searchParams.get('itemIds'),
          copies: url.searchParams.get('copies'),
          type: url.searchParams.get('type'),
          startPosition: url.searchParams.get('startPosition'),
        };
        return new HttpResponse(new Uint8Array([0x25, 0x50, 0x44, 0x46]), {
          status: 200,
          headers: { 'Content-Type': 'application/pdf' },
        });
      }),
    );

    const { unmount } = renderApp(['/labels']);

    await user.click(await screen.findByText('BOX-4030'));
    await user.click(screen.getByRole('button', { name: 'QR Code' }));
    await user.click(screen.getByRole('button', { name: 'Slot 8 (start position 7)' }));

    const copiesInput = screen.getByLabelText(/Copies per Item/i);
    await user.clear(copiesInput);
    await user.type(copiesInput, '3');

    await user.click(screen.getByRole('button', { name: 'Generate PDF' }));

    await waitFor(() => {
      expect(screen.getByTitle('Generated label sheet PDF preview')).toBeInTheDocument();
    });

    expect(capturedAuth).toMatch(/^Bearer /);
    expect(capturedQuery).toEqual({
      itemIds: '1',
      copies: '3',
      type: 'QR',
      startPosition: '7',
    });
    expect(screen.getAllByRole('link', { name: 'Download PDF' }).length).toBeGreaterThan(0);

    unmount();
    expect(revokeObjectUrlSpy).toHaveBeenCalledWith('blob:http://localhost:5173/mock-labels-pdf');
  });

  it('blocks generation when total labels exceed 500', async () => {
    const user = userEvent.setup();
    seedAuthSession('ADMIN');

    // Provide 6 active items so 6 * 90 = 540 > 500
    server.use(
      http.get(`${API_BASE}/api/v1/items`, () => {
        const sixItems = Array.from({ length: 6 }, (_, i) => ({
          id: i + 1,
          sku: `SKU-00${i + 1}`,
          name: `Item ${i + 1}`,
          unit: 'pcs',
          quantity: 50,
          reorderLevel: 10,
          lowStock: false,
          active: true,
          createdAt: '2026-10-01T08:00:00Z',
          updatedAt: '2026-10-01T08:00:00Z',
        }));
        return HttpResponse.json({ items: sixItems, nextCursor: null });
      }),
    );

    renderApp(['/labels']);

    await user.click(await screen.findByRole('button', { name: /Select visible \(6\)/i }));

    const copiesInput = screen.getByLabelText(/Copies per Item/i);
    await user.clear(copiesInput);
    await user.type(copiesInput, '90');

    expect(await screen.findByText(/Maximum 500 labels per PDF request/i)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Generate PDF' })).toBeDisabled();
  });

  it('shows read-only notice for VIEWER users', async () => {
    seedAuthSession('VIEWER', 'viewer1');
    renderApp(['/labels']);

    expect(await screen.findByText('Label printing restricted')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Generate PDF' })).not.toBeInTheDocument();
  });

  it('displays ProblemBanner when backend returns 422 VALIDATION_FAILED', async () => {
    const user = userEvent.setup();
    seedAuthSession('STAFF', 'staff1');

    server.use(
      http.get(`${API_BASE}/api/v1/labels/pdf`, () => {
        return HttpResponse.json(
          {
            type: 'about:blank',
            title: 'Validation failed',
            status: 422,
            detail: 'SKU contains characters unsupported by CODE128.',
            code: 'VALIDATION_FAILED',
          },
          { status: 422, headers: { 'Content-Type': 'application/problem+json' } },
        );
      }),
    );

    renderApp(['/labels']);

    await user.click(await screen.findByText('BOX-4030'));
    await user.click(screen.getByRole('button', { name: 'Generate PDF' }));

    const alert = await screen.findByRole('alert');
    expect(alert).toHaveTextContent('VALIDATION_FAILED');
    expect(alert).toHaveTextContent('SKU contains characters unsupported by CODE128.');
  });
});
