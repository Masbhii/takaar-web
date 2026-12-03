import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { Reveal } from '../../components/Reveal';
import { COPY } from '../../copy/id';
import { renderApp, seedAuthSession } from '../../test/renderApp';

vi.mock('motion/react', async () => {
  const actual = await vi.importActual<typeof import('motion/react')>('motion/react');
  return {
    ...actual,
    useReducedMotion: vi.fn(() => false),
  };
});

import { useReducedMotion } from 'motion/react';

describe('Landing Page, 1-Click Demo Login, Document Titles, and Reveal', () => {
  it('renders public Landing Page at / without redirecting and navigates to /login', async () => {
    const user = userEvent.setup();
    renderApp(['/']);

    expect(
      await screen.findByRole('heading', {
        name: 'Warehouse stock accounting you can actually trust.',
        level: 1,
      }),
    ).toBeInTheDocument();
    expect(document.title).toBe('Takaar — Warehouse Stock Accounting & Opname');
    expect(screen.getByText('133')).toBeInTheDocument();
    expect(screen.getByText('19')).toBeInTheDocument();
    expect(screen.getByText('1.2s')).toBeInTheDocument();

    const demoLinks = screen.getAllByRole('link', { name: /Try Live Demo/i });
    const firstDemoLink = demoLinks.at(0);
    if (!firstDemoLink) throw new Error('Try Live Demo link missing');
    await user.click(firstDemoLink);

    expect(await screen.findByLabelText(COPY.auth.usernameLabel)).toBeInTheDocument();
    expect(document.title).toBe('Sign In · Takaar');
  });

  it('shows Open Workspace on Landing Page when user is already authenticated', async () => {
    seedAuthSession('ADMIN');
    renderApp(['/']);

    expect(await screen.findAllByRole('link', { name: /Open Workspace/i })).not.toHaveLength(0);
    expect(screen.queryByRole('link', { name: 'Sign In' })).not.toBeInTheDocument();
  });

  it.each([
    ['Admin', COPY.roles.ADMIN],
    ['Staff', COPY.roles.STAFF],
    ['Viewer', COPY.roles.VIEWER],
  ] as const)(
    'signs into the workspace via 1-click %s demo button and sets document title',
    async (buttonLabel, expectedRoleText) => {
      const user = userEvent.setup();
      renderApp(['/login']);

      await user.click(screen.getByRole('button', { name: new RegExp(`^${buttonLabel}\\b`) }));

      await waitFor(() => {
        expect(
          screen.getByRole('heading', { name: COPY.pages.home.title, level: 1 }),
        ).toBeInTheDocument();
      });

      expect(screen.getByText(expectedRoleText)).toBeInTheDocument();
      expect(screen.getByText('Demo mode')).toBeInTheDocument();
      expect(document.title).toBe('Home · Takaar');
    },
  );

  it('updates document.title dynamically on workspace routes', async () => {
    seedAuthSession('ADMIN');
    const { unmount } = renderApp(['/app/master-data']);

    await screen.findByRole('heading', { name: 'SKU Prefixes' });
    expect(document.title).toBe('Master Data · Takaar');
    unmount();

    renderApp(['/app/items']);
    await screen.findByRole('table');
    expect(document.title).toBe('Items · Takaar');
  });

  it('renders plain container without motion transform when prefers-reduced-motion is enabled', () => {
    vi.mocked(useReducedMotion).mockReturnValueOnce(true);
    const { container } = render(
      <Reveal className="test-reveal">
        <span>Reduced motion content</span>
      </Reveal>,
    );

    expect(screen.getByText('Reduced motion content')).toBeInTheDocument();
    const wrapper = container.firstElementChild;
    expect(wrapper?.getAttribute('style')).toBeNull();
  });
});
