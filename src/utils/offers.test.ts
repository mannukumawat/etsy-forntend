import { describe, expect, it } from 'vitest';
import type { MyOffer } from '@/api/offers';
import type { ResolvedLine } from './cart';
import { applyOffersToLines, checkOfferAmount, hoursLeft, minOfferFor, openOfferFor, usableOffers } from './offers';

const NOW = new Date('2026-12-07T10:00:00Z').getTime();
const future = new Date(NOW + 5 * 3600_000).toISOString();
const past = new Date(NOW - 1000).toISOString();

const offer = (over: Partial<MyOffer> = {}): MyOffer => ({
  id: 'o1', status: 'accepted', productId: 'p1', productSlug: 'mug', productName: 'Mug', imageUrl: '', variantId: 'v1', variantLabel: '',
  quantity: 2, amount: 800, counterAmount: null, agreedAmount: 800, message: '', currentPrice: 1000, expiresAt: future, createdAt: past, ...over,
});

const line = (over: Partial<ResolvedLine> = {}, qty = 1): ResolvedLine => ({
  line: { productId: 'p1', variantId: 'v1', quantity: qty, addedAt: '' }, status: 'ok', maxQuantity: 5, unitBase: 1000, ...over,
}) as ResolvedLine;

describe('checkOfferAmount', () => {
  it('mirrors the server: between 50% (rounded up) and just below the price', () => {
    expect(minOfferFor(999)).toBe(500);
    expect(checkOfferAmount(500, 1000)).toBeNull();
    expect(checkOfferAmount(999, 1000)).toBeNull();
    expect(checkOfferAmount(499, 1000)).toBe('tooLow');
    expect(checkOfferAmount(1000, 1000)).toBe('notBelowPrice');
    expect(checkOfferAmount(0, 1000)).toBe('invalid');
    expect(checkOfferAmount(10.5, 1000)).toBe('invalid');
  });
});

describe('usableOffers / openOfferFor', () => {
  it('usable = accepted, with an agreed amount, not expired', () => {
    expect(usableOffers([offer()], NOW)).toHaveLength(1);
    expect(usableOffers([offer({ expiresAt: past })], NOW)).toHaveLength(0);
    expect(usableOffers([offer({ status: 'pending' }), offer({ status: 'used' }), offer({ agreedAmount: null })], NOW)).toHaveLength(0);
    expect(usableOffers(undefined, NOW)).toEqual([]);
  });
  it('an open offer blocks a new one on that product only while live', () => {
    expect(openOfferFor([offer({ status: 'pending' })], 'p1', NOW)).not.toBeNull();
    expect(openOfferFor([offer({ status: 'countered' })], 'p1', NOW)).not.toBeNull();
    expect(openOfferFor([offer({ status: 'declined' })], 'p1', NOW)).toBeNull();
    expect(openOfferFor([offer({ expiresAt: past })], 'p1', NOW)).toBeNull();
    expect(openOfferFor([offer()], 'p2', NOW)).toBeNull();
  });
});

describe('applyOffersToLines (cart mirrors checkout)', () => {
  it('replaces the unit price with the agreed amount and tags the line', () => {
    const [r] = applyOffersToLines([line({}, 2)], [offer()], NOW);
    expect(r.unitBase).toBe(800);
    expect(r.offer).toEqual({ id: 'o1', amount: 800, quantity: 2 });
    expect(r.status).toBe('ok');
  });
  it('more units than the offer covers becomes an insufficient issue capped to the offer quantity', () => {
    const [r] = applyOffersToLines([line({}, 3)], [offer()], NOW);
    expect(r.status).toBe('issue');
    expect(r.issue).toBe('insufficient');
    expect(r.maxQuantity).toBe(2);
  });
  it('leaves other variants, expired offers and offers not below the live price alone', () => {
    const other = line({ line: { productId: 'p1', variantId: 'v2', quantity: 1, addedAt: '' } });
    expect(applyOffersToLines([other], [offer()], NOW)[0].unitBase).toBe(1000);
    expect(applyOffersToLines([line()], [offer({ expiresAt: past })], NOW)[0].offer).toBeUndefined();
    expect(applyOffersToLines([line({ unitBase: 700 })], [offer()], NOW)[0].unitBase).toBe(700);
  });
  it('the offer quantity caps the TOTAL across lines of the same variant (e.g. two personalised lines)', () => {
    const personalised = (answer: string): ResolvedLine => ({ ...line({}, 1), line: { productId: 'p1', variantId: 'v1', quantity: 1, addedAt: '', personalisation: { f1: answer } } });
    // offer covers 1 unit; two lines of 1 unit each = 2 units -> both lines are issues, capped at 0 extra units
    const over = applyOffersToLines([personalised('A'), personalised('B')], [offer({ quantity: 1 })], NOW);
    expect(over.map((r) => r.status)).toEqual(['issue', 'issue']);
    expect(over.map((r) => r.issue)).toEqual(['insufficient', 'insufficient']);
    expect(over.map((r) => r.maxQuantity)).toEqual([0, 0]);
    // offer covers 2 units: the same two lines fit, both at the offer price, each may hold up to 1 unit
    const fits = applyOffersToLines([personalised('A'), personalised('B')], [offer({ quantity: 2 })], NOW);
    expect(fits.map((r) => r.status)).toEqual(['ok', 'ok']);
    expect(fits.map((r) => r.unitBase)).toEqual([800, 800]);
    expect(fits.map((r) => r.maxQuantity)).toEqual([1, 1]);
  });
  it('an offer for any variant (variantId null) applies to every variant of the product', () => {
    expect(applyOffersToLines([line()], [offer({ variantId: null })], NOW)[0].unitBase).toBe(800);
  });
});

describe('hoursLeft', () => {
  it('rounds up and never goes negative', () => {
    expect(hoursLeft(future, NOW)).toBe(5);
    expect(hoursLeft(past, NOW)).toBe(0);
  });
});
