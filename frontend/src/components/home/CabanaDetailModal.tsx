import { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  CalendarCheck,
  ChevronLeft,
  ChevronRight,
  MessageCircle,
  Users,
  X,
} from 'lucide-react';
import { useCurrency } from '@/context/CurrencyContext';
import { useSettings } from '@/context/SettingsContext';
import { SmartImage } from '@/components/common/SmartImage';
import {
  buildWhatsAppUrl,
  calculateNights,
  getAmenityIcon,
} from '@/utils/resortHelpers';
import type { AvailabilitySearch } from './HeroSection';
import type { Cabana } from '@/types';

interface CabanaDetailModalProps {
  cabana: Cabana | null;
  activeSearch: AvailabilitySearch | null;
  onClose: () => void;
  onBookCabana: (cabana: Cabana) => void;
}

export function CabanaDetailModal({
  cabana,
  activeSearch,
  onClose,
  onBookCabana,
}: CabanaDetailModalProps) {
  const { formatPrice } = useCurrency();
  const { settings } = useSettings();
  const [photoIndex, setPhotoIndex] = useState(0);

  useEffect(() => {
    setPhotoIndex(0);
  }, [cabana?._id]);

  useEffect(() => {
    if (!cabana) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    document.body.style.overflow = 'hidden';
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      document.body.style.overflow = '';
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [cabana, onClose]);

  const images =
    cabana && cabana.images.length > 0
      ? cabana.images.map((img) =>
          img.includes('photo-1602002418082-a4443e081dd1')
            ? 'https://images.unsplash.com/photo-1728049006339-1cc328a28ab0?auto=format&fit=crop&w=1400&q=80'
            : img
        )
      : [
          'https://images.unsplash.com/photo-1728049006339-1cc328a28ab0?auto=format&fit=crop&w=1400&q=80',
        ];

  const nights = activeSearch
    ? calculateNights(activeSearch.checkIn, activeSearch.checkOut)
    : 0;

  return (
    <AnimatePresence>
      {cabana && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="cabana-modal-title"
          className="fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-6"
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
            className="relative z-10 flex max-h-[90vh] w-full max-w-4xl flex-col overflow-hidden rounded-3xl border border-gold/25 bg-cream shadow-2xl"
          >
            {/* Close Button */}
            <button
              type="button"
              onClick={onClose}
              aria-label="Close cabana details"
              className="absolute right-4 top-4 z-20 flex h-10 w-10 items-center justify-center rounded-full border border-white/25 bg-forest-950/65 text-cream backdrop-blur-md transition-colors hover:bg-forest-950"
            >
              <X className="h-5 w-5" />
            </button>

            <div className="overflow-y-auto">
              {/* Main Gallery Stage */}
              <div className="relative h-64 bg-forest-900 sm:h-96">
                <SmartImage
                  src={images[photoIndex]}
                  alt={`${cabana.name} — view ${photoIndex + 1}`}
                  className="h-full w-full object-cover"
                />
                <div className="pointer-events-none absolute inset-x-0 bottom-0 h-24 bg-gradient-to-t from-forest-950/70 to-transparent" />

                <span
                  className={`absolute left-4 top-4 inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-semibold backdrop-blur-md ${
                    cabana.status === 'Available'
                      ? 'bg-forest/90 text-cream'
                      : 'border border-gold/40 bg-forest-950/75 text-gold-light'
                  }`}
                >
                  {cabana.status === 'Available' && (
                    <span className="h-2 w-2 rounded-full bg-emerald-400" />
                  )}
                  {cabana.status}
                </span>

                {images.length > 1 && (
                  <>
                    <button
                      type="button"
                      onClick={() =>
                        setPhotoIndex((p) =>
                          p === 0 ? images.length - 1 : p - 1
                        )
                      }
                      aria-label="Previous photo"
                      className="absolute left-3 top-1/2 flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-full bg-forest-950/60 text-cream hover:bg-forest-950/85"
                    >
                      <ChevronLeft className="h-4 w-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        setPhotoIndex((p) =>
                          p === images.length - 1 ? 0 : p + 1
                        )
                      }
                      aria-label="Next photo"
                      className="absolute right-3 top-1/2 flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-full bg-forest-950/60 text-cream hover:bg-forest-950/85"
                    >
                      <ChevronRight className="h-4 w-4" />
                    </button>
                  </>
                )}
              </div>

              {/* Thumbnail Strip */}
              {images.length > 1 && (
                <div className="flex gap-2.5 overflow-x-auto border-b border-forest/10 bg-white px-6 py-3">
                  {images.map((img, idx) => (
                    <button
                      key={`${img}-${idx}`}
                      type="button"
                      onClick={() => setPhotoIndex(idx)}
                      className={`h-14 w-20 shrink-0 overflow-hidden rounded-xl border-2 transition-all ${
                        idx === photoIndex
                          ? 'border-terracotta ring-2 ring-terracotta/25'
                          : 'border-transparent opacity-65 hover:opacity-100'
                      }`}
                    >
                      <SmartImage
                        src={img}
                        alt={`${cabana.name} thumbnail ${idx + 1}`}
                        className="h-full w-full object-cover"
                      />
                    </button>
                  ))}
                </div>
              )}

              {/* Body Details */}
              <div className="p-6 sm:p-8">
                <div className="flex flex-wrap items-start justify-between gap-4">
                  <div>
                    <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.18em] text-terracotta-600">
                      <Users className="h-3.5 w-3.5" />
                      Up to {cabana.maxGuests} Guests
                    </div>
                    <h2
                      id="cabana-modal-title"
                      className="mt-2 font-serif text-3xl font-medium text-forest sm:text-4xl"
                    >
                      {cabana.name}
                    </h2>
                    <p className="mt-1 font-serif text-lg italic text-terracotta-700">
                      {cabana.tagline}
                    </p>
                  </div>

                  <div className="rounded-2xl border border-forest/10 bg-white px-5 py-3 text-right">
                    {cabana.status === 'Available' ? (
                      <>
                        <span className="block text-[10px] font-semibold uppercase tracking-[0.18em] text-charcoal-muted">
                          Nightly Rate
                        </span>
                        <span className="font-serif text-3xl font-semibold text-forest">
                          {formatPrice(cabana.priceUSD, cabana.priceLKR)}
                        </span>
                        {nights > 0 && (
                          <span className="block text-xs font-medium text-terracotta-700">
                            {nights} {nights === 1 ? 'night' : 'nights'}:{' '}
                            {formatPrice(
                              cabana.priceUSD * nights,
                              cabana.priceLKR * nights
                            )}
                          </span>
                        )}
                      </>
                    ) : (
                      <>
                        <span className="block text-[10px] font-semibold uppercase tracking-[0.18em] text-terracotta-600">
                          {cabana.status === 'Coming Soon'
                            ? 'Opening Soon'
                            : cabana.status}
                        </span>
                        <span className="mt-0.5 block font-serif text-2xl font-semibold text-forest">
                          {cabana.status === 'Coming Soon'
                            ? 'Rates Announced Soon'
                            : 'Temporarily Unavailable'}
                        </span>
                      </>
                    )}
                  </div>
                </div>

                <p className="mt-5 text-sm leading-relaxed text-charcoal-muted sm:text-base">
                  {cabana.description}
                </p>

                {/* Complete Amenities Grid */}
                {cabana.amenities.length > 0 && (
                  <div className="mt-7">
                    <h3 className="text-xs font-semibold uppercase tracking-[0.2em] text-forest">
                      Included Amenities & Comforts
                    </h3>
                    <div className="mt-3.5 grid gap-2.5 sm:grid-cols-2 md:grid-cols-3">
                      {cabana.amenities.map((amenity) => {
                        const Icon = getAmenityIcon(amenity);
                        return (
                          <div
                            key={amenity}
                            className="flex items-center gap-2.5 rounded-xl border border-forest/10 bg-white px-3.5 py-2.5 text-xs font-medium text-forest"
                          >
                            <Icon className="h-4 w-4 shrink-0 text-terracotta" />
                            <span>{amenity}</span>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}

                {/* Modal Action Bar */}
                <div className="mt-8 flex flex-col items-center justify-between gap-4 border-t border-forest/10 pt-6 sm:flex-row">
                  <p className="text-xs text-charcoal-muted">
                    Complimentary organic Ceylon breakfast & Starlink Wi-Fi
                    included with every stay.
                  </p>

                  {cabana.status === 'Available' ? (
                    <button
                      type="button"
                      onClick={() => {
                        onClose();
                        onBookCabana(cabana);
                      }}
                      className="btn-terracotta w-full sm:w-auto"
                    >
                      <CalendarCheck className="h-4 w-4" />
                      Book This Cabana
                    </button>
                  ) : (
                    <a
                      href={buildWhatsAppUrl(
                        settings.whatsappNumber,
                        `Ayubowan! Please notify me when "${cabana.name}" becomes available for booking.`
                      )}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="btn-primary w-full sm:w-auto"
                    >
                      <MessageCircle className="h-4 w-4 text-gold-light" />
                      Notify Me via WhatsApp
                    </a>
                  )}
                </div>
              </div>
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
