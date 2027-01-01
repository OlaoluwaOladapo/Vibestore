import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { Platform } from 'react-native';
import { ApiError } from '@vibestore/api-client';
import type { LoginInput, RegisterInput, UserDTO } from '@vibestore/shared';
import { api, onSessionExpired } from './api';
import { tokenStore } from './tokens';

interface SessionValue {
  user: UserDTO | null;
  loading: boolean;
  signIn: (input: LoginInput) => Promise<UserDTO>;
  register: (input: RegisterInput) => Promise<UserDTO>;
  signOut: () => Promise<void>;
  refreshUser: () => Promise<void>;
}

const SessionContext = createContext<SessionValue | null>(null);

async function persistIssuedSession(session: { accessToken?: string; refreshToken?: string; user: UserDTO }) {
  if (session.accessToken && session.refreshToken) {
    await tokenStore.set(session.accessToken, session.refreshToken);
  }
}

export function SessionProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<UserDTO | null>(null);
  const [loading, setLoading] = useState(true);

  const refreshUser = useCallback(async () => {
    try {
      const next = await api.auth.me();
      setUser(next);
    } catch (error) {
      if (error instanceof ApiError && error.status === 401) {
        await tokenStore.clear();
        setUser(null);
      }
    }
  }, []);

  useEffect(() => {
    let active = true;
    const unsubscribe = onSessionExpired(() => {
      if (active) setUser(null);
    });

    (async () => {
      try {
        // On native we only call /auth/me when tokens are stored; on web the
        // session lives in cookies so always ask.
        if (Platform.OS === 'web' || (await tokenStore.hasSession())) {
          await refreshUser();
        }
      } finally {
        if (active) setLoading(false);
      }
    })();

    return () => {
      active = false;
      unsubscribe();
    };
  }, [refreshUser]);

  const signIn = useCallback(async (input: LoginInput) => {
    const session = await api.auth.login(input);
    await persistIssuedSession(session);
    setUser(session.user);
    return session.user;
  }, []);

  const register = useCallback(async (input: RegisterInput) => {
    const session = await api.auth.register(input);
    await persistIssuedSession(session);
    setUser(session.user);
    return session.user;
  }, []);

  const signOut = useCallback(async () => {
    const refreshToken = await tokenStore.getRefresh();
    try {
      await api.http.request('/auth/logout', { method: 'POST', body: refreshToken ? { refreshToken } : {} });
    } catch {
      // Best-effort: local tokens are cleared regardless.
    } finally {
      await tokenStore.clear();
      setUser(null);
    }
  }, []);

  const value = useMemo<SessionValue>(
    () => ({ user, loading, signIn, register, signOut, refreshUser }),
    [user, loading, signIn, register, signOut, refreshUser],
  );

  return <SessionContext.Provider value={value}>{children}</SessionContext.Provider>;
}

export function useSession(): SessionValue {
  const context = useContext(SessionContext);
  if (!context) throw new Error('useSession must be used inside SessionProvider');
  return context;
}
