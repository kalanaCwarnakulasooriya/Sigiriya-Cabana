import { motion } from 'framer-motion';
import { useCurrency } from '@/context/CurrencyContext';
import type { Currency } from '@/types';

interface CurrencySwitcherProps {
  variant?: 'dark' | 'light';
  layoutGroupId?: string;
}

const OPTIONS: { code: Currency; label: string }[] = [
  { code: 'USD', label: 'USD $' },
  { code: 'LKR', label: 'LKR Rs' },
];

export function CurrencySwitcher({
  variant = 'dark',
  layoutGroupId = 'currency-pill',
}: CurrencySwitcherProps) {
  const { currency, setCurrency, usdToLkrRate } = useCurrency();
  const isLight = variant === 'light';

  return (
    <div
      role="group"
      aria-label="Select currency"
      title={`Live Rate: 1 USD = Rs. ${usdToLkrRate.toFixed(2)}`}
      className={`inline-flex items-center rounded-full p-1 text-xs font-semibold transition-colors duration-300 ${
        isLight
          ? 'border border-white/25 bg-white/10 backdrop-blur-md'
          : 'border border-forest/15 bg-cream-soft'
      }`}
    >
      {OPTIONS.map((option) => {
        const isActive = currency === option.code;

        return (
          <button
            key={option.code}
            type="button"
            onClick={() => setCurrency(option.code)}
            aria-pressed={isActive}
            className={`relative rounded-full px-3 py-1.5 tracking-wide transition-colors duration-200 ${
              isActive
                ? isLight
                  ? 'text-forest'
                  : 'text-cream'
                : isLight
                  ? 'text-cream/85 hover:text-white'
                  : 'text-forest/70 hover:text-forest'
            }`}
          >
            {isActive && (
              <motion.span
                layoutId={layoutGroupId}
                transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                className={`absolute inset-0 rounded-full ${
                  isLight ? 'bg-cream shadow-sm' : 'bg-forest shadow-sm'
                }`}
              />
            )}
            <span className="relative z-10 whitespace-nowrap">
              {option.label}
            </span>
          </button>
        );
      })}
    </div>
  );
}
