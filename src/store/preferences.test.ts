import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { useSiteSettings } from './siteSettings';
import {
  detectInitialCountryAndCurrency,
  resolveCurrencyForCountry,
  usePreferences,
} from './preferences';

describe('preferences country and currency sync', () => {
  const originalSiteState = useSiteSettings.getState();

  beforeEach(() => {
    useSiteSettings.setState({
      ...originalSiteState,
      currencies: [
        { code: 'INR', name: 'Indian Rupee', rate: 93, fractionDigits: 0, roundingIncrement: 100 },
        { code: 'USD', name: 'US Dollar', rate: 1, fractionDigits: 2, roundingIncrement: 1 },
        { code: 'GBP', name: 'British Pound', rate: 0.77, fractionDigits: 2, roundingIncrement: 1 },
        { code: 'EUR', name: 'Euro', rate: 0.92, fractionDigits: 2, roundingIncrement: 1 },
      ],
      regions: [
        { code: 'IN', name: 'India', languageCode: 'en-IN', currency: 'INR' },
        { code: 'US', name: 'United States', languageCode: 'en-US', currency: 'USD' },
        { code: 'GB', name: 'United Kingdom', languageCode: 'en-GB', currency: 'GBP' },
        { code: 'DE', name: 'Germany', languageCode: 'de', currency: 'EUR' },
      ],
      loaded: true,
    });
    usePreferences.setState({ deliveryCountry: 'IN', currency: 'INR' });
  });

  afterEach(() => {
    vi.restoreAllMocks();
    useSiteSettings.setState(originalSiteState);
  });

  it('syncs currency automatically when delivery country changes', () => {
    usePreferences.getState().setDeliveryCountry('US');
    expect(usePreferences.getState().deliveryCountry).toBe('US');
    expect(usePreferences.getState().currency).toBe('USD');

    usePreferences.getState().setDeliveryCountry('GB');
    expect(usePreferences.getState().deliveryCountry).toBe('GB');
    expect(usePreferences.getState().currency).toBe('GBP');

    usePreferences.getState().setDeliveryCountry('IN');
    expect(usePreferences.getState().deliveryCountry).toBe('IN');
    expect(usePreferences.getState().currency).toBe('INR');
  });

  it('keeps manual currency override when setCurrency is called after setDeliveryCountry', () => {
    usePreferences.getState().setDeliveryCountry('US');
    usePreferences.getState().setCurrency('EUR');
    expect(usePreferences.getState().deliveryCountry).toBe('US');
    expect(usePreferences.getState().currency).toBe('EUR');
  });

  it('falls back safely to an enabled currency for unconfigured countries', () => {
    expect(resolveCurrencyForCountry('CA')).toBe('USD');
    expect(resolveCurrencyForCountry('NL')).toBe('EUR');
  });

  it('detects US/USD and IN/INR from timezone without forcing IN/INR on US visitors', () => {
    const spy = vi.spyOn(Intl, 'DateTimeFormat');

    spy.mockImplementation(() => ({
      resolvedOptions: () => ({ timeZone: 'America/New_York' }),
    }) as unknown as Intl.DateTimeFormat);
    expect(detectInitialCountryAndCurrency()).toEqual({ country: 'US', currency: 'USD' });

    spy.mockImplementation(() => ({
      resolvedOptions: () => ({ timeZone: 'Asia/Kolkata' }),
    }) as unknown as Intl.DateTimeFormat);
    expect(detectInitialCountryAndCurrency()).toEqual({ country: 'IN', currency: 'INR' });

    spy.mockImplementation(() => ({
      resolvedOptions: () => ({ timeZone: 'America/Toronto' }),
    }) as unknown as Intl.DateTimeFormat);
    expect(detectInitialCountryAndCurrency()).toEqual({ country: 'CA', currency: 'USD' });
  });
});
