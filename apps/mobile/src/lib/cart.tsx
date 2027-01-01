import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import type { CartDTO } from '@vibestore/shared';
import { api, errorMessage } from './api';
import { useSession } from './session';

interface CartValue {
  cart: CartDTO | null;
  loading: boolean;
  busy: boolean;
  error: string | null;
  itemCount: number;
  refresh: () => Promise<void>;
  add: (variantId: string, quantity?: number) => Promise<CartDTO>;
  updateQuantity: (itemId: string, quantity: number) => Promise<void>;
  remove: (itemId: string) => Promise<void>;
  applyCoupon: (code: string) => Promise<void>;
  removeCoupon: () => Promise<void>;
  clearError: () => void;
}

const CartContext = createContext<CartValue | null>(null);

export function CartProvider({ children }: { children: ReactNode }) {
  const { user, loading: sessionLoading } = useSession();
  const [cart, setCart] = useState<CartDTO | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const requestId = useRef(0);
  const userId = user?.id ?? null;

  const refresh = useCallback(async () => {
    const current = ++requestId.current;
    try {
      const next = await api.cart.get();
      if (current === requestId.current) {
        setCart(next);
        setError(null);
      }
    } catch (err) {
      if (current === requestId.current) setError(errorMessage(err, 'Could not load your bag.'));
    } finally {
      if (current === requestId.current) setLoading(false);
    }
  }, []);

  // Reload whenever the signed-in identity changes (sign-in merges the guest bag).
  useEffect(() => {
    if (sessionLoading) return;
    setLoading(true);
    refresh();
  }, [userId, sessionLoading, refresh]);

  const add = useCallback(async (variantId: string, quantity = 1) => {
    setBusy(true);
    setError(null);
    try {
      const next = await api.cart.add(variantId, quantity);
      setCart(next);
      return next;
    } catch (err) {
      setError(errorMessage(err, 'Could not add this item to your bag.'));
      throw err;
    } finally {
      setBusy(false);
    }
  }, []);

  const updateQuantity = useCallback(async (itemId: string, quantity: number) => {
    setBusy(true);
    setError(null);
    try {
      const next = quantity <= 0 ? await api.cart.remove(itemId) : await api.cart.update(itemId, quantity);
      setCart(next);
    } catch (err) {
      setError(errorMessage(err, 'Could not update your bag.'));
    } finally {
      setBusy(false);
    }
  }, []);

  const remove = useCallback(async (itemId: string) => {
    setBusy(true);
    setError(null);
    try {
      setCart(await api.cart.remove(itemId));
    } catch (err) {
      setError(errorMessage(err, 'Could not remove this item.'));
    } finally {
      setBusy(false);
    }
  }, []);

  const applyCoupon = useCallback(async (code: string) => {
    setBusy(true);
    setError(null);
    try {
      setCart(await api.cart.applyCoupon(code.trim()));
    } catch (err) {
      setError(errorMessage(err, 'That code could not be applied.'));
      throw err;
    } finally {
      setBusy(false);
    }
  }, []);

  const removeCoupon = useCallback(async () => {
    setBusy(true);
    setError(null);
    try {
      setCart(await api.cart.removeCoupon());
    } catch (err) {
      setError(errorMessage(err, 'Could not remove the code.'));
    } finally {
      setBusy(false);
    }
  }, []);

  const value = useMemo<CartValue>(
    () => ({
      cart,
      loading,
      busy,
      error,
      itemCount: cart?.itemCount ?? 0,
      refresh,
      add,
      updateQuantity,
      remove,
      applyCoupon,
      removeCoupon,
      clearError: () => setError(null),
    }),
    [cart, loading, busy, error, refresh, add, updateQuantity, remove, applyCoupon, removeCoupon],
  );

  return <CartContext.Provider value={value}>{children}</CartContext.Provider>;
}

export function useCart(): CartValue {
  const context = useContext(CartContext);
  if (!context) throw new Error('useCart must be used inside CartProvider');
  return context;
}
