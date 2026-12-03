import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it } from 'vitest';
import { apiRequest } from '../../api/client';
import { AppRoutes } from '../../App';
import { AuthProvider } from '../../auth/AuthContext';
import { TOKEN_STORAGE_KEY } from '../../auth/authContextStore';
import { ToastProvider } from '../../components/ToastContext';
import { COPY } from '../../copy/id';
import { createTestJwt } from '../../test/jwtHelper';
import { server } from '../../test/msw/server';

function renderTestApp(initialEntries: string[] = ['/']) {
  const queryClient = new QueryClient({
    defaultOptions: {
      queries: { retry: false },
      mutations: { retry: false },
    },
  });

  return render(
    <QueryClientProvider client={queryClient}>
      <ToastProvider>
        <AuthProvider>
          <MemoryRouter initialEntries={initialEntries}>
            <AppRoutes />
          </MemoryRouter>
        </AuthProvider>
      </ToastProvider>
    </QueryClientProvider>,
  );
}

describe('Authentication and route protection', () => {
  it('signs in with valid credentials and displays user badge and API health', async () => {
    const user = userEvent.setup();
    renderTestApp(['/login']);

    await user.type(screen.getByLabelText(COPY.auth.usernameLabel), 'admin');
    await user.type(screen.getByLabelText(COPY.auth.passwordLabel), 'admin123');
    await user.click(screen.getByRole('button', { name: COPY.auth.submit }));

    await waitFor(() => {
      expect(
        screen.getByRole('heading', { name: COPY.pages.home.title, level: 1 }),
      ).toBeInTheDocument();
    });

    expect(screen.getByText('admin')).toBeInTheDocument();
    expect(screen.getByText(COPY.roles.ADMIN)).toBeInTheDocument();
    expect(await screen.findByText(COPY.health.online)).toBeInTheDocument();
    expect(sessionStorage.getItem(TOKEN_STORAGE_KEY)).not.toBeNull();
  });

  it('shows plain Indonesian UNAUTHENTICATED banner on invalid credentials', async () => {
    const user = userEvent.setup();
    renderTestApp(['/login']);

    await user.type(screen.getByLabelText(COPY.auth.usernameLabel), 'admin');
    await user.type(screen.getByLabelText(COPY.auth.passwordLabel), 'wrong-password');
    await user.click(screen.getByRole('button', { name: COPY.auth.submit }));

    const alert = await screen.findByRole('alert');
    expect(alert).toHaveAttribute('data-error-code', 'UNAUTHENTICATED');
    expect(alert).toHaveTextContent(COPY.errors.byCode.UNAUTHENTICATED.title);
    expect(sessionStorage.getItem(TOKEN_STORAGE_KEY)).toBeNull();
  });

  it('redirects unauthenticated users to /login', async () => {
    renderTestApp(['/items']);

    expect(await screen.findByRole('button', { name: COPY.auth.submit })).toBeInTheDocument();
  });

  it('redirects to /login and clears storage when stored JWT is expired', async () => {
    const expiredJwt = createTestJwt({
      sub: 'staff1',
      role: 'STAFF',
      exp: Math.floor(Date.now() / 1000) - 60,
    });
    sessionStorage.setItem(TOKEN_STORAGE_KEY, expiredJwt);

    renderTestApp(['/app']);

    expect(await screen.findByRole('button', { name: COPY.auth.submit })).toBeInTheDocument();
    expect(sessionStorage.getItem(TOKEN_STORAGE_KEY)).toBeNull();
  });

  it('clears session and redirects to /login when an authenticated API call returns 401', async () => {
    const validJwt = createTestJwt({
      sub: 'admin',
      role: 'ADMIN',
      exp: Math.floor(Date.now() / 1000) + 3600,
    });
    sessionStorage.setItem(TOKEN_STORAGE_KEY, validJwt);

    renderTestApp(['/app']);
    expect(
      await screen.findByRole('heading', { name: COPY.pages.home.title, level: 1 }),
    ).toBeInTheDocument();

    server.use(
      http.get('http://localhost:8080/api/v1/items/999', () => {
        return HttpResponse.json(
          {
            type: 'about:blank',
            title: 'Unauthorized',
            status: 401,
            detail: 'Token expired.',
            code: 'UNAUTHENTICATED',
          },
          {
            status: 401,
            headers: { 'Content-Type': 'application/problem+json' },
          },
        );
      }),
    );

    await act(async () => {
      await expect(apiRequest('/api/v1/items/999')).rejects.toThrow('Token expired.');
    });

    expect(await screen.findByRole('button', { name: COPY.auth.submit })).toBeInTheDocument();
    expect(sessionStorage.getItem(TOKEN_STORAGE_KEY)).toBeNull();
  });

  it('signs out cleanly when clicking Keluar', async () => {
    const user = userEvent.setup();
    const validJwt = createTestJwt({
      sub: 'viewer1',
      role: 'VIEWER',
      exp: Math.floor(Date.now() / 1000) + 3600,
    });
    sessionStorage.setItem(TOKEN_STORAGE_KEY, validJwt);

    renderTestApp(['/app']);
    expect(await screen.findByText(COPY.roles.VIEWER)).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: COPY.nav.signOut }));

    expect(await screen.findByRole('button', { name: COPY.auth.submit })).toBeInTheDocument();
    expect(sessionStorage.getItem(TOKEN_STORAGE_KEY)).toBeNull();
  });
});
