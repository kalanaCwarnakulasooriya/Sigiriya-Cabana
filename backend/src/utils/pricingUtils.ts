export interface NormalizedAddOn {
  name: string;
  priceUSD: number;
  priceLKR: number;
  quantity: number;
}

export const slugify = (value: string): string => {
  return value
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
};

export const roundCurrency = (amount: number, decimals = 2): number => {
  const factor = Math.pow(10, decimals);
  return Math.round((amount + Number.EPSILON) * factor) / factor;
};

/**
 * Normalizes incoming addOns (accepts strings or structured add-on objects)
 * and synchronizes USD/LKR pricing using the current exchange rate when one is omitted.
 */
export const normalizeAddOns = (
  rawAddOns: unknown,
  usdToLkrRate: number
): NormalizedAddOn[] => {
  if (!Array.isArray(rawAddOns)) {
    return [];
  }

  const normalized: NormalizedAddOn[] = [];

  for (const item of rawAddOns) {
    if (typeof item === 'string' && item.trim()) {
      normalized.push({
        name: item.trim(),
        priceUSD: 0,
        priceLKR: 0,
        quantity: 1,
      });
      continue;
    }

    if (item && typeof item === 'object') {
      const record = item as Record<string, unknown>;
      const name = typeof record.name === 'string' ? record.name.trim() : '';
      if (!name) continue;

      const quantityRaw = Number(record.quantity ?? 1);
      const quantity =
        Number.isFinite(quantityRaw) && quantityRaw >= 1
          ? Math.floor(quantityRaw)
          : 1;

      const hasUsd =
        record.priceUSD !== undefined &&
        record.priceUSD !== null &&
        Number.isFinite(Number(record.priceUSD));
      const hasLkr =
        record.priceLKR !== undefined &&
        record.priceLKR !== null &&
        Number.isFinite(Number(record.priceLKR));

      let priceUSD = hasUsd ? Math.max(0, Number(record.priceUSD)) : 0;
      let priceLKR = hasLkr ? Math.max(0, Number(record.priceLKR)) : 0;

      if (hasUsd && !hasLkr) {
        priceLKR = roundCurrency(priceUSD * usdToLkrRate, 0);
      } else if (!hasUsd && hasLkr && usdToLkrRate > 0) {
        priceUSD = roundCurrency(priceLKR / usdToLkrRate, 2);
      }

      normalized.push({
        name,
        priceUSD: roundCurrency(priceUSD, 2),
        priceLKR: roundCurrency(priceLKR, 0),
        quantity,
      });
    }
  }

  return normalized;
};

export const calculateBookingTotals = (params: {
  nights: number;
  nightlyUSD: number;
  nightlyLKR: number;
  addOns: NormalizedAddOn[];
}): { totalUSD: number; totalLKR: number } => {
  const { nights, nightlyUSD, nightlyLKR, addOns } = params;

  const stayUSD = nights * nightlyUSD;
  const stayLKR = nights * nightlyLKR;

  const addOnsUSD = addOns.reduce(
    (sum, addOn) => sum + addOn.priceUSD * addOn.quantity,
    0
  );
  const addOnsLKR = addOns.reduce(
    (sum, addOn) => sum + addOn.priceLKR * addOn.quantity,
    0
  );

  return {
    totalUSD: roundCurrency(stayUSD + addOnsUSD, 2),
    totalLKR: roundCurrency(stayLKR + addOnsLKR, 0),
  };
};
