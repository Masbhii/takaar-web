import { useQuery } from '@tanstack/react-query';
import { Activity, ArrowLeftRight, LogOut, Menu } from 'lucide-react';
import { useCallback, useMemo, useState } from 'react';
import { Outlet, useLocation } from 'react-router-dom';
import { getHealthStatus } from '../api/endpoints/health';
import type { UserRole } from '../api/types';
import { useAuth } from '../auth/authContextStore';
import { isDemoUsername } from '../config/demoAccounts';
import { COPY } from '../copy/id';
import { RecordStockDialog } from '../features/movements/RecordStockDialog';
import {
  RecordStockContext,
  type RecordStockContextValue,
  type RecordStockRequest,
} from '../features/movements/recordStockStore';
import { useDocumentTitle } from '../hooks/useDocumentTitle';
import { MobileBottomNav } from './MobileBottomNav';
import { NAV_ITEMS } from './navigation';
import { Sidebar } from './Sidebar';
import { StatusBadge, type BadgeTone } from './StatusBadge';

const ROLE_TONE: Record<UserRole, BadgeTone> = {
  ADMIN: 'emerald',
  STAFF: 'amber',
  VIEWER: 'slate',
};

function getPageMeta(pathname: string): { title: string; purpose: string; documentTitle: string } {
  if (pathname === '/app' || pathname === '/app/') {
    return { ...COPY.pages.home, documentTitle: 'Home · Takaar' };
  }
  if (/^\/app\/items\/\d+/.test(pathname)) {
    return { ...COPY.pages.itemDetail, documentTitle: 'Items · Takaar' };
  }
  const match = NAV_ITEMS.find((item) => item.to !== '/app' && pathname.startsWith(item.to));
  if (match) {
    return {
      title: match.pageTitle,
      purpose: match.pagePurpose,
      documentTitle: match.documentTitle,
    };
  }
  return { ...COPY.pages.home, documentTitle: 'Home · Takaar' };
}

export function Layout() {
  const { user, logout, hasRole } = useAuth();
  const canRecordStock = hasRole('ADMIN', 'STAFF');
  const location = useLocation();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [recordOpen, setRecordOpen] = useState(false);
  const [recordRequest, setRecordRequest] = useState<RecordStockRequest | null>(null);

  const openRecordStock = useCallback((request?: RecordStockRequest) => {
    setRecordRequest(request ?? null);
    setRecordOpen(true);
  }, []);

  const recordContextValue = useMemo<RecordStockContextValue>(
    () => ({ openRecordStock }),
    [openRecordStock],
  );

  const healthQuery = useQuery({
    queryKey: ['actuator', 'health'],
    queryFn: () => getHealthStatus(),
    refetchInterval: 30_000,
    retry: false,
  });

  const isHealthy = healthQuery.data?.status === 'UP';
  const healthLabel = healthQuery.isLoading
    ? COPY.health.checking
    : isHealthy
      ? COPY.health.online
      : COPY.health.offline;
  const healthTone: BadgeTone = healthQuery.isLoading
    ? 'slate'
    : isHealthy
      ? 'emerald'
      : 'rose';

  const pageMeta = getPageMeta(location.pathname);
  useDocumentTitle(pageMeta.documentTitle);
  const isDemoSession = user ? isDemoUsername(user.username) : false;

  return (
    <RecordStockContext.Provider value={recordContextValue}>
      <div className="min-h-screen bg-slate-50 pb-16 text-slate-900 lg:pb-0">
        <a
          href="#main-content"
          className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-50 focus:rounded-md focus:bg-teal-700 focus:px-3 focus:py-1.5 focus:text-xs focus:font-medium focus:text-white"
        >
          {COPY.nav.skipToContent}
        </a>

        <Sidebar
          mobileOpen={mobileMenuOpen}
          onCloseMobile={() => {
            setMobileMenuOpen(false);
          }}
          onOpenRecordStock={() => {
            openRecordStock();
          }}
        />

        <div className="lg:pl-64">
          <header className="sticky top-0 z-20 border-b border-slate-200 bg-white px-4 py-3 sm:px-6">
            <div className="flex items-center justify-between gap-3">
              <div className="flex min-w-0 items-center gap-3">
                <button
                  type="button"
                  onClick={() => {
                    setMobileMenuOpen(true);
                  }}
                  aria-label={COPY.nav.openMenu}
                  className="flex h-10 w-10 shrink-0 items-center justify-center rounded-md text-slate-600 hover:bg-slate-100 hover:text-slate-900 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700 lg:hidden"
                >
                  <Menu className="h-5 w-5" strokeWidth={1.75} />
                </button>
                <div className="min-w-0">
                  <h1 className="truncate text-base font-semibold tracking-tight text-slate-900">
                    {pageMeta.title}
                  </h1>
                  <p className="hidden truncate text-xs text-slate-500 sm:block">
                    {pageMeta.purpose}
                  </p>
                </div>
              </div>

              <div className="flex shrink-0 items-center gap-2 sm:gap-3">
                {canRecordStock ? (
                  <button
                    type="button"
                    onClick={() => {
                      openRecordStock();
                    }}
                    className="inline-flex min-h-10 items-center gap-1.5 rounded-md bg-teal-700 px-3 py-1.5 text-xs font-medium text-white hover:bg-teal-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700"
                  >
                    <ArrowLeftRight className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
                    <span className="hidden sm:inline">{COPY.nav.recordStock}</span>
                    <span className="sm:hidden">{COPY.nav.recordShort}</span>
                  </button>
                ) : null}

                {isDemoSession ? (
                  <StatusBadge tone="teal" className="hidden lg:inline-flex">
                    Demo mode
                  </StatusBadge>
                ) : null}

                <StatusBadge tone={healthTone} className="hidden md:inline-flex">
                  <Activity className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
                  <span>{healthLabel}</span>
                </StatusBadge>

                {user ? (
                  <div className="flex items-center gap-2 border-l border-slate-200 pl-2 sm:pl-3">
                    <span className="hidden max-w-28 truncate text-sm font-medium text-slate-700 sm:inline">
                      {user.username}
                    </span>
                    <StatusBadge tone={ROLE_TONE[user.role]}>{COPY.roles[user.role]}</StatusBadge>
                  </div>
                ) : null}

                <button
                  type="button"
                  onClick={logout}
                  aria-label={COPY.nav.signOut}
                  className="inline-flex min-h-10 items-center gap-1.5 rounded-md border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 hover:text-slate-900 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700"
                >
                  <LogOut className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
                  <span className="hidden sm:inline">{COPY.nav.signOut}</span>
                </button>
              </div>
            </div>
          </header>

          <main id="main-content" className="mx-auto max-w-7xl p-4 sm:p-6">
            <Outlet />
          </main>
        </div>

        <MobileBottomNav
          onOpenRecordStock={() => {
            openRecordStock();
          }}
          onOpenMore={() => {
            setMobileMenuOpen(true);
          }}
        />

        <RecordStockDialog
          open={recordOpen}
          request={recordRequest}
          onClose={() => {
            setRecordOpen(false);
          }}
          onReopen={(nextRequest) => {
            openRecordStock(nextRequest);
          }}
        />
      </div>
    </RecordStockContext.Provider>
  );
}
