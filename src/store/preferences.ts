import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';
import { CURRENCY_CODES } from '@/data/currencies';
import { getCountry } from '@/data/countries';
import { useSiteSettings } from '@/store/siteSettings';
import type { CurrencyCode } from '@/types';

// Non-sensitive preferences, persisted in localStorage. Language is persisted by i18n (see i18n/index.ts).

interface PreferencesState {
  currency: CurrencyCode;
  /** Destination used for delivery estimates before checkout. */
  deliveryCountry: string;
  setCurrency: (currency: CurrencyCode) => void;
  setDeliveryCountry: (code: string) => void;
}

const EUROZONE_COUNTRIES = new Set(['DE', 'FR', 'IT', 'ES', 'NL', 'IE', 'PT', 'BE', 'AT', 'FI', 'GR']);

const FALLBACK_CURRENCY_BY_COUNTRY: Record<string, CurrencyCode> = {
  IN: 'INR',
  US: 'USD',
  GB: 'GBP',
};

function resolveSafeCurrency(code: string | null | undefined, availableCodes: string[] = CURRENCY_CODES): CurrencyCode {
  if (code && availableCodes.includes(code)) return code;
  if (availableCodes.includes('USD')) return 'USD';
  return (availableCodes[0] ?? 'INR') as CurrencyCode;
}

/** Picks the enabled currency matching a delivery country from backend regions, with safe fallbacks. */
export function resolveCurrencyForCountry(
  countryCode: string,
  regions: Array<{ code: string; currency: string }> = useSiteSettings.getState().regions,
  availableCurrencies: Array<{ code: string }> = useSiteSettings.getState().currencies,
): CurrencyCode {
  const upper = countryCode.trim().toUpperCase();
  const availableCodes = availableCurrencies.length > 0 ? availableCurrencies.map((c) => c.code) : CURRENCY_CODES;
  const regionCurrency = regions.find((r) => r.code.toUpperCase() === upper)?.currency;
  if (regionCurrency && availableCodes.includes(regionCurrency)) return regionCurrency;
  const fallback = FALLBACK_CURRENCY_BY_COUNTRY[upper] ?? (EUROZONE_COUNTRIES.has(upper) ? 'EUR' : 'USD');
  return resolveSafeCurrency(fallback, availableCodes);
}

const TIMEZONE_COUNTRY_RULES: Array<[string[], string]> = [
  [['Kolkata', 'Calcutta'], 'IN'],
  [['London'], 'GB'],
  [['Berlin', 'Zurich', 'Vienna'], 'DE'],
  [['Paris'], 'FR'],
  [['Rome'], 'IT'],
  [['Madrid'], 'ES'],
  [['Amsterdam'], 'NL'],
  [['Dublin'], 'IE'],
  [['Lisbon'], 'PT'],
  [['Brussels'], 'BE'],
  [['Athens'], 'GR'],
  [['Helsinki'], 'FI'],
  [['Toronto', 'Vancouver', 'Montreal'], 'CA'],
  [['Sydney', 'Melbourne'], 'AU'],
  [['Dubai'], 'AE'],
  [['Tokyo'], 'JP'],
  [['Singapore'], 'SG'],
  [['New_York', 'Chicago', 'Los_Angeles', 'Denver', 'Phoenix', 'Anchorage', 'Honolulu'], 'US'],
];

const SUPPORTED_BROWSER_REGIONS = new Set([
  'IN', 'GB', 'DE', 'FR', 'IT', 'ES', 'NL', 'IE', 'PT', 'BE', 'AT', 'FI', 'GR', 'CA', 'AU', 'US',
]);

export function detectInitialCountryAndCurrency(): { country: string; currency: CurrencyCode } {
  try {
    const tz = typeof Intl !== 'undefined' ? Intl.DateTimeFormat().resolvedOptions().timeZone || '' : '';
    for (const [tokens, country] of TIMEZONE_COUNTRY_RULES) {
      if (tokens.some((token) => tz.includes(token))) {
        return { country, currency: resolveCurrencyForCountry(country, [], []) };
      }
    }

    if (typeof navigator !== 'undefined') {
      const langs = navigator.languages ? [...navigator.languages] : [navigator.language || ''];
      for (const lang of langs) {
        if (!lang) continue;
        const lower = lang.toLowerCase();
        if (lower === 'en-in' || lower === 'hi' || lower.startsWith('hi-')) {
          return { country: 'IN', currency: resolveCurrencyForCountry('IN', [], []) };
        }
        const parts = lang.split('-');
        if (parts.length > 1) {
          const region = parts[1].toUpperCase();
          if (SUPPORTED_BROWSER_REGIONS.has(region)) {
            return { country: region, currency: resolveCurrencyForCountry(region, [], []) };
          }
        }
      }
    }
  } catch {
    // ignore
  }

  return { country: 'IN', currency: resolveCurrencyForCountry('IN', [], []) };
}

const initialPrefs = detectInitialCountryAndCurrency();

export const usePreferences = create<PreferencesState>()(
  persist(
    (set) => ({
      currency: initialPrefs.currency,
      deliveryCountry: initialPrefs.country,
      setCurrency: (currency) => set({ currency: resolveSafeCurrency(currency) }),
      setDeliveryCountry: (deliveryCountry) =>
        set((state) => {
          if (!getCountry(deliveryCountry)) return state;
          return {
            deliveryCountry,
            currency: resolveCurrencyForCountry(deliveryCountry),
          };
        }),
    }),
    {
      name: 'ys-prefs',
      version: 4,
      storage: createJSONStorage(() => localStorage),
      partialize: ({ currency, deliveryCountry }) => ({ currency, deliveryCountry }),
      migrate: (persisted) => {
        const p = (persisted ?? {}) as Partial<PreferencesState>;
        const rawCountry = p.deliveryCountry && getCountry(p.deliveryCountry) ? p.deliveryCountry : initialPrefs.country;
        // v3 forcefully pinned US/GB visitors to IN/INR; restore auto-detected country on upgrade when appropriate.
        const country = rawCountry === 'IN' && initialPrefs.country !== 'IN' ? initialPrefs.country : rawCountry;
        return {
          deliveryCountry: country,
          currency: resolveCurrencyForCountry(country),
        };
      },
      merge: (persisted, current) => {
        const p = (persisted ?? {}) as Partial<PreferencesState>;
        const deliveryCountry = p.deliveryCountry && getCountry(p.deliveryCountry) ? p.deliveryCountry : current.deliveryCountry;
        return {
          ...current,
          currency: p.currency && CURRENCY_CODES.includes(p.currency)
            ? p.currency
            : resolveCurrencyForCountry(deliveryCountry),
          deliveryCountry,
        };
      },
    },
  ),
);
