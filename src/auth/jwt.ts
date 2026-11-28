import type { AuthUser, UserRole } from '../api/types';

const VALID_ROLES = new Set<UserRole>(['ADMIN', 'STAFF', 'VIEWER']);

function decodeBase64Url(segment: string): string {
  const normalized = segment.replace(/-/g, '+').replace(/_/g, '/');
  const padding = normalized.length % 4 === 0 ? '' : '='.repeat(4 - (normalized.length % 4));
  const binary = atob(`${normalized}${padding}`);
  const bytes = Uint8Array.from(binary, (char) => char.charCodeAt(0));
  return new TextDecoder().decode(bytes);
}

function normalizeRole(rawRole: unknown): UserRole | null {
  if (typeof rawRole !== 'string') return null;
  const cleaned = rawRole.startsWith('ROLE_') ? rawRole.slice(5) : rawRole;
  return VALID_ROLES.has(cleaned as UserRole) ? (cleaned as UserRole) : null;
}

export function parseAccessToken(token: string): AuthUser | null {
  const parts = token.split('.');
  if (parts.length !== 3) return null;

  const payloadSegment = parts[1];
  if (!payloadSegment) return null;

  try {
    const decoded = decodeBase64Url(payloadSegment);
    const payload: unknown = JSON.parse(decoded);
    if (typeof payload !== 'object' || payload === null) return null;

    const record = payload as Record<string, unknown>;
    const username = record.sub;
    const role = normalizeRole(record.role);
    const exp = record.exp;

    if (typeof username !== 'string' || username.trim().length === 0) return null;
    if (!role) return null;
    if (typeof exp !== 'number' || !Number.isFinite(exp)) return null;

    return {
      username,
      role,
      exp,
    };
  } catch {
    return null;
  }
}

export function isTokenExpired(user: AuthUser, nowMs: number = Date.now()): boolean {
  return user.exp * 1000 <= nowMs;
}
