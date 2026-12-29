import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import type { CartItem, Product } from '../types/database';

const STORAGE_KEY = 'depoklaris_cart_v2';

interface CartContextValue {
  items: CartItem[];
  totalItems: number;
  subtotal: number;
  addItem: (product: Product, qty?: number) => void;
  updateQty: (productId: string, qty: number) => void;
  removeItem: (productId: string) => void;
  clearCart: () => void;
}

const CartContext = createContext<CartContextValue | null>(null);

function loadStoredCart(): CartItem[] {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (entry): entry is CartItem =>
        entry &&
        typeof entry === 'object' &&
        entry.product &&
        typeof entry.product.id === 'string' &&
        typeof entry.product.nama === 'string' &&
        typeof entry.qty === 'number' &&
        entry.qty > 0
    );
  } catch {
    return [];
  }
}

export function CartProvider({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<CartItem[]>(() => loadStoredCart());

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(items));
    } catch {
      // Ignore storage quota errors
    }
  }, [items]);

  const addItem = useCallback((product: Product, qty = 1) => {
    if (qty <= 0) return;
    setItems((prev) => {
      const idx = prev.findIndex((item) => item.product.id === product.id);
      const maxStock = Math.max(1, Number(product.stok ?? 0));
      if (idx === -1) {
        return [...prev, { product, qty: Math.min(qty, maxStock) }];
      }
      const next = [...prev];
      next[idx] = {
        product,
        qty: Math.min(next[idx].qty + qty, maxStock),
      };
      return next;
    });
  }, []);

  const updateQty = useCallback((productId: string, qty: number) => {
    setItems((prev) => {
      if (qty <= 0) {
        return prev.filter((item) => item.product.id !== productId);
      }
      return prev.map((item) => {
        if (item.product.id !== productId) return item;
        const maxStock = Math.max(1, Number(item.product.stok ?? 0));
        return { ...item, qty: Math.min(qty, maxStock) };
      });
    });
  }, []);

  const removeItem = useCallback((productId: string) => {
    setItems((prev) => prev.filter((item) => item.product.id !== productId));
  }, []);

  const clearCart = useCallback(() => {
    setItems([]);
  }, []);

  const totalItems = useMemo(() => items.reduce((sum, i) => sum + i.qty, 0), [items]);
  const subtotal = useMemo(
    () => items.reduce((sum, i) => sum + Number(i.product.harga ?? 0) * i.qty, 0),
    [items]
  );

  return (
    <CartContext.Provider
      value={{ items, totalItems, subtotal, addItem, updateQty, removeItem, clearCart }}
    >
      {children}
    </CartContext.Provider>
  );
}

export function useCart(): CartContextValue {
  const ctx = useContext(CartContext);
  if (!ctx) throw new Error('useCart harus digunakan di dalam CartProvider');
  return ctx;
}
