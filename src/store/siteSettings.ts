import { create } from "zustand";
import i18n from "@/i18n";
import { fetchPublicSettings } from "@/api";
import type { PublicSettingsResponse } from "@/api/types";
import { useUi } from "./ui";

// Live store identity, currencies, and shipping — fetched once from `/api/settings` on app boot.
// Every consumer reads from this store or from the module-level synced data in data/ files.

type SiteSettingsState = Pick<PublicSettingsResponse, "store" | "currencies" | "shipping" | "languages" | "regions"> & { loaded: boolean };

const fallback: SiteSettingsState = {
  store: {
    name: "",
    tagline: { en: "" },
    logo: null,
    contact: { email: "", phone: "", address: "", hours: { en: "" } },
    social: { instagram: "", pinterest: "", facebook: "", youtube: "" },
  },
  currencies: [],
  languages: [],
  regions: [],
  shipping: { zones: [], unsupportedMessage: { en: "" } },
  loaded: false,
};

export const useSiteSettings = create<SiteSettingsState>(() => fallback);

let started = false;

export function refreshSiteSettings({ silent = true }: { silent?: boolean } = {}) {
  return fetchPublicSettings()
    .then(async (data) => {
      useSiteSettings.setState({ store: data.store, currencies: data.currencies, shipping: data.shipping, languages: data.languages ?? [], regions: data.regions ?? [], loaded: true });
      // Sync module-level caches so non-React code (services, utils) picks up live data.
      const { syncCurrenciesFromSettings } = await import("@/data/currencies");
      const { syncShippingFromSettings } = await import("@/data/countries");
      syncCurrenciesFromSettings(data.currencies);
      syncShippingFromSettings(data.shipping);
      if (data.currencies.length > 0) {
        const { usePreferences, resolveCurrencyForCountry } = await import("./preferences");
        const enabledCodes = new Set(data.currencies.map((c) => c.code));
        const { currency, deliveryCountry, setCurrency } = usePreferences.getState();
        if (!enabledCodes.has(currency)) {
          setCurrency(resolveCurrencyForCountry(deliveryCountry, data.regions ?? [], data.currencies));
        }
      }
    })
    .catch(() => {
      useSiteSettings.setState({ loaded: true });
      // The store falls back to empty settings (blank name, no currencies),
      // which looks like a broken store rather than a failed request. Say so.
      if (!silent) useUi.getState().toast(i18n.t('toast.settingsLoadFailed'), 'error');
    });
}

/** Called once from the app shell before first render. */
export function initSiteSettings() {
  if (started) return;
  started = true;
  void refreshSiteSettings({ silent: false });
}
