import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import { useSettings } from './SettingsContext';
import { useExchangeRate } from '@/hooks/useExchangeRate';
import type { Currency } from '@/types';

const CURRENCY_STORAGE_KEY = 'sigiriya_cabana_currency';
const FALLBACK_USD_TO_LKR = 300;

export interface FormattedPriceParts {
  prefix: string;
  amount: string;
}

interface CurrencyContextValue {
  currency: Currency;
  symbol: string;
  usdToLkrRate: number;
  isLiveRate: boolean;
  rateLastUpdatedAt: number | null;
  isLoadingRate: boolean;
  setCurrency: (next: Currency) => void;
  toggleCurrency: () => void;
  convertUsdToLkr: (amountUSD: number) => number;
  formatPrice: (priceUSD: number, explicitPriceLKR?: number) => string;
  getPriceParts: (
    priceUSD: number,
    explicitPriceLKR?: number
  ) => FormattedPriceParts;
}

const CurrencyContext = createContext<CurrencyContextValue | undefined>(
  undefined
);

const getInitialCurrency = (): Currency => {
  try {
    const stored = window.localStorage.getItem(CURRENCY_STORAGE_KEY);
    if (stored === 'USD' || stored === 'LKR') {
      return stored;
    }
  } catch {
    // Ignore storage access errors
  }
  return 'USD';
};

export function CurrencyProvider({ children }: { children: ReactNode }) {
  const { settings, isLoading: isLoadingSettings } = useSettings();
  const [currency, setCurrencyState] = useState<Currency>(getInitialCurrency);

  const fallbackRate =
    settings.usdToLkrRate > 0 ? settings.usdToLkrRate : FALLBACK_USD_TO_LKR;

  const {
    rate: usdToLkrRate,
    isLiveRate,
    isLoading: isLoadingLiveRate,
    lastUpdatedAt: rateLastUpdatedAt,
  } = useExchangeRate(fallbackRate);

  const isLoadingRate = isLoadingLiveRate || (!isLiveRate && isLoadingSettings);

  const setCurrency = useCallback((next: Currency) => {
    setCurrencyState(next);
    try {
      window.localStorage.setItem(CURRENCY_STORAGE_KEY, next);
    } catch {
      // Ignore storage errors
    }
  }, []);

  const toggleCurrency = useCallback(() => {
    setCurrency(currency === 'USD' ? 'LKR' : 'USD');
  }, [currency, setCurrency]);

  const convertUsdToLkr = useCallback(
    (amountUSD: number) => Math.round(amountUSD * usdToLkrRate),
    [usdToLkrRate]
  );

  const getPriceParts = useCallback(
    (priceUSD: number, explicitPriceLKR?: number): FormattedPriceParts => {
      if (currency === 'USD') {
        const formattedNumber = new Intl.NumberFormat('en-US', {
          maximumFractionDigits: Number.isInteger(priceUSD) ? 0 : 2,
        }).format(priceUSD);
        return { prefix: '$', amount: formattedNumber };
      }

      const lkrAmount =
        typeof explicitPriceLKR === 'number' && explicitPriceLKR > 0
          ? Math.round(explicitPriceLKR)
          : Math.round(priceUSD * usdToLkrRate);

      const formattedNumber = new Intl.NumberFormat('en-LK', {
        maximumFractionDigits: 0,
      }).format(lkrAmount);

      return { prefix: 'Rs.', amount: formattedNumber };
    },
    [currency, usdToLkrRate]
  );

  const formatPrice = useCallback(
    (priceUSD: number, explicitPriceLKR?: number): string => {
      const { prefix, amount } = getPriceParts(priceUSD, explicitPriceLKR);
      return currency === 'USD' ? `${prefix}${amount}` : `${prefix}\u00A0${amount}`;
    },
    [currency, getPriceParts]
  );

  const value = useMemo<CurrencyContextValue>(
    () => ({
      currency,
      symbol: currency === 'USD' ? '$' : 'Rs.',
      usdToLkrRate,
      isLiveRate,
      rateLastUpdatedAt,
      isLoadingRate,
      setCurrency,
      toggleCurrency,
      convertUsdToLkr,
      formatPrice,
      getPriceParts,
    }),
    [
      currency,
      usdToLkrRate,
      isLiveRate,
      rateLastUpdatedAt,
      isLoadingRate,
      setCurrency,
      toggleCurrency,
      convertUsdToLkr,
      formatPrice,
      getPriceParts,
    ]
  );

  return (
    <CurrencyContext.Provider value={value}>
      {children}
    </CurrencyContext.Provider>
  );
}

export const useCurrency = (): CurrencyContextValue => {
  const ctx = useContext(CurrencyContext);
  if (!ctx) {
    throw new Error('useCurrency must be used within a CurrencyProvider.');
  }
  return ctx;
};
