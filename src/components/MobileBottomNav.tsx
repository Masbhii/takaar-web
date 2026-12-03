import { AlertTriangle, ArrowLeftRight, LayoutDashboard, MoreHorizontal, Package } from 'lucide-react';
import { NavLink } from 'react-router-dom';
import { useAuth } from '../auth/authContextStore';
import { COPY } from '../copy/id';

interface MobileBottomNavProps {
  onOpenRecordStock: () => void;
  onOpenMore: () => void;
}

export function MobileBottomNav({ onOpenRecordStock, onOpenMore }: MobileBottomNavProps) {
  const { hasRole } = useAuth();
  const canRecordStock = hasRole('ADMIN', 'STAFF');

  return (
    <nav
      aria-label={COPY.nav.mobileNavLabel}
      className="fixed right-0 bottom-0 left-0 z-30 border-t border-slate-200 bg-white lg:hidden"
    >
      <div className="grid grid-cols-5">
        <NavLink
          to="/app"
          end
          className={({ isActive }) =>
            `flex min-h-14 flex-col items-center justify-center gap-0.5 px-1 text-[11px] font-medium ${
              isActive ? 'text-teal-800' : 'text-slate-600'
            }`
          }
        >
          <LayoutDashboard className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
          <span className="truncate">{COPY.nav.home}</span>
        </NavLink>

        <button
          type="button"
          onClick={onOpenRecordStock}
          disabled={!canRecordStock}
          title={canRecordStock ? COPY.nav.recordStock : COPY.roleHints.cannotRecord}
          className="flex min-h-14 flex-col items-center justify-center gap-0.5 px-1 text-[11px] font-semibold text-teal-700 disabled:text-slate-400"
        >
          <ArrowLeftRight className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
          <span className="truncate">{COPY.nav.recordShort}</span>
        </button>

        <NavLink
          to="/app/items"
          className={({ isActive }) =>
            `flex min-h-14 flex-col items-center justify-center gap-0.5 px-1 text-[11px] font-medium ${
              isActive ? 'text-teal-800' : 'text-slate-600'
            }`
          }
        >
          <Package className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
          <span className="truncate">{COPY.nav.items}</span>
        </NavLink>

        <NavLink
          to="/app/alerts"
          className={({ isActive }) =>
            `flex min-h-14 flex-col items-center justify-center gap-0.5 px-1 text-[11px] font-medium ${
              isActive ? 'text-teal-800' : 'text-slate-600'
            }`
          }
        >
          <AlertTriangle className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
          <span className="truncate">{COPY.nav.lowStock}</span>
        </NavLink>

        <button
          type="button"
          onClick={onOpenMore}
          className="flex min-h-14 flex-col items-center justify-center gap-0.5 px-1 text-[11px] font-medium text-slate-600"
        >
          <MoreHorizontal className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
          <span className="truncate">{COPY.nav.more}</span>
        </button>
      </div>
    </nav>
  );
}
