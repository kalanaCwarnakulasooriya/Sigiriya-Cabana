import { motion } from 'framer-motion';
import {
  AlertCircle,
  Bell,
  CalendarCheck,
  CheckCircle2,
  Eye,
  MessageCircle,
  RefreshCw,
  Sparkles,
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
} from '@/utils/resortHelpers';
import type { AvailabilitySearch } from './HeroSection';
import type { Cabana } from '@/types';

interface CabanasSectionProps {
  cabanas: Cabana[];
  isLoading: boolean;
  error: string | null;
  onRetry: () => void;
  activeSearch: AvailabilitySearch | null;
  onClearSearch: () => void;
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
  onViewDetails,
  onBookCabana,
}: CabanasSectionProps) {
  const { formatPrice } = useCurrency();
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

        {/* Active Hero Search Ribbon */}
        {activeSearch && nights > 0 && (
          <motion.div
            initial={{ opacity: 0, y: -10 }}
            animate={{ opacity: 1, y: 0 }}
            className="mx-auto mt-8 flex max-w-3xl flex-wrap items-center justify-between gap-3 rounded-2xl border border-terracotta/30 bg-terracotta-50 px-5 py-3.5 text-sm text-forest"
          >
            <div className="flex flex-wrap items-center gap-2">
              <CheckCircle2 className="h-4 w-4 shrink-0 text-terracotta-600" />
              <span>
                Checking stays for{' '}
                <strong>
                  {activeSearch.checkIn} → {activeSearch.checkOut}
                </strong>{' '}
                ({nights} {nights === 1 ? 'night' : 'nights'} &middot;{' '}
                {activeSearch.guests}{' '}
                {activeSearch.guests === 1 ? 'guest' : 'guests'})
              </span>
            </div>
            <button
              type="button"
              onClick={onClearSearch}
              className="inline-flex items-center gap-1 rounded-full border border-forest/15 bg-white px-3 py-1 text-xs font-medium text-forest hover:bg-cream-soft"
            >
              <X className="h-3 w-3" />
              Clear
            </button>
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
                          images={cabana.images}
                          alt={cabana.name}
                          heightClass="h-80 sm:h-[420px] lg:h-full lg:min-h-[500px]"
                          onImageClick={() => onViewDetails(cabana)}
                        />

                        {/* Status Badge */}
                        <div className="absolute left-4 top-4 z-10 inline-flex items-center gap-1.5 rounded-full bg-forest/90 px-3.5 py-1.5 text-xs font-semibold tracking-wide text-cream backdrop-blur-md">
                          <span className="h-2 w-2 rounded-full bg-emerald-400" />
                          Available Now
                        </div>
                      </div>

                      {/* Right: Details, Amenities & Direct Booking */}
                      <div className="flex flex-col justify-between p-6 sm:p-8 lg:col-span-6 lg:p-10">
                        <div>
                          <div className="flex flex-wrap items-center gap-3 text-xs font-semibold uppercase tracking-[0.18em] text-terracotta-600">
                            <span>Flagship Sanctuary</span>
                            <span className="h-1 w-1 rounded-full bg-terracotta/50" />
                            <span className="inline-flex items-center gap-1 text-forest/75">
                              <Users className="h-3.5 w-3.5" />
                              Up to {cabana.maxGuests} Guests
                            </span>
                          </div>

                          <h3 className="mt-3 font-serif text-3xl font-medium text-forest sm:text-4xl">
                            {cabana.name}
                          </h3>

                          <p className="mt-2 font-serif text-lg italic text-terracotta-700">
                            {cabana.tagline}
                          </p>

                          <p className="mt-4 text-sm leading-relaxed text-charcoal-muted">
                            {cabana.description}
                          </p>

                          {/* Capacity hint if guest selected more than maxGuests */}
                          {!fitsGuests && activeSearch && (
                            <p className="mt-3 rounded-xl bg-terracotta-50 px-3.5 py-2 text-xs font-medium text-terracotta-700">
                              Note: This cabana accommodates up to{' '}
                              {cabana.maxGuests} guests (you selected{' '}
                              {activeSearch.guests}).
                            </p>
                          )}

                          {/* Amenities Badges with Lucide Icons */}
                          {cabana.amenities.length > 0 && (
                            <div className="mt-6">
                              <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-forest/65">
                                Signature Amenities
                              </p>
                              <div className="mt-3 flex flex-wrap gap-2">
                                {cabana.amenities.slice(0, 6).map((amenity) => {
                                  const Icon = getAmenityIcon(amenity);
                                  return (
                                    <span
                                      key={amenity}
                                      className="inline-flex items-center gap-1.5 rounded-full border border-forest/10 bg-cream px-3 py-1.5 text-xs font-medium text-forest"
                                    >
                                      <Icon className="h-3.5 w-3.5 text-terracotta" />
                                      {amenity}
                                    </span>
                                  );
                                })}
                                {cabana.amenities.length > 6 && (
                                  <button
                                    type="button"
                                    onClick={() => onViewDetails(cabana)}
                                    className="inline-flex items-center rounded-full border border-terracotta/30 bg-terracotta-50 px-3 py-1.5 text-xs font-semibold text-terracotta-700 hover:bg-terracotta-100"
                                  >
                                    +{cabana.amenities.length - 6} more
                                  </button>
                                )}
                              </div>
                            </div>
                          )}
                        </div>

                        {/* Pricing & Actions Footer */}
                        <div className="mt-8 flex flex-col gap-5 border-t border-forest/10 pt-6 sm:flex-row sm:items-end sm:justify-between">
                          <div>
                            <span className="text-[11px] font-semibold uppercase tracking-[0.18em] text-charcoal-muted">
                              Nightly Rate
                            </span>
                            <div className="mt-0.5 flex items-baseline gap-1.5">
                              <span className="font-serif text-3xl font-semibold text-forest sm:text-4xl">
                                {formatPrice(cabana.priceUSD, cabana.priceLKR)}
                              </span>
                              <span className="text-xs text-charcoal-muted">
                                / night
                              </span>
                            </div>
                            {nights > 0 && (
                              <p className="mt-1 text-xs font-medium text-terracotta-700">
                                Est. {nights} nights:{' '}
                                {formatPrice(
                                  cabana.priceUSD * nights,
                                  cabana.priceLKR * nights
                                )}
                              </p>
                            )}
                          </div>

                          <div className="flex flex-wrap items-center gap-3">
                            <button
                              type="button"
                              onClick={() => onViewDetails(cabana)}
                              className="btn-outline flex-1 sm:flex-initial"
                            >
                              <Eye className="h-4 w-4" />
                              View Details
                            </button>
                            <button
                              type="button"
                              onClick={() => onBookCabana(cabana)}
                              className="btn-terracotta flex-1 sm:flex-initial"
                            >
                              <CalendarCheck className="h-4 w-4" />
                              Book This Cabana
                            </button>
                          </div>
                        </div>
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
                      const coverImage =
                        !rawCover ||
                        rawCover.includes('photo-1602002418082-a4443e081dd1')
                          ? 'https://images.unsplash.com/photo-1728049006339-1cc328a28ab0?auto=format&fit=crop&w=1400&q=80'
                          : rawCover;
                      const whatsappHref = buildWhatsAppUrl(
                        settings.whatsappNumber,
                        `Ayubowan! I would love to be notified when "${cabana.name}" opens for bookings at Sigiriya Cabana.`
                      );

                      return (
                        <motion.article
                          key={cabana._id}
                          initial={{ opacity: 0, y: 24 }}
                          whileInView={{ opacity: 1, y: 0 }}
                          viewport={{ once: true, amount: 0.15 }}
                          transition={{ duration: 0.55, delay: idx * 0.1 }}
                          className="card-luxury group flex flex-col overflow-hidden rounded-3xl"
                        >
                          {/* Preview Image */}
                          <div
                            onClick={() => onViewDetails(cabana)}
                            className="relative h-64 cursor-pointer overflow-hidden bg-forest-900 sm:h-72"
                          >
                            <SmartImage
                              src={coverImage}
                              alt={cabana.name}
                              className="h-full w-full object-cover transition-transform duration-700 group-hover:scale-105"
                            />
                            <div className="absolute inset-0 bg-gradient-to-t from-forest-950/75 via-forest-950/20 to-transparent" />

                            {/* Coming Soon / Maintenance Badge */}
                            <div className="absolute left-4 top-4 inline-flex items-center gap-1.5 rounded-full border border-gold/45 bg-forest-950/75 px-3.5 py-1.5 text-xs font-semibold uppercase tracking-[0.16em] text-gold-light backdrop-blur-md">
                              <Bell className="h-3.5 w-3.5" />
                              {cabana.status}
                            </div>

                            {/* Capacity Badge */}
                            <div className="absolute bottom-4 left-4 inline-flex items-center gap-1.5 rounded-full bg-white/15 px-3 py-1 text-xs font-medium text-cream backdrop-blur-md">
                              <Users className="h-3.5 w-3.5" />
                              Up to {cabana.maxGuests} Guests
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
                              <p className="mt-3 line-clamp-3 text-sm leading-relaxed text-charcoal-muted">
                                {cabana.description}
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
                                className="btn-outline py-2.5 text-xs sm:flex-initial"
                              >
                                <Eye className="h-3.5 w-3.5" />
                                Preview
                              </button>
                              <a
                                href={whatsappHref}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="btn-primary flex-1 py-2.5 text-xs sm:text-sm"
                              >
                                <MessageCircle className="h-4 w-4 text-gold-light" />
                                Notify Me / Inquire via WhatsApp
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
