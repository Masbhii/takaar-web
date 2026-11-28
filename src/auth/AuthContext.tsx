import { useQueryClient } from '@tanstack/react-query';
import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { configureApiAuth } from '../api/client';
import { loginRequest } from '../api/endpoints/auth';
import type { AuthUser, LoginRequest, UserRole } from '../api/types';
import { AuthContext, TOKEN_STORAGE_KEY, type AuthContextValue } from './authContextStore';
import { isTokenExpired, parseAccessToken } from './jwt';

interface StoredSession {
  token: string;
  user: AuthUser;
}

function readStoredSession(): StoredSession | null {
  try {
    const rawToken = sessionStorage.getItem(TOKEN_STORAGE_KEY);
    if (!rawToken) return null;

    const user = parseAccessToken(rawToken);
    if (!user || isTokenExpired(user)) {
      sessionStorage.removeItem(TOKEN_STORAGE_KEY);
      return null;
    }
    return { token: rawToken, user };
  } catch {
    return null;
  }
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const queryClient = useQueryClient();
  const [session, setSession] = useState<StoredSession | null>(() => readStoredSession());
  const tokenRef = useRef<string | null>(session?.token ?? null);

  useEffect(() => {
    tokenRef.current = session?.token ?? null;
  }, [session]);

  const logout = useCallback(() => {
    try {
      sessionStorage.removeItem(TOKEN_STORAGE_KEY);
    } catch {
      // Ignore storage errors in restricted environments
    }
    tokenRef.current = null;
    setSession(null);
    queryClient.clear();
  }, [queryClient]);

  useEffect(() => {
    configureApiAuth({
      getToken: () => tokenRef.current,
      onUnauthorized: logout,
    });
  }, [logout]);

  useEffect(() => {
    if (!session) return;

    const remainingMs = session.user.exp * 1000 - Date.now();
    if (remainingMs <= 0) {
      logout();
      return;
    }

    const timerId = window.setTimeout(logout, remainingMs);
    return () => {
      window.clearTimeout(timerId);
    };
  }, [session, logout]);

  const login = useCallback(async (credentials: LoginRequest): Promise<AuthUser> => {
    const response = await loginRequest(credentials);
    const parsedUser = parseAccessToken(response.accessToken);
    if (!parsedUser || isTokenExpired(parsedUser)) {
      throw new Error('Received an invalid or expired access token.');
    }

    try {
      sessionStorage.setItem(TOKEN_STORAGE_KEY, response.accessToken);
    } catch {
      // Proceed with in-memory session if storage is unavailable
    }

    tokenRef.current = response.accessToken;
    setSession({ token: response.accessToken, user: parsedUser });
    return parsedUser;
  }, []);

  const hasRole = useCallback(
    (...roles: UserRole[]): boolean => {
      if (!session) return false;
      return roles.includes(session.user.role);
    },
    [session],
  );

  const value = useMemo<AuthContextValue>(
    () => ({
      token: session?.token ?? null,
      user: session?.user ?? null,
      isAuthenticated: session !== null && !isTokenExpired(session.user),
      login,
      logout,
      hasRole,
    }),
    [session, login, logout, hasRole],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
