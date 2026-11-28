import { useQuery } from '@tanstack/react-query';
import { Activity, LogOut, Menu } from 'lucide-react';
import { useState } from 'react';
import { Outlet, useLocation } from 'react-router-dom';
import { getHealthStatus } from '../api/endpoints/health';
import type { UserRole } from '../api/types';
import { useAuth } from '../auth/authContextStore';
import { NAV_ITEMS } from './navigation';
import { Sidebar } from './Sidebar';
import { StatusBadge, type BadgeTone } from './StatusBadge';

const ROLE_TONE: Record<UserRole, BadgeTone> = {
  ADMIN: 'indigo',
  STAFF: 'emerald',
  VIEWER: 'slate',
};

function getPageTitle(pathname: string): string {
  if (pathname === '/') return 'Dashboard';
  const match = NAV_ITEMS.find((item) => item.to !== '/' && pathname.startsWith(item.to));
  return match?.label ?? 'Takaar Inventory';
}

export function Layout() {
  const { user, logout } = useAuth();
  const location = useLocation();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const healthQuery = useQuery({
    queryKey: ['actuator', 'health'],
    queryFn: () => getHealthStatus(),
    refetchInterval: 30_000,
    retry: false,
  });

  const isHealthy = healthQuery.data?.status === 'UP';
  const healthLabel = healthQuery.isLoading
    ? 'Checking API'
    : isHealthy
      ? 'API Online'
      : 'API Unreachable';
  const healthTone: BadgeTone = healthQuery.isLoading
    ? 'slate'
    : isHealthy
      ? 'emerald'
      : 'rose';

  const pageTitle = getPageTitle(location.pathname);

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-50 focus:rounded-md focus:bg-indigo-600 focus:px-3 py-1.5 focus:text-xs focus:font-medium focus:text-white"
      >
        Skip to main content
      </a>
      <Sidebar
        mobileOpen={mobileMenuOpen}
        onCloseMobile={() => {
          setMobileMenuOpen(false);
        }}
      />

      <div className="lg:pl-60">
        <header className="sticky top-0 z-20 flex h-14 items-center justify-between gap-4 border-b border-slate-200 bg-white px-4 sm:px-6">
          <div className="flex min-w-0 items-center gap-3">
            <button
              type="button"
              onClick={() => {
                setMobileMenuOpen(true);
              }}
              aria-label="Open navigation menu"
              className="rounded-md p-1.5 text-slate-600 hover:bg-slate-100 hover:text-slate-900 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600 lg:hidden"
            >
              <Menu className="h-5 w-5" strokeWidth={1.75} />
            </button>
            <h1 className="truncate text-base font-semibold tracking-tight text-slate-900">
              {pageTitle}
            </h1>
          </div>

          <div className="flex items-center gap-3">
            <StatusBadge tone={healthTone} className="hidden sm:inline-flex">
              <Activity className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
              <span>{healthLabel}</span>
            </StatusBadge>

            {user ? (
              <div className="flex items-center gap-2 border-l border-slate-200 pl-3">
                <span className="max-w-32 truncate text-sm font-medium text-slate-700">
                  {user.username}
                </span>
                <StatusBadge tone={ROLE_TONE[user.role]}>{user.role}</StatusBadge>
              </div>
            ) : null}

            <button
              type="button"
              onClick={logout}
              className="inline-flex items-center gap-1.5 rounded-md border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 hover:text-slate-900 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600"
            >
              <LogOut className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
              <span className="hidden sm:inline">Sign out</span>
            </button>
          </div>
        </header>

        <main id="main-content" className="mx-auto max-w-7xl p-4 sm:p-6">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
