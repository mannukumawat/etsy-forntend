import type { Minor, Product } from '@/types';

/** "HH:MM:SS" (hours may exceed 24: a 30-day sale shows 720:00:00), clamped at zero. */
export function formatCountdown(msLeft: number): string {
  const total = Math.max(0, Math.floor(msLeft / 1000));
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = total % 60;
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${pad(h)}:${pad(m)}:${pad(s)}`;
}

/** Whole-number % off between a list and a sale price; undefined when there is no discount. */
export function percentOffOf(price: Minor, salePrice: Minor | undefined): number | undefined {
  if (salePrice === undefined || price <= 0 || salePrice >= price) return undefined;
  return Math.round(((price - salePrice) / price) * 100);
}

/** Milliseconds until the sale ends (0 when over or when the product has no automatic sale). */
export function saleMsLeft(product: Pick<Product, 'saleEndsAt'>, now: number = Date.now()): number {
  if (!product.saleEndsAt) return 0;
  const end = Date.parse(product.saleEndsAt);
  return Number.isNaN(end) ? 0 : Math.max(0, end - now);
}

/**
 * Units left to show as "Only N left": the server's `stockLeft` (owner's threshold) wins; otherwise the
 * client's own low-stock rule. Stock is one pool per product, so it is the same number for every variant.
 */
export function onlyLeftCount(product: Pick<Product, 'stockLeft'>, poolStock: number, clientThreshold: number): number | null {
  if (product.stockLeft !== undefined) return product.stockLeft;
  return poolStock > 0 && poolStock <= clientThreshold ? poolStock : null;
}
