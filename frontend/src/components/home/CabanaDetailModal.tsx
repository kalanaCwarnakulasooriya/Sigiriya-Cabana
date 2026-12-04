import { useEffect, useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  Bell,
  CalendarCheck,
  ChevronLeft,
  ChevronRight,
  Maximize2,
  MessageCircle,
  Mountain,
  TreePine,
  Trees,
  Users,
  Waves,
  X,
  type LucideIcon,
} from 'lucide-react';
import { useCurrency } from '@/context/CurrencyContext';
import { useSettings } from '@/context/SettingsContext';
import { SmartImage } from '@/components/common/SmartImage';
import {
  buildWhatsAppUrl,
  calculateNights,
  getAmenityIcon,
  normalizeAmenityLabel,
  normalizeCabanaDescription,
} from '@/utils/resortHelpers';
import type { AvailabilitySearch } from './HeroSection';
import type { Cabana } from '@/types';

interface CabanaDetailModalProps {
  cabana: Cabana | null;
  activeSearch: AvailabilitySearch | null;
  onClose: () => void;
  onBookCabana: (cabana: Cabana) => void;
}

interface QuickSpecItem {
  icon: LucideIcon;
  label: string;
}

const FALLBACK_JUNGLE_IMAGE =
  'https://images.unsplash.com/photo-1728049006339-1cc328a28ab0?auto=format&fit=crop&w=1400&q=80';
const KANDALAMA_FOREST_INTERIOR_IMAGE =
  '/images/kandalama-treehouse-interior.jpg';

const sanitizeCabanaImage = (img: string): string => {
  if (img.includes('photo-1602002418082-a4443e081dd1')) {
    return FALLBACK_JUNGLE_IMAGE;
  }
  if (img.includes('photo-1596394516093-501ba68a0ba6')) {
    return KANDALAMA_FOREST_INTERIOR_IMAGE;
  }
  return img;
};

const getQuickSpecs = (cabana: Cabana): QuickSpecItem[] => {
  const guestSpec: QuickSpecItem = {
    icon: Users,
    label: `Up to ${cabana.maxGuests} ${cabana.maxGuests === 1 ? 'Guest' : 'Guests'}`,
  };

  if (cabana.slug === 'lion-rock-canopy-cabana') {
    return [
      guestSpec,
      { icon: Maximize2, label: '85 m² Sanctuary' },
      { icon: Mountain, label: 'Direct Lion Rock View' },
    ];
  }

  if (cabana.slug === 'kandalama-mist-treehouse') {
    return [
      guestSpec,
      { icon: TreePine, label: 'Elevated Canopy Deck' },
      { icon: Trees, label: 'Sigiriya Forest Buffer' },
    ];
  }

  if (cabana.slug === 'pidurangala-horizon-villa') {
    return [
      guestSpec,
      { icon: Waves, label: 'Infinity Salt Plunge Pool' },
      { icon: Mountain, label: 'Pidurangala Ridge Views' },
    ];
  }

  return [
    guestSpec,
    { icon: TreePine, label: 'Private Timber Veranda' },
    { icon: Trees, label: 'Sigiriya Forest Buffer' },
  ];
};

export function CabanaDetailModal({
  cabana,
  activeSearch,
  onClose,
  onBookCabana,
}: CabanaDetailModalProps) {
  const { currency, convertUsdToLkr, formatPrice, getPriceParts } =
    useCurrency();
  const { settings } = useSettings();
  const [photoIndex, setPhotoIndex] = useState(0);

  const images = useMemo(() => {
    if (!cabana || cabana.images.length === 0) {
      return [FALLBACK_JUNGLE_IMAGE];
    }
    return cabana.images.map(sanitizeCabanaImage);
  }, [cabana]);

  useEffect(() => {
    setPhotoIndex(0);
  }, [cabana?._id]);

  useEffect(() => {
    if (!cabana) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      } else if (e.key === 'ArrowLeft' && images.length > 1) {
        setPhotoIndex((p) => (p === 0 ? images.length - 1 : p - 1));
      } else if (e.key === 'ArrowRight' && images.length > 1) {
        setPhotoIndex((p) => (p === images.length - 1 ? 0 : p + 1));
      }
    };
    document.body.style.overflow = 'hidden';
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      document.body.style.overflow = '';
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [cabana, onClose, images.length]);

  const nights = activeSearch
    ? calculateNights(activeSearch.checkIn, activeSearch.checkOut)
    : 0;

  const quickSpecs = cabana ? getQuickSpecs(cabana) : [];

  const goPrev = () => {
    setPhotoIndex((p) => (p === 0 ? images.length - 1 : p - 1));
  };

  const goNext = () => {
    setPhotoIndex((p) => (p === images.length - 1 ? 0 : p + 1));
  };

  return (
    <AnimatePresence>
      {cabana && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="cabana-modal-title"
          className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-6"
        >
          {/* Backdrop */}
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
            className="absolute inset-0 bg-forest-950/75 backdrop-blur-sm"
          />

          {/* Modal Dialog */}
          <motion.div
            initial={{ opacity: 0, scale: 0.95, y: 18 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.96, y: 12 }}
            transition={{ duration: 0.28, ease: 'easeOut' }}
            className="relative z-10 flex max-h-[92vh] w-full max-w-4xl flex-col overflow-hidden rounded-3xl border border-gold/25 bg-[#FAF8F5] shadow-2xl"
          >
            {/* Close Button */}
            <button
              type="button"
              onClick={onClose}
              aria-label="Close cabana details"
              className="absolute right-4 top-4 z-30 flex h-10 w-10 items-center justify-center rounded-full border border-white/25 bg-forest-950/65 text-cream backdrop-blur-md transition-colors hover:bg-forest-950"
            >
              <X className="h-5 w-5" />
            </button>

            {/* Scrollable Body with Sticky Frosted Footer */}
            <div className="flex-1 overflow-y-auto">
              {/* Main Hero Gallery Stage with Floating Glass Thumbnail Strip */}
              <div className="group relative h-72 bg-forest-900 sm:h-[400px]">
                <AnimatePresence mode="wait">
                  <motion.div
                    key={`${images[photoIndex]}-${photoIndex}`}
                    initial={{ opacity: 0.35 }}
                    animate={{ opacity: 1 }}
                    exit={{ opacity: 0.35 }}
                    transition={{ duration: 0.35, ease: 'easeOut' }}
                    className="h-full w-full overflow-hidden"
                  >
                    <SmartImage
                      src={images[photoIndex]}
                      alt={`${cabana.name} — view ${photoIndex + 1}`}
                      className="h-full w-full object-cover"
                    />
                  </motion.div>
                </AnimatePresence>

                {/* Subtle Bottom Dark Gradient */}
                <div className="pointer-events-none absolute inset-x-0 bottom-0 h-32 bg-gradient-to-t from-black/70 via-black/20 to-transparent" />

                {/* Top-Left Status Pill */}
                <span
                  className={`absolute left-4 top-4 z-10 inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 backdrop-blur-md ${
                    cabana.status === 'Available'
                      ? 'bg-forest/90 text-xs font-semibold tracking-wide text-cream'
                      : 'border border-white/15 bg-[#1B362D]/80 text-[11px] font-semibold uppercase tracking-[0.16em] text-cream'
                  }`}
                >
                  {cabana.status === 'Available' ? (
                    <>
                      <span className="h-2 w-2 rounded-full bg-emerald-400" />
                      Available Now
                    </>
                  ) : (
                    <>
                      <Bell className="h-3 w-3 shrink-0 text-gold-light" />
                      {cabana.status === 'Coming Soon'
                        ? 'PHASE 2 • OPENING SOON'
                        : cabana.status}
                    </>
                  )}
                </span>

                {/* Bottom Floating Glass Thumbnail Strip + Arrows & Counter */}
                {images.length > 1 && (
                  <div className="absolute inset-x-0 bottom-0 z-10 flex items-center justify-between gap-3 px-4 pb-3.5 pt-6 sm:px-6">
                    {/* Clickable Mini-Thumbnails */}
                    <div className="flex min-w-0 items-center gap-2 overflow-x-auto py-0.5">
                      {images.map((img, idx) => {
                        const isActive = idx === photoIndex;
                        return (
                          <button
                            key={`${img}-${idx}`}
                            type="button"
                            onClick={() => setPhotoIndex(idx)}
                            aria-label={`View photo ${idx + 1} of ${images.length}`}
                            aria-current={isActive ? 'true' : undefined}
                            className={`relative h-11 w-16 shrink-0 overflow-hidden rounded-lg transition-all duration-300 focus:outline-none sm:h-12 sm:w-[72px] ${
                              isActive
                                ? 'border-2 border-white ring-1 ring-gold-light opacity-100 shadow-md'
                                : 'border border-white/40 opacity-70 hover:border-white/85 hover:opacity-100'
                            }`}
                          >
                            <SmartImage
                              src={img}
                              alt={`${cabana.name} thumbnail ${idx + 1}`}
                              className="h-full w-full object-cover"
                            />
                          </button>
                        );
                      })}
                    </div>

                    {/* Subtle Prev / Counter / Next Pill */}
                    <div className="flex shrink-0 items-center gap-1 rounded-full border border-white/20 bg-forest-950/60 p-1 text-cream backdrop-blur-md">
                      <button
                        type="button"
                        onClick={goPrev}
                        aria-label="Previous photo"
                        className="flex h-7 w-7 items-center justify-center rounded-full text-cream/90 transition-colors hover:bg-white/15 hover:text-white"
                      >
                        <ChevronLeft className="h-3.5 w-3.5" />
                      </button>
                      <span className="min-w-[2.5rem] text-center text-[11px] font-medium tracking-wider text-cream/95">
                        {photoIndex + 1} / {images.length}
                      </span>
                      <button
                        type="button"
                        onClick={goNext}
                        aria-label="Next photo"
                        className="flex h-7 w-7 items-center justify-center rounded-full text-cream/90 transition-colors hover:bg-white/15 hover:text-white"
                      >
                        <ChevronRight className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                )}
              </div>

              {/* Body Details */}
              <div className="p-6 sm:px-8 sm:py-7">
                <div className="flex flex-wrap items-start justify-between gap-4">
                  <div className="min-w-0 flex-1">
                    <span className="text-[11px] font-semibold uppercase tracking-[0.2em] text-terracotta-600">
                      {cabana.status === 'Available'
                        ? 'Flagship Sanctuary'
                        : 'Phase 2 Concept Preview'}
                    </span>
                    <h2
                      id="cabana-modal-title"
                      className="mt-1.5 font-serif text-3xl font-medium text-forest sm:text-4xl"
                    >
                      {cabana.name}
                    </h2>
                    <p className="mt-1 font-serif text-lg italic text-terracotta-700">
                      {cabana.tagline}
                    </p>
                  </div>

                  <div className="shrink-0 rounded-2xl border border-forest/10 bg-white px-5 py-3 text-right shadow-luxury-sm">
                    {cabana.status === 'Available' ? (
                      (() => {
                        const nightlyLKR = convertUsdToLkr(cabana.priceUSD);
                        const nightlyParts = getPriceParts(
                          cabana.priceUSD,
                          nightlyLKR
                        );
                        return (
                          <>
                            <span className="block text-[10px] font-semibold uppercase tracking-[0.18em] text-charcoal-muted">
                              Nightly Rate
                            </span>
                            <div className="mt-0.5 flex items-baseline justify-end gap-1.5 whitespace-nowrap">
                              {currency === 'LKR' ? (
                                <>
                                  <span className="text-base font-medium text-stone-600">
                                    {nightlyParts.prefix}
                                  </span>
                                  <span className="font-serif text-2xl font-semibold text-[#1B362D] sm:text-3xl">
                                    {nightlyParts.amount}
                                  </span>
                                </>
                              ) : (
                                <span className="font-serif text-3xl font-semibold text-[#1B362D]">
                                  {nightlyParts.prefix}
                                  {nightlyParts.amount}
                                </span>
                              )}
                              <span className="whitespace-nowrap text-xs text-stone-500">
                                / night
                              </span>
                            </div>
                            {nights > 0 && (
                              <span className="mt-0.5 block whitespace-nowrap text-xs font-medium text-terracotta-700">
                                {nights} {nights === 1 ? 'night' : 'nights'}:{' '}
                                {formatPrice(
                                  cabana.priceUSD * nights,
                                  nightlyLKR * nights
                                )}
                              </span>
                            )}
                          </>
                        );
                      })()
                    ) : (
                      <>
                        <span className="block text-[10px] font-semibold uppercase tracking-[0.18em] text-terracotta-600">
                          {cabana.status === 'Coming Soon'
                            ? 'Phase 2 Opening'
                            : cabana.status}
                        </span>
                        <span className="mt-0.5 block font-serif text-xl font-semibold text-forest sm:text-2xl">
                          {cabana.status === 'Coming Soon'
                            ? 'Rates Announced Soon'
                            : 'Temporarily Unavailable'}
                        </span>
                      </>
                    )}
                  </div>
                </div>

                {/* Sleek 3-Item Quick-Specs Row */}
                <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-2 border-y border-forest/10 py-3 text-xs font-medium text-forest">
                  {quickSpecs.map((spec, idx) => {
                    const SpecIcon = spec.icon;
                    return (
                      <div
                        key={spec.label}
                        className="inline-flex items-center gap-4"
                      >
                        {idx > 0 && (
                          <span className="hidden h-1 w-1 rounded-full bg-terracotta/60 sm:inline-block" />
                        )}
                        <span className="inline-flex items-center gap-1.5">
                          <SpecIcon className="h-3.5 w-3.5 shrink-0 text-terracotta" />
                          <span>{spec.label}</span>
                        </span>
                      </div>
                    );
                  })}
                </div>

                <p className="mt-4 text-sm leading-relaxed text-charcoal-muted sm:text-[15px]">
                  {normalizeCabanaDescription(cabana.description)}
                </p>

                {/* Compact Amenities Grid */}
                {cabana.amenities.length > 0 && (
                  <div className="mt-6">
                    <h3 className="text-xs font-semibold uppercase tracking-[0.2em] text-forest">
                      Included Amenities & Comforts
                    </h3>
                    <div className="mt-3 grid gap-2 sm:grid-cols-2 md:grid-cols-3">
                      {cabana.amenities.map((amenity) => {
                        const displayAmenity = normalizeAmenityLabel(amenity);
                        const Icon = getAmenityIcon(displayAmenity);
                        return (
                          <div
                            key={amenity}
                            className="flex items-center gap-2 rounded-xl border border-forest/10 bg-white px-3.5 py-2.5 text-xs font-medium text-forest"
                          >
                            <Icon className="h-3.5 w-3.5 shrink-0 text-terracotta" />
                            <span className="leading-snug">
                              {displayAmenity}
                            </span>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}
              </div>

              {/* Sticky Frosted Footer Action Bar */}
              <div className="sticky bottom-0 z-20 flex flex-col items-center justify-between gap-3 border-t border-stone-200/80 bg-[#FAF8F5]/95 px-6 py-4 backdrop-blur-md sm:flex-row sm:px-8">
                <p className="text-center text-xs text-charcoal-muted sm:text-left">
                  Complimentary morning Ceylon bed tea &amp; Starlink Wi-Fi
                  included with every stay.
                </p>

                {cabana.status === 'Available' ? (
                  <button
                    type="button"
                    onClick={() => {
                      onClose();
                      onBookCabana(cabana);
                    }}
                    className="btn-terracotta w-full shrink-0 whitespace-nowrap sm:w-auto"
                  >
                    <CalendarCheck className="h-4 w-4" />
                    Book This Cabana
                  </button>
                ) : (
                  <a
                    href={buildWhatsAppUrl(
                      settings.whatsappNumber,
                      `Ayubowan! Please add me to the priority waitlist for "${cabana.name}" at Sigiriya Cabana.`
                    )}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="btn-primary w-full shrink-0 whitespace-nowrap sm:w-auto"
                  >
                    <MessageCircle className="h-4 w-4 text-gold-light" />
                    Join Priority Waitlist
                  </a>
                )}
              </div>
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
