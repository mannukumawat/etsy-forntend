import { getCountryZone, isShippingSupported as _isSupported, normalizeProfileId } from '@/data/countries';
import type { CurrencyCode, RateSnapshot, ShippingMethodId, ShippingQuote } from '@/types';
import { convertFromBase } from './money';

export function isShippingSupported(countryCode: string | undefined | null, profileId?: string | null): boolean {
  return _isSupported(countryCode, profileId);
}

/** Shipping quotes from /api/settings zones, converted to display currency. Null = unsupported.
 *  `profileId` = the product's delivery profile (null/undefined = the default profile). */
export function getShippingQuotes(countryCode: string | undefined | null, currency: CurrencyCode, snapshot: RateSnapshot, profileId?: string | null): ShippingQuote[] | null {
  const zone = getCountryZone(countryCode, profileId);
  if (!zone) return null;
  const methods = (['standard', 'express'] as const).filter((id) => zone[id].enabled);
  return methods.map((id) => ({
    id,
    amount: convertFromBase(zone[id].rate, currency, snapshot),
    minDays: zone[id].minDays,
    maxDays: zone[id].maxDays,
  }));
}

export function getShippingQuote(
  countryCode: string | undefined | null,
  method: ShippingMethodId,
  currency: CurrencyCode,
  snapshot: RateSnapshot,
  profileId?: string | null,
): ShippingQuote | null {
  return getShippingQuotes(countryCode, currency, snapshot, profileId)?.find((q) => q.id === method) ?? null;
}

/** The distinct delivery profiles in a cart. The default profile is ONE group whether a product has no profile or points at it. */
export function distinctProfiles(profileIds: Array<string | null | undefined>): Array<string | null> {
  return [...new Set(profileIds.map(normalizeProfileId))];
}

/**
 * Cart shipping (same rule as the server): lines are grouped by delivery profile, each group is quoted on its
 * own and the shopper pays the SUM. A method is offered only if EVERY group offers it; its delivery window is
 * the slowest group's. Any group that cannot ship to the country makes the cart unsupported (null). One group
 * gives exactly the single-profile quote. The server's /checkout/totals remains the source of truth.
 */
export function getCartShippingQuotes(
  countryCode: string | undefined | null,
  currency: CurrencyCode,
  snapshot: RateSnapshot,
  profileIds: Array<string | null | undefined>,
): ShippingQuote[] | null {
  const groups = distinctProfiles(profileIds.length ? profileIds : [null]);
  const perGroup = groups.map((id) => getShippingQuotes(countryCode, currency, snapshot, id));
  if (perGroup.some((quotes) => !quotes || quotes.length === 0)) return perGroup.some((q) => q === null) ? null : [];
  const [first, ...rest] = perGroup as ShippingQuote[][];
  const merged: ShippingQuote[] = [];
  for (const base of first) {
    const matches = rest.map((quotes) => quotes.find((q) => q.id === base.id));
    if (matches.some((m) => !m)) continue;
    const all = [base, ...(matches as ShippingQuote[])];
    merged.push({
      id: base.id,
      amount: all.reduce((sum, q) => sum + q.amount, 0),
      minDays: Math.max(...all.map((q) => q.minDays)),
      maxDays: Math.max(...all.map((q) => q.maxDays)),
    });
  }
  return merged;
}

export function getCartShippingQuote(
  countryCode: string | undefined | null,
  method: ShippingMethodId,
  currency: CurrencyCode,
  snapshot: RateSnapshot,
  profileIds: Array<string | null | undefined>,
): ShippingQuote | null {
  return getCartShippingQuotes(countryCode, currency, snapshot, profileIds)?.find((q) => q.id === method) ?? null;
}
