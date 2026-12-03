import { render, screen, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { StockStatus } from '../components/StockStatus';
import { renderApp, seedAuthSession } from '../test/renderApp';
import { COPY } from './id';

const FORBIDDEN_ENGLISH_TERMS = [
  /\bDashboard\b/,
  /\bMovements\b/,
  /\bDelta\b/,
  /\bBalance\b/,
  /\bReorder Level\b/,
  /\bAcknowledge\b/,
  /\bPreview Completion\b/,
  /\bCounted Qty\b/,
  /\bSystem Qty\b/,
  /\bVariance\b/,
  /\bLow Stock\b/,
  /\bIn Stock\b/,
  /\bInactive\b/,
  /\bSign in\b/,
  /\bSign out\b/,
  /\bLoad more\b/,
  /\bStock Opname\b/,
  /\bLabel Printing\b/,
];

describe('U1 Bahasa Indonesia, navigation shell, and StockStatus', () => {
  it.each([
    ['/login', false],
    ['/app', true],
    ['/app/items', true],
    ['/app/movements', true],
    ['/app/alerts', true],
    ['/app/opname', true],
    ['/app/labels', true],
    ['/app/guide', true],
  ] as const)(
    'contains zero forbidden English UI terms on route %s',
    async (route, authenticated) => {
      if (authenticated) {
        seedAuthSession('ADMIN');
      }
      renderApp([route]);

      await screen.findByRole('heading', { level: 1 });
      const visibleText = document.body.textContent;

      for (const pattern of FORBIDDEN_ENGLISH_TERMS) {
        expect(visibleText).not.toMatch(pattern);
      }
    },
  );

  it('renders task-based desktop sidebar and 5-slot mobile bottom navigation', async () => {
    seedAuthSession('STAFF', 'staf1');
    renderApp(['/app']);

    const desktopNav = await screen.findByRole('navigation', { name: COPY.nav.mainNavLabel });
    expect(within(desktopNav).getByRole('link', { name: COPY.nav.home })).toBeInTheDocument();
    expect(within(desktopNav).getByRole('button', { name: COPY.nav.recordStock })).toBeInTheDocument();
    expect(within(desktopNav).getByRole('link', { name: COPY.nav.items })).toBeInTheDocument();
    expect(within(desktopNav).getByRole('link', { name: COPY.nav.lowStock })).toBeInTheDocument();
    expect(within(desktopNav).getByRole('link', { name: COPY.nav.opname })).toBeInTheDocument();
    expect(within(desktopNav).getByRole('link', { name: COPY.nav.labels })).toBeInTheDocument();
    expect(within(desktopNav).getByRole('link', { name: COPY.nav.movements })).toBeInTheDocument();
    expect(within(desktopNav).getByRole('link', { name: COPY.nav.guide })).toBeInTheDocument();

    const mobileNav = screen.getByRole('navigation', { name: COPY.nav.mobileNavLabel });
    expect(within(mobileNav).getByRole('link', { name: COPY.nav.home })).toBeInTheDocument();
    expect(within(mobileNav).getByRole('button', { name: COPY.nav.recordShort })).toBeInTheDocument();
    expect(within(mobileNav).getByRole('link', { name: COPY.nav.items })).toBeInTheDocument();
    expect(within(mobileNav).getByRole('link', { name: COPY.nav.lowStock })).toBeInTheDocument();
    expect(within(mobileNav).getByRole('button', { name: COPY.nav.more })).toBeInTheDocument();

    expect(screen.getByText(COPY.roles.STAFF)).toBeInTheDocument();
  });

  it('renders all four StockStatus states with text and icons', () => {
    const { container } = render(
      <div>
        <StockStatus active={true} quantity={20} lowStock={false} />
        <StockStatus active={true} quantity={5} lowStock={true} />
        <StockStatus active={true} quantity={0} lowStock={true} />
        <StockStatus active={false} quantity={0} lowStock={false} />
      </div>,
    );

    expect(screen.getByText(COPY.stockStatus.safe)).toBeInTheDocument();
    expect(screen.getByText(COPY.stockStatus.low)).toBeInTheDocument();
    expect(screen.getByText(COPY.stockStatus.empty)).toBeInTheDocument();
    expect(screen.getByText(COPY.stockStatus.inactive)).toBeInTheDocument();
    expect(container.querySelectorAll('svg')).toHaveLength(4);
  });
});
