interface BrandLogoProps {
  variant?: 'dark' | 'light';
  showSubtext?: boolean;
  className?: string;
}

export function BrandLogo({
  variant = 'dark',
  showSubtext = true,
  className = '',
}: BrandLogoProps) {
  const isLight = variant === 'light';

  return (
    <div className={`inline-flex items-center gap-3 ${className}`}>
      {/* Minimalist Sigiriya Rock & Botanical Canopy Emblem */}
      <div
        className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-full border transition-colors duration-300 ${
          isLight
            ? 'border-gold/50 bg-white/10 text-gold-light'
            : 'border-forest/15 bg-forest text-gold-light'
        }`}
      >
        <svg
          viewBox="0 0 36 36"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
          className="h-6 w-6"
          aria-hidden="true"
        >
          {/* Stylized Sigiriya Rock silhouette */}
          <path
            d="M7 26L11.5 13.5C12.2 11.6 14 10.5 16 10.5H20C22 10.5 23.8 11.6 24.5 13.5L29 26"
            stroke="currentColor"
            strokeWidth="1.6"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          {/* Rising sun / gold crown */}
          <circle cx="18" cy="7" r="2" fill="currentColor" opacity="0.9" />
          {/* Forest canopy line */}
          <path
            d="M5 26H31"
            stroke="currentColor"
            strokeWidth="1.5"
            strokeLinecap="round"
          />
          <path
            d="M14 26C14 22.5 15.8 20.5 18 20.5C20.2 20.5 22 22.5 22 26"
            stroke="currentColor"
            strokeWidth="1.4"
            strokeLinecap="round"
          />
        </svg>
      </div>

      <div className="flex flex-col leading-none">
        <span
          className={`font-serif text-xl font-semibold tracking-[0.06em] transition-colors duration-300 sm:text-2xl ${
            isLight ? 'text-cream' : 'text-forest'
          }`}
        >
          SIGIRIYA CABANA
        </span>
        {showSubtext && (
          <span
            className={`mt-0.5 text-[10px] font-medium uppercase tracking-[0.26em] transition-colors duration-300 ${
              isLight ? 'text-gold-light/90' : 'text-terracotta-600'
            }`}
          >
            Eco-Luxury Sanctuary
          </span>
        )}
      </div>
    </div>
  );
}
