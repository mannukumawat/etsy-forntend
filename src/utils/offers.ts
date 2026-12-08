import type { MyOffer } from '@/api/offers';
import type { Minor } from '@/types';
import type { ResolvedLine } from './cart';

// Buyer-side offer helpers. The server is the authority (offers/offer.rules.ts); these mirror its numbers
// so the form can give instant feedback and the cart can show the agreed price.

/** An offer must be at least this share of the current price. */
export const MIN_OFFER_RATIO = 0.5;
export const MAX_OFFER_MESSAGE = 300;
export const MAX_OFFER_QUANTITY = 10;

export const minOfferFor = (currentPrice: Minor): Minor => Math.ceil(currentPrice * MIN_OFFER_RATIO);

export type OfferInputError = 'invalid' | 'notBelowPrice' | 'tooLow' | null;

/** `amount` and `currentPrice` are both USD minor units (base currency). */
export function checkOfferAmount(amount: Minor, currentPrice: Minor): OfferInputError {
  if (!Number.isInteger(amount) || amount <= 0) return 'invalid';
  if (amount >= currentPrice) return 'notBelowPrice';
  if (amount < minOfferFor(currentPrice)) return 'tooLow';
  return null;
}

/** Offers that currently give a private price: accepted and not past their expiry. */
export function usableOffers(offers: MyOffer[] | undefined, now: number = Date.now()): MyOffer[] {
  return (offers ?? []).filter((o) => o.status === 'accepted' && o.agreedAmount !== null && new Date(o.expiresAt).getTime() > now);
}

/** Open offers (waiting for the owner, or a counter waiting for the buyer) that block a new offer on the product. */
export function openOfferFor(offers: MyOffer[] | undefined, productId: string, now: number = Date.now()): MyOffer | null {
  return (offers ?? []).find((o) => o.productId === productId && (o.status === 'pending' || o.status === 'countered' || o.status === 'accepted') && new Date(o.expiresAt).getTime() > now) ?? null;
}

/**
 * Applies accepted offers to resolved cart lines, mirroring checkout: the agreed price replaces the unit price when
 * it is lower, and a line holding MORE units than the offer covers becomes an 'insufficient' issue (the server rejects
 * it too) so the buyer reduces the quantity first.
 */
export function applyOffersToLines(resolved: ResolvedLine[], offers: MyOffer[] | undefined, now: number = Date.now()): ResolvedLine[] {
  const usable = usableOffers(offers, now);
  if (!usable.length) return resolved;

  // Pass 1: which lines get an offer price (same conditions as checkout), and how many units each offer covers in total.
  const matched = resolved.map((r) => {
    if (r.unitBase === undefined || r.status === 'loading' || r.issue === 'unavailable' || r.issue === 'out_of_stock') return null;
    const offer = usable.find((o) => o.productId === r.line.productId && (o.variantId === null || o.variantId === r.line.variantId));
    return offer && offer.agreedAmount !== null && offer.agreedAmount < r.unitBase ? offer : null;
  });
  const unitsByOffer = new Map<string, number>();
  resolved.forEach((r, i) => {
    const offer = matched[i];
    if (offer) unitsByOffer.set(offer.id, (unitsByOffer.get(offer.id) ?? 0) + r.line.quantity);
  });

  // Pass 2: the offer's quantity caps the TOTAL across all lines of the product/variant (two personalised lines share one cap).
  // Over the cap every one of those lines is an 'insufficient' issue (checkout answers 400), so the buyer reduces first.
  return resolved.map((r, i) => {
    const offer = matched[i];
    if (!offer || offer.agreedAmount === null) return r;
    const total = unitsByOffer.get(offer.id) ?? r.line.quantity;
    const others = total - r.line.quantity;
    const maxQuantity = Math.max(0, Math.min(r.maxQuantity, offer.quantity - others));
    const withOffer: ResolvedLine = { ...r, unitBase: offer.agreedAmount, offer: { id: offer.id, amount: offer.agreedAmount, quantity: offer.quantity }, maxQuantity };
    return total > offer.quantity ? { ...withOffer, status: 'issue', issue: 'insufficient' } : withOffer;
  });
}

/** Hours (rounded up) left until `expiresAt`, 0 when past. */
export function hoursLeft(expiresAt: string, now: number = Date.now()): number {
  return Math.max(0, Math.ceil((new Date(expiresAt).getTime() - now) / 3_600_000));
}
