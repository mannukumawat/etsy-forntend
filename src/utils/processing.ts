import type { Product } from '@/types';

export interface ProcessingDays {
  min: number;
  max: number;
}

/** A product's processing time in days, or undefined when the API did not send one. */
export function processingOf(product: Pick<Product, 'processing'> | undefined | null): ProcessingDays | undefined {
  return product?.processing ? { min: product.processing.minDays, max: product.processing.maxDays } : undefined;
}

/**
 * The processing time that applies to a whole order: the longest of its products (an order ships when its
 * slowest item is ready). Undefined when no product has one, so callers keep the default handling days.
 */
export function longestProcessing(products: Array<Pick<Product, 'processing'> | undefined | null>): ProcessingDays | undefined {
  let result: ProcessingDays | undefined;
  for (const product of products) {
    const p = processingOf(product);
    if (!p) continue;
    result = result ? { min: Math.max(result.min, p.min), max: Math.max(result.max, p.max) } : p;
  }
  return result;
}
