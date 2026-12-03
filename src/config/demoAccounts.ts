import type { UserRole } from '../api/types';

export interface DemoAccount {
  role: UserRole;
  label: string;
  summary: string;
  username: string;
  password: string;
}

export function getDemoAccounts(): DemoAccount[] {
  return [
    {
      role: 'ADMIN',
      label: 'Admin',
      summary: 'Full access (items, master data, complete opname, alerts)',
      username: import.meta.env.VITE_DEMO_ADMIN_USER?.trim() || 'admin',
      password: import.meta.env.VITE_DEMO_ADMIN_PASS || 'admin-dev-password',
    },
    {
      role: 'STAFF',
      label: 'Staff',
      summary: 'Daily operations (stock in/out, physical count, print labels)',
      username: import.meta.env.VITE_DEMO_STAFF_USER?.trim() || 'staff',
      password: import.meta.env.VITE_DEMO_STAFF_PASS || 'staff-dev-password',
    },
    {
      role: 'VIEWER',
      label: 'Viewer',
      summary: 'Read-only (browse stock, history, export CSV)',
      username: import.meta.env.VITE_DEMO_VIEWER_USER?.trim() || 'viewer',
      password: import.meta.env.VITE_DEMO_VIEWER_PASS || 'viewer-dev-password',
    },
  ];
}

export function isDemoUsername(username: string): boolean {
  const lower = username.toLowerCase();
  return getDemoAccounts().some((account) => account.username.toLowerCase() === lower);
}
