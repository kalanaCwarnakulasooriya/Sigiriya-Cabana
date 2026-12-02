import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import { useSettings } from './SettingsContext';
import type { Currency } from '@/types';

const CURRENCY_STORAGE_KEY = 'sigiriya_cabana_currency';
const FALLBACK_USD_TO_LKR = 300;

interface CurrencyContextValue {
  currency: Currency;
  symbol: string;
  usdToLkrRate: number;
  isLoadingRate: boolean;
  setCurrency: (next: Currency) => void;
  toggleCurrency: () => void;
  convertUsdToLkr: (amountUSD: number) => number;
  formatPrice: (priceUSD: number, explicitPriceLKR?: number) => string;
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
  const { settings, isLoading } = useSettings();
  const [currency, setCurrencyState] = useState<Currency>(getInitialCurrency);

  const usdToLkrRate =
    settings.usdToLkrRate > 0 ? settings.usdToLkrRate : FALLBACK_USD_TO_LKR;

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

  const formatPrice = useCallback(
    (priceUSD: number, explicitPriceLKR?: number): string => {
      if (currency === 'USD') {
        return new Intl.NumberFormat('en-US', {
          style: 'currency',
          currency: 'USD',
          maximumFractionDigits: Number.isInteger(priceUSD) ? 0 : 2,
        }).format(priceUSD);
      }

      const lkrAmount =
        typeof explicitPriceLKR === 'number' && explicitPriceLKR > 0
          ? Math.round(explicitPriceLKR)
          : Math.round(priceUSD * usdToLkrRate);

      return `Rs. ${new Intl.NumberFormat('en-LK', {
        maximumFractionDigits: 0,
      }).format(lkrAmount)}`;
    },
    [currency, usdToLkrRate]
  );

  const value = useMemo<CurrencyContextValue>(
    () => ({
      currency,
      symbol: currency === 'USD' ? '$' : 'Rs.',
      usdToLkrRate,
      isLoadingRate: isLoading,
      setCurrency,
      toggleCurrency,
      convertUsdToLkr,
      formatPrice,
    }),
    [
      currency,
      usdToLkrRate,
      isLoading,
      setCurrency,
      toggleCurrency,
      convertUsdToLkr,
      formatPrice,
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
