import { motion } from 'framer-motion';
import {
  AlertCircle,
  ArrowRight,
  BedDouble,
  Bell,
  CalendarCheck,
  CheckCircle2,
  Eye,
  Maximize2,
  MessageCircle,
  RefreshCw,
  Sparkles,
  TreePine,
  Trees,
  Users,
  X,
} from 'lucide-react';
import { useCurrency } from '@/context/CurrencyContext';
import { useSettings } from '@/context/SettingsContext';
import { CabanaImageCarousel } from './CabanaImageCarousel';
import { CabanaSectionSkeleton } from './CabanaSectionSkeleton';
import { SmartImage } from '@/components/common/SmartImage';
import {
  buildWhatsAppUrl,
  calculateNights,
  getAmenityIcon,
  normalizeAmenityLabel,
  normalizeCabanaDescription,
  sanitizeTropicalCabanaImage,
} from '@/utils/resortHelpers';
import type { AvailabilitySearch } from './HeroSection';
import type { Cabana } from '@/types';

const CONCISE_UPCOMING_COPY: Record<
  string,
  { legacyPrefix: string; concise: string }
> = {
  'tusker-trail-cabana': {
    legacyPrefix: 'Designed for couples seeking pure seclusion',
    concise:
      'Tucked quietly among native kumbuk and ebony trees, this ground-level eco-cabana pairs warm timber interiors with an open-air garden veranda and zero-plastic luxury.',
  },
  'banyan-shade-cabana': {
    legacyPrefix: 'Our largest sanctuary, Pidurangala Horizon Villa blends',
    concise:
      'Our largest ground-level sanctuary blends tropical Sri Lankan architecture with serene forest seclusion—crafted for unhurried mornings, birdsong, and peaceful woodland evenings.',
  },
};

const getCleanUpcomingDescription = (cabana: Cabana): string => {
  const mapped = CONCISE_UPCOMING_COPY[cabana.slug];
  if (mapped && cabana.description.startsWith(mapped.legacyPrefix)) {
    return mapped.concise;
  }

  const trimmed = normalizeCabanaDescription(cabana.description).trim();
  if (trimmed.length <= 240) {
    return trimmed;
  }

  // Keep complete sentences cleanly without mid-word ellipsis truncation
  const sentences = trimmed.match(/[^.!?]+[.!?]+/g);
  if (sentences && sentences.length >= 2) {
    const twoSentences = `${sentences[0].trim()} ${sentences[1].trim()}`;
    if (twoSentences.length <= 260) {
      return twoSentences;
    }
    return sentences[0].trim();
  }

  return trimmed;
};

const SHORT_MONTH_DAY_FORMATTER = new Intl.DateTimeFormat('en-US', {
  month: 'short',
  day: 'numeric',
});

const SHORT_MONTH_DAY_YEAR_FORMATTER = new Intl.DateTimeFormat('en-US', {
  month: 'short',
  day: 'numeric',
  year: 'numeric',
});

const parseLocalIsoDate = (iso: string): Date | null => {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso);
  if (!match) return null;
  return new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3]));
};

const formatBannerDateRange = (checkIn: string, checkOut: string): string => {
  const start = parseLocalIsoDate(checkIn);
  const end = parseLocalIsoDate(checkOut);
  if (!start || !end) return `${checkIn} – ${checkOut}`;

  if (start.getFullYear() === end.getFullYear()) {
    return `${SHORT_MONTH_DAY_FORMATTER.format(start)} – ${SHORT_MONTH_DAY_YEAR_FORMATTER.format(end)}`;
  }

  return `${SHORT_MONTH_DAY_YEAR_FORMATTER.format(start)} – ${SHORT_MONTH_DAY_YEAR_FORMATTER.format(end)}`;
};

interface CabanasSectionProps {
  cabanas: Cabana[];
  isLoading: boolean;
  error: string | null;
  onRetry: () => void;
  activeSearch: AvailabilitySearch | null;
  onClearSearch: () => void;
  onContinueBooking: () => void;
  onViewDetails: (cabana: Cabana) => void;
  onBookCabana: (cabana: Cabana) => void;
}

export function CabanasSection({
  cabanas,
  isLoading,
  error,
  onRetry,
  activeSearch,
  onClearSearch,
  onContinueBooking,
  onViewDetails,
  onBookCabana,
}: CabanasSectionProps) {
  const { currency, convertUsdToLkr, formatPrice, getPriceParts } =
    useCurrency();
  const { settings } = useSettings();

  const availableCabanas = cabanas.filter((c) => c.status === 'Available');
  const upcomingCabanas = cabanas.filter((c) => c.status !== 'Available');

  const nights = activeSearch
    ? calculateNights(activeSearch.checkIn, activeSearch.checkOut)
    : 0;

  return (
    <section id="cabanas" className="relative scroll-mt-20 py-20 lg:py-28">
      <div className="container-luxury">
        {/* Section Heading */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, amount: 0.25 }}
          transition={{ duration: 0.6 }}
          className="mx-auto max-w-2xl text-center"
        >
          <span className="eyebrow-label">
            <Sparkles className="h-3.5 w-3.5" />
            The Sanctuary Collection
          </span>
          <h2 className="mt-3 font-serif text-4xl font-medium text-forest sm:text-5xl">
            Our Three Forest Cabanas
          </h2>
          <p className="mt-4 text-sm leading-relaxed text-charcoal-muted sm:text-base">
            Each eco-luxury cabana is privately sited within our forested
            Sigiriya estate, crafted from reclaimed teak and natural stone for
            unhurried stillness.
          </p>
        </motion.div>

        {/* Active Hero Search / Draft Resume Banner */}
        {activeSearch && nights > 0 && (
          <motion.div
            initial={{ opacity: 0, y: -10 }}
            animate={{ opacity: 1, y: 0 }}
            role="button"
            tabIndex={0}
            onClick={onContinueBooking}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                onContinueBooking();
              }
            }}
            aria-label="Continue your selected booking"
            className="group mx-auto mt-8 flex max-w-3xl cursor-pointer flex-wrap items-center justify-between gap-3 rounded-2xl border border-terracotta/35 bg-terracotta-50 px-5 py-3.5 text-sm text-forest shadow-luxury-sm transition-all duration-200 hover:border-terracotta/65 hover:shadow-luxury focus:outline-none focus-visible:ring-2 focus-visible:ring-terracotta"
          >
            <div className="flex flex-wrap items-center gap-2.5">
              <CheckCircle2 className="h-4 w-4 shrink-0 text-terracotta-600" />
              <span className="leading-snug">
                <strong className="font-semibold text-forest">
                  {formatBannerDateRange(
                    activeSearch.checkIn,
                    activeSearch.checkOut
                  )}
                </strong>
                <span className="mx-1.5 text-terracotta/70">&bull;</span>
                <span>
                  {nights} {nights === 1 ? 'night' : 'nights'}
                </span>
                <span className="mx-1.5 text-terracotta/70">&bull;</span>
                <span>
                  {activeSearch.guests}{' '}
                  {activeSearch.guests === 1 ? 'guest' : 'guests'}
                </span>
              </span>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  onContinueBooking();
                }}
                className="inline-flex items-center gap-1.5 rounded-full bg-forest px-4 py-1.5 text-xs font-semibold tracking-wide text-cream shadow-sm transition-all duration-200 hover:bg-forest-700"
              >
                <span>Continue Booking</span>
                <ArrowRight className="h-3.5 w-3.5 transition-transform duration-200 group-hover:translate-x-0.5" />
              </button>

              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  onClearSearch();
                }}
                className="inline-flex items-center gap-1 rounded-full border border-forest/15 bg-white px-3 py-1.5 text-xs font-medium text-forest transition-colors hover:bg-cream-soft"
              >
                <X className="h-3 w-3" />
                Clear
              </button>
            </div>
          </motion.div>
        )}

        {/* Loading, Error, or Cabana Cards */}
        <div className="mt-14">
          {isLoading ? (
            <CabanaSectionSkeleton />
          ) : error ? (
            <div className="mx-auto max-w-lg rounded-3xl border border-terracotta/25 bg-white p-10 text-center shadow-luxury-sm">
              <AlertCircle className="mx-auto h-10 w-10 text-terracotta" />
              <h3 className="mt-4 font-serif text-2xl font-medium text-forest">
                Unable to Load Cabanas
              </h3>
              <p className="mt-2 text-sm text-charcoal-muted">{error}</p>
              <button
                type="button"
                onClick={onRetry}
                className="btn-primary mt-6"
              >
                <RefreshCw className="h-4 w-4" />
                Try Again
              </button>
            </div>
          ) : cabanas.length === 0 ? (
            <div className="rounded-3xl border border-forest/10 bg-white p-12 text-center">
              <p className="font-serif text-2xl text-forest">
                Our sanctuaries are being prepared.
              </p>
              <p className="mt-2 text-sm text-charcoal-muted">
                Please contact our concierge via WhatsApp for private bookings.
              </p>
            </div>
          ) : (
            <div className="space-y-12">
              {/* 1. AVAILABLE CABANAS — Full Editorial Showcase */}
              {availableCabanas.map((cabana) => {
                const fitsGuests =
                  !activeSearch || activeSearch.guests <= cabana.maxGuests;

                return (
                  <motion.article
                    key={cabana._id}
                    initial={{ opacity: 0, y: 24 }}
                    whileInView={{ opacity: 1, y: 0 }}
                    viewport={{ once: true, amount: 0.15 }}
                    transition={{ duration: 0.6 }}
                    className="overflow-hidden rounded-3xl border border-forest/12 bg-white shadow-luxury"
                  >
                    <div className="grid lg:grid-cols-12">
                      {/* Left: Interactive Photo Carousel */}
                      <div className="relative lg:col-span-6">
                        <CabanaImageCarousel
                          images={cabana.images.map(sanitizeTropicalCabanaImage)}
                          alt={cabana.name}
                          heightClass="h-72 sm:h-96 lg:h-full lg:min-h-[440px]"
                          onImageClick={() => onViewDetails(cabana)}
                        />

                        {/* Status Badge */}
                        <div className="absolute left-4 top-4 z-10 inline-flex items-center gap-1.5 rounded-full bg-forest/90 px-3.5 py-1.5 text-xs font-semibold tracking-wide text-cream backdrop-blur-md">
                          <span className="h-2 w-2 rounded-full bg-emerald-400" />
                          Available Now
                        </div>
                      </div>

                      {/* Right: Details, Amenities & Direct Booking */}
                      <div className="flex flex-col justify-between p-6 lg:col-span-6 lg:p-8">
                        <div>
                          <div className="flex flex-wrap items-center gap-3 text-xs font-semibold uppercase tracking-[0.18em] text-terracotta-600">
                            <span>Flagship Sanctuary</span>
                            <span className="h-1 w-1 rounded-full bg-terracotta/50" />
                            <span className="inline-flex items-center gap-1 text-forest/75">
                              <Users className="h-3.5 w-3.5" />
                              Max {cabana.maxGuests} Guests
                            </span>
                          </div>

                          <h3 className="mt-2 font-serif text-3xl font-medium text-forest sm:text-4xl">
                            {cabana.name}
                          </h3>

                          <p className="mt-1 font-serif text-lg italic text-terracotta-700">
                            {cabana.tagline}
                          </p>

                          {/* Quick Architectural Specs Row */}
                          <div className="mt-3.5 flex flex-wrap items-center gap-x-4 gap-y-2 border-y border-forest/10 py-2.5 text-xs font-medium text-forest">
                            <span className="inline-flex items-center gap-1.5">
                              <Maximize2 className="h-3.5 w-3.5 shrink-0 text-terracotta" />
                              <span>85 m² Forest Sanctuary</span>
                            </span>
                            <span className="hidden h-3 w-px bg-forest/15 sm:inline-block" />
                            <span className="inline-flex items-center gap-1.5">
                              <BedDouble className="h-3.5 w-3.5 shrink-0 text-terracotta" />
                              <span>1 King Four-Poster</span>
                            </span>
                            <span className="hidden h-3 w-px bg-forest/15 sm:inline-block" />
                            <span className="inline-flex items-center gap-1.5">
                              <TreePine className="h-3.5 w-3.5 shrink-0 text-terracotta" />
                              <span>Private Forest Veranda</span>
                            </span>
                            <span className="hidden h-3 w-px bg-forest/15 sm:inline-block" />
                            <span className="inline-flex items-center gap-1.5">
                              <Trees className="h-3.5 w-3.5 shrink-0 text-terracotta" />
                              <span>Lush Jungle Garden View</span>
                            </span>
                          </div>

                          <p className="mt-3.5 line-clamp-3 text-sm leading-relaxed text-charcoal-muted">
                            {normalizeCabanaDescription(cabana.description)}
                          </p>

                          {/* Capacity hint if guest selected more than maxGuests */}
                          {!fitsGuests && activeSearch && (
                            <p className="mt-2.5 rounded-xl bg-terracotta-50 px-3.5 py-2 text-xs font-medium text-terracotta-700">
                              Note: This cabana accommodates up to{' '}
                              {cabana.maxGuests} guests (you selected{' '}
                              {activeSearch.guests}).
                            </p>
                          )}

                          {/* Amenities Badges with Lucide Icons */}
                          {cabana.amenities.length > 0 && (
                            <div className="mt-4">
                              <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-forest/65">
                                Signature Amenities
                              </p>
                              <div className="mt-2.5 flex flex-wrap gap-1.5">
                                {cabana.amenities.slice(0, 6).map((amenity) => {
                                  const displayAmenity =
                                    normalizeAmenityLabel(amenity);
                                  const Icon = getAmenityIcon(displayAmenity);
                                  return (
                                    <span
                                      key={amenity}
                                      className="inline-flex items-center gap-1.5 rounded-full border border-forest/10 bg-cream px-2.5 py-1 text-xs font-medium text-forest"
                                    >
                                      <Icon className="h-3.5 w-3.5 text-terracotta" />
                                      {displayAmenity}
                                    </span>
                                  );
                                })}
                                {cabana.amenities.length > 6 && (
                                  <button
                                    type="button"
                                    onClick={() => onViewDetails(cabana)}
                                    className="inline-flex items-center rounded-full border border-terracotta/30 bg-terracotta-50 px-2.5 py-1 text-xs font-semibold text-terracotta-700 hover:bg-terracotta-100"
                                  >
                                    +{cabana.amenities.length - 6} more
                                  </button>
                                )}
                              </div>
                            </div>
                          )}
                        </div>

                        {/* Pricing & Actions Footer */}
                        {(() => {
                          const nightlyLKR = convertUsdToLkr(cabana.priceUSD);
                          const nightlyParts = getPriceParts(
                            cabana.priceUSD,
                            nightlyLKR
                          );
                          return (
                            <div className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-forest/10 pt-5 sm:flex-nowrap">
                              <div className="shrink-0">
                                <span className="block text-[11px] font-semibold uppercase tracking-[0.18em] text-charcoal-muted">
                                  Nightly Rate
                                </span>
                                <div className="mt-0.5 flex shrink-0 items-baseline gap-1.5 whitespace-nowrap">
                                  {currency === 'LKR' ? (
                                    <>
                                      <span className="text-base font-medium text-stone-600">
                                        {nightlyParts.prefix}
                                      </span>
                                      <span className="font-serif text-2xl font-semibold text-[#1B362D] xl:text-3xl">
                                        {nightlyParts.amount}
                                      </span>
                                    </>
                                  ) : (
                                    <span className="font-serif text-3xl font-semibold text-[#1B362D] xl:text-4xl">
                                      {nightlyParts.prefix}
                                      {nightlyParts.amount}
                                    </span>
                                  )}
                                  <span className="whitespace-nowrap text-xs text-stone-500">
                                    / night
                                  </span>
                                </div>
                                {nights > 0 && (
                                  <p className="mt-1 whitespace-nowrap text-xs font-medium text-terracotta-700">
                                    Est. {nights}{' '}
                                    {nights === 1 ? 'night' : 'nights'}:{' '}
                                    {formatPrice(
                                      cabana.priceUSD * nights,
                                      nightlyLKR * nights
                                    )}
                                  </p>
                                )}
                              </div>

                              <div className="flex shrink-0 flex-wrap items-center gap-2 sm:flex-nowrap">
                                <button
                                  type="button"
                                  onClick={() => onViewDetails(cabana)}
                                  className="btn-outline shrink-0 whitespace-nowrap px-4 py-2.5 text-xs xl:px-5 xl:text-sm"
                                >
                                  <Eye className="h-4 w-4 shrink-0" />
                                  View Details
                                </button>
                                <button
                                  type="button"
                                  onClick={() => onBookCabana(cabana)}
                                  className="btn-terracotta shrink-0 whitespace-nowrap px-4 py-2.5 text-xs xl:px-5 xl:text-sm"
                                >
                                  <CalendarCheck className="h-4 w-4 shrink-0" />
                                  Book This Cabana
                                </button>
                              </div>
                            </div>
                          );
                        })()}
                      </div>
                    </div>
                  </motion.article>
                );
              })}

              {/* 2. COMING SOON / UPCOMING CABANAS — Attractive Preview Grid */}
              {upcomingCabanas.length > 0 && (
                <div>
                  <div className="mb-6 flex flex-col justify-between gap-2 sm:flex-row sm:items-end">
                    <div>
                      <span className="eyebrow-label">Opening Soon</span>
                      <h3 className="mt-1 font-serif text-2xl font-medium text-forest sm:text-3xl">
                        Upcoming Forest Sanctuaries
                      </h3>
                    </div>
                    <p className="text-xs text-charcoal-muted sm:text-sm">
                      Join our early-access waitlist via WhatsApp for opening
                      dates & launch rates.
                    </p>
                  </div>

                  <div className="grid gap-7 md:grid-cols-2">
                    {upcomingCabanas.map((cabana, idx) => {
                      const rawCover = cabana.images[0] || '';
                      const coverImage = rawCover
                        ? sanitizeTropicalCabanaImage(rawCover)
                        : 'https://images.unsplash.com/photo-1728049006339-1cc328a28ab0?auto=format&fit=crop&w=1400&q=80';
                      const whatsappHref = buildWhatsAppUrl(
                        settings.whatsappNumber,
                        `Ayubowan! I would love to be notified when "${cabana.name}" opens for bookings at Jungle Life in Sigiriya.`
                      );

                      return (
                        <motion.article
                          key={cabana._id}
                          initial={{ opacity: 0, y: 24 }}
                          whileInView={{ opacity: 1, y: 0 }}
                          viewport={{ once: true, amount: 0.15 }}
                          transition={{ duration: 0.55, delay: idx * 0.1 }}
                          className="card-luxury group flex flex-col overflow-hidden rounded-3xl transition-all duration-300 hover:border-[#C88A55]/50"
                        >
                          {/* Preview Image */}
                          <div
                            onClick={() => onViewDetails(cabana)}
                            className="relative h-64 cursor-pointer overflow-hidden bg-forest-900 sm:h-72"
                          >
                            <SmartImage
                              src={coverImage}
                              alt={cabana.name}
                              className="h-full w-full object-cover transition-transform duration-700 ease-out group-hover:scale-105"
                            />
                            <div className="absolute inset-0 bg-gradient-to-t from-forest-950/75 via-forest-950/20 to-transparent" />

                            {/* Frosted Glass Phase 2 / Status Badge */}
                            <div className="absolute left-4 top-4 inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-[#1B362D]/80 px-3.5 py-1.5 text-[11px] font-semibold uppercase tracking-[0.16em] text-cream backdrop-blur-md">
                              <Bell className="h-3 w-3 shrink-0 text-gold-light" />
                              <span>
                                {cabana.status === 'Coming Soon'
                                  ? 'PHASE 2 • OPENING SOON'
                                  : cabana.status}
                              </span>
                            </div>

                            {/* Capacity Badge */}
                            <div className="absolute bottom-4 left-4 inline-flex items-center gap-1.5 rounded-full bg-white/15 px-3 py-1 text-xs font-medium text-cream backdrop-blur-md">
                              <Users className="h-3.5 w-3.5" />
                              Max {cabana.maxGuests} Guests
                            </div>

                            {/* Rates Announced Soon Badge (hides price estimates on upcoming cabanas) */}
                            <div className="absolute bottom-4 right-4 inline-flex items-center gap-1.5 rounded-full border border-[#C88A55]/45 bg-forest-950/75 px-3 py-1 text-[11px] font-semibold tracking-wide text-gold-light backdrop-blur-md">
                              <Sparkles className="h-3 w-3 shrink-0 text-[#C88A55]" />
                              <span>
                                {cabana.status === 'Coming Soon'
                                  ? 'Rates Announced Soon'
                                  : 'Temporarily Unavailable'}
                              </span>
                            </div>
                          </div>

                          {/* Card Body */}
                          <div className="flex flex-1 flex-col justify-between p-6 sm:p-7">
                            <div>
                              <h4 className="font-serif text-2xl font-medium text-forest sm:text-3xl">
                                {cabana.name}
                              </h4>
                              <p className="mt-1.5 font-serif text-base italic text-terracotta-700">
                                {cabana.tagline}
                              </p>
                              <p className="mt-3 text-sm leading-relaxed text-charcoal-muted">
                                {getCleanUpcomingDescription(cabana)}
                              </p>

                              {/* Teaser amenities */}
                              {cabana.amenities.length > 0 && (
                                <div className="mt-4 flex flex-wrap gap-1.5">
                                  {cabana.amenities.slice(0, 3).map((item) => {
                                    const Icon = getAmenityIcon(item);
                                    return (
                                      <span
                                        key={item}
                                        className="inline-flex items-center gap-1 rounded-full bg-cream px-2.5 py-1 text-[11px] font-medium text-forest/85"
                                      >
                                        <Icon className="h-3 w-3 text-terracotta" />
                                        {item}
                                      </span>
                                    );
                                  })}
                                </div>
                              )}
                            </div>

                            <div className="mt-6 flex flex-col gap-2.5 border-t border-forest/10 pt-5 sm:flex-row">
                              <button
                                type="button"
                                onClick={() => onViewDetails(cabana)}
                                className="btn-outline whitespace-nowrap py-2.5 text-xs sm:flex-initial"
                              >
                                <Eye className="h-3.5 w-3.5" />
                                Explore Concept
                              </button>
                              <a
                                href={whatsappHref}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="btn-primary flex-1 whitespace-nowrap py-2.5 text-xs sm:text-sm"
                              >
                                <MessageCircle className="h-4 w-4 text-gold-light" />
                                Join Priority Waitlist
                              </a>
                            </div>
                          </div>
                        </motion.article>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
