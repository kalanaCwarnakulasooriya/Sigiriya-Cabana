import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import { motion } from 'framer-motion';
import {
  ArrowRight,
  ChevronDown,
  Leaf,
  MapPin,
  Sparkles,
  Trees,
  Users,
} from 'lucide-react';
import { DEFAULT_HERO_IMAGE, useSettings } from '@/context/SettingsContext';
import { useCurrency } from '@/context/CurrencyContext';
import { resolveMediaUrl } from '@/api/client';
import { fetchUnavailableDates } from '@/api/endpoints';
import {
  LuxuryDatePicker,
  findEarliestAvailableRange,
  rangeHasBlockedNight,
} from '@/components/LuxuryDatePicker';
import {
  LuxurySelect,
  type LuxurySelectOption,
} from '@/components/LuxurySelect';
import { calculateNights, formatInputDate } from '@/utils/resortHelpers';
import type { Cabana } from '@/types';

export interface AvailabilitySearch {
  checkIn: string;
  checkOut: string;
  guests: number;
}

interface HeroSectionProps {
  cabanas?: Cabana[];
  initialSearch: AvailabilitySearch;
  onCheckAvailability: (search: AvailabilitySearch) => void;
}

const FALLBACK_HERO = DEFAULT_HERO_IMAGE;
const FALLBACK_NIGHTLY_USD = 240;

const GUEST_OPTIONS: readonly LuxurySelectOption<number>[] = [
  { value: 1, label: '1 Guest' },
  { value: 2, label: '2 Guests' },
  { value: 3, label: '3 Guests' },
  { value: 4, label: '4 Guests' },
];

export function HeroSection({
  cabanas = [],
  initialSearch,
  onCheckAvailability,
}: HeroSectionProps) {
  const { settings } = useSettings();
  const { currency, usdToLkrRate, formatPrice } = useCurrency();

  const today = useMemo(() => new Date(), []);
  const todayStr = useMemo(() => formatInputDate(today), [today]);
  const tomorrowStr = useMemo(() => {
    const next = new Date(
      today.getFullYear(),
      today.getMonth(),
      today.getDate() + 1
    );
    return formatInputDate(next);
  }, [today]);

  const [checkIn, setCheckIn] = useState(initialSearch.checkIn);
  const [checkOut, setCheckOut] = useState(initialSearch.checkOut);
  const [guests, setGuests] = useState(initialSearch.guests);
  const [openPicker, setOpenPicker] = useState<'checkIn' | 'checkOut' | null>(
    null
  );
  const [blockedDates, setBlockedDates] = useState<string[]>([]);
  const [isLoadingDates, setIsLoadingDates] = useState(false);
  const hasUserEditedDatesRef = useRef(false);
  const [bgFailed, setBgFailed] = useState(false);

  const activeCabana = useMemo(
    () => cabanas.find((c) => c.status === 'Available') ?? null,
    [cabanas]
  );

  // Fetch live booked/blocked dates for the active cabana & adjust default dates if needed
  useEffect(() => {
    if (!activeCabana?._id) {
      setBlockedDates([]);
      return;
    }

    let cancelled = false;
    setIsLoadingDates(true);

    fetchUnavailableDates(activeCabana._id)
      .then((res) => {
        if (cancelled) return;
        const dates = res.blockedDates || [];
        setBlockedDates(dates);

        if (!hasUserEditedDatesRef.current) {
          const earliest = findEarliestAvailableRange(tomorrowStr, dates, 2);
          if (earliest.checkIn && earliest.checkOut) {
            setCheckIn(earliest.checkIn);
            setCheckOut(earliest.checkOut);
          }
        }
      })
      .catch(() => {
        if (!cancelled) setBlockedDates([]);
      })
      .finally(() => {
        if (!cancelled) setIsLoadingDates(false);
      });

    return () => {
      cancelled = true;
    };
  }, [activeCabana?._id, tomorrowStr]);

  useEffect(() => {
    setBgFailed(false);
  }, [settings.heroImage]);

  const heroImageUrl = bgFailed
    ? FALLBACK_HERO
    : resolveMediaUrl(settings.heroImage) || FALLBACK_HERO;

  const lowestRateCabana = useMemo(() => {
    const validCabanas = cabanas.filter((c) => c.priceUSD > 0);
    if (validCabanas.length === 0) return null;

    const available = validCabanas.filter((c) => c.status === 'Available');
    const pool = available.length > 0 ? available : validCabanas;

    return pool.reduce((lowest, current) => {
      const lowestVal =
        currency === 'LKR'
          ? lowest.priceLKR > 0
            ? lowest.priceLKR
            : lowest.priceUSD * usdToLkrRate
          : lowest.priceUSD;
      const currentVal =
        currency === 'LKR'
          ? current.priceLKR > 0
            ? current.priceLKR
            : current.priceUSD * usdToLkrRate
          : current.priceUSD;
      return currentVal < lowestVal ? current : lowest;
    });
  }, [cabanas, currency, usdToLkrRate]);

  const startingRateLabel = lowestRateCabana
    ? formatPrice(lowestRateCabana.priceUSD, lowestRateCabana.priceLKR)
    : formatPrice(FALLBACK_NIGHTLY_USD);

  const phaseStatusLabel = useMemo(() => {
    if (cabanas.length === 0) {
      return 'Phase 1 Open Now • 2 More Cabanas Coming Soon';
    }
    const openCount = cabanas.filter((c) => c.status === 'Available').length;
    const upcomingCount = cabanas.filter(
      (c) => c.status === 'Coming Soon'
    ).length;

    if (openCount === 1 && upcomingCount > 0) {
      return `Phase 1 Open Now • ${upcomingCount} More ${
        upcomingCount === 1 ? 'Cabana' : 'Cabanas'
      } Coming Soon`;
    }
    if (openCount > 0 && upcomingCount > 0) {
      return `${openCount} Cabanas Open Now • ${upcomingCount} More Coming Soon`;
    }
    return null;
  }, [cabanas]);

  const nights = calculateNights(checkIn, checkOut);

  const handleCheckInChange = (nextCheckIn: string) => {
    hasUserEditedDatesRef.current = true;
    setCheckIn(nextCheckIn);
    if (
      nextCheckIn &&
      checkOut &&
      (checkOut <= nextCheckIn ||
        rangeHasBlockedNight(nextCheckIn, checkOut, blockedDates))
    ) {
      setCheckOut('');
    }
    setOpenPicker('checkOut');
  };

  const handleCheckOutChange = (nextCheckOut: string) => {
    hasUserEditedDatesRef.current = true;
    setCheckOut(nextCheckOut);
    setOpenPicker(null);
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!checkIn) {
      setOpenPicker('checkIn');
      return;
    }
    if (
      !checkOut ||
      checkOut <= checkIn ||
      rangeHasBlockedNight(checkIn, checkOut, blockedDates)
    ) {
      setOpenPicker('checkOut');
      return;
    }
    setOpenPicker(null);
    onCheckAvailability({ checkIn, checkOut, guests });
  };

  return (
    <section
      id="home"
      className="relative flex min-h-screen flex-col justify-between bg-forest-950 pt-28 pb-12 text-cream sm:pt-32 sm:pb-16"
    >
      {/* Hidden preloader image to detect broken hero URLs gracefully */}
      <img
        src={heroImageUrl}
        alt=""
        aria-hidden="true"
        onError={() => setBgFailed(true)}
        className="hidden"
      />

      {/* Scenic Background Layer */}
      <div className="pointer-events-none absolute inset-0 overflow-hidden">
        <div
          className="absolute inset-0 scale-105 bg-cover bg-center opacity-80 transition-opacity duration-700"
          style={{ backgroundImage: `url("${heroImageUrl}")` }}
        />
        <div className="absolute inset-0 bg-gradient-to-b from-forest-950/65 via-forest-950/25 to-forest-950/75" />
      </div>

      {/* Main Hero Copy */}
      <div className="container-luxury relative z-10 my-auto flex flex-col items-center text-center">
        <motion.div
          initial={{ opacity: 0, y: 24 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.75, ease: 'easeOut' }}
          className="max-w-4xl"
        >
          <span className="inline-flex items-center gap-2 rounded-full border border-[#C88A55]/50 bg-forest-950/55 px-4 py-1.5 text-[11px] font-semibold uppercase tracking-[0.22em] text-cream backdrop-blur-md">
            <Leaf className="h-3.5 w-3.5 shrink-0 text-[#C88A55]" />
            <span>SIGIRIYA, SRI LANKA &bull; NOW OPEN FOR BOOKINGS</span>
          </span>

          <h1 className="mt-6 font-serif text-4xl font-medium leading-[1.08] text-cream drop-shadow-[0_2px_12px_rgba(11,24,20,0.55)] sm:text-6xl lg:text-7xl">
            {settings.heroTitle}
          </h1>

          <p className="mx-auto mt-6 max-w-2xl text-base font-light leading-relaxed text-cream/95 drop-shadow-[0_1px_6px_rgba(11,24,20,0.5)] sm:text-lg">
            {settings.heroSubtitle}
          </p>

          {/* Subtle Resort Highlights */}
          <div className="mt-8 flex flex-wrap items-center justify-center gap-x-6 gap-y-2.5 text-xs font-medium tracking-wide text-cream/95 drop-shadow-[0_1px_6px_rgba(11,24,20,0.55)] sm:text-sm">
            {phaseStatusLabel && (
              <>
                <span className="inline-flex items-center gap-1.5">
                  <Trees className="h-4 w-4 shrink-0 text-[#C88A55]" />
                  <span>{phaseStatusLabel}</span>
                </span>
                <span className="hidden h-1 w-1 rounded-full bg-[#C88A55]/80 sm:inline-block" />
              </>
            )}
            <span className="inline-flex items-center gap-1.5">
              <MapPin className="h-4 w-4 shrink-0 text-[#C88A55]" />
              <span>7 mins to Sigiriya Lion Rock</span>
            </span>
            <span className="hidden h-1 w-1 rounded-full bg-[#C88A55]/80 sm:inline-block" />
            <span className="inline-flex items-center gap-1.5">
              <Sparkles className="h-4 w-4 shrink-0 text-[#C88A55]" />
              <span>
                <span className="whitespace-nowrap">
                  From {startingRateLabel} / night
                </span>{' '}
                &middot; Complimentary Ceylon Bed Tea
              </span>
            </span>
          </div>
        </motion.div>

        {/* Quick Check-in / Check-out / Guests Availability Bar */}
        <motion.form
          onSubmit={handleSubmit}
          initial={{ opacity: 0, y: 28 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.8, delay: 0.2, ease: 'easeOut' }}
          className="mt-12 w-full max-w-5xl rounded-3xl border border-white/25 bg-cream/95 p-3 text-left text-charcoal shadow-2xl backdrop-blur-xl sm:p-4"
        >
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-12 lg:items-stretch">
            {/* Check-in */}
            <LuxuryDatePicker
              id="hero-check-in"
              label="Check-in"
              placeholder="Select check-in"
              value={checkIn}
              onChange={handleCheckInChange}
              minDate={todayStr}
              disabledDates={blockedDates}
              isLoadingDates={isLoadingDates}
              showLegend
              rangeStart={checkIn}
              rangeEnd={checkOut}
              mode="checkIn"
              variant="hero"
              isOpen={openPicker === 'checkIn'}
              onOpenChange={(open) =>
                setOpenPicker((prev) =>
                  open ? 'checkIn' : prev === 'checkIn' ? null : prev
                )
              }
              className="lg:col-span-3"
            />

            {/* Check-out */}
            <LuxuryDatePicker
              id="hero-check-out"
              label="Check-out"
              placeholder="Select check-out"
              value={checkOut}
              onChange={handleCheckOutChange}
              minDate={checkIn || todayStr}
              disabledDates={blockedDates}
              isLoadingDates={isLoadingDates}
              showLegend
              rangeStart={checkIn}
              rangeEnd={checkOut}
              mode="checkOut"
              variant="hero"
              isOpen={openPicker === 'checkOut'}
              onOpenChange={(open) =>
                setOpenPicker((prev) =>
                  open ? 'checkOut' : prev === 'checkOut' ? null : prev
                )
              }
              className="lg:col-span-3"
            />

            {/* Guests */}
            <LuxurySelect
              id="hero-guests"
              label="Guests"
              icon={Users}
              variant="hero"
              value={guests}
              options={GUEST_OPTIONS}
              onChange={setGuests}
              className="lg:col-span-2"
            />

            {/* CTA */}
            <div className="lg:col-span-4">
              <button
                type="submit"
                className="btn-terracotta group inline-flex h-full w-full items-center justify-center gap-2 whitespace-nowrap rounded-2xl px-5 py-4 text-sm font-semibold shadow-gold-glow"
              >
                <span>
                  Book Now
                  {nights > 0
                    ? ` (${nights} ${nights === 1 ? 'Night' : 'Nights'})`
                    : ''}
                </span>
                <ArrowRight className="h-4 w-4 shrink-0 transition-transform duration-200 group-hover:translate-x-0.5" />
              </button>
            </div>
          </div>
        </motion.form>
      </div>

      {/* Subtle Scroll Indicator */}
      <motion.a
        href="#cabanas"
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ delay: 1, duration: 0.6 }}
        aria-label="Scroll to Our Cabanas"
        className="relative z-10 mx-auto mt-8 hidden flex-col items-center gap-1 text-[11px] uppercase tracking-[0.22em] text-cream/85 drop-shadow-[0_1px_4px_rgba(11,24,20,0.5)] transition-colors hover:text-[#C88A55] sm:inline-flex"
      >
        <span>Explore Sanctuaries</span>
        <ChevronDown className="h-4 w-4 animate-bounce" />
      </motion.a>
    </section>
  );
}
