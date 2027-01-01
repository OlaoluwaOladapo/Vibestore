'use client';

import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import type { CartDTO, UserDTO } from '@vibestore/shared';
import { ApiError } from '@vibestore/api-client';
import { browserApi } from '@/lib/api';

/* ------------------------------- session -------------------------------- */

interface SessionValue {
  user: UserDTO | null;
  loading: boolean;
  refresh: () => Promise<UserDTO | null>;
  setUser: (user: UserDTO | null) => void;
  signOut: () => Promise<void>;
}

const SessionContext = createContext<SessionValue | null>(null);

function SessionProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<UserDTO | null>(null);
  const [loading, setLoading] = useState(true);

  const refresh = useCallback(async () => {
    try {
      const me = await browserApi.auth.me();
      setUser(me);
      return me;
    } catch (error) {
      if (error instanceof ApiError && (error.status === 401 || error.status === 403)) {
        setUser(null);
        return null;
      }
      // Network/API outage: keep the last known session rather than signing out.
      return user;
    } finally {
      setLoading(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const signOut = useCallback(async () => {
    try {
      await browserApi.auth.logout();
    } finally {
      setUser(null);
    }
  }, []);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  const value = useMemo(() => ({ user, loading, refresh, setUser, signOut }), [user, loading, refresh, signOut]);
  return <SessionContext.Provider value={value}>{children}</SessionContext.Provider>;
}

export function useSession(): SessionValue {
  const value = useContext(SessionContext);
  if (!value) throw new Error('useSession must be used inside <Providers>');
  return value;
}

/* --------------------------------- cart --------------------------------- */

interface CartValue {
  cart: CartDTO | null;
  loading: boolean;
  error: string | null;
  itemCount: number;
  refresh: () => Promise<CartDTO | null>;
  addItem: (variantId: string, quantity?: number) => Promise<CartDTO>;
  updateItem: (itemId: string, quantity: number) => Promise<CartDTO>;
  removeItem: (itemId: string) => Promise<CartDTO>;
  clear: () => Promise<CartDTO>;
  applyCoupon: (code: string) => Promise<CartDTO>;
  removeCoupon: () => Promise<CartDTO>;
}

const CartContext = createContext<CartValue | null>(null);

function CartProvider({ children }: { children: ReactNode }) {
  const [cart, setCart] = useState<CartDTO | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const run = useCallback(async (task: () => Promise<CartDTO>): Promise<CartDTO> => {
    setError(null);
    try {
      const next = await task();
      setCart(next);
      return next;
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Could not update your bag.';
      setError(message);
      throw err;
    }
  }, []);

  const refresh = useCallback(async () => {
    setLoading(true);
    try {
      const next = await browserApi.cart.get();
      setCart(next);
      setError(null);
      return next;
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not load your bag.');
      return null;
    } finally {
      setLoading(false);
    }
  }, []);

  const addItem = useCallback((variantId: string, quantity = 1) => run(() => browserApi.cart.add(variantId, quantity)), [run]);
  const updateItem = useCallback((itemId: string, quantity: number) => run(() => browserApi.cart.update(itemId, quantity)), [run]);
  const removeItem = useCallback((itemId: string) => run(() => browserApi.cart.remove(itemId)), [run]);
  const clear = useCallback(() => run(() => browserApi.cart.clear()), [run]);
  const applyCoupon = useCallback((code: string) => run(() => browserApi.cart.applyCoupon(code)), [run]);
  const removeCoupon = useCallback(() => run(() => browserApi.cart.removeCoupon()), [run]);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  const value = useMemo(
    () => ({
      cart,
      loading,
      error,
      itemCount: cart?.itemCount ?? 0,
      refresh,
      addItem,
      updateItem,
      removeItem,
      clear,
      applyCoupon,
      removeCoupon,
    }),
    [cart, loading, error, refresh, addItem, updateItem, removeItem, clear, applyCoupon, removeCoupon],
  );

  return <CartContext.Provider value={value}>{children}</CartContext.Provider>;
}

export function useCart(): CartValue {
  const value = useContext(CartContext);
  if (!value) throw new Error('useCart must be used inside <Providers>');
  return value;
}

export function Providers({ children }: { children: ReactNode }) {
  return (
    <SessionProvider>
      <CartProvider>{children}</CartProvider>
    </SessionProvider>
  );
}
