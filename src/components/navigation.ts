import {
  AlertTriangle,
  ArrowLeftRight,
  Barcode,
  ClipboardCheck,
  LayoutDashboard,
  Package,
  type LucideIcon,
} from 'lucide-react';

export interface NavItem {
  to: string;
  label: string;
  icon: LucideIcon;
  end?: boolean;
}

export const NAV_ITEMS: NavItem[] = [
  { to: '/', label: 'Dashboard', icon: LayoutDashboard, end: true },
  { to: '/items', label: 'Items', icon: Package },
  { to: '/movements', label: 'Movements', icon: ArrowLeftRight },
  { to: '/alerts', label: 'Alerts', icon: AlertTriangle },
  { to: '/opname', label: 'Stock Opname', icon: ClipboardCheck },
  { to: '/labels', label: 'Label Printing', icon: Barcode },
];
