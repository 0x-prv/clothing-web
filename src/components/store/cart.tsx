"use client";

import { createContext, useCallback, useContext, useMemo, useSyncExternalStore } from "react";

export type CartItem = {
  variantId: string;
  productId: string;
  slug: string;
  name: string;
  image: string | null;
  size: string;
  color: string;
  price: number;
  quantity: number;
  maxStock: number;
};

const KEY = "cart:v1";
const listeners = new Set<() => void>();
let cache: CartItem[] | null = null;
const EMPTY: CartItem[] = [];

function read(): CartItem[] {
  if (cache) return cache;
  try {
    const raw = window.localStorage.getItem(KEY);
    cache = raw ? (JSON.parse(raw) as CartItem[]) : [];
  } catch {
    cache = [];
  }
  return cache;
}

function write(items: CartItem[]) {
  cache = items;
  try {
    window.localStorage.setItem(KEY, JSON.stringify(items));
  } catch {
    // storage unavailable (private mode) — cart still works for this tab
  }
  listeners.forEach((l) => l());
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  const onStorage = (e: StorageEvent) => {
    if (e.key === KEY) {
      cache = null;
      listener();
    }
  };
  window.addEventListener("storage", onStorage);
  return () => {
    listeners.delete(listener);
    window.removeEventListener("storage", onStorage);
  };
}

type CartContextValue = {
  items: CartItem[];
  count: number;
  subtotal: number;
  ready: boolean;
  add: (item: CartItem) => void;
  setQuantity: (variantId: string, quantity: number) => void;
  remove: (variantId: string) => void;
  clear: () => void;
};

const CartContext = createContext<CartContextValue | null>(null);

export function CartProvider({ children }: { children: React.ReactNode }) {
  const items = useSyncExternalStore(subscribe, read, () => EMPTY);

  const add = useCallback((item: CartItem) => {
    const current = read();
    const existing = current.find((i) => i.variantId === item.variantId);
    if (existing) {
      write(
        current.map((i) =>
          i.variantId === item.variantId
            ? { ...i, ...item, quantity: Math.min(i.quantity + item.quantity, item.maxStock) }
            : i,
        ),
      );
    } else {
      write([...current, { ...item, quantity: Math.min(item.quantity, item.maxStock) }]);
    }
  }, []);

  const setQuantity = useCallback((variantId: string, quantity: number) => {
    write(
      read()
        .map((i) =>
          i.variantId === variantId
            ? { ...i, quantity: Math.max(1, Math.min(quantity, i.maxStock || 99)) }
            : i,
        ),
    );
  }, []);

  const remove = useCallback((variantId: string) => {
    write(read().filter((i) => i.variantId !== variantId));
  }, []);

  const clear = useCallback(() => write([]), []);

  const value = useMemo<CartContextValue>(
    () => ({
      items,
      ready: true,
      count: items.reduce((n, i) => n + i.quantity, 0),
      subtotal: items.reduce((n, i) => n + i.price * i.quantity, 0),
      add,
      setQuantity,
      remove,
      clear,
    }),
    [items, add, setQuantity, remove, clear],
  );

  return <CartContext.Provider value={value}>{children}</CartContext.Provider>;
}

const noopSubscribe = () => () => {};

/**
 * Each consumer checks hydration itself: parts of the page stream in later
 * (Suspense), and they must first render exactly what the server sent
 * (an empty bag) before showing what's in localStorage.
 */
export function useCart(): CartContextValue {
  const ctx = useContext(CartContext);
  if (!ctx) throw new Error("useCart must be used inside <CartProvider>");
  const hydrated = useSyncExternalStore(noopSubscribe, () => true, () => false);
  if (hydrated) return ctx;
  return { ...ctx, items: EMPTY, count: 0, subtotal: 0, ready: false };
}
