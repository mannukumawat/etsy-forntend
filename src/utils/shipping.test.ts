import { beforeEach, describe, expect, it } from 'vitest';
import { syncShippingFromSettings } from '@/data/countries';
import type { PublicShippingZone } from '@/api/types';
import type { RateSnapshot } from '@/types';
import { distinctProfiles, getCartShippingQuote, getCartShippingQuotes, getShippingQuotes } from './shipping';

const snapshot = { base: 'USD', rates: { USD: 1 } as RateSnapshot['rates'], asOf: '2026-12-08', illustrative: false } satisfies RateSnapshot;

const zone = (id: string, rate: number, countries: string[], over: Partial<PublicShippingZone['standard']> = {}, express = false): PublicShippingZone => ({
  id, name: id, countries,
  standard: { enabled: true, rate, minDays: 3, maxDays: 6, ...over },
  express: { enabled: express, rate: rate * 3, minDays: 1, maxDays: 3 },
});

beforeEach(() => {
  syncShippingFromSettings({
    zones: [zone('def-world', 500, ['US', 'IN'], {}, true)],
    profiles: [
      { id: 'def', isDefault: true, zones: [zone('def-world', 500, ['US', 'IN'], {}, true)] },
      { id: 'heavy', isDefault: false, zones: [zone('heavy-us', 900, ['US'], { minDays: 5, maxDays: 9 })] },
    ],
  });
});

describe('profile-aware shipping quotes', () => {
  it('products without a profile (or the default id) use the default zones', () => {
    expect(getShippingQuotes('IN', 'USD', snapshot)?.map((q) => q.id)).toEqual(['standard', 'express']);
    expect(getShippingQuotes('IN', 'USD', snapshot, 'def')?.[0].amount).toBe(500);
    expect(getShippingQuotes('IN', 'USD', snapshot, null)?.[0].amount).toBe(500);
  });
  it('a product with its own profile uses that profile’s zones (country coverage differs)', () => {
    expect(getShippingQuotes('US', 'USD', snapshot, 'heavy')?.[0].amount).toBe(900);
    expect(getShippingQuotes('IN', 'USD', snapshot, 'heavy')).toBeNull(); // heavy does not ship to IN
  });
});

describe('cart shipping (groups by profile, summed)', () => {
  it('groups lines: same profile once, different profiles summed, slowest window', () => {
    // no profile and the default profile's own id are the SAME group (the server groups by resolved id).
    expect(distinctProfiles([null, undefined, 'def', 'heavy', 'heavy'])).toEqual([null, 'heavy']);
    const q = getCartShippingQuote('US', 'standard', 'USD', snapshot, [null, 'heavy']);
    expect(q).toMatchObject({ amount: 1400, minDays: 5, maxDays: 9 });
  });
  it('a single-profile cart equals the plain quote', () => {
    expect(getCartShippingQuotes('US', 'USD', snapshot, [null, null])).toEqual(getShippingQuotes('US', 'USD', snapshot));
    expect(getCartShippingQuotes('US', 'USD', snapshot, [])).toEqual(getShippingQuotes('US', 'USD', snapshot));
  });
  it('offers only methods every group offers; unsupported when any group cannot ship there', () => {
    expect(getCartShippingQuotes('US', 'USD', snapshot, [null, 'heavy'])?.map((q) => q.id)).toEqual(['standard']);
    expect(getCartShippingQuotes('IN', 'USD', snapshot, [null, 'heavy'])).toBeNull();
  });
});
