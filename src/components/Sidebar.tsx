import { ArrowLeftRight, Boxes, X } from 'lucide-react';
import { useEffect } from 'react';
import { NavLink } from 'react-router-dom';
import { useAuth } from '../auth/authContextStore';
import { COPY } from '../copy/id';
import { NAV_ITEMS } from './navigation';

interface SidebarProps {
  mobileOpen: boolean;
  onCloseMobile: () => void;
  onOpenRecordStock: () => void;
}

function SidebarContent({
  onNavigate,
  onOpenRecordStock,
  canRecordStock,
  isAdmin,
}: {
  onNavigate?: () => void;
  onOpenRecordStock: () => void;
  canRecordStock: boolean;
  isAdmin: boolean;
}) {
  const homeItem = NAV_ITEMS.at(0);
  const restItems = NAV_ITEMS.slice(1).filter((item) => !item.adminOnly || isAdmin);

  return (
    <div className="flex h-full flex-col bg-white">
      <div className="flex h-14 items-center gap-2.5 border-b border-slate-200 px-4">
        <div className="flex h-8 w-8 items-center justify-center rounded-md bg-teal-700 text-white">
          <Boxes className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
        </div>
        <div className="min-w-0">
          <p className="truncate text-sm font-semibold tracking-tight text-slate-900">
            {COPY.brand.name}
          </p>
          <p className="truncate text-[11px] text-slate-500">{COPY.brand.subtitle}</p>
        </div>
      </div>

      <nav aria-label={COPY.nav.mainNavLabel} className="flex-1 space-y-1 overflow-y-auto p-3">
        {homeItem ? (
          <NavLink
            to={homeItem.to}
            end={homeItem.end}
            onClick={onNavigate}
            className={({ isActive }) =>
              `flex min-h-11 items-center gap-2.5 rounded-md px-3 py-2 text-sm transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700 ${
                isActive
                  ? 'bg-teal-50 font-medium text-teal-800'
                  : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
              }`
            }
          >
            <homeItem.icon className="h-4 w-4 shrink-0" strokeWidth={1.75} aria-hidden="true" />
            <span className="truncate">{homeItem.label}</span>
          </NavLink>
        ) : null}

        {canRecordStock ? (
          <div className="py-1.5">
            <button
              type="button"
              onClick={() => {
                onNavigate?.();
                onOpenRecordStock();
              }}
              className="flex min-h-11 w-full items-center justify-center gap-2 rounded-md bg-teal-700 px-3 py-2 text-sm font-medium text-white transition-colors hover:bg-teal-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700"
            >
              <ArrowLeftRight className="h-4 w-4 shrink-0" strokeWidth={1.75} aria-hidden="true" />
              <span>{COPY.nav.recordStock}</span>
            </button>
          </div>
        ) : null}

        {restItems.map((item) => {
          const Icon = item.icon;
          return (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.end}
              onClick={onNavigate}
              className={({ isActive }) =>
                `flex min-h-11 items-center gap-2.5 rounded-md px-3 py-2 text-sm transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700 ${
                  isActive
                    ? 'bg-teal-50 font-medium text-teal-800'
                    : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                }`
              }
            >
              <Icon className="h-4 w-4 shrink-0" strokeWidth={1.75} aria-hidden="true" />
              <span className="truncate">{item.label}</span>
            </NavLink>
          );
        })}
      </nav>
    </div>
  );
}

export function Sidebar({ mobileOpen, onCloseMobile, onOpenRecordStock }: SidebarProps) {
  const { hasRole } = useAuth();
  const canRecordStock = hasRole('ADMIN', 'STAFF');
  const isAdmin = hasRole('ADMIN');

  useEffect(() => {
    if (!mobileOpen) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        onCloseMobile();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [mobileOpen, onCloseMobile]);

  return (
    <>
      <aside className="hidden lg:fixed lg:inset-y-0 lg:left-0 lg:z-30 lg:block lg:w-64 lg:border-r lg:border-slate-200">
        <SidebarContent
          onOpenRecordStock={onOpenRecordStock}
          canRecordStock={canRecordStock}
          isAdmin={isAdmin}
        />
      </aside>

      {mobileOpen ? (
        <div
          className="fixed inset-0 z-40 lg:hidden"
          role="dialog"
          aria-modal="true"
          aria-label={COPY.nav.mainNavLabel}
        >
          <div
            className="fixed inset-0 bg-slate-900/40"
            onClick={onCloseMobile}
            aria-hidden="true"
          />
          <div className="fixed inset-y-0 left-0 z-50 flex w-64 flex-col border-r border-slate-200 bg-white">
            <div className="absolute top-3 right-3 z-10">
              <button
                type="button"
                onClick={onCloseMobile}
                aria-label={COPY.nav.closeMenu}
                className="flex h-9 w-9 items-center justify-center rounded-md text-slate-500 hover:bg-slate-100 hover:text-slate-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700"
              >
                <X className="h-4 w-4" strokeWidth={1.75} />
              </button>
            </div>
            <SidebarContent
              onNavigate={onCloseMobile}
              onOpenRecordStock={onOpenRecordStock}
              canRecordStock={canRecordStock}
              isAdmin={isAdmin}
            />
          </div>
        </div>
      ) : null}
    </>
  );
}
