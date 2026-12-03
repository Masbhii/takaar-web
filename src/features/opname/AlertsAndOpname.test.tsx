import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { describe, expect, it } from 'vitest';
import type {
  AlertResponse,
  OpnameCountLine,
  OpnameSessionDetailResponse,
  RecordOpnameCountRequest,
} from '../../api/types';
import { COPY } from '../../copy/id';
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

describe('Alerts and U3 Hitung Stok Fisik Wizard', () => {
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

    expect(await screen.findByText(COPY.alerts.liveSectionTitle)).toBeInTheDocument();
    expect(await screen.findByText(/TAPE-48MM/)).toBeInTheDocument();
    expect(screen.getByText(/kurang 7 dari batas/i)).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: new RegExp(COPY.alerts.toggleHistoryOpen) }));
    const ackButton = await screen.findByRole('button', { name: COPY.alerts.acknowledgeAction });
    await user.click(ackButton);

    expect(await screen.findByText(COPY.alerts.acknowledgedToast('TAPE-48MM'))).toBeInTheDocument();
    expect(await screen.findByText(COPY.alerts.emptyOpenTitle)).toBeInTheDocument();
    // Live low-stock list still shows TAPE-48MM because stock is still below reorder level
    expect(screen.getByText(/TAPE-48MM · kurang 7 dari batas/i)).toBeInTheDocument();
  });

  it('shows 409 OPNAME_ALREADY_OPEN when starting a session while one is open on server', async () => {
    const user = userEvent.setup();
    seedAuthSession('STAFF', 'staff1');

    server.use(
      http.get(`${API_BASE}/api/v1/opname/sessions`, () => {
        return HttpResponse.json({ items: [], nextCursor: null });
      }),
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

    await user.click(await screen.findByRole('button', { name: COPY.opname.startSession }));
    const nameInput = screen.getByLabelText<HTMLInputElement>(COPY.opname.sessionNameLabel);
    expect(nameInput.value).toMatch(/^Hitung stok /);
    await user.click(screen.getByRole('button', { name: COPY.opname.createSubmit }));

    const alert = await screen.findByRole('alert');
    expect(alert).toHaveAttribute('data-error-code', 'OPNAME_ALREADY_OPEN');
  });

  it('runs 4-step inline-row opname flow: count -> review conflict -> recount -> confirm complete', async () => {
    const user = userEvent.setup();
    seedAuthSession('ADMIN');

    let sessionStatus: 'OPEN' | 'COMPLETED' = 'OPEN';
    let lines: OpnameCountLine[] = [];

    server.use(
      http.get(`${API_BASE}/api/v1/opname/sessions/10`, () => {
        const detail: OpnameSessionDetailResponse = {
          id: 10,
          name: 'Hitung stok 2 Des 2026',
          status: sessionStatus,
          createdBy: 'staff1',
          createdAt: '2026-12-02T07:00:00Z',
          completedBy: sessionStatus === 'COMPLETED' ? 'admin' : null,
          completedAt: sessionStatus === 'COMPLETED' ? '2026-12-02T12:00:00Z' : null,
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
            countedAt: '2026-12-02T10:30:00Z',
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
            name: 'Hitung stok 2 Des 2026',
            status: 'COMPLETED',
            createdBy: 'staff1',
            createdAt: '2026-12-02T07:00:00Z',
            completedBy: 'admin',
            completedAt: '2026-12-02T12:00:00Z',
          },
          adjustments: [
            {
              movementId: 901,
              itemId: 2,
              type: 'ADJUSTMENT',
              delta: -1,
              balanceAfter: 7,
              createdAt: '2026-12-02T12:00:00Z',
            },
          ],
        });
      }),
    );

    renderApp(['/opname/10']);

    await screen.findByText('Hitung stok 2 Des 2026');
    const tapeInput = await screen.findByLabelText(
      COPY.opname.rowInputAria('Packing Tape 48mm Clear'),
    );
    expect(screen.getByText(COPY.opname.progressCounter(0, 2))).toBeInTheDocument();

    // Enter inline count and save with Enter
    await user.type(tapeInput, '2{Enter}');

    expect(await screen.findByText(COPY.opname.progressCounter(1, 2))).toBeInTheDocument();
    expect(screen.getByText('-6')).toBeInTheDocument();

    // Step 3: Periksa detects conflict and disables Complete
    await user.click(screen.getByRole('button', { name: COPY.opname.nextToReview }));
    expect(
      await screen.findByText(
        COPY.opname.reviewConflictSentence('Packing Tape 48mm Clear', 4, 6),
      ),
    ).toBeInTheDocument();
    expect(screen.getByRole('button', { name: COPY.opname.completeButton })).toBeDisabled();

    // Return to Hitung, recount inline
    const backButtons = screen.getAllByRole('button', { name: COPY.opname.backToCount });
    const firstBack = backButtons.at(0);
    if (!firstBack) throw new Error('Back button missing');
    await user.click(firstBack);

    const recountInput = await screen.findByLabelText(
      COPY.opname.rowInputAria('Packing Tape 48mm Clear'),
    );
    await user.clear(recountInput);
    await user.type(recountInput, '7{Enter}');
    expect(await screen.findByText('-1')).toBeInTheDocument();

    // Step 3: Periksa is clean -> Step 4: Confirm & Complete
    await user.click(screen.getByRole('button', { name: COPY.opname.nextToReview }));
    expect(
      await screen.findByText(
        COPY.opname.reviewLineDecrease('Packing Tape 48mm Clear', 'TAPE-48MM', 8, 7, 1),
      ),
    ).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: COPY.opname.completeButton }));
    const confirmCompleteButtons = screen.getAllByRole('button', {
      name: COPY.opname.completeButton,
    });
    const confirmComplete = confirmCompleteButtons.at(-1);
    if (!confirmComplete) throw new Error('Confirm complete button missing');
    await user.click(confirmComplete);

    expect(await screen.findByText(COPY.opname.doneTitle)).toBeInTheDocument();
    expect(screen.getByRole('link', { name: COPY.opname.viewHistoryLink })).toBeInTheDocument();
  });

  it('enables D28 blind count by default for STAFF and hides Complete button in Periksa', async () => {
    const user = userEvent.setup();
    seedAuthSession('STAFF', 'staff1');

    let lines: OpnameCountLine[] = [];

    server.use(
      http.get(`${API_BASE}/api/v1/opname/sessions/10`, () => {
        return HttpResponse.json({
          id: 10,
          name: 'Hitung stok Staf',
          status: 'OPEN',
          createdBy: 'staff1',
          createdAt: '2026-12-02T07:00:00Z',
          completedBy: null,
          completedAt: null,
          lines,
        });
      }),
      http.put(`${API_BASE}/api/v1/opname/sessions/10/counts/2`, async ({ request }) => {
        const body = (await request.json()) as RecordOpnameCountRequest;
        lines = [
          {
            itemId: 2,
            sku: 'TAPE-48MM',
            itemName: 'Packing Tape 48mm Clear',
            systemQty: 8,
            countedQty: body.countedQty,
            variance: body.countedQty - 8,
            countedBy: 'staff1',
            countedAt: '2026-12-02T10:30:00Z',
          },
        ];
        return HttpResponse.json({
          itemId: 2,
          systemQty: 8,
          countedQty: body.countedQty,
          variance: body.countedQty - 8,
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

    const blindCheckbox = await screen.findByLabelText(COPY.opname.blindCountToggle);
    expect(blindCheckbox).toBeChecked();

    // System qty is hidden before counting
    const hiddenCells = await screen.findAllByText(COPY.opname.blindCountHidden);
    expect(hiddenCells.length).toBe(2);

    // After counting 1 item, its system qty is revealed while the other stays hidden
    const tapeInput = screen.getByLabelText(COPY.opname.rowInputAria('Packing Tape 48mm Clear'));
    await user.type(tapeInput, '8{Enter}');

    expect(await screen.findByText('8')).toBeInTheDocument();
    expect(screen.getAllByText(COPY.opname.blindCountHidden).length).toBe(1);

    // STAFF goes to Periksa: sees message to ask Admin, no Complete button
    await user.click(screen.getByRole('button', { name: COPY.opname.nextToReview }));
    expect(await screen.findByText(COPY.opname.staffCannotComplete)).toBeInTheDocument();
    expect(
      screen.queryByRole('button', { name: COPY.opname.completeButton }),
    ).not.toBeInTheDocument();
  });
});
