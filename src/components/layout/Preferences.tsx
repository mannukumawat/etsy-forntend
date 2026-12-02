import { useState, useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { ChevronDown, Globe, MapPin, Languages, DollarSign } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { Modal } from '@/components/ui/Dialog';
import { CURRENCIES } from '@/data/currencies';
import { useLanguage } from '@/hooks/useLocale';
import { useCountries } from '@/hooks/useCountries';
import { usePreferences } from '@/store/preferences';
import { useSiteSettings } from '@/store/siteSettings';
import type { CurrencyCode, LanguageCode } from '@/types';
import { cn } from '@/utils/cn';

function getCurrencySymbol(code: string): string {
  try {
    return new Intl.NumberFormat('en', { style: 'currency', currency: code, currencyDisplay: 'narrowSymbol' })
      .formatToParts(0)
      .find((p) => p.type === 'currency')?.value ?? code;
  } catch {
    return code;
  }
}

/** Currency a shopper from this region most likely wants (backend-driven). */
export function currencyForRegion(regionCode: string, regions: Array<{ code: string; currency: string }>): CurrencyCode {
  return (regions.find((r) => r.code === regionCode)?.currency ?? 'INR') as CurrencyCode;
}

/** Language a shopper from this region most likely reads (backend-driven). */
export function languageForRegion(regionCode: string, regions: Array<{ code: string; languageCode: string }>): LanguageCode {
  return (regions.find((r) => r.code === regionCode)?.languageCode ?? 'en-IN') as LanguageCode;
}

type TabId = 'region' | 'language' | 'currency';

/** Etsy-style "Update your settings": region, language and currency in 3 tabs, applied on Save. */
export function SettingsDialog({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { t, i18n } = useTranslation();
  const currentLang = useLanguage();
  const { currency, deliveryCountry, setCurrency, setDeliveryCountry } = usePreferences();
  const backendCurrencies = useSiteSettings((s) => s.currencies);
  const backendLanguages = useSiteSettings((s) => s.languages);
  const backendRegions = useSiteSettings((s) => s.regions);

  const [activeTab, setActiveTab] = useState<TabId>('region');

  // Filter regions to those whose currency is enabled in admin
  const enabledCurrencyCodes = useMemo(
    () => new Set(backendCurrencies.length > 0 ? backendCurrencies.map((c) => c.code) : ['INR']),
    [backendCurrencies],
  );
  const regions = useMemo(
    () => backendRegions.filter((r) => enabledCurrencyCodes.has(r.currency)),
    [backendRegions, enabledCurrencyCodes],
  );
  const activeCurrencies = useMemo(
    () => backendCurrencies.length > 0 ? backendCurrencies : [{ code: 'INR' as CurrencyCode, name: 'Indian Rupee', rate: 1, fractionDigits: 2, roundingIncrement: 1 }],
    [backendCurrencies],
  );
  // Languages filtered to those that have a matching enabled region
  const enabledLangCodes = useMemo(() => new Set(regions.map((r) => r.languageCode)), [regions]);
  const availableLangs = useMemo(
    () => backendLanguages.filter((l) => enabledLangCodes.has(l.code)),
    [backendLanguages, enabledLangCodes],
  );

  const initEntry = regions.find((r) => r.code === deliveryCountry)
    ?? regions.find((r) => r.currency === currency)
    ?? regions.find((r) => r.languageCode === currentLang)
    ?? regions[0];

  const [region, setRegion] = useState(initEntry?.code ?? deliveryCountry);
  const [cur, setCur] = useState<CurrencyCode>((initEntry?.currency ?? currency) as CurrencyCode);
  const [lang, setLang] = useState<LanguageCode>((initEntry?.languageCode ?? currentLang) as LanguageCode);

  const onRegionChange = (v: string) => {
    const entry = regions.find((r) => r.code === v);
    if (!entry) return;
    setRegion(entry.code);
    setCur(entry.currency as CurrencyCode);
    setLang(entry.languageCode as LanguageCode);
  };
  const onLangChange = (v: string) => {
    setLang(v as LanguageCode);
    const entry = regions.find((r) => r.languageCode === v);
    if (entry) { setRegion(entry.code); setCur(entry.currency as CurrencyCode); }
  };
  const onCurrencyChange = (v: string) => {
    setCur(v as CurrencyCode);
    const entry = regions.find((r) => r.currency === v);
    if (entry) { setRegion(entry.code); setLang(entry.languageCode as LanguageCode); }
  };

  const save = () => {
    setDeliveryCountry(region);
    setCurrency(cur);
    if (lang !== currentLang) {
      void i18n.changeLanguage(lang).then(() => window.location.reload());
      return;
    }
    onClose();
  };

  const tabs: Array<{ id: TabId; label: string; icon: React.ReactNode }> = [
    { id: 'region', label: t('prefs.region', { defaultValue: 'Region' }), icon: <MapPin className="h-4 w-4" aria-hidden /> },
    { id: 'language', label: t('prefs.language', { defaultValue: 'Language' }), icon: <Languages className="h-4 w-4" aria-hidden /> },
    { id: 'currency', label: t('prefs.currency', { defaultValue: 'Currency' }), icon: <DollarSign className="h-4 w-4" aria-hidden /> },
  ];

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={t('prefs.title')}
      footer={
        <div className="flex justify-end gap-3">
          <Button variant="outline" onClick={onClose} className="rounded-full px-6">
            {t('prefs.cancel')}
          </Button>
          <Button onClick={save} className="rounded-full bg-ink px-7 hover:bg-ink/90">
            {t('prefs.save')}
          </Button>
        </div>
      }
    >
      <p className="text-ink-soft">{t('prefs.intro')}</p>

      {/* 3 Tabs */}
      <div className="mt-6 flex border-b border-sand-200">
        {tabs.map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => setActiveTab(tab.id)}
            className={cn(
              'flex flex-1 items-center justify-center gap-1.5 border-b-2 pb-3 pt-2 text-sm font-medium transition-colors',
              activeTab === tab.id
                ? 'border-ink text-ink'
                : 'border-transparent text-ink-muted hover:text-ink',
            )}
          >
            {tab.icon}
            {tab.label}
          </button>
        ))}
      </div>

      <div className="mt-6">
        {activeTab === 'region' && (
          <div className="space-y-3">
            {regions.length === 0 ? (
              <p className="text-sm text-ink-muted">No regions available.</p>
            ) : (
              regions.map((r) => (
                <label
                  key={r.code}
                  className={cn(
                    'flex cursor-pointer items-center gap-3 rounded-xl border p-4 transition-colors',
                    region === r.code ? 'border-ink bg-ink/5' : 'border-sand-200 hover:bg-sand-50',
                  )}
                >
                  <input
                    type="radio"
                    name="pref-region"
                    value={r.code}
                    checked={region === r.code}
                    onChange={() => onRegionChange(r.code)}
                    className="accent-ink"
                  />
                  <div>
                    <p className="font-medium text-ink">{r.name}</p>
                    <p className="text-xs text-ink-muted">{r.currency} · {r.languageCode}</p>
                  </div>
                </label>
              ))
            )}
          </div>
        )}

        {activeTab === 'language' && (
          <div className="space-y-3">
            {availableLangs.length === 0 ? (
              <p className="text-sm text-ink-muted">No languages available.</p>
            ) : (
              availableLangs.map((l) => (
                <label
                  key={l.code}
                  className={cn(
                    'flex cursor-pointer items-center gap-3 rounded-xl border p-4 transition-colors',
                    lang === l.code ? 'border-ink bg-ink/5' : 'border-sand-200 hover:bg-sand-50',
                  )}
                >
                  <input
                    type="radio"
                    name="pref-language"
                    value={l.code}
                    checked={lang === l.code}
                    onChange={() => onLangChange(l.code)}
                    className="accent-ink"
                  />
                  <p className="font-medium text-ink">{l.name}</p>
                </label>
              ))
            )}
          </div>
        )}

        {activeTab === 'currency' && (
          <div className="space-y-3">
            {activeCurrencies.map((c) => (
              <label
                key={c.code}
                className={cn(
                  'flex cursor-pointer items-center gap-3 rounded-xl border p-4 transition-colors',
                  cur === c.code ? 'border-ink bg-ink/5' : 'border-sand-200 hover:bg-sand-50',
                )}
              >
                <input
                  type="radio"
                  name="pref-currency"
                  value={c.code}
                  checked={cur === c.code}
                  onChange={() => onCurrencyChange(c.code)}
                  className="accent-ink"
                />
                <div>
                  <p className="font-medium text-ink">
                    {getCurrencySymbol(c.code)} {c.name || CURRENCIES[c.code as CurrencyCode]?.name.en || c.code}
                  </p>
                  <p className="text-xs text-ink-muted">{c.code}</p>
                </div>
              </label>
            ))}
            <p className="mt-1.5 text-xs text-ink-muted">{t('prefs.ratesNote')}</p>
          </div>
        )}
      </div>
    </Modal>
  );
}

/** Header/mobile trigger showing the current region and currency. */
export function SettingsButton({ variant = 'compact', className }: { variant?: 'compact' | 'full' | 'icon'; className?: string }) {
  const { t } = useTranslation();
  const [open, setOpen] = useState(false);
  const { currency, deliveryCountry } = usePreferences();
  const { nameOf } = useCountries();
  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        aria-haspopup="dialog"
        aria-label={t('prefs.open', { region: nameOf(deliveryCountry), currency })}
        className={cn(
          variant === 'icon'
            ? 'flex h-10 w-10 items-center justify-center rounded-full text-ink hover:bg-sand-100'
            : variant === 'compact'
            ? 'flex h-10 items-center gap-1.5 rounded-full px-3 text-sm font-medium text-ink hover:bg-sand-100'
            : 'input flex h-12 w-full items-center justify-between text-left',
          className,
        )}
      >
        {variant === 'icon' ? <Globe className="h-5 w-5" aria-hidden /> : (
          <span className="flex items-center gap-1.5">
            <Globe className="h-4 w-4 text-ink-muted" aria-hidden />
            {variant === 'compact' ? deliveryCountry : nameOf(deliveryCountry)}
            <span className="text-sand-300" aria-hidden>|</span>
            {getCurrencySymbol(currency)} {currency}
          </span>
        )}
        {variant === 'full' && <ChevronDown className="h-4 w-4 text-ink-muted" aria-hidden />}
      </button>
      {open && <SettingsDialog open onClose={() => setOpen(false)} />}
    </>
  );
}
