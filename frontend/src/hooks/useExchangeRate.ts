import { useEffect, useState } from 'react';

const EXCHANGE_RATE_ENDPOINT = 'https://open.er-api.com/v6/latest/USD';
const EXCHANGE_RATE_CACHE_KEY = 'sigiriya_cabana_usd_lkr_rate';
const CACHE_TTL_MS = 8 * 60 * 60 * 1000; // Refresh every 8 hours
const DEFAULT_FALLBACK_RATE = 300;
const REQUEST_TIMEOUT_MS = 8000;

interface CachedExchangeRate {
  rate: number;
  fetchedAt: number;
}

interface OpenErApiResponse {
  result?: string;
  rates?: {
    LKR?: number;
    [currency: string]: number | undefined;
  };
}

export interface UseExchangeRateResult {
  /** Live USD -> LKR exchange rate, or fallback rate when offline/unavailable */
  rate: number;
  /** True when the active rate comes from the live API (fresh or cached) */
  isLiveRate: boolean;
  /** True while fetching a fresh rate from the API */
  isLoading: boolean;
  /** Timestamp (ms) of the last successful live fetch, if any */
  lastUpdatedAt: number | null;
}

const isValidRate = (value: unknown): value is number =>
  typeof value === 'number' && Number.isFinite(value) && value > 0;

const readCachedRate = (): CachedExchangeRate | null => {
  if (typeof window === 'undefined') return null;

  try {
    const raw = window.localStorage.getItem(EXCHANGE_RATE_CACHE_KEY);
    if (!raw) return null;

    const parsed = JSON.parse(raw) as Partial<CachedExchangeRate>;
    if (
      isValidRate(parsed.rate) &&
      typeof parsed.fetchedAt === 'number' &&
      Number.isFinite(parsed.fetchedAt)
    ) {
      return {
        rate: parsed.rate,
        fetchedAt: parsed.fetchedAt,
      };
    }
  } catch {
    // Ignore malformed cache or storage access errors
  }

  return null;
};

const writeCachedRate = (entry: CachedExchangeRate): void => {
  if (typeof window === 'undefined') return;

  try {
    window.localStorage.setItem(EXCHANGE_RATE_CACHE_KEY, JSON.stringify(entry));
  } catch {
    // Ignore storage quota / privacy mode errors
  }
};

/**
 * Fetches and caches the daily live USD -> LKR exchange rate from open.er-api.com.
 * Falls back seamlessly to the Admin-configured rate (or 300) when offline.
 */
export function useExchangeRate(
  fallbackRate: number = DEFAULT_FALLBACK_RATE
): UseExchangeRateResult {
  const safeFallback = isValidRate(fallbackRate)
    ? fallbackRate
    : DEFAULT_FALLBACK_RATE;

  const [cachedEntry, setCachedEntry] = useState<CachedExchangeRate | null>(
    () => readCachedRate()
  );
  const [isLoading, setIsLoading] = useState<boolean>(() => {
    const initial = readCachedRate();
    if (!initial) return true;
    return Date.now() - initial.fetchedAt >= CACHE_TTL_MS;
  });

  useEffect(() => {
    const existing = readCachedRate();
    const isFresh =
      existing !== null && Date.now() - existing.fetchedAt < CACHE_TTL_MS;

    if (isFresh) {
      setCachedEntry(existing);
      setIsLoading(false);
      return;
    }

    let isCancelled = false;
    const controller = new AbortController();
    const timeoutId = window.setTimeout(() => {
      controller.abort();
    }, REQUEST_TIMEOUT_MS);

    setIsLoading(true);

    const fetchLiveRate = async () => {
      try {
        const response = await fetch(EXCHANGE_RATE_ENDPOINT, {
          method: 'GET',
          signal: controller.signal,
          headers: {
            Accept: 'application/json',
          },
        });

        if (!response.ok) {
          throw new Error(`Exchange rate request failed (${response.status})`);
        }

        const data = (await response.json()) as OpenErApiResponse;
        const lkrRate = data?.rates?.LKR;

        if (!isValidRate(lkrRate)) {
          throw new Error('Invalid LKR rate returned by exchange rate API');
        }

        const nextEntry: CachedExchangeRate = {
          rate: lkrRate,
          fetchedAt: Date.now(),
        };

        writeCachedRate(nextEntry);

        if (!isCancelled) {
          setCachedEntry(nextEntry);
        }
      } catch {
        // Offline or network error: retain any stale cached rate or fall back gracefully
      } finally {
        window.clearTimeout(timeoutId);
        if (!isCancelled) {
          setIsLoading(false);
        }
      }
    };

    void fetchLiveRate();

    return () => {
      isCancelled = true;
      window.clearTimeout(timeoutId);
      controller.abort();
    };
  }, []);

  const rate = cachedEntry ? cachedEntry.rate : safeFallback;

  return {
    rate,
    isLiveRate: cachedEntry !== null,
    isLoading,
    lastUpdatedAt: cachedEntry?.fetchedAt ?? null,
  };
}
