import { useMemo } from 'react';
import { COUNTRIES, type CountryConfig } from '@/data/countries';
import { localeFor } from '@/utils/money';
import { useLanguage } from './useLocale';
import { useSiteSettings } from '@/store/siteSettings';

/** Country list with names localised via Intl.DisplayNames, sorted for the active language. */
export function useCountries() {
  const lang = useLanguage();
  // Shipping zones arrive asynchronously from /api/settings. Subscribing here makes
  // every country picker rebuild when the admin-managed zones change.
  const shipping = useSiteSettings((state) => state.shipping);
  const settingsLoaded = useSiteSettings((state) => state.loaded);
  return useMemo(() => {
    let display: Intl.DisplayNames | null = null;
    try {
      display = new Intl.DisplayNames([localeFor(lang)], { type: 'region' });
    } catch {
      display = null;
    }
    const nameOf = (code: string) => display?.of(code) ?? COUNTRIES.find((c) => c.code === code)?.name ?? code;
    const list: Array<CountryConfig & { label: string }> = COUNTRIES.map((c) => ({ ...c, label: nameOf(c.code) })).sort((a, b) =>
      a.label.localeCompare(b.label, localeFor(lang)),
    );
    return { list, nameOf, settingsLoaded };
  }, [lang, shipping, settingsLoaded]);
}
