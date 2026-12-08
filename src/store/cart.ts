import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';
import { getMaxQtyPerLine } from '@/config/store';
import type { CartLine } from '@/types';
import { cartLineKey, compactPersonalisation } from '@/utils/personalisation';
import { normalizeCoupon } from '@/utils/pricing';

// Cart contents (ids + quantities only) persisted in localStorage.
// Prices are always derived from the catalogue, never stored, so they can't go stale or be tampered with.

interface CartState {
  lines: CartLine[];
  couponCode: string | null;
  /**
   * Adds up to `maxQuantity` total for the line. Returns how many were actually added.
   * A line is identified by product + variant + personalisation: the same variant with different answers is a separate line.
   */
  addItem: (productId: string, variantId: string, quantity: number, maxQuantity: number, personalisation?: Record<string, string>) => number;
  setQuantity: (productId: string, variantId: string, quantity: number, personalisation?: Record<string, string>) => void;
  removeItem: (productId: string, variantId: string, personalisation?: Record<string, string>) => void;
  restoreLine: (line: CartLine, index: number) => void;
  applyCoupon: (code: string) => void;
  removeCoupon: () => void;
  clear: () => void;
}

const same = (l: CartLine, productId: string, variantId: string, personalisation?: Record<string, string>) =>
  cartLineKey(l) === cartLineKey({ productId, variantId, personalisation });

export const useCart = create<CartState>()(
  persist(
    (set, get) => ({
      lines: [],
      couponCode: null,

      addItem: (productId, variantId, quantity, maxQuantity, personalisation) => {
        const answers = compactPersonalisation(personalisation);
        const existing = get().lines.find((l) => same(l, productId, variantId, answers));
        const current = existing?.quantity ?? 0;
        const limit = Math.min(maxQuantity, getMaxQtyPerLine());
        const next = Math.min(limit, current + Math.max(0, Math.floor(quantity)));
        const added = next - current;
        if (added <= 0) return 0;
        set((s) => ({
          lines: existing
            ? s.lines.map((l) => (same(l, productId, variantId, answers) ? { ...l, quantity: next } : l))
            : [...s.lines, { productId, variantId, quantity: next, addedAt: new Date().toISOString(), ...(answers ? { personalisation: answers } : {}) }],
        }));
        return added;
      },

      setQuantity: (productId, variantId, quantity, personalisation) =>
        set((s) => ({
          lines:
            quantity <= 0
              ? s.lines.filter((l) => !same(l, productId, variantId, personalisation))
              : s.lines.map((l) => (same(l, productId, variantId, personalisation) ? { ...l, quantity: Math.min(Math.floor(quantity), getMaxQtyPerLine()) } : l)),
        })),

      removeItem: (productId, variantId, personalisation) => set((s) => ({ lines: s.lines.filter((l) => !same(l, productId, variantId, personalisation)) })),

      restoreLine: (line, index) =>
        set((s) => {
          if (s.lines.some((l) => same(l, line.productId, line.variantId, line.personalisation))) return s;
          const lines = [...s.lines];
          lines.splice(Math.min(index, lines.length), 0, line);
          return { lines };
        }),

      applyCoupon: (code) => set({ couponCode: normalizeCoupon(code) }),
      removeCoupon: () => set({ couponCode: null }),
      clear: () => set({ lines: [], couponCode: null }),
    }),
    {
      name: 'ys-cart',
      // Same storage version on purpose: `personalisation` is optional on a line, so stored v1 carts stay valid
      // (a version bump without a `migrate` function would make zustand drop the whole stored cart). `merge` below is tolerant.
      version: 1,
      storage: createJSONStorage(() => localStorage),
      partialize: ({ lines, couponCode }) => ({ lines, couponCode }),
      // Defensive: ignore malformed data from older versions or manual edits.
      merge: (persisted, current) => {
        const p = (persisted ?? {}) as Partial<CartState>;
        const lines = Array.isArray(p.lines)
          ? p.lines
              .filter(
                (l): l is CartLine =>
                  !!l && typeof l.productId === 'string' && typeof l.variantId === 'string' && Number.isInteger(l.quantity) && l.quantity > 0,
              )
              // Tolerant: a malformed/old `personalisation` is dropped rather than breaking the cart.
              .map((l) => {
                const answers = l.personalisation && typeof l.personalisation === 'object' && !Array.isArray(l.personalisation)
                  ? compactPersonalisation(Object.fromEntries(Object.entries(l.personalisation).filter(([, v]) => typeof v === 'string')) as Record<string, string>)
                  : undefined;
                const { personalisation: _drop, ...rest } = l;
                return answers ? { ...rest, personalisation: answers } : rest;
              })
          : [];
        return { ...current, lines, couponCode: typeof p.couponCode === 'string' ? p.couponCode : null };
      },
    },
  ),
);

export const selectCartCount = (s: CartState) => s.lines.reduce((sum, l) => sum + l.quantity, 0);
