import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { describe, expect, it } from 'vitest';
import type {
  AlertResponse,
  OpnameCountLine,
  OpnameSessionDetailResponse,
  RecordOpnameCountRequest,
} from '../../api/types';
import { API_BASE, SAMPLE_ALERTS } from '../../test/msw/handlers';
import { server } from '../../test/msw/server';
import { renderApp, seedAuthSession } from '../../test/renderApp';

function getSampleAlert(): AlertResponse {
  const alert = SAMPLE_ALERTS.at(0);
  if (!alert) {
    throw new Error('Sample alert missing');
  }
  return alert;
}

describe('Alerts and Stock Opname Workspace', () => {
  it('displays Live Low Stock, switches to Alert History, and lets ADMIN acknowledge alerts', async () => {
    const user = userEvent.setup();
    seedAuthSession('ADMIN');

    let acknowledged = false;
    const baseAlert = getSampleAlert();

    server.use(
      http.get(`${API_BASE}/api/v1/alerts`, ({ request }) => {
        const url = new URL(request.url);
        const status = url.searchParams.get('status');
        const current: AlertResponse = acknowledged
          ? {
              ...baseAlert,
              acknowledgedAt: '2026-11-28T11:00:00Z',
              acknowledgedBy: 'admin',
            }
          : baseAlert;

        if (status === 'open') {
          return HttpResponse.json({
            items: acknowledged ? [] : [current],
            nextCursor: null,
          });
        }
        return HttpResponse.json({ items: [current], nextCursor: null });
      }),
      http.post(`${API_BASE}/api/v1/alerts/501/acknowledge`, () => {
        acknowledged = true;
        return HttpResponse.json({
          ...baseAlert,
          acknowledgedAt: '2026-11-28T11:00:00Z',
          acknowledgedBy: 'admin',
        });
      }),
    );

    renderApp(['/alerts']);

    expect(await screen.findByText('TAPE-48MM')).toBeInTheDocument();

    await user.click(screen.getByRole('tab', { name: 'Alert History' }));
    const ackButton = await screen.findByRole('button', { name: 'Acknowledge' });
    await user.click(ackButton);

    expect(await screen.findByText('Acknowledged alert for TAPE-48MM.')).toBeInTheDocument();
    expect(await screen.findByText('No open low-stock alerts.')).toBeInTheDocument();
  });

  it('shows 409 OPNAME_ALREADY_OPEN when starting a session while one is open', async () => {
    const user = userEvent.setup();
    seedAuthSession('STAFF', 'staff1');

    server.use(
      http.post(`${API_BASE}/api/v1/opname/sessions`, () => {
        return HttpResponse.json(
          {
            type: 'about:blank',
            title: 'Opname session already open',
            status: 409,
            detail: 'Complete or cancel the existing open opname session first.',
            code: 'OPNAME_ALREADY_OPEN',
          },
          { status: 409, headers: { 'Content-Type': 'application/problem+json' } },
        );
      }),
    );

    renderApp(['/opname']);

    await user.click(await screen.findByRole('button', { name: /Start Opname Session/i }));
    await user.type(screen.getByLabelText('Session Name'), 'Second Count');
    await user.click(screen.getByRole('button', { name: 'Start session' }));

    const alert = await screen.findByRole('alert');
    expect(alert).toHaveTextContent('OPNAME_ALREADY_OPEN');
  });

  it('runs full opname count -> preview -> conflict -> recount -> complete flow', async () => {
    const user = userEvent.setup();
    seedAuthSession('ADMIN');

    let sessionStatus: 'OPEN' | 'COMPLETED' = 'OPEN';
    let lines: OpnameCountLine[] = [];

    server.use(
      http.get(`${API_BASE}/api/v1/opname/sessions/10`, () => {
        const detail: OpnameSessionDetailResponse = {
          id: 10,
          name: 'November Cycle Count',
          status: sessionStatus,
          createdBy: 'staff1',
          createdAt: '2026-11-28T07:00:00Z',
          completedBy: sessionStatus === 'COMPLETED' ? 'admin' : null,
          completedAt: sessionStatus === 'COMPLETED' ? '2026-11-28T12:00:00Z' : null,
          lines,
        };
        return HttpResponse.json(detail);
      }),
      http.put(`${API_BASE}/api/v1/opname/sessions/10/counts/2`, async ({ request }) => {
        const body = (await request.json()) as RecordOpnameCountRequest;
        const variance = body.countedQty - 8;
        lines = [
          {
            itemId: 2,
            sku: 'TAPE-48MM',
            itemName: 'Packing Tape 48mm Clear',
            systemQty: 8,
            countedQty: body.countedQty,
            variance,
            countedBy: 'admin',
            countedAt: '2026-11-28T10:30:00Z',
          },
        ];
        return HttpResponse.json({
          itemId: 2,
          systemQty: 8,
          countedQty: body.countedQty,
          variance,
        });
      }),
      http.get(`${API_BASE}/api/v1/opname/sessions/10/preview`, () => {
        const line = lines.at(0);
        if (line && line.countedQty === 2) {
          return HttpResponse.json({
            sessionId: 10,
            canComplete: false,
            adjustments: [{ itemId: 2, delta: -6 }],
            conflicts: [{ itemId: 2, variance: -6, available: 4 }],
          });
        }
        return HttpResponse.json({
          sessionId: 10,
          canComplete: true,
          adjustments: [{ itemId: 2, delta: -1 }],
          conflicts: [],
        });
      }),
      http.post(`${API_BASE}/api/v1/opname/sessions/10/complete`, () => {
        sessionStatus = 'COMPLETED';
        return HttpResponse.json({
          session: {
            id: 10,
            name: 'November Cycle Count',
            status: 'COMPLETED',
            createdBy: 'staff1',
            createdAt: '2026-11-28T07:00:00Z',
            completedBy: 'admin',
            completedAt: '2026-11-28T12:00:00Z',
          },
          adjustments: [
            {
              movementId: 901,
              itemId: 2,
              type: 'ADJUSTMENT',
              delta: -1,
              balanceAfter: 7,
              createdAt: '2026-11-28T12:00:00Z',
            },
          ],
        });
      }),
    );

    renderApp(['/opname/10']);

    await screen.findByText('November Cycle Count');
    await waitFor(() => {
      expect(screen.getByRole('option', { name: /TAPE-48MM/i })).toBeInTheDocument();
    });

    await user.selectOptions(screen.getByLabelText('Item'), '2');
    const qtyInput = screen.getByLabelText('Counted Qty');
    await user.clear(qtyInput);
    await user.type(qtyInput, '2');
    await user.click(screen.getByRole('button', { name: 'Save Count' }));

    expect(await screen.findByText('-6')).toBeInTheDocument();

    // Preview detects conflict and disables Complete Session
    await user.click(screen.getByRole('button', { name: 'Preview Completion' }));
    expect(
      await screen.findByText(/Completion blocked: 1 stock conflict\(s\) detected/i),
    ).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Complete Session' })).toBeDisabled();

    // Close preview -> row is highlighted as conflicting -> enter recount
    await user.click(screen.getByRole('button', { name: 'Close to recount' }));
    expect(await screen.findByText(/Conflict: available 4, variance -6/i)).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Recount' }));
    await user.clear(qtyInput);
    await user.type(qtyInput, '7');
    await user.click(screen.getByRole('button', { name: 'Save Count' }));

    expect(await screen.findByText('-1')).toBeInTheDocument();

    // Preview is now clean -> Complete Session succeeds
    await user.click(screen.getByRole('button', { name: 'Preview Completion' }));
    expect(await screen.findByText('Ready to complete')).toBeInTheDocument();
    const completeBtn = screen.getByRole('button', { name: 'Complete Session' });
    expect(completeBtn).toBeEnabled();
    await user.click(completeBtn);

    expect(await screen.findByText('COMPLETED')).toBeInTheDocument();
  });

  it('allows STAFF to count and preview but hides Complete Session and Cancel Session', async () => {
    const user = userEvent.setup();
    seedAuthSession('STAFF', 'staff1');

    server.use(
      http.get(`${API_BASE}/api/v1/opname/sessions/10`, () => {
        return HttpResponse.json({
          id: 10,
          name: 'November Cycle Count',
          status: 'OPEN',
          createdBy: 'staff1',
          createdAt: '2026-11-28T07:00:00Z',
          completedBy: null,
          completedAt: null,
          lines: [],
        });
      }),
      http.get(`${API_BASE}/api/v1/opname/sessions/10/preview`, () => {
        return HttpResponse.json({
          sessionId: 10,
          canComplete: true,
          adjustments: [],
          conflicts: [],
        });
      }),
    );

    renderApp(['/opname/10']);

    expect(await screen.findByText('November Cycle Count')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Save Count' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Preview Completion' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Cancel Session' })).not.toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Preview Completion' }));
    expect(await screen.findByText('Ready to complete')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Complete Session' })).not.toBeInTheDocument();
  });
});
