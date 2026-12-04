import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  AlertCircle,
  Bike,
  CalendarCheck,
  Car,
  Check,
  CheckCircle2,
  Clock,
  Coffee,
  Copy,
  Info,
  Loader2,
  MessageCircle,
  Mountain,
  RotateCcw,
  Sparkles,
  Users,
  UtensilsCrossed,
  Waves,
  X,
  type LucideIcon,
} from 'lucide-react';
import {
  createGuestBooking,
  fetchBookableExperiences,
  fetchCabanas,
  fetchUnavailableDates,
} from '@/api/endpoints';
import { extractApiErrorMessage } from '@/api/client';
import { useBookingModal } from '@/context/BookingModalContext';
import { useCurrency } from '@/context/CurrencyContext';
import { useSettings } from '@/context/SettingsContext';
import {
  LuxuryDatePicker,
  formatReadableDate,
  rangeHasBlockedNight,
} from '@/components/LuxuryDatePicker';
import {
  LuxurySelect,
  type LuxurySelectOption,
} from '@/components/LuxurySelect';
import { CurrencySwitcher } from '@/components/common/CurrencySwitcher';
import { SmartImage } from '@/components/common/SmartImage';
import {
  buildWhatsAppUrl,
  calculateNights,
  formatInputDate,
} from '@/utils/resortHelpers';
import type {
  Booking,
  BookingAddOn,
  Cabana,
  Experience,
  ExperienceIconKey,
} from '@/types';

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const EARLY_CHECK_IN_FEE_USD = 20;
const LATE_CHECK_OUT_FEE_USD = 20;

const DEFAULT_CHECK_IN_TIME = '2:00 PM (Standard Check-in)';
const DEFAULT_CHECK_OUT_TIME = '11:00 AM (Standard Check-out)';
const EARLY_BEFORE_11_CHECK_IN_VALUE = 'Before 11:00 AM (Early Check-in)';
const FREE_EARLY_CHECK_IN_VALUE =
  '11:00 AM – 1:00 PM (Subject to Availability • Free)';
const FREE_LATE_CHECK_OUT_VALUE =
  '12:00 PM – 2:00 PM (Subject to Availability • Free)';
const LATE_AFTER_2_CHECK_OUT_VALUE = 'After 2:00 PM (Late Check-out)';

const LATE_CHECK_OUT_TIMES = new Set<string>([
  FREE_LATE_CHECK_OUT_VALUE,
  LATE_AFTER_2_CHECK_OUT_VALUE,
]);

const getPreviousIsoDate = (iso: string): string => {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso);
  if (!match) return '';
  const prev = new Date(
    Number(match[1]),
    Number(match[2]) - 1,
    Number(match[3]) - 1
  );
  return formatInputDate(prev);
};

const FALLBACK_CABANA_PHOTO =
  'https://images.unsplash.com/photo-1582719478250-c89cae4dc85b?auto=format&fit=crop&w=1400&q=80';

const EXPERIENCE_ICON_MAP: Record<ExperienceIconKey, LucideIcon> = {
  sparkles: Sparkles,
  car: Car,
  utensils: UtensilsCrossed,
  mountain: Mountain,
  bike: Bike,
  coffee: Coffee,
  waves: Waves,
};

const getPrimaryCabanaImage = (cabana: Cabana): string => {
  const first = cabana.images.find((img) => Boolean(img && img.trim()));
  if (!first) return FALLBACK_CABANA_PHOTO;
  if (first.includes('photo-1602002418082-a4443e081dd1')) {
    return 'https://images.unsplash.com/photo-1728049006339-1cc328a28ab0?auto=format&fit=crop&w=1400&q=80';
  }
  return first;
};

export function BookingModal() {
  const {
    isOpen,
    prefill,
    draft,
    closeBookingModal,
    saveDraft,
    clearDraft,
  } = useBookingModal();
  const { currency, formatPrice, getPriceParts, convertUsdToLkr } =
    useCurrency();
  const { settings } = useSettings();

  const draftRef = useRef(draft);
  draftRef.current = draft;
  const [draftHydrated, setDraftHydrated] = useState(false);

  const todayStr = useMemo(() => formatInputDate(new Date()), []);

  // Cabanas & selection
  const [availableCabanas, setAvailableCabanas] = useState<Cabana[]>([]);
  const [isLoadingCabanas, setIsLoadingCabanas] = useState(false);
  const [selectedCabanaId, setSelectedCabanaId] = useState<string>('');

  // Dynamic admin-managed bookable add-ons
  const [bookableAddOns, setBookableAddOns] = useState<Experience[]>([]);
  const [selectedAddOnIds, setSelectedAddOnIds] = useState<string[]>([]);

  // Availability dates & times
  const [blockedDates, setBlockedDates] = useState<string[]>([]);
  const [isLoadingDates, setIsLoadingDates] = useState(false);
  const [checkIn, setCheckIn] = useState<string>('');
  const [checkOut, setCheckOut] = useState<string>('');
  const [checkInTime, setCheckInTime] = useState<string>(DEFAULT_CHECK_IN_TIME);
  const [checkOutTime, setCheckOutTime] = useState<string>(
    DEFAULT_CHECK_OUT_TIME
  );
  const [openPicker, setOpenPicker] = useState<'checkIn' | 'checkOut' | null>(
    null
  );

  // Guest details
  const [adults, setAdults] = useState<number>(2);
  const [children, setChildren] = useState<number>(0);
  const [guestName, setGuestName] = useState<string>('');
  const [guestEmail, setGuestEmail] = useState<string>('');
  const [guestPhone, setGuestPhone] = useState<string>('');
  const [notes, setNotes] = useState<string>('');

  // Submission & feedback
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [confirmedBooking, setConfirmedBooking] = useState<Booking | null>(
    null
  );
  const [copiedRef, setCopiedRef] = useState(false);

  const selectedCabana = useMemo(
    () =>
      availableCabanas.find((c) => c._id === selectedCabanaId) ??
      availableCabanas[0] ??
      null,
    [availableCabanas, selectedCabanaId]
  );

  // Load Available cabanas, dynamic add-ons & apply prefill/saved draft each time modal opens
  useEffect(() => {
    if (!isOpen) {
      setOpenPicker(null);
      setDraftHydrated(false);
      return;
    }

    let cancelled = false;
    setConfirmedBooking(null);
    setFormError(null);
    setCopiedRef(false);
    setOpenPicker(null);

    const saved = draftRef.current;
    const nextCheckIn = prefill.checkIn || saved?.checkIn || '';
    const nextCheckOut = prefill.checkOut || saved?.checkOut || '';
    const nextCheckInTime = saved?.checkInTime || DEFAULT_CHECK_IN_TIME;
    const nextCheckOutTime = saved?.checkOutTime || DEFAULT_CHECK_OUT_TIME;

    let nextAdults = 2;
    let nextChildren = 0;
    if (prefill.guests && prefill.guests >= 1) {
      if (saved && saved.adults + saved.children === prefill.guests) {
        nextAdults = saved.adults;
        nextChildren = saved.children;
      } else {
        nextAdults = prefill.guests;
        nextChildren = 0;
      }
    } else if (saved) {
      nextAdults = Math.max(1, saved.adults);
      nextChildren = Math.max(0, saved.children);
    }

    setCheckIn(nextCheckIn);
    setCheckOut(nextCheckOut);
    setCheckInTime(nextCheckInTime);
    setCheckOutTime(nextCheckOutTime);
    setAdults(nextAdults);
    setChildren(nextChildren);
    setGuestName(saved?.guestName || '');
    setGuestEmail(saved?.guestEmail || '');
    setGuestPhone(saved?.guestPhone || '');
    setNotes(saved?.notes || '');
    setSelectedAddOnIds(saved?.selectedAddOnIds || []);
    setDraftHydrated(true);

    const loadModalData = async () => {
      setIsLoadingCabanas(true);
      try {
        const [allCabanas, activeAddOns] = await Promise.all([
          fetchCabanas(),
          fetchBookableExperiences().catch(() => [] as Experience[]),
        ]);
        if (cancelled) return;

        const openCabanas = allCabanas.filter((c) => c.status === 'Available');
        setAvailableCabanas(openCabanas);
        setBookableAddOns(activeAddOns);
        setSelectedAddOnIds((prev) =>
          prev.filter((id) => activeAddOns.some((item) => item._id === id))
        );

        const preferredId =
          prefill.cabana?._id || prefill.cabanaId || saved?.cabanaId;
        const matched = openCabanas.find((c) => c._id === preferredId);
        const chosen = matched ?? openCabanas[0];

        if (chosen) {
          setSelectedCabanaId(chosen._id);
          setAdults((prev) => Math.min(Math.max(1, prev), chosen.maxGuests));
        } else {
          setSelectedCabanaId('');
        }
      } catch (err) {
        if (!cancelled) {
          setBookableAddOns([]);
          if (prefill.cabana && prefill.cabana.status === 'Available') {
            setAvailableCabanas([prefill.cabana]);
            setSelectedCabanaId(prefill.cabana._id);
          } else {
            setFormError(
              extractApiErrorMessage(
                err,
                'Unable to load available cabanas. Please ensure the backend server is running.'
              )
            );
          }
        }
      } finally {
        if (!cancelled) setIsLoadingCabanas(false);
      }
    };

    void loadModalData();

    document.body.style.overflow = 'hidden';
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') closeBookingModal();
    };
    window.addEventListener('keydown', onKeyDown);

    return () => {
      cancelled = true;
      document.body.style.overflow = '';
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [isOpen, prefill, closeBookingModal]);

  // Continuously persist in-progress booking draft to sessionStorage while editing
  useEffect(() => {
    if (!isOpen || !draftHydrated || confirmedBooking) return;

    saveDraft({
      cabanaId: selectedCabanaId || undefined,
      checkIn,
      checkOut,
      checkInTime,
      checkOutTime,
      adults,
      children,
      guestName,
      guestEmail,
      guestPhone,
      notes,
      selectedAddOnIds,
    });
  }, [
    isOpen,
    draftHydrated,
    confirmedBooking,
    selectedCabanaId,
    checkIn,
    checkOut,
    checkInTime,
    checkOutTime,
    adults,
    children,
    guestName,
    guestEmail,
    guestPhone,
    notes,
    selectedAddOnIds,
    saveDraft,
  ]);

  // Fetch booked & manually blocked dates whenever selectedCabanaId changes
  useEffect(() => {
    if (!isOpen || !selectedCabanaId) {
      setBlockedDates([]);
      return;
    }

    let cancelled = false;
    setIsLoadingDates(true);

    fetchUnavailableDates(selectedCabanaId)
      .then((res) => {
        if (!cancelled) {
          setBlockedDates(res.blockedDates || []);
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
  }, [isOpen, selectedCabanaId]);

  // Clamp guest count whenever cabana changes
  useEffect(() => {
    if (!selectedCabana) return;
    if (adults > selectedCabana.maxGuests) {
      setAdults(selectedCabana.maxGuests);
      setChildren(0);
    } else if (adults + children > selectedCabana.maxGuests) {
      setChildren(Math.max(0, selectedCabana.maxGuests - adults));
    }
  }, [selectedCabana, adults, children]);

  const adultOptions = useMemo(
    () =>
      Array.from(
        { length: selectedCabana?.maxGuests ?? 3 },
        (_, i) => i + 1
      ).map((n) => ({
        value: n,
        label: `${n} ${n === 1 ? 'Adult' : 'Adults'}`,
      })),
    [selectedCabana?.maxGuests]
  );

  const childOptions = useMemo(
    () =>
      Array.from(
        {
          length: Math.max(
            1,
            (selectedCabana?.maxGuests ?? 3) - adults + 1
          ),
        },
        (_, i) => i
      ).map((n) => ({
        value: n,
        label: `${n} ${n === 1 ? 'Child' : 'Children'}`,
      })),
    [selectedCabana?.maxGuests, adults]
  );

  const nights = calculateNights(checkIn, checkOut);

  const hasOverlap = useMemo(
    () => rangeHasBlockedNight(checkIn, checkOut, blockedDates),
    [checkIn, checkOut, blockedDates]
  );

  const blockedSet = useMemo(() => new Set(blockedDates), [blockedDates]);

  const isPreviousNightBooked = useMemo(() => {
    if (!checkIn) return false;
    const prevDate = getPreviousIsoDate(checkIn);
    return Boolean(prevDate && blockedSet.has(prevDate));
  }, [checkIn, blockedSet]);

  const isCheckOutDayBooked = useMemo(() => {
    if (!checkOut) return false;
    return blockedSet.has(checkOut);
  }, [checkOut, blockedSet]);

  const earlyCheckInFeeLkr = convertUsdToLkr(EARLY_CHECK_IN_FEE_USD);
  const lateCheckOutFeeLkr = convertUsdToLkr(LATE_CHECK_OUT_FEE_USD);

  const formattedEarlyFeeTag =
    currency === 'LKR'
      ? `+LKR\u00A0${earlyCheckInFeeLkr.toLocaleString()}`
      : `+$${EARLY_CHECK_IN_FEE_USD}`;

  const formattedLateFeeTag =
    currency === 'LKR'
      ? `+LKR\u00A0${lateCheckOutFeeLkr.toLocaleString()}`
      : `+$${LATE_CHECK_OUT_FEE_USD}`;

  const checkInTimeOptions = useMemo<readonly LuxurySelectOption<string>[]>(
    () => [
      {
        value: EARLY_BEFORE_11_CHECK_IN_VALUE,
        label: `Before 11:00 AM (Early Check-in • ${formattedEarlyFeeTag})`,
        disabled: isPreviousNightBooked,
        disabledReason: isPreviousNightBooked
          ? 'Previous guest check-out'
          : undefined,
      },
      {
        value: FREE_EARLY_CHECK_IN_VALUE,
        label: FREE_EARLY_CHECK_IN_VALUE,
      },
      {
        value: DEFAULT_CHECK_IN_TIME,
        label: DEFAULT_CHECK_IN_TIME,
      },
      {
        value: '3:00 PM – 6:00 PM',
        label: '3:00 PM – 6:00 PM',
      },
      {
        value: 'After 6:00 PM (Evening Arrival)',
        label: 'After 6:00 PM (Evening Arrival)',
      },
    ],
    [isPreviousNightBooked, formattedEarlyFeeTag]
  );

  const checkOutTimeOptions = useMemo<readonly LuxurySelectOption<string>[]>(
    () => [
      {
        value: '9:00 AM – 10:00 AM (Morning Departure)',
        label: '9:00 AM – 10:00 AM (Morning Departure)',
      },
      {
        value: DEFAULT_CHECK_OUT_TIME,
        label: DEFAULT_CHECK_OUT_TIME,
      },
      {
        value: FREE_LATE_CHECK_OUT_VALUE,
        label: FREE_LATE_CHECK_OUT_VALUE,
        disabled: isCheckOutDayBooked,
        disabledReason: isCheckOutDayBooked ? 'Next guest arriving' : undefined,
      },
      {
        value: LATE_AFTER_2_CHECK_OUT_VALUE,
        label: `After 2:00 PM (Late Check-out • ${formattedLateFeeTag})`,
        disabled: isCheckOutDayBooked,
        disabledReason: isCheckOutDayBooked ? 'Next guest arriving' : undefined,
      },
    ],
    [isCheckOutDayBooked, formattedLateFeeTag]
  );

  // Auto-reset early check-in if the night before check-in is booked
  useEffect(() => {
    if (
      isPreviousNightBooked &&
      checkInTime === EARLY_BEFORE_11_CHECK_IN_VALUE
    ) {
      setCheckInTime(DEFAULT_CHECK_IN_TIME);
    }
  }, [isPreviousNightBooked, checkInTime]);

  // Auto-reset late check-out if the check-out date itself is booked for an arriving guest
  useEffect(() => {
    if (isCheckOutDayBooked && LATE_CHECK_OUT_TIMES.has(checkOutTime)) {
      setCheckOutTime(DEFAULT_CHECK_OUT_TIME);
    }
  }, [isCheckOutDayBooked, checkOutTime]);

  const isPastCheckIn = Boolean(checkIn && checkIn < todayStr);
  const hasEarlyCheckInFee = checkInTime === EARLY_BEFORE_11_CHECK_IN_VALUE;
  const hasLateCheckOutFee = checkOutTime === LATE_AFTER_2_CHECK_OUT_VALUE;
  const hasFreeFlexibleRequest =
    checkInTime === FREE_EARLY_CHECK_IN_VALUE ||
    checkOutTime === FREE_LATE_CHECK_OUT_VALUE;
  const hasFlexibleTimeRequest =
    hasEarlyCheckInFee || hasLateCheckOutFee || hasFreeFlexibleRequest;

  const selectedAddOns: BookingAddOn[] = useMemo(() => {
    return bookableAddOns
      .filter((opt) => selectedAddOnIds.includes(opt._id))
      .map((opt) => ({
        name: opt.name,
        priceUSD: opt.priceUSD,
        priceLKR:
          opt.priceLKR > 0 ? opt.priceLKR : convertUsdToLkr(opt.priceUSD),
        quantity: 1,
      }));
  }, [bookableAddOns, selectedAddOnIds, convertUsdToLkr]);

  const stayUSD =
    selectedCabana && nights > 0 ? selectedCabana.priceUSD * nights : 0;
  const stayLKR =
    selectedCabana && nights > 0 ? selectedCabana.priceLKR * nights : 0;

  const addOnsUSD = selectedAddOns.reduce((sum, a) => sum + a.priceUSD, 0);
  const addOnsLKR = selectedAddOns.reduce((sum, a) => sum + a.priceLKR, 0);

  const timeFeesUSD =
    (hasEarlyCheckInFee ? EARLY_CHECK_IN_FEE_USD : 0) +
    (hasLateCheckOutFee ? LATE_CHECK_OUT_FEE_USD : 0);
  const timeFeesLKR =
    (hasEarlyCheckInFee ? earlyCheckInFeeLkr : 0) +
    (hasLateCheckOutFee ? lateCheckOutFeeLkr : 0);

  const totalUSD = stayUSD + addOnsUSD + timeFeesUSD;
  const totalLKR = stayLKR + addOnsLKR + timeFeesLKR;

  const toggleAddOn = (id: string) => {
    setSelectedAddOnIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const handleModalCheckInChange = (nextCheckIn: string) => {
    setCheckIn(nextCheckIn);
    setFormError(null);
    if (
      checkOut &&
      (checkOut <= nextCheckIn ||
        rangeHasBlockedNight(nextCheckIn, checkOut, blockedDates))
    ) {
      setCheckOut('');
    }
    setOpenPicker('checkOut');
  };

  const handleModalCheckOutChange = (nextCheckOut: string) => {
    setCheckOut(nextCheckOut);
    setFormError(null);
    setOpenPicker(null);
  };

  const validateDatesAndCabana = (): string | null => {
    if (!selectedCabana) {
      return 'Please select an available cabana.';
    }
    if (!checkIn || !checkOut) {
      return 'Please select both Check-in and Check-out dates on the calendar.';
    }
    if (isPastCheckIn) {
      return 'Check-in date cannot be in the past.';
    }
    if (nights < 1) {
      return 'Check-out date must be strictly after Check-in date (minimum 1 night).';
    }
    if (hasOverlap) {
      return 'Your selected dates overlap with an unavailable or booked period. Please select open dates.';
    }
    if (adults < 1) {
      return 'At least 1 adult guest is required.';
    }
    if (adults + children > selectedCabana.maxGuests) {
      return `Total guests (${adults + children}) exceeds the maximum capacity of ${selectedCabana.maxGuests} for ${selectedCabana.name}.`;
    }
    return null;
  };

  // Action 1: Confirm Booking Request -> POST /api/bookings
  const handleConfirmBooking = async (e: FormEvent) => {
    e.preventDefault();
    setFormError(null);

    const baseError = validateDatesAndCabana();
    if (baseError) {
      setFormError(baseError);
      return;
    }

    if (!guestName.trim()) {
      setFormError('Please enter your full name.');
      return;
    }
    if (!EMAIL_REGEX.test(guestEmail.trim())) {
      setFormError('Please enter a valid email address.');
      return;
    }
    if (guestPhone.trim().length < 6) {
      setFormError('Please enter a valid WhatsApp or phone number.');
      return;
    }
    if (!selectedCabana) return;

    setIsSubmitting(true);
    try {
      const booking = await createGuestBooking({
        cabanaId: selectedCabana._id,
        guestName: guestName.trim(),
        guestEmail: guestEmail.trim(),
        guestPhone: guestPhone.trim(),
        checkIn,
        checkOut,
        checkInTime,
        checkOutTime,
        adults,
        children,
        addOns: selectedAddOns,
        currency,
        notes: notes.trim(),
      });
      setConfirmedBooking(booking);
      clearDraft({ submitted: true });
      setGuestName('');
      setGuestEmail('');
      setGuestPhone('');
      setNotes('');
      setSelectedAddOnIds([]);
    } catch (err) {
      setFormError(
        extractApiErrorMessage(
          err,
          'Could not submit your booking request. Please try again or book via WhatsApp.'
        )
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  // Action 2: Book via WhatsApp
  const handleBookViaWhatsApp = () => {
    setFormError(null);
    const baseError = validateDatesAndCabana();
    if (baseError || !selectedCabana) {
      setFormError(baseError || 'Please select a cabana and valid dates.');
      return;
    }

    const guestSummary = `${adults} ${adults === 1 ? 'Adult' : 'Adults'}${
      children > 0
        ? `, ${children} ${children === 1 ? 'Child' : 'Children'}`
        : ''
    }`;

    const selectedCheckInLabel =
      checkInTimeOptions.find((o) => o.value === checkInTime)?.label ||
      checkInTime;
    const selectedCheckOutLabel =
      checkOutTimeOptions.find((o) => o.value === checkOutTime)?.label ||
      checkOutTime;

    const messageLines = [
      'Ayubowan Sigiriya Cabana Concierge!',
      'I would like to book a stay with the following details:',
      '',
      `*Cabana:* ${selectedCabana.name}`,
      `*Check-in:* ${checkIn}`,
      `*Expected Check-in Time:* ${selectedCheckInLabel}`,
      `*Check-out:* ${checkOut}`,
      `*Expected Check-out Time:* ${selectedCheckOutLabel}`,
      `*Duration:* ${nights} ${nights === 1 ? 'Night' : 'Nights'}`,
      `*Guests:* ${guestSummary}`,
    ];

    if (hasEarlyCheckInFee) {
      messageLines.push(
        `*Early Check-in (Before 11:00 AM):* ${formatPrice(
          EARLY_CHECK_IN_FEE_USD,
          earlyCheckInFeeLkr
        )}`
      );
    }
    if (hasLateCheckOutFee) {
      messageLines.push(
        `*Late Check-out (After 2:00 PM):* ${formatPrice(
          LATE_CHECK_OUT_FEE_USD,
          lateCheckOutFeeLkr
        )}`
      );
    }

    if (selectedAddOns.length > 0) {
      const addOnsText = selectedAddOns
        .map((a) => `  • ${a.name} (${formatPrice(a.priceUSD, a.priceLKR)})`)
        .join('\n');
      messageLines.push(`*Selected Add-ons:*`, addOnsText);
    }

    messageLines.push(
      `*Estimated Total:* ${formatPrice(totalUSD, totalLKR)} (${currency})`
    );

    if (guestName.trim()) {
      messageLines.push('', `*Guest Name:* ${guestName.trim()}`);
    }
    if (guestEmail.trim()) {
      messageLines.push(`*Email:* ${guestEmail.trim()}`);
    }
    if (notes.trim()) {
      messageLines.push(`*Special Requests:* ${notes.trim()}`);
    }

    const url = buildWhatsAppUrl(
      settings.whatsappNumber,
      messageLines.join('\n')
    );
    window.open(url, '_blank', 'noopener,noreferrer');
  };

  const bookingReferenceId = confirmedBooking
    ? `SC-${confirmedBooking._id.slice(-6).toUpperCase()}`
    : '';

  const handleCopyRef = async () => {
    if (!bookingReferenceId) return;
    try {
      await navigator.clipboard.writeText(bookingReferenceId);
      setCopiedRef(true);
      setTimeout(() => setCopiedRef(false), 2000);
    } catch {
      // Ignore clipboard permission errors
    }
  };

  return (
    <AnimatePresence>
      {isOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="booking-modal-heading"
          className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-5"
        >
          {/* Backdrop */}
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={closeBookingModal}
            className="absolute inset-0 bg-forest-950/75 backdrop-blur-sm"
          />

          {/* Modal Container */}
          <motion.div
            initial={{ opacity: 0, scale: 0.96, y: 20 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.96, y: 14 }}
            transition={{ duration: 0.28, ease: 'easeOut' }}
            className="relative z-10 flex max-h-[94vh] w-full max-w-5xl flex-col overflow-hidden rounded-3xl border border-stone-200/80 bg-[#FAF8F5] shadow-2xl"
          >
            {/* Refined Modal Header */}
            <div className="flex flex-wrap items-center justify-between gap-4 border-b border-stone-200/70 bg-[#FAF8F5] px-6 py-4 lg:px-8">
              <div>
                <span className="eyebrow-label text-[10px]">
                  <Sparkles className="h-3 w-3" />
                  Direct Sanctuary Reservation
                </span>
                <h2
                  id="booking-modal-heading"
                  className="mt-0.5 font-serif text-2xl font-medium text-forest sm:text-3xl"
                >
                  {confirmedBooking
                    ? 'Booking Request Received'
                    : 'Reserve Your Eco-Luxury Stay'}
                </h2>
              </div>

              <div className="flex items-center gap-3">
                {!confirmedBooking && (
                  <CurrencySwitcher
                    variant="dark"
                    layoutGroupId="booking-modal-currency"
                  />
                )}
                <button
                  type="button"
                  onClick={closeBookingModal}
                  aria-label="Close booking modal"
                  className="flex h-10 w-10 items-center justify-center rounded-full border border-stone-200 bg-white text-forest transition-colors hover:border-[#C88A55]/50 hover:bg-cream-soft"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>
            </div>

            {/* Scrollable Modal Content */}
            <div className="overflow-y-auto p-6 lg:p-8">
              {confirmedBooking && selectedCabana ? (
                /* ===================== CONFIRMATION SCREEN ===================== */
                <motion.div
                  initial={{ opacity: 0, y: 12 }}
                  animate={{ opacity: 1, y: 0 }}
                  className="mx-auto max-w-2xl py-4 text-center"
                >
                  <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-emerald-100 text-emerald-700">
                    <CheckCircle2 className="h-9 w-9" />
                  </div>

                  <p className="mt-4 text-xs font-semibold uppercase tracking-[0.22em] text-terracotta-600">
                    Pending Host Confirmation
                  </p>
                  <h3 className="mt-2 font-serif text-3xl font-medium text-forest sm:text-4xl">
                    Ayubowan, {confirmedBooking.guestName}!
                  </h3>
                  <p className="mx-auto mt-3 max-w-lg text-sm leading-relaxed text-charcoal-muted">
                    We have saved your reservation request for{' '}
                    <strong className="text-forest">
                      {selectedCabana.name}
                    </strong>
                    . Our Sigiriya host will review and confirm your stay within
                    2 hours.
                  </p>

                  {/* Booking Reference Pill */}
                  <div className="mt-6 inline-flex items-center gap-3 rounded-2xl border border-gold/40 bg-white px-5 py-3 shadow-luxury-sm">
                    <div className="text-left">
                      <span className="block text-[10px] font-semibold uppercase tracking-[0.2em] text-charcoal-muted">
                        Booking Reference ID
                      </span>
                      <span className="font-mono text-lg font-bold tracking-wider text-forest">
                        {bookingReferenceId}
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() => void handleCopyRef()}
                      className="inline-flex items-center gap-1 rounded-full border border-forest/15 bg-cream px-3 py-1.5 text-xs font-semibold text-forest hover:bg-cream-soft"
                    >
                      {copiedRef ? (
                        <>
                          <Check className="h-3.5 w-3.5 text-emerald-600" />
                          Copied
                        </>
                      ) : (
                        <>
                          <Copy className="h-3.5 w-3.5" />
                          Copy
                        </>
                      )}
                    </button>
                  </div>

                  {/* Itemized Confirmation Card */}
                  <div className="mt-7 rounded-2xl border border-stone-200/80 bg-white p-5 text-left text-sm shadow-luxury-sm">
                    <div className="grid gap-3 border-b border-stone-200/70 pb-4 sm:grid-cols-2">
                      <div>
                        <span className="text-[11px] uppercase tracking-wider text-charcoal-muted">
                          Cabana
                        </span>
                        <p className="font-semibold text-forest">
                          {selectedCabana.name}
                        </p>
                      </div>
                      <div>
                        <span className="text-[11px] uppercase tracking-wider text-charcoal-muted">
                          Dates ({nights} {nights === 1 ? 'night' : 'nights'})
                        </span>
                        <p className="font-semibold text-forest">
                          {formatReadableDate(checkIn)} →{' '}
                          {formatReadableDate(checkOut)}
                        </p>
                        <p className="mt-0.5 text-[11px] text-charcoal-muted">
                          In: {confirmedBooking.checkInTime || checkInTime}
                        </p>
                        <p className="text-[11px] text-charcoal-muted">
                          Out: {confirmedBooking.checkOutTime || checkOutTime}
                        </p>
                      </div>
                      <div>
                        <span className="text-[11px] uppercase tracking-wider text-charcoal-muted">
                          Guests
                        </span>
                        <p className="font-semibold text-forest">
                          {confirmedBooking.adults} Adults
                          {confirmedBooking.children > 0
                            ? `, ${confirmedBooking.children} Children`
                            : ''}
                        </p>
                      </div>
                      <div>
                        <span className="text-[11px] uppercase tracking-wider text-charcoal-muted">
                          Status
                        </span>
                        <p className="font-semibold text-terracotta-600">
                          {confirmedBooking.status}
                        </p>
                      </div>
                    </div>

                    {(hasEarlyCheckInFee ||
                      hasLateCheckOutFee ||
                      confirmedBooking.addOns.length > 0) && (
                      <div className="border-b border-stone-200/70 py-3">
                        <span className="text-[11px] uppercase tracking-wider text-charcoal-muted">
                          Extras &amp; Timing Fees
                        </span>
                        <ul className="mt-1.5 space-y-1 text-xs text-forest">
                          {hasEarlyCheckInFee && (
                            <li className="flex justify-between gap-2">
                              <span>Early Check-in (Before 11:00 AM)</span>
                              <span className="font-medium">
                                {formatPrice(
                                  EARLY_CHECK_IN_FEE_USD,
                                  earlyCheckInFeeLkr
                                )}
                              </span>
                            </li>
                          )}
                          {hasLateCheckOutFee && (
                            <li className="flex justify-between gap-2">
                              <span>Late Check-out (After 2:00 PM)</span>
                              <span className="font-medium">
                                {formatPrice(
                                  LATE_CHECK_OUT_FEE_USD,
                                  lateCheckOutFeeLkr
                                )}
                              </span>
                            </li>
                          )}
                          {confirmedBooking.addOns.map((a) => (
                            <li
                              key={a.name}
                              className="flex justify-between gap-2"
                            >
                              <span>{a.name}</span>
                              <span className="font-medium">
                                {formatPrice(a.priceUSD, a.priceLKR)}
                              </span>
                            </li>
                          ))}
                        </ul>
                      </div>
                    )}

                    <div className="flex items-center justify-between gap-3 pt-4">
                      <span className="font-semibold text-forest">
                        Total Estimated Amount
                      </span>
                      <span className="shrink-0 whitespace-nowrap font-serif text-2xl font-semibold text-forest">
                        {formatPrice(
                          confirmedBooking.totalUSD,
                          confirmedBooking.totalLKR
                        )}
                      </span>
                    </div>
                  </div>

                  {/* Next Steps */}
                  <div className="mt-5 rounded-2xl border border-stone-200/80 bg-cream-soft px-5 py-4 text-left text-xs leading-relaxed text-charcoal-muted">
                    <strong className="text-forest">Next Steps:</strong> No
                    payment is charged today. Our team will verify your dates
                    and send confirmation details to{' '}
                    <span className="font-medium text-forest">
                      {confirmedBooking.guestEmail}
                    </span>{' '}
                    and WhatsApp. Want instant confirmation? Message us below
                    with your reference ID.
                  </div>

                  <div className="mt-7 flex flex-col justify-center gap-3 sm:flex-row">
                    <a
                      href={buildWhatsAppUrl(
                        settings.whatsappNumber,
                        `Ayubowan! I have submitted Booking Reference *${bookingReferenceId}* for *${selectedCabana.name}* (${checkIn} to ${checkOut}, ${nights} nights, Total: ${formatPrice(
                          confirmedBooking.totalUSD,
                          confirmedBooking.totalLKR
                        )}). Looking forward to confirmation!`
                      )}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="btn-primary"
                    >
                      <MessageCircle className="h-4 w-4 text-gold-light" />
                      Send Reference via WhatsApp
                    </a>
                    <button
                      type="button"
                      onClick={closeBookingModal}
                      className="btn-outline"
                    >
                      Return to Sanctuary
                    </button>
                  </div>
                </motion.div>
              ) : isLoadingCabanas ? (
                <div className="flex flex-col items-center justify-center py-20 text-center">
                  <Loader2 className="h-8 w-8 animate-spin text-terracotta" />
                  <p className="mt-3 text-sm text-charcoal-muted">
                    Loading available cabanas and live calendar...
                  </p>
                </div>
              ) : availableCabanas.length === 0 ? (
                <div className="mx-auto max-w-md py-12 text-center">
                  <AlertCircle className="mx-auto h-10 w-10 text-terracotta" />
                  <h3 className="mt-4 font-serif text-2xl font-medium text-forest">
                    No Cabanas Currently Open for Online Booking
                  </h3>
                  <p className="mt-2 text-sm text-charcoal-muted">
                    {formError ||
                      'Please contact our Sigiriya concierge on WhatsApp for upcoming opening dates and private waitlist access.'}
                  </p>
                  <a
                    href={buildWhatsAppUrl(
                      settings.whatsappNumber,
                      'Ayubowan! I would like to inquire about upcoming cabana availability at Sigiriya Cabana.'
                    )}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="btn-primary mt-6"
                  >
                    <MessageCircle className="h-4 w-4 text-gold-light" />
                    Message Concierge on WhatsApp
                  </a>
                </div>
              ) : (
                /* ===================== BALANCED 2-COLUMN LUXURY FORM ===================== */
                <form
                  onSubmit={handleConfirmBooking}
                  noValidate
                  className="grid gap-6 lg:grid-cols-12 lg:gap-8"
                >
                  {/* LEFT COLUMN: Stay Configuration (Cabana, Dates, Guests, Dynamic Add-ons) */}
                  <div className="space-y-5 lg:col-span-6">
                    {/* Selected Sanctuary */}
                    <div>
                      <span className="block text-[11px] font-semibold uppercase tracking-[0.2em] text-forest/75">
                        Your Sanctuary
                      </span>

                      {availableCabanas.length > 1 ? (
                        <div className="mt-2.5 grid gap-3 sm:grid-cols-2">
                          {availableCabanas.map((cabana) => {
                            const active = cabana._id === selectedCabana?._id;
                            return (
                              <button
                                key={cabana._id}
                                type="button"
                                onClick={() => setSelectedCabanaId(cabana._id)}
                                className={`flex items-center gap-3 rounded-2xl border p-3 text-left transition-all ${
                                  active
                                    ? 'border-[#1B362D] bg-[#1B362D] text-cream shadow-luxury-sm'
                                    : 'border-stone-200/80 bg-white text-forest hover:border-[#C88A55]/50'
                                }`}
                              >
                                <div className="h-14 w-16 shrink-0 overflow-hidden rounded-xl bg-cream-deep">
                                  <SmartImage
                                    src={getPrimaryCabanaImage(cabana)}
                                    alt={cabana.name}
                                    loading="eager"
                                    className="h-full w-full object-cover"
                                  />
                                </div>
                                <div className="min-w-0 flex-1">
                                  <p className="truncate font-serif text-base font-semibold">
                                    {cabana.name}
                                  </p>
                                  <p
                                    className={`text-xs ${
                                      active
                                        ? 'text-gold-light'
                                        : 'text-terracotta-700'
                                    }`}
                                  >
                                    {formatPrice(
                                      cabana.priceUSD,
                                      cabana.priceLKR
                                    )}{' '}
                                    / night
                                  </p>
                                </div>
                              </button>
                            );
                          })}
                        </div>
                      ) : (
                        selectedCabana && (
                          <div className="mt-2.5 flex items-center gap-4 rounded-2xl border border-stone-200/80 bg-white p-4 shadow-luxury-sm">
                            <div className="h-20 w-24 shrink-0 overflow-hidden rounded-xl bg-cream-deep">
                              <SmartImage
                                src={getPrimaryCabanaImage(selectedCabana)}
                                alt={selectedCabana.name}
                                loading="eager"
                                className="h-full w-full object-cover"
                              />
                            </div>
                            <div className="min-w-0 flex-1">
                              <div className="flex flex-wrap items-center gap-2">
                                <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-0.5 text-[10px] font-semibold text-emerald-700">
                                  <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
                                  Available
                                </span>
                                <span className="inline-flex items-center gap-1 text-[11px] font-medium text-charcoal-muted">
                                  <Users className="h-3 w-3 text-[#C88A55]" />
                                  Max {selectedCabana.maxGuests} Guests
                                </span>
                              </div>
                              <p className="mt-1 truncate font-serif text-xl font-semibold text-forest">
                                {selectedCabana.name}
                              </p>
                              <p className="mt-0.5 text-xs font-medium text-terracotta-700">
                                <span className="whitespace-nowrap font-semibold">
                                  {formatPrice(
                                    selectedCabana.priceUSD,
                                    selectedCabana.priceLKR
                                  )}{' '}
                                  / night
                                </span>{' '}
                                &middot; Room Only &bull; Complimentary Ceylon
                                Bed Tea
                              </p>
                            </div>
                          </div>
                        )
                      )}
                    </div>

                    {/* Stay Dates */}
                    <div className="rounded-2xl border border-stone-200/80 bg-white p-5 shadow-luxury-sm">
                      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                        <span className="text-[11px] font-semibold uppercase tracking-[0.2em] text-forest/75">
                          Stay Dates
                        </span>
                        <div className="flex items-center gap-2">
                          {isLoadingDates && (
                            <span className="inline-flex items-center gap-1.5 text-[11px] text-charcoal-muted">
                              <Loader2 className="h-3 w-3 animate-spin text-terracotta" />
                              Syncing...
                            </span>
                          )}
                          {nights > 0 && !hasOverlap && !isPastCheckIn && (
                            <span className="rounded-full bg-[#1B362D]/10 px-2.5 py-0.5 text-[11px] font-semibold text-[#1B362D]">
                              {nights} {nights === 1 ? 'Night' : 'Nights'}
                            </span>
                          )}
                          {(checkIn || checkOut) && (
                            <button
                              type="button"
                              onClick={() => {
                                setCheckIn('');
                                setCheckOut('');
                                setCheckInTime(DEFAULT_CHECK_IN_TIME);
                                setCheckOutTime(DEFAULT_CHECK_OUT_TIME);
                                setFormError(null);
                                setOpenPicker(null);
                              }}
                              className="inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-semibold text-terracotta-700 transition-colors hover:bg-terracotta-50"
                            >
                              <RotateCcw className="h-3 w-3" />
                              Clear
                            </button>
                          )}
                        </div>
                      </div>

                      <div className="grid gap-3 sm:grid-cols-2">
                        <LuxuryDatePicker
                          id="booking-check-in"
                          label="Check-in"
                          placeholder="Select check-in"
                          value={checkIn}
                          onChange={handleModalCheckInChange}
                          minDate={todayStr}
                          disabledDates={blockedDates}
                          rangeStart={checkIn}
                          rangeEnd={checkOut}
                          mode="checkIn"
                          variant="modal"
                          isLoadingDates={isLoadingDates}
                          error={isPastCheckIn || hasOverlap}
                          showLegend
                          isOpen={openPicker === 'checkIn'}
                          onOpenChange={(open) =>
                            setOpenPicker((prev) =>
                              open
                                ? 'checkIn'
                                : prev === 'checkIn'
                                  ? null
                                  : prev
                            )
                          }
                        />

                        <LuxuryDatePicker
                          id="booking-check-out"
                          label="Check-out"
                          placeholder="Select check-out"
                          value={checkOut}
                          onChange={handleModalCheckOutChange}
                          minDate={checkIn || todayStr}
                          disabledDates={blockedDates}
                          rangeStart={checkIn}
                          rangeEnd={checkOut}
                          mode="checkOut"
                          variant="modal"
                          isLoadingDates={isLoadingDates}
                          error={hasOverlap}
                          showLegend
                          isOpen={openPicker === 'checkOut'}
                          onOpenChange={(open) =>
                            setOpenPicker((prev) =>
                              open
                                ? 'checkOut'
                                : prev === 'checkOut'
                                  ? null
                                  : prev
                            )
                          }
                        />
                      </div>

                      <div className="mt-3.5 grid gap-3 sm:grid-cols-2">
                        <LuxurySelect
                          id="booking-check-in-time"
                          label="Expected Check-in Time"
                          labelClassName="block text-[11px] font-semibold uppercase tracking-wider text-charcoal-muted"
                          icon={Clock}
                          variant="field"
                          value={checkInTime}
                          options={checkInTimeOptions}
                          onChange={setCheckInTime}
                        />

                        <LuxurySelect
                          id="booking-check-out-time"
                          label="Expected Check-out Time"
                          labelClassName="block text-[11px] font-semibold uppercase tracking-wider text-charcoal-muted"
                          icon={Clock}
                          variant="field"
                          value={checkOutTime}
                          options={checkOutTimeOptions}
                          onChange={setCheckOutTime}
                        />
                      </div>

                      <p className="mt-3 text-[11px] leading-relaxed text-charcoal-muted">
                        Standard Check-in: 2:00 PM &bull; Check-out: 11:00 AM.
                        Early check-in &amp; late check-out are complimentary
                        subject to availability, or can be guaranteed in
                        advance.
                      </p>

                      {hasFlexibleTimeRequest && (
                        <div className="mt-2.5 flex items-start gap-2 rounded-xl border border-[#C88A55]/35 bg-[#C88A55]/10 px-3.5 py-2.5 text-xs font-medium text-[#74472B]">
                          <Info className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#B0703E]" />
                          <span>
                            {hasEarlyCheckInFee || hasLateCheckOutFee
                              ? `Your guaranteed ${
                                  hasEarlyCheckInFee && hasLateCheckOutFee
                                    ? 'Early Check-in & Late Check-out fees are'
                                    : hasEarlyCheckInFee
                                      ? 'Early Check-in fee is'
                                      : 'Late Check-out fee is'
                                } automatically included in the Price Breakdown.`
                              : 'Our host will confirm complimentary early/late availability via WhatsApp or email.'}
                          </span>
                        </div>
                      )}

                      {(hasOverlap || isPastCheckIn) && (
                        <div className="mt-3 flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-medium text-rose-700">
                          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                          <span>
                            {isPastCheckIn
                              ? 'Your selected Check-in date is in the past. Please choose upcoming dates.'
                              : 'Your selected range overlaps an already booked date. Please choose open dates.'}
                          </span>
                        </div>
                      )}
                    </div>

                    {/* Guests (Adults & Children) */}
                    <div className="rounded-2xl border border-stone-200/80 bg-white p-5 shadow-luxury-sm">
                      <div className="mb-3 flex items-center justify-between gap-2">
                        <span className="text-[11px] font-semibold uppercase tracking-[0.2em] text-forest/75">
                          Guests
                        </span>
                        {selectedCabana && (
                          <span className="text-[11px] text-charcoal-muted">
                            Up to {selectedCabana.maxGuests} guests
                          </span>
                        )}
                      </div>

                      <div className="grid grid-cols-2 gap-3">
                        <LuxurySelect
                          id="booking-adults"
                          label="Adults"
                          labelClassName="block text-[11px] font-semibold uppercase tracking-wider text-charcoal-muted"
                          variant="field"
                          value={adults}
                          options={adultOptions}
                          onChange={setAdults}
                        />

                        <LuxurySelect
                          id="booking-children"
                          label="Children"
                          labelClassName="block text-[11px] font-semibold uppercase tracking-wider text-charcoal-muted"
                          variant="field"
                          value={children}
                          options={childOptions}
                          onChange={setChildren}
                        />
                      </div>
                    </div>

                    {/* Optional Experiences & Add-ons — Only rendered when active items exist in Admin */}
                    {bookableAddOns.length > 0 && (
                      <div className="rounded-2xl border border-stone-200/80 bg-white p-5 shadow-luxury-sm">
                        <span className="block text-[11px] font-semibold uppercase tracking-[0.2em] text-forest/75">
                          Optional Experiences & Add-ons
                        </span>

                        <div className="mt-3 space-y-2.5">
                          {bookableAddOns.map((addon) => {
                            const Icon =
                              EXPERIENCE_ICON_MAP[addon.icon] ?? Sparkles;
                            const checked = selectedAddOnIds.includes(
                              addon._id
                            );
                            const priceLKR =
                              addon.priceLKR > 0
                                ? addon.priceLKR
                                : convertUsdToLkr(addon.priceUSD);

                            return (
                              <label
                                key={addon._id}
                                className={`flex cursor-pointer items-start gap-3 rounded-xl border p-3.5 transition-all ${
                                  checked
                                    ? 'border-[#C88A55] bg-[#FAF8F5] shadow-sm'
                                    : 'border-stone-200/80 bg-white hover:border-[#C88A55]/45'
                                }`}
                              >
                                <input
                                  type="checkbox"
                                  checked={checked}
                                  onChange={() => toggleAddOn(addon._id)}
                                  className="mt-1 h-4 w-4 rounded border-forest/30 text-forest accent-forest focus:ring-terracotta"
                                />
                                <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-cream text-terracotta-600">
                                  <Icon className="h-4 w-4" />
                                </div>
                                <div className="min-w-0 flex-1">
                                  <div className="flex flex-wrap items-baseline justify-between gap-2">
                                    <span className="text-sm font-semibold text-forest">
                                      {addon.name}
                                    </span>
                                    <span className="text-xs font-semibold text-terracotta-700">
                                      +{formatPrice(addon.priceUSD, priceLKR)}
                                    </span>
                                  </div>
                                  {addon.description && (
                                    <p className="mt-0.5 text-xs text-charcoal-muted">
                                      {addon.description}
                                    </p>
                                  )}
                                </div>
                              </label>
                            );
                          })}
                        </div>
                      </div>
                    )}
                  </div>

                  {/* RIGHT COLUMN: Guest Details & Dark Forest Price Summary */}
                  <div className="flex flex-col justify-between space-y-5 lg:col-span-6">
                    {/* Guest Details Form */}
                    <div className="rounded-2xl border border-stone-200/80 bg-white p-5 shadow-luxury-sm sm:p-6">
                      <h3 className="text-[11px] font-semibold uppercase tracking-[0.2em] text-forest/75">
                        Guest Details
                      </h3>

                      <div className="mt-4 space-y-4">
                        <label className="block">
                          <span className="text-[11px] font-semibold uppercase tracking-wider text-charcoal-muted">
                            Full Name *
                          </span>
                          <input
                            type="text"
                            required
                            value={guestName}
                            onChange={(e) => setGuestName(e.target.value)}
                            placeholder="e.g., Dilshan Fernando"
                            className="mt-1.5 w-full rounded-xl border border-stone-200 bg-[#FAF8F5] px-4 py-2.5 text-sm text-forest transition-colors focus:border-[#C88A55] focus:bg-white focus:outline-none"
                          />
                        </label>

                        <div className="grid gap-4 sm:grid-cols-2">
                          <label className="block">
                            <span className="text-[11px] font-semibold uppercase tracking-wider text-charcoal-muted">
                              Email Address *
                            </span>
                            <input
                              type="email"
                              required
                              value={guestEmail}
                              onChange={(e) => setGuestEmail(e.target.value)}
                              placeholder="you@example.com"
                              className="mt-1.5 w-full rounded-xl border border-stone-200 bg-[#FAF8F5] px-4 py-2.5 text-sm text-forest transition-colors focus:border-[#C88A55] focus:bg-white focus:outline-none"
                            />
                          </label>

                          <label className="block">
                            <span className="text-[11px] font-semibold uppercase tracking-wider text-charcoal-muted">
                              WhatsApp / Phone *
                            </span>
                            <input
                              type="tel"
                              required
                              value={guestPhone}
                              onChange={(e) => setGuestPhone(e.target.value)}
                              placeholder="+94 77 123 4567"
                              className="mt-1.5 w-full rounded-xl border border-stone-200 bg-[#FAF8F5] px-4 py-2.5 text-sm text-forest transition-colors focus:border-[#C88A55] focus:bg-white focus:outline-none"
                            />
                          </label>
                        </div>

                        <label className="block">
                          <span className="text-[11px] font-semibold uppercase tracking-wider text-charcoal-muted">
                            Special Requests
                          </span>
                          <textarea
                            rows={2}
                            value={notes}
                            onChange={(e) => setNotes(e.target.value)}
                            placeholder="Arrival time, dietary needs, honeymoon decor..."
                            className="mt-1.5 w-full rounded-xl border border-stone-200 bg-[#FAF8F5] px-4 py-2.5 text-sm text-forest transition-colors focus:border-[#C88A55] focus:bg-white focus:outline-none"
                          />
                        </label>
                      </div>
                    </div>

                    {/* Dark Forest Green Price Breakdown & Action Card */}
                    <div className="rounded-2xl border border-gold/30 bg-[#1B362D] p-5 text-cream shadow-luxury sm:p-6">
                      <div className="flex items-center justify-between gap-2">
                        <h3 className="text-[11px] font-semibold uppercase tracking-[0.2em] text-gold-light">
                          Price Breakdown ({currency})
                        </h3>
                        {nights > 0 && (
                          <span className="rounded-full bg-white/10 px-2.5 py-0.5 text-[11px] font-medium text-cream/90">
                            {nights} {nights === 1 ? 'Night' : 'Nights'}
                          </span>
                        )}
                      </div>

                      <div className="mt-4 space-y-2.5 text-sm">
                        {selectedCabana && nights > 0 ? (
                          <div className="flex items-center justify-between gap-2 text-cream/90">
                            <span className="whitespace-nowrap">
                              {formatPrice(
                                selectedCabana.priceUSD,
                                selectedCabana.priceLKR
                              )}{' '}
                              &times; {nights}{' '}
                              {nights === 1 ? 'night' : 'nights'}
                            </span>
                            <span className="shrink-0 whitespace-nowrap font-medium">
                              {formatPrice(stayUSD, stayLKR)}
                            </span>
                          </div>
                        ) : (
                          <p className="text-xs italic text-cream/70">
                            Select Check-in and Check-out dates to calculate
                            stay total.
                          </p>
                        )}

                        {hasEarlyCheckInFee && (
                          <div className="flex items-start justify-between gap-3 text-xs text-cream/85">
                            <span className="leading-snug">
                              Early Check-in (Before 11:00 AM)
                            </span>
                            <span className="shrink-0 whitespace-nowrap font-medium text-cream">
                              {formatPrice(
                                EARLY_CHECK_IN_FEE_USD,
                                earlyCheckInFeeLkr
                              )}
                            </span>
                          </div>
                        )}

                        {hasLateCheckOutFee && (
                          <div className="flex items-start justify-between gap-3 text-xs text-cream/85">
                            <span className="leading-snug">
                              Late Check-out (After 2:00 PM)
                            </span>
                            <span className="shrink-0 whitespace-nowrap font-medium text-cream">
                              {formatPrice(
                                LATE_CHECK_OUT_FEE_USD,
                                lateCheckOutFeeLkr
                              )}
                            </span>
                          </div>
                        )}

                        {selectedAddOns.map((addon) => (
                          <div
                            key={addon.name}
                            className="flex items-start justify-between gap-3 text-xs text-cream/80"
                          >
                            <span className="leading-snug">{addon.name}</span>
                            <span className="shrink-0 whitespace-nowrap font-medium text-cream">
                              {formatPrice(addon.priceUSD, addon.priceLKR)}
                            </span>
                          </div>
                        ))}

                        <div className="flex items-center justify-between border-t border-white/15 pt-3 text-xs text-gold-light/90">
                          <span>Morning Ceylon Bed Tea</span>
                          <span className="shrink-0 whitespace-nowrap">
                            Complimentary
                          </span>
                        </div>

                        <div className="flex items-baseline justify-between gap-3 border-t border-white/15 pt-3.5">
                          <span className="text-sm font-semibold text-cream">
                            Total Estimated Price
                          </span>
                          {nights > 0 ? (
                            (() => {
                              const totalParts = getPriceParts(
                                totalUSD,
                                totalLKR
                              );
                              return (
                                <span className="inline-flex shrink-0 items-baseline gap-1.5 whitespace-nowrap">
                                  {currency === 'LKR' ? (
                                    <>
                                      <span className="text-base font-medium text-gold-light/85">
                                        {totalParts.prefix}
                                      </span>
                                      <span className="font-serif text-2xl font-semibold text-gold-light sm:text-3xl">
                                        {totalParts.amount}
                                      </span>
                                    </>
                                  ) : (
                                    <span className="font-serif text-3xl font-semibold text-gold-light">
                                      {totalParts.prefix}
                                      {totalParts.amount}
                                    </span>
                                  )}
                                </span>
                              );
                            })()
                          ) : (
                            <span className="font-serif text-3xl font-semibold text-gold-light">
                              —
                            </span>
                          )}
                        </div>
                      </div>

                      {/* Validation Error Alert */}
                      {formError && (
                        <div className="mt-4 flex items-start gap-2 rounded-xl border border-rose-300/40 bg-rose-950/60 px-3.5 py-2.5 text-xs text-rose-100">
                          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-300" />
                          <span>{formError}</span>
                        </div>
                      )}

                      {/* Dual Booking Actions */}
                      <div className="mt-5 space-y-2.5">
                        <button
                          type="submit"
                          disabled={
                            isSubmitting ||
                            nights < 1 ||
                            hasOverlap ||
                            isPastCheckIn
                          }
                          className="btn-terracotta w-full py-3.5 text-sm font-semibold disabled:cursor-not-allowed disabled:opacity-50"
                        >
                          {isSubmitting ? (
                            <Loader2 className="h-4 w-4 animate-spin" />
                          ) : (
                            <CalendarCheck className="h-4 w-4" />
                          )}
                          {isSubmitting
                            ? 'Saving Booking Request...'
                            : 'Confirm Booking Request'}
                        </button>

                        <button
                          type="button"
                          onClick={handleBookViaWhatsApp}
                          disabled={nights < 1 || hasOverlap || isPastCheckIn}
                          className="inline-flex w-full items-center justify-center gap-2 rounded-full border border-gold/45 bg-white/10 px-6 py-3 text-sm font-medium tracking-wide text-cream transition-all hover:bg-white/20 disabled:cursor-not-allowed disabled:opacity-50"
                        >
                          <MessageCircle className="h-4 w-4 text-gold-light" />
                          Book via WhatsApp
                        </button>
                      </div>

                      <p className="mt-3 text-center text-[11px] text-cream/65">
                        No upfront card required &middot; Free date flexibility
                        before confirmation.
                      </p>
                    </div>
                  </div>
                </form>
              )}
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}

export default BookingModal;
