import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { COPY } from '../../copy/id';
import { API_BASE } from '../../test/msw/handlers';
import { server } from '../../test/msw/server';
import { renderApp, seedAuthSession } from '../../test/renderApp';
import { extractFilenameFromContentDisposition } from '../../utils/download';

describe('Authenticated CSV Export', () => {
  const createObjectUrlSpy = vi.fn<(obj: Blob | MediaSource) => string>();
  const revokeObjectUrlSpy = vi.fn<(url: string) => void>();
  let clickedDownloadFilename: string | null = null;
  const clickSpy = vi
    .spyOn(HTMLAnchorElement.prototype, 'click')
    .mockImplementation(function (this: HTMLAnchorElement) {
      clickedDownloadFilename = this.download;
    });

  beforeEach(() => {
    clickedDownloadFilename = null;
    createObjectUrlSpy.mockReturnValue('blob:http://localhost:5173/mock-export.csv');
    vi.stubGlobal(
      'URL',
      Object.assign(URL, {
        createObjectURL: createObjectUrlSpy,
        revokeObjectURL: revokeObjectUrlSpy,
      }),
    );
    clickSpy.mockClear();
  });

  afterEach(() => {
    createObjectUrlSpy.mockReset();
    revokeObjectUrlSpy.mockReset();
  });

  it('parses standard and RFC 5987 Content-Disposition filenames safely', () => {
    expect(
      extractFilenameFromContentDisposition('attachment; filename="takar-items-2026-12-02.csv"'),
    ).toBe('takar-items-2026-12-02.csv');
    expect(
      extractFilenameFromContentDisposition("attachment; filename*=UTF-8''takar%20stok.csv"),
    ).toBe('takar stok.csv');
    expect(extractFilenameFromContentDisposition(null)).toBeNull();
  });

  it('uses Content-Disposition filename when exporting items CSV for VIEWER role', async () => {
    const user = userEvent.setup();
    seedAuthSession('VIEWER', 'viewer1');

    let capturedAuth: string | null = null;
    let capturedQuery: Record<string, string | null> = {};

    server.use(
      http.get(`${API_BASE}/api/v1/items/export.csv`, ({ request }) => {
        const url = new URL(request.url);
        capturedAuth = request.headers.get('Authorization');
        capturedQuery = {
          q: url.searchParams.get('q'),
          lowStock: url.searchParams.get('lowStock'),
          active: url.searchParams.get('active'),
        };
        return new HttpResponse('sku,name,quantity\nTAPE-48MM,Packing Tape,8\n', {
          status: 200,
          headers: {
            'Content-Type': 'text/csv; charset=utf-8',
            'Content-Disposition': 'attachment; filename="items-server-20261202.csv"',
          },
        });
      }),
    );

    renderApp(['/items']);
    await screen.findByRole('table');

    await user.click(screen.getByRole('button', { name: COPY.items.filterLowStock }));
    await user.type(screen.getByLabelText(COPY.items.searchAria), 'TAPE');

    await new Promise((resolve) => setTimeout(resolve, 300));
    await user.click(screen.getByRole('button', { name: 'Export CSV' }));

    await waitFor(() => {
      expect(clickSpy).toHaveBeenCalledTimes(1);
    });

    expect(clickedDownloadFilename).toBe('items-server-20261202.csv');
    expect(capturedAuth).toMatch(/^Bearer /);
    expect(capturedQuery).toEqual({
      q: 'TAPE',
      lowStock: 'true',
      active: null,
    });
    expect(revokeObjectUrlSpy).toHaveBeenCalledWith('blob:http://localhost:5173/mock-export.csv');
  });

  it('falls back to takar-movements.csv when Content-Disposition header is absent', async () => {
    const user = userEvent.setup();
    seedAuthSession('STAFF', 'staff1');

    let capturedAuth: string | null = null;
    let capturedQuery: Record<string, string | null> = {};

    server.use(
      http.get(`${API_BASE}/api/v1/movements/export.csv`, ({ request }) => {
        const url = new URL(request.url);
        capturedAuth = request.headers.get('Authorization');
        capturedQuery = {
          itemId: url.searchParams.get('itemId'),
          type: url.searchParams.get('type'),
          from: url.searchParams.get('from'),
          to: url.searchParams.get('to'),
        };
        return new HttpResponse('id,sku,type,delta\n100,TAPE-48MM,OUT,-12\n', {
          status: 200,
          headers: { 'Content-Type': 'text/csv; charset=utf-8' },
        });
      }),
    );

    renderApp(['/app/movements?itemId=2']);
    await screen.findByText('BOX-4030');

    const typeGroup = screen.getByRole('group', { name: COPY.movements.filterTypeLabel });
    await user.click(within(typeGroup).getByRole('button', { name: COPY.movementTypes.OUT }));
    await user.type(screen.getByLabelText(COPY.movements.filterFromLabel), '2026-11-26');

    await user.click(screen.getByRole('button', { name: 'Export CSV' }));

    await waitFor(() => {
      expect(clickSpy).toHaveBeenCalledTimes(1);
    });

    expect(clickedDownloadFilename).toBe('takar-movements.csv');
    expect(capturedAuth).toMatch(/^Bearer /);
    expect(capturedQuery).toEqual({
      itemId: '2',
      type: 'OUT',
      from: '2026-11-25T17:00:00.000Z',
      to: null,
    });
    expect(revokeObjectUrlSpy).toHaveBeenCalledWith('blob:http://localhost:5173/mock-export.csv');
  });

  it('shows ProblemBanner when CSV export fails with ProblemDetail', async () => {
    const user = userEvent.setup();
    seedAuthSession('ADMIN');

    server.use(
      http.get(`${API_BASE}/api/v1/items/export.csv`, () => {
        return HttpResponse.json(
          {
            type: 'about:blank',
            title: 'Internal Server Error',
            status: 500,
            detail: 'CSV generation failed.',
            code: 'INTERNAL_ERROR',
          },
          { status: 500, headers: { 'Content-Type': 'application/problem+json' } },
        );
      }),
    );

    renderApp(['/items']);
    await screen.findByRole('table');

    await user.click(screen.getByRole('button', { name: 'Export CSV' }));

    const alert = await screen.findByRole('alert');
    expect(alert).toHaveAttribute('data-error-code', 'INTERNAL_ERROR');
    expect(alert).toHaveTextContent(COPY.errors.byCode.INTERNAL_ERROR.title);
  });
});
