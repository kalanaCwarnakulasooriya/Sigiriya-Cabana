import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  AlertCircle,
  CalendarCheck,
  Car,
  Check,
  CheckCircle2,
  Copy,
  Loader2,
  MessageCircle,
  Mountain,
  RotateCcw,
  Sparkles,
  Users,
  UtensilsCrossed,
  X,
  type LucideIcon,
} from 'lucide-react';
import {
  createGuestBooking,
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
import { LuxurySelect } from '@/components/LuxurySelect';
import { CurrencySwitcher } from '@/components/common/CurrencySwitcher';
import { SmartImage } from '@/components/common/SmartImage';
import {
  buildWhatsAppUrl,
  calculateNights,
  formatInputDate,
} from '@/utils/resortHelpers';
import type { Booking, BookingAddOn, Cabana } from '@/types';

interface AddOnOption {
  id: string;
  name: string;
  description: string;
  priceUSD: number;
  icon: LucideIcon;
}

const OPTIONAL_ADD_ONS: AddOnOption[] = [
  {
    id: 'airport-pickup',
    name: 'Airport Pickup (Bandaranaike International Airport)',
    description: 'Private luxury A/C SUV transfer directly to Sigiriya',
    priceUSD: 95,
    icon: Car,
  },
  {
    id: 'village-dinner',
    name: 'Traditional Sri Lankan Village Dinner',
    description: 'Lantern-lit clay-pot heirloom rice & curry feast at your cabana',
    priceUSD: 35,
    icon: UtensilsCrossed,
  },
  {
    id: 'sunrise-tour',
    name: 'Guided Sigiriya Lion Rock Sunrise Tour',
    description: 'Local heritage guide & private tuk-tuk transfer at dawn',
    priceUSD: 45,
    icon: Mountain,
  },
];

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function BookingModal() {
  const { isOpen, prefill, closeBookingModal } = useBookingModal();
  const { currency, formatPrice, convertUsdToLkr } = useCurrency();
  const { settings } = useSettings();

  const todayStr = useMemo(() => formatInputDate(new Date()), []);

  // Cabanas & selection
  const [availableCabanas, setAvailableCabanas] = useState<Cabana[]>([]);
  const [isLoadingCabanas, setIsLoadingCabanas] = useState(false);
  const [selectedCabanaId, setSelectedCabanaId] = useState<string>('');

  // Availability dates
  const [blockedDates, setBlockedDates] = useState<string[]>([]);
  const [isLoadingDates, setIsLoadingDates] = useState(false);
  const [checkIn, setCheckIn] = useState<string>('');
  const [checkOut, setCheckOut] = useState<string>('');
  const [openPicker, setOpenPicker] = useState<'checkIn' | 'checkOut' | null>(
    null
  );

  // Guest details & add-ons
  const [adults, setAdults] = useState<number>(2);
  const [children, setChildren] = useState<number>(0);
  const [guestName, setGuestName] = useState<string>('');
  const [guestEmail, setGuestEmail] = useState<string>('');
  const [guestPhone, setGuestPhone] = useState<string>('');
  const [notes, setNotes] = useState<string>('');
  const [selectedAddOnIds, setSelectedAddOnIds] = useState<string[]>([]);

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

  // Load Available cabanas & apply prefill each time modal opens
  useEffect(() => {
    if (!isOpen) {
      setOpenPicker(null);
      return;
    }

    let cancelled = false;
    setConfirmedBooking(null);
    setFormError(null);
    setCopiedRef(false);
    setOpenPicker(null);

    setCheckIn(prefill.checkIn || '');
    setCheckOut(prefill.checkOut || '');
    setAdults(prefill.guests && prefill.guests >= 1 ? prefill.guests : 2);
    setChildren(0);

    const loadCabanas = async () => {
      setIsLoadingCabanas(true);
      try {
        const all = await fetchCabanas();
        if (cancelled) return;
        const openCabanas = all.filter((c) => c.status === 'Available');
        setAvailableCabanas(openCabanas);

        const preferredId = prefill.cabana?._id || prefill.cabanaId;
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
          // If prefill provided an available cabana object, still allow showing it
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

    void loadCabanas();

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

  const isPastCheckIn = Boolean(checkIn && checkIn < todayStr);

  const selectedAddOns: BookingAddOn[] = useMemo(() => {
    return OPTIONAL_ADD_ONS.filter((opt) =>
      selectedAddOnIds.includes(opt.id)
    ).map((opt) => ({
      name: opt.name,
      priceUSD: opt.priceUSD,
      priceLKR: convertUsdToLkr(opt.priceUSD),
      quantity: 1,
    }));
  }, [selectedAddOnIds, convertUsdToLkr]);

  const stayUSD = selectedCabana && nights > 0 ? selectedCabana.priceUSD * nights : 0;
  const stayLKR = selectedCabana && nights > 0 ? selectedCabana.priceLKR * nights : 0;

  const addOnsUSD = selectedAddOns.reduce((sum, a) => sum + a.priceUSD, 0);
  const addOnsLKR = selectedAddOns.reduce((sum, a) => sum + a.priceLKR, 0);

  const totalUSD = stayUSD + addOnsUSD;
  const totalLKR = stayLKR + addOnsLKR;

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
        adults,
        children,
        addOns: selectedAddOns,
        currency,
        notes: notes.trim(),
      });
      setConfirmedBooking(booking);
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

    const addOnsText =
      selectedAddOns.length > 0
        ? selectedAddOns
            .map(
              (a) =>
                `  • ${a.name} (${formatPrice(a.priceUSD, a.priceLKR)})`
            )
            .join('\n')
        : '  • None';

    const guestSummary = `${adults} ${adults === 1 ? 'Adult' : 'Adults'}${
      children > 0
        ? `, ${children} ${children === 1 ? 'Child' : 'Children'}`
        : ''
    }`;

    const messageLines = [
      'Ayubowan Sigiriya Cabana Concierge!',
      'I would like to book a stay with the following details:',
      '',
      `*Cabana:* ${selectedCabana.name}`,
      `*Check-in:* ${checkIn}`,
      `*Check-out:* ${checkOut}`,
      `*Duration:* ${nights} ${nights === 1 ? 'Night' : 'Nights'}`,
      `*Guests:* ${guestSummary}`,
      `*Selected Add-ons:*`,
      addOnsText,
      `*Estimated Total:* ${formatPrice(totalUSD, totalLKR)} (${currency})`,
    ];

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
            className="relative z-10 flex max-h-[94vh] w-full max-w-5xl flex-col overflow-hidden rounded-3xl border border-gold/30 bg-cream shadow-2xl"
          >
            {/* Sticky Modal Header */}
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-forest/10 bg-white px-5 py-4 sm:px-8">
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
                  className="flex h-10 w-10 items-center justify-center rounded-full border border-forest/15 bg-cream text-forest transition-colors hover:bg-cream-soft"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>
            </div>

            {/* Scrollable Modal Content */}
            <div className="overflow-y-auto p-5 sm:p-8">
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
                  <div className="mt-7 rounded-2xl border border-forest/10 bg-white p-5 text-left text-sm shadow-luxury-sm">
                    <div className="grid gap-3 border-b border-forest/10 pb-4 sm:grid-cols-2">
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

                    {confirmedBooking.addOns.length > 0 && (
                      <div className="border-b border-forest/10 py-3">
                        <span className="text-[11px] uppercase tracking-wider text-charcoal-muted">
                          Selected Add-ons
                        </span>
                        <ul className="mt-1.5 space-y-1 text-xs text-forest">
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

                    <div className="flex items-center justify-between pt-4">
                      <span className="font-semibold text-forest">
                        Total Estimated Amount
                      </span>
                      <span className="font-serif text-2xl font-semibold text-forest">
                        {formatPrice(
                          confirmedBooking.totalUSD,
                          confirmedBooking.totalLKR
                        )}
                      </span>
                    </div>
                  </div>

                  {/* Next Steps */}
                  <div className="mt-5 rounded-2xl border border-forest/10 bg-cream-soft px-5 py-4 text-left text-xs leading-relaxed text-charcoal-muted">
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
                /* ===================== BOOKING FORM ===================== */
                <form
                  onSubmit={handleConfirmBooking}
                  noValidate
                  className="grid gap-8 lg:grid-cols-12"
                >
                  {/* LEFT COLUMN: Cabana Picker, Live Calendar & Optional Add-ons */}
                  <div className="space-y-6 lg:col-span-7">
                    {/* 1. Cabana Selection */}
                    <div>
                      <label className="block text-xs font-semibold uppercase tracking-[0.18em] text-forest">
                        1. Select Your Cabana
                      </label>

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
                                    ? 'border-forest bg-forest text-cream shadow-luxury-sm'
                                    : 'border-forest/15 bg-white text-forest hover:border-terracotta/50'
                                }`}
                              >
                                <div className="h-14 w-16 shrink-0 overflow-hidden rounded-xl bg-forest-900">
                                  <SmartImage
                                    src={cabana.images[0] || ''}
                                    alt={cabana.name}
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
                          <div className="mt-2.5 flex items-center gap-4 rounded-2xl border border-forest/15 bg-white p-3.5 shadow-luxury-sm">
                            <div className="h-16 w-20 shrink-0 overflow-hidden rounded-xl bg-forest-900">
                              <SmartImage
                                src={selectedCabana.images[0] || ''}
                                alt={selectedCabana.name}
                                className="h-full w-full object-cover"
                              />
                            </div>
                            <div className="min-w-0 flex-1">
                              <div className="flex flex-wrap items-center gap-2">
                                <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2 py-0.5 text-[10px] font-semibold text-emerald-700">
                                  <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
                                  Available
                                </span>
                                <span className="inline-flex items-center gap-1 text-[11px] text-charcoal-muted">
                                  <Users className="h-3 w-3" />
                                  Max {selectedCabana.maxGuests} Guests
                                </span>
                              </div>
                              <p className="mt-1 truncate font-serif text-xl font-semibold text-forest">
                                {selectedCabana.name}
                              </p>
                              <p className="text-xs font-medium text-terracotta-700">
                                {formatPrice(
                                  selectedCabana.priceUSD,
                                  selectedCabana.priceLKR
                                )}{' '}
                                / night &middot; Organic Breakfast Included
                              </p>
                            </div>
                          </div>
                        )
                      )}
                    </div>

                    {/* 2. Live Availability Date Picker */}
                    <div>
                      <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2">
                        <span className="text-xs font-semibold uppercase tracking-[0.18em] text-forest">
                          2. Choose Check-in & Check-out Dates
                        </span>
                        <div className="flex items-center gap-2">
                          {isLoadingDates && (
                            <span className="inline-flex items-center gap-1.5 text-[11px] text-charcoal-muted">
                              <Loader2 className="h-3 w-3 animate-spin text-terracotta" />
                              Syncing calendar...
                            </span>
                          )}
                          {!isLoadingDates && blockedDates.length > 0 && (
                            <span className="text-[11px] text-charcoal-muted">
                              {blockedDates.length} night
                              {blockedDates.length === 1 ? '' : 's'} reserved
                            </span>
                          )}
                        </div>
                      </div>

                      <div className="rounded-2xl border border-forest/12 bg-white p-4 shadow-luxury-sm">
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

                        <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-forest/10 pt-3 text-xs">
                          {nights > 0 ? (
                            <span className="inline-flex items-center gap-2 font-medium text-forest">
                              <span
                                className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold text-white ${
                                  hasOverlap || isPastCheckIn
                                    ? 'bg-rose-600'
                                    : 'bg-forest'
                                }`}
                              >
                                {nights} {nights === 1 ? 'night' : 'nights'}
                              </span>
                              <span className="text-charcoal-muted">
                                {isLoadingDates
                                  ? 'Checking live availability...'
                                  : hasOverlap || isPastCheckIn
                                    ? 'Dates unavailable for this cabana'
                                    : 'Live availability verified'}
                              </span>
                            </span>
                          ) : (
                            <span className="text-charcoal-muted">
                              {checkIn
                                ? 'Now choose your Check-out date on the calendar.'
                                : 'Click Check-in to open the live availability calendar.'}
                            </span>
                          )}

                          {(checkIn || checkOut) && (
                            <button
                              type="button"
                              onClick={() => {
                                setCheckIn('');
                                setCheckOut('');
                                setFormError(null);
                                setOpenPicker(null);
                              }}
                              className="inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-semibold text-terracotta-700 transition-colors hover:bg-terracotta-50"
                            >
                              <RotateCcw className="h-3 w-3" />
                              Clear dates
                            </button>
                          )}
                        </div>
                      </div>

                      {(hasOverlap || isPastCheckIn) && (
                        <div className="mt-2.5 flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-medium text-rose-700">
                          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                          <span>
                            {isPastCheckIn
                              ? 'Your pre-selected Check-in date is in the past. Please choose upcoming dates.'
                              : 'Your pre-selected range overlaps an already booked date. Please pick available dates on the calendar.'}
                          </span>
                        </div>
                      )}
                    </div>

                    {/* 3. Optional Eco-Luxury Add-ons */}
                    <div>
                      <label className="block text-xs font-semibold uppercase tracking-[0.18em] text-forest">
                        3. Optional Experiences & Transfers
                      </label>
                      <div className="mt-2.5 space-y-2.5">
                        {OPTIONAL_ADD_ONS.map((addon) => {
                          const Icon = addon.icon;
                          const checked = selectedAddOnIds.includes(addon.id);
                          const priceLKR = convertUsdToLkr(addon.priceUSD);

                          return (
                            <label
                              key={addon.id}
                              className={`flex cursor-pointer items-start gap-3.5 rounded-2xl border p-3.5 transition-all ${
                                checked
                                  ? 'border-terracotta bg-terracotta-50/70 shadow-sm'
                                  : 'border-forest/12 bg-white hover:border-forest/30'
                              }`}
                            >
                              <input
                                type="checkbox"
                                checked={checked}
                                onChange={() => toggleAddOn(addon.id)}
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
                                <p className="mt-0.5 text-xs text-charcoal-muted">
                                  {addon.description}
                                </p>
                              </div>
                            </label>
                          );
                        })}
                      </div>
                    </div>
                  </div>

                  {/* RIGHT COLUMN: Guest Details, Price Breakdown & Dual Actions */}
                  <div className="flex flex-col justify-between space-y-6 lg:col-span-5">
                    {/* Guest Details Form */}
                    <div className="rounded-2xl border border-forest/12 bg-white p-5 shadow-luxury-sm">
                      <h3 className="text-xs font-semibold uppercase tracking-[0.18em] text-forest">
                        4. Guest Details
                      </h3>

                      <div className="mt-4 space-y-3.5">
                        {/* Adults & Children */}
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

                        <label className="block">
                          <span className="text-[11px] font-semibold uppercase tracking-wider text-charcoal-muted">
                            Guest Full Name *
                          </span>
                          <input
                            type="text"
                            required
                            value={guestName}
                            onChange={(e) => setGuestName(e.target.value)}
                            placeholder="e.g., Dilshan Fernando"
                            className="mt-1 w-full rounded-xl border border-forest/15 bg-cream px-3.5 py-2.5 text-sm text-forest focus:border-terracotta focus:bg-white focus:outline-none"
                          />
                        </label>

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
                            className="mt-1 w-full rounded-xl border border-forest/15 bg-cream px-3.5 py-2.5 text-sm text-forest focus:border-terracotta focus:bg-white focus:outline-none"
                          />
                        </label>

                        <label className="block">
                          <span className="text-[11px] font-semibold uppercase tracking-wider text-charcoal-muted">
                            WhatsApp / Phone Number *
                          </span>
                          <input
                            type="tel"
                            required
                            value={guestPhone}
                            onChange={(e) => setGuestPhone(e.target.value)}
                            placeholder="+94 77 123 4567"
                            className="mt-1 w-full rounded-xl border border-forest/15 bg-cream px-3.5 py-2.5 text-sm text-forest focus:border-terracotta focus:bg-white focus:outline-none"
                          />
                        </label>

                        <label className="block">
                          <span className="text-[11px] font-semibold uppercase tracking-wider text-charcoal-muted">
                            Special Requests / Notes
                          </span>
                          <textarea
                            rows={2}
                            value={notes}
                            onChange={(e) => setNotes(e.target.value)}
                            placeholder="Arrival time, dietary needs, honeymoon decor..."
                            className="mt-1 w-full rounded-xl border border-forest/15 bg-cream px-3.5 py-2 text-sm text-forest focus:border-terracotta focus:bg-white focus:outline-none"
                          />
                        </label>
                      </div>
                    </div>

                    {/* Live Itemized Price Breakdown */}
                    <div className="rounded-2xl border border-gold/35 bg-forest p-5 text-cream shadow-luxury">
                      <h3 className="text-xs font-semibold uppercase tracking-[0.2em] text-gold-light">
                        Price Breakdown ({currency})
                      </h3>

                      <div className="mt-4 space-y-2.5 text-sm">
                        {selectedCabana && nights > 0 ? (
                          <div className="flex items-center justify-between gap-2 text-cream/90">
                            <span>
                              {formatPrice(
                                selectedCabana.priceUSD,
                                selectedCabana.priceLKR
                              )}{' '}
                              &times; {nights}{' '}
                              {nights === 1 ? 'night' : 'nights'}
                            </span>
                            <span className="font-medium">
                              {formatPrice(stayUSD, stayLKR)}
                            </span>
                          </div>
                        ) : (
                          <p className="text-xs italic text-cream/70">
                            Select Check-in and Check-out dates to calculate
                            stay total.
                          </p>
                        )}

                        {selectedAddOns.map((addon) => (
                          <div
                            key={addon.name}
                            className="flex items-start justify-between gap-3 text-xs text-cream/80"
                          >
                            <span className="leading-snug">{addon.name}</span>
                            <span className="shrink-0 font-medium text-cream">
                              {formatPrice(addon.priceUSD, addon.priceLKR)}
                            </span>
                          </div>
                        ))}

                        <div className="flex items-center justify-between border-t border-white/15 pt-3 text-xs text-gold-light/90">
                          <span>Organic Ceylon Breakfast</span>
                          <span>Complimentary</span>
                        </div>

                        <div className="flex items-baseline justify-between border-t border-white/15 pt-3.5">
                          <span className="text-sm font-semibold text-cream">
                            Total Estimated Price
                          </span>
                          <span className="font-serif text-3xl font-semibold text-gold-light">
                            {nights > 0 ? formatPrice(totalUSD, totalLKR) : '—'}
                          </span>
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
                        {/* Action 1: Confirm Booking Request (MongoDB Pending) */}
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

                        {/* Action 2: Instant Book via WhatsApp */}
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
