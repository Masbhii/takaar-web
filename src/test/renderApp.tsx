import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import type { UserRole } from '../api/types';
import { AppRoutes } from '../App';
import { AuthProvider } from '../auth/AuthContext';
import { TOKEN_STORAGE_KEY } from '../auth/authContextStore';
import { ToastProvider } from '../components/ToastContext';
import { createTestJwt } from './jwtHelper';

export function seedAuthSession(role: UserRole = 'ADMIN', username = 'admin'): void {
  const token = createTestJwt({
    sub: username,
    role,
    exp: Math.floor(Date.now() / 1000) + 3600,
  });
  sessionStorage.setItem(TOKEN_STORAGE_KEY, token);
}

export function renderApp(initialEntries: string[] = ['/']) {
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
