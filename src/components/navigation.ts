import {
  AlertTriangle,
  ArrowLeftRight,
  Barcode,
  BookOpen,
  ClipboardCheck,
  Database,
  LayoutDashboard,
  Package,
  type LucideIcon,
} from 'lucide-react';
import { COPY } from '../copy/id';

export interface NavItem {
  to: string;
  label: string;
  icon: LucideIcon;
  end?: boolean;
  adminOnly?: boolean;
  pageTitle: string;
  pagePurpose: string;
  documentTitle: string;
}

export const NAV_ITEMS: NavItem[] = [
  {
    to: '/app',
    label: COPY.nav.home,
    icon: LayoutDashboard,
    end: true,
    pageTitle: COPY.pages.home.title,
    pagePurpose: COPY.pages.home.purpose,
    documentTitle: 'Home · Takaar',
  },
  {
    to: '/app/items',
    label: COPY.nav.items,
    icon: Package,
    pageTitle: COPY.pages.items.title,
    pagePurpose: COPY.pages.items.purpose,
    documentTitle: 'Items · Takaar',
  },
  {
    to: '/app/alerts',
    label: COPY.nav.lowStock,
    icon: AlertTriangle,
    pageTitle: COPY.pages.lowStock.title,
    pagePurpose: COPY.pages.lowStock.purpose,
    documentTitle: 'Low Stock · Takaar',
  },
  {
    to: '/app/opname',
    label: COPY.nav.opname,
    icon: ClipboardCheck,
    pageTitle: COPY.pages.opname.title,
    pagePurpose: COPY.pages.opname.purpose,
    documentTitle: 'Physical Count · Takaar',
  },
  {
    to: '/app/labels',
    label: COPY.nav.labels,
    icon: Barcode,
    pageTitle: COPY.pages.labels.title,
    pagePurpose: COPY.pages.labels.purpose,
    documentTitle: 'Print Labels · Takaar',
  },
  {
    to: '/app/movements',
    label: COPY.nav.movements,
    icon: ArrowLeftRight,
    pageTitle: COPY.pages.movements.title,
    pagePurpose: COPY.pages.movements.purpose,
    documentTitle: 'Stock History · Takaar',
  },
  {
    to: '/app/master-data',
    label: 'Master Data',
    icon: Database,
    adminOnly: true,
    pageTitle: 'Master Data',
    pagePurpose: 'Manage SKU prefixes and measurement units for the warehouse catalog.',
    documentTitle: 'Master Data · Takaar',
  },
  {
    to: '/app/guide',
    label: COPY.nav.guide,
    icon: BookOpen,
    pageTitle: COPY.pages.guide.title,
    pagePurpose: COPY.pages.guide.purpose,
    documentTitle: 'Guide · Takaar',
  },
];
