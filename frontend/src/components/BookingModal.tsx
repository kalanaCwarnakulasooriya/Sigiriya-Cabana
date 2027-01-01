import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ChangeEvent,
  type FormEvent,
} from 'react';
import { useNavigate } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  Banknote,
  Bike,
  CalendarCheck,
  Car,
  Check,
  CheckCircle2,
  Clock,
  Coffee,
  Copy,
  CreditCard,
  Download,
  FileText,
  Info,
  Landmark,
  Loader2,
  Lock,
  Mail,
  MessageCircle,
  Mountain,
  Phone,
  RotateCcw,
  ShieldCheck,
  Sparkles,
  Trash2,
  Upload,
  User,
  Users,
  UtensilsCrossed,
  Waves,
  X,
  type LucideIcon,
} from 'lucide-react';
import { BookingDocumentTemplate } from '@/components/BookingDocumentTemplate';
import { BrandLogo } from '@/components/common/BrandLogo';
import { downloadElementAsPdf } from '@/utils/bookingPdf';
import {
  createGuestBooking,
  fetchBookableExperiences,
  fetchBookingPaymentStatus,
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
  PayHereCheckoutPayload,
  PaymentMethod,
} from '@/types';

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const BANK_TRANSFER_DETAILS = {
  accountName: 'N P K C Warnakulasooriya',
  accountNumber: '232020053173',
  branch: 'Anuradhapura New Town',
  reservationsEmail: 'reservations@junglelifesigiriya.com',
  whatsappNumber: '94719524213',
  whatsappDisplay: '+94 71 952 4213',
} as const;

const CANCELLATION_POLICY_NOTE =
  'Free cancellation up to 3 days before arrival.';

const PAYMENT_SLIP_MAX_BYTES = 5 * 1024 * 1024; // 5MB
const PAYMENT_SLIP_ALLOWED_MIME_TYPES = new Set([
  'image/jpeg',
  'image/jpg',
  'image/png',
  'image/webp',
  'application/pdf',
]);
const PAYMENT_SLIP_ALLOWED_EXTENSIONS = [
  '.jpg',
  '.jpeg',
  '.png',
  '.webp',
  '.pdf',
];

const formatFileSize = (bytes: number): string => {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
};

const formatUsdSimple = (amountUSD: number): string => {
  const formatted = new Intl.NumberFormat('en-US', {
    maximumFractionDigits: Number.isInteger(amountUSD) ? 0 : 2,
  }).format(amountUSD);
  return `$${formatted}`;
};

const formatApproxLkr = (amountLKR: number): string => {
  const formatted = new Intl.NumberFormat('en-LK', {
    maximumFractionDigits: 0,
  }).format(Math.round(amountLKR));
  return `LKR ${formatted}`;
};

const getPaymentMethodDisplayName = (method?: PaymentMethod): string => {
  if (method === 'BANK_TRANSFER') {
    return 'Bank Transfer (50% or Full Advance)';
  }
  if (method === 'PAY_AT_PROPERTY' || method === 'pay_at_property') {
    return 'Pay at Property (Cash in LKR or USD on arrival)';
  }
  if (method === 'card') {
    return 'Online Card Payment';
  }
  return 'Pay at Property';
};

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

type DetectedCardBrand = 'Visa' | 'Mastercard' | 'Amex' | 'Discover' | null;

const detectCardBrand = (raw: string): DetectedCardBrand => {
  const digits = raw.replace(/\D/g, '');
  if (!digits) return null;
  if (/^4/.test(digits)) return 'Visa';
  if (/^(5[1-5]|222[1-9]|22[3-9]\d|2[3-6]\d{2}|27[01]\d|2720)/.test(digits)) {
    return 'Mastercard';
  }
  if (/^3[47]/.test(digits)) return 'Amex';
  if (/^(6011|65|64[4-9])/.test(digits)) return 'Discover';
  return null;
};

const formatCardNumberInput = (raw: string): string => {
  const digits = raw.replace(/\D/g, '');
  const brand = detectCardBrand(digits);
  if (brand === 'Amex') {
    const trimmed = digits.slice(0, 15);
    const parts = [
      trimmed.slice(0, 4),
      trimmed.slice(4, 10),
      trimmed.slice(10, 15),
    ].filter(Boolean);
    return parts.join(' ');
  }
  const trimmed = digits.slice(0, 16);
  return trimmed.replace(/(\d{4})(?=\d)/g, '$1 ').trim();
};

const formatCardExpiryInput = (raw: string): string => {
  const digits = raw.replace(/\D/g, '').slice(0, 4);
  if (digits.length <= 2) return digits;
  return `${digits.slice(0, 2)}/${digits.slice(2)}`;
};

const isValidLuhnNumber = (digits: string): boolean => {
  if (!/^\d{13,19}$/.test(digits)) return false;
  let sum = 0;
  let shouldDouble = false;
  for (let i = digits.length - 1; i >= 0; i -= 1) {
    let digit = Number(digits[i]);
    if (shouldDouble) {
      digit *= 2;
      if (digit > 9) digit -= 9;
    }
    sum += digit;
    shouldDouble = !shouldDouble;
  }
  return sum % 10 === 0;
};

const validateCardFields = (params: {
  cardholderName: string;
  cardNumber: string;
  expiry: string;
  cvc: string;
}): string | null => {
  const { cardholderName, cardNumber, expiry, cvc } = params;
  if (cardholderName.trim().length < 2) {
    return 'Please enter the cardholder name as shown on your card.';
  }

  const digits = cardNumber.replace(/\D/g, '');
  if (digits.length < 13 || digits.length > 19 || !isValidLuhnNumber(digits)) {
    return 'Please enter a valid card number.';
  }

  const expMatch = /^(0[1-9]|1[0-2])\/(\d{2})$/.exec(expiry.trim());
  if (!expMatch) {
    return 'Please enter a valid expiry date in MM/YY format.';
  }

  const expMonth = Number(expMatch[1]);
  const expYear = 2000 + Number(expMatch[2]);
  const now = new Date();
  const currentYear = now.getFullYear();
  const currentMonth = now.getMonth() + 1;

  if (
    expYear < currentYear ||
    (expYear === currentYear && expMonth < currentMonth)
  ) {
    return 'This card has expired. Please use a valid card.';
  }

  const brand = detectCardBrand(digits);
  const cvcDigits = cvc.replace(/\D/g, '');
  if (brand === 'Amex' ? cvcDigits.length !== 4 : cvcDigits.length < 3 || cvcDigits.length > 4) {
    return brand === 'Amex'
      ? 'Please enter the 4-digit security code (CVC) on your card.'
      : 'Please enter a valid 3 or 4-digit security code (CVC).';
  }

  return null;
};

interface ConfirmedReceiptMeta {
  cabanaName: string;
  checkIn: string;
  checkOut: string;
  nights: number;
  checkInTime: string;
  checkOutTime: string;
  hasEarlyFee: boolean;
  hasLateFee: boolean;
  earlyFeeLkr: number;
  lateFeeLkr: number;
  cardBrand: string;
  cardLast4: string;
}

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
  return cabana.images.find((img) => Boolean(img && img.trim())) || '';
};

export interface BookingModalProps {
  /** When true, renders directly as the dedicated `/book` full-screen page route. */
  standalone?: boolean;
}

export function BookingModal({ standalone = false }: BookingModalProps = {}) {
  const navigate = useNavigate();
  const {
    isOpen: contextIsOpen,
    prefill,
    draft,
    closeBookingModal: closeModalContext,
    saveDraft,
    clearDraft,
  } = useBookingModal();
  const isOpen = standalone || contextIsOpen;
  const closeBookingModal = useCallback(() => {
    closeModalContext();
    if (standalone) {
      navigate('/');
    }
  }, [closeModalContext, standalone, navigate]);
  const { currency, usdToLkrRate, formatPrice, getPriceParts, convertUsdToLkr } =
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
  const [guests, setGuests] = useState<number>(2);
  const [guestName, setGuestName] = useState<string>('');
  const [guestEmail, setGuestEmail] = useState<string>('');
  const [guestPhone, setGuestPhone] = useState<string>('');
  const [notes, setNotes] = useState<string>('');

  // 2-Step Checkout Navigation
  const [currentStep, setCurrentStep] = useState<1 | 2>(1);
  const modalScrollRef = useRef<HTMLDivElement | null>(null);

  const rawViteEnablePayHere = import.meta.env.VITE_ENABLE_PAYHERE;
  const isPayHereEnabled =
    rawViteEnablePayHere !== undefined
      ? rawViteEnablePayHere === 'true'
      : Boolean(settings.enablePayHere);

  // Online Card / Property / Bank Transfer Payment State (never persisted to sessionStorage)
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>(() =>
    isPayHereEnabled ? 'card' : 'PAY_AT_PROPERTY'
  );
  const [cardholderName, setCardholderName] = useState<string>('');
  const [cardNumber, setCardNumber] = useState<string>('');
  const [cardExpiry, setCardExpiry] = useState<string>('');
  const [cardCvc, setCardCvc] = useState<string>('');

  // Submission & feedback
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [confirmedBooking, setConfirmedBooking] = useState<Booking | null>(
    null
  );
  const [confirmedMeta, setConfirmedMeta] =
    useState<ConfirmedReceiptMeta | null>(null);
  const [copiedRef, setCopiedRef] = useState(false);
  const [copiedBankField, setCopiedBankField] = useState<
    'accountNumber' | 'all' | null
  >(null);

  // Bank Transfer Payment Slip Upload State (max 5MB, JPG/PNG/WebP/PDF)
  const [paymentSlipFile, setPaymentSlipFile] = useState<File | null>(null);
  const [paymentSlipPreviewUrl, setPaymentSlipPreviewUrl] = useState<
    string | null
  >(null);
  const [paymentSlipError, setPaymentSlipError] = useState<string | null>(null);
  const slipInputRef = useRef<HTMLInputElement | null>(null);

  // Direct PDF Export State
  const pdfTemplateRef = useRef<HTMLDivElement | null>(null);
  const [isDownloadingPdf, setIsDownloadingPdf] = useState(false);

  const isPayHereMode =
    isPayHereEnabled &&
    (settings.paymentProvider === 'payhere' ||
      import.meta.env.VITE_PAYMENT_PROVIDER === 'payhere');

  const pendingPayHereSessionRef = useRef<{
    signature: string;
    booking: Booking;
    payherePayload: PayHereCheckoutPayload;
  } | null>(null);

  const detectedCardBrand = useMemo(
    () => detectCardBrand(cardNumber),
    [cardNumber]
  );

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
    setCurrentStep(1);
    setConfirmedBooking(null);
    setConfirmedMeta(null);
    setFormError(null);
    setCopiedRef(false);
    setCopiedBankField(null);
    setPaymentSlipFile(null);
    setPaymentSlipError(null);
    setIsDownloadingPdf(false);
    setOpenPicker(null);
    setPaymentMethod(isPayHereEnabled ? 'card' : 'PAY_AT_PROPERTY');
    setCardholderName('');
    setCardNumber('');
    setCardExpiry('');
    setCardCvc('');
    pendingPayHereSessionRef.current = null;

    const saved = draftRef.current;
    const nextCheckIn = prefill.checkIn || saved?.checkIn || '';
    const nextCheckOut = prefill.checkOut || saved?.checkOut || '';
    const nextCheckInTime = saved?.checkInTime || DEFAULT_CHECK_IN_TIME;
    const nextCheckOutTime = saved?.checkOutTime || DEFAULT_CHECK_OUT_TIME;

    let nextGuests = 2;
    if (prefill.guests && prefill.guests >= 1) {
      nextGuests = Math.min(2, prefill.guests);
    } else if (saved) {
      nextGuests = Math.min(2, Math.max(1, saved.adults));
    }

    setCheckIn(nextCheckIn);
    setCheckOut(nextCheckOut);
    setCheckInTime(nextCheckInTime);
    setCheckOutTime(nextCheckOutTime);
    setGuests(nextGuests);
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
          const maxCap = Math.min(2, Math.max(1, chosen.maxGuests));
          setGuests((prev) => Math.min(Math.max(1, prev), maxCap));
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

    if (!standalone) {
      document.body.style.overflow = 'hidden';
    }
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') closeBookingModal();
    };
    window.addEventListener('keydown', onKeyDown);

    return () => {
      cancelled = true;
      if (!standalone) {
        document.body.style.overflow = '';
      }
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [isOpen, prefill, closeBookingModal, standalone]);

  // Manage object URL lifecycle for uploaded payment slip image preview
  useEffect(() => {
    if (!paymentSlipFile || !paymentSlipFile.type.startsWith('image/')) {
      setPaymentSlipPreviewUrl(null);
      return;
    }

    const objectUrl = URL.createObjectURL(paymentSlipFile);
    setPaymentSlipPreviewUrl(objectUrl);
    return () => {
      URL.revokeObjectURL(objectUrl);
    };
  }, [paymentSlipFile]);

  const handlePaymentSlipSelect = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    // Reset input value so re-selecting the same file still fires onChange
    e.target.value = '';
    if (!file) return;

    const lowerName = file.name.toLowerCase();
    const hasValidExt = PAYMENT_SLIP_ALLOWED_EXTENSIONS.some((ext) =>
      lowerName.endsWith(ext)
    );
    const hasValidMime =
      PAYMENT_SLIP_ALLOWED_MIME_TYPES.has(file.type) ||
      (!file.type && hasValidExt);

    if (!hasValidMime || !hasValidExt) {
      setPaymentSlipError(
        'Unsupported file format. Please upload a JPG, PNG, WebP image or PDF file.'
      );
      return;
    }

    if (file.size > PAYMENT_SLIP_MAX_BYTES) {
      setPaymentSlipError(
        `File is too large (${formatFileSize(file.size)}). Maximum allowed size is 5MB.`
      );
      return;
    }

    setPaymentSlipError(null);
    setFormError(null);
    setPaymentSlipFile(file);
  };

  const handleRemovePaymentSlip = () => {
    setPaymentSlipFile(null);
    setPaymentSlipError(null);
    if (slipInputRef.current) {
      slipInputRef.current.value = '';
    }
  };

  // Ensure card option is never active when PayHere is disabled via env flag
  useEffect(() => {
    if (!isPayHereEnabled && paymentMethod === 'card') {
      setPaymentMethod('PAY_AT_PROPERTY');
    }
  }, [isPayHereEnabled, paymentMethod]);

  // Continuously persist in-progress booking draft to sessionStorage while editing
  useEffect(() => {
    if (!isOpen || !draftHydrated || confirmedBooking) return;

    saveDraft({
      cabanaId: selectedCabanaId || undefined,
      checkIn,
      checkOut,
      checkInTime,
      checkOutTime,
      adults: guests,
      children: 0,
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
    guests,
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

  // Clamp guest count whenever cabana changes (strictly 1–2 guests per cabana)
  const effectiveMaxGuests = Math.min(2, Math.max(1, selectedCabana?.maxGuests ?? 2));

  useEffect(() => {
    if (paymentMethod === 'BANK_TRANSFER' && !paymentSlipFile) {
      const slipMsg =
        'Please upload your bank transfer payment slip (JPG, PNG, WebP, or PDF, max 5MB) before confirming.';
      setPaymentSlipError(slipMsg);
      setFormError(slipMsg);
      return;
    }

    if (!selectedCabana) return;
    if (guests > effectiveMaxGuests) {
      setGuests(effectiveMaxGuests);
    }
  }, [selectedCabana, guests, effectiveMaxGuests]);

  const guestOptions = useMemo(
    () =>
      Array.from({ length: effectiveMaxGuests }, (_, i) => i + 1).map((n) => ({
        value: n,
        label: `${n} ${n === 1 ? 'Guest' : 'Guests'}`,
      })),
    [effectiveMaxGuests]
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
        priceLKR: convertUsdToLkr(opt.priceUSD),
        quantity: 1,
      }));
  }, [bookableAddOns, selectedAddOnIds, convertUsdToLkr]);

  const nightlyStayLKR = selectedCabana
    ? convertUsdToLkr(selectedCabana.priceUSD)
    : 0;

  const stayUSD =
    selectedCabana && nights > 0 ? selectedCabana.priceUSD * nights : 0;
  const stayLKR =
    selectedCabana && nights > 0 ? nightlyStayLKR * nights : 0;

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
    if (guests < 1) {
      return 'At least 1 guest is required.';
    }
    if (guests > effectiveMaxGuests) {
      return `Guest count (${guests}) exceeds the maximum capacity of ${effectiveMaxGuests} guests for ${selectedCabana.name}.`;
    }
    return null;
  };

  const validateStep1 = (): string | null => {
    const baseError = validateDatesAndCabana();
    if (baseError) {
      return baseError;
    }
    if (!guestName.trim()) {
      return 'Please enter your full name.';
    }
    if (!EMAIL_REGEX.test(guestEmail.trim())) {
      return 'Please enter a valid email address.';
    }
    if (guestPhone.trim().length < 6) {
      return 'Please enter a valid phone or WhatsApp number.';
    }
    return null;
  };

  const scrollModalToTop = () => {
    if (standalone) {
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }
    modalScrollRef.current?.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleContinueToPayment = () => {
    setFormError(null);
    const step1Error = validateStep1();
    if (step1Error) {
      setFormError(step1Error);
      return;
    }
    setOpenPicker(null);
    if (!cardholderName.trim() && guestName.trim()) {
      setCardholderName(guestName.trim());
    }
    setCurrentStep(2);
    scrollModalToTop();
  };

  const handleBackToDetails = () => {
    setFormError(null);
    setCurrentStep(1);
    scrollModalToTop();
  };

  const finalizeBookingConfirmation = (
    booking: Booking,
    submittedMeta: ConfirmedReceiptMeta
  ) => {
    pendingPayHereSessionRef.current = null;
    setConfirmedMeta({
      ...submittedMeta,
      cardBrand: booking.cardBrand || submittedMeta.cardBrand,
      cardLast4: booking.cardLast4 || submittedMeta.cardLast4,
    });
    setConfirmedBooking(booking);
    clearDraft({ submitted: true });
    setGuestName('');
    setGuestEmail('');
    setGuestPhone('');
    setNotes('');
    setSelectedAddOnIds([]);
    setCardholderName('');
    setCardNumber('');
    setCardExpiry('');
    setCardCvc('');
    setPaymentSlipFile(null);
    setPaymentSlipError(null);
    setIsSubmitting(false);
  };

  const launchPayHereCheckout = (
    pendingBooking: Booking,
    payherePayload: PayHereCheckoutPayload,
    submittedMeta: ConfirmedReceiptMeta
  ) => {
    const payhere = window.payhere;
    if (!payhere || typeof payhere.startPayment !== 'function') {
      setIsSubmitting(false);
      setFormError(
        'PayHere Checkout could not be initialized. Please check your internet connection or disable any script blocker, then try again.'
      );
      return;
    }

    payhere.onCompleted = (completedOrderId: string) => {
      void (async () => {
        const targetId = completedOrderId || pendingBooking._id;
        let latestStatus: {
          status?: Booking['status'];
          paymentStatus?: Booking['paymentStatus'];
          transactionId?: string;
          cardBrand?: string;
          cardLast4?: string;
        } | null = null;

        // Poll briefly so PayHere's IPN webhook has a moment to persist payment_id & status
        for (let attempt = 0; attempt < 4; attempt += 1) {
          try {
            const statusData = await fetchBookingPaymentStatus(targetId);
            latestStatus = statusData;
            if (statusData.paymentStatus === 'paid') {
              break;
            }
          } catch {
            // Continue retrying briefly
          }
          await new Promise((resolve) => setTimeout(resolve, 800));
        }

        const confirmed: Booking = {
          ...pendingBooking,
          status: latestStatus?.status === 'Confirmed' ? 'Confirmed' : 'Confirmed',
          paymentStatus: 'paid',
          transactionId:
            latestStatus?.transactionId || pendingBooking.transactionId || '',
          cardBrand:
            latestStatus?.cardBrand || pendingBooking.cardBrand || 'PayHere',
          cardLast4:
            latestStatus?.cardLast4 || pendingBooking.cardLast4 || '',
        };

        finalizeBookingConfirmation(confirmed, {
          ...submittedMeta,
          cardBrand: confirmed.cardBrand || 'PayHere',
          cardLast4: confirmed.cardLast4 || '',
        });
      })();
    };

    payhere.onDismissed = () => {
      setIsSubmitting(false);
      setFormError(
        'Payment window was closed before completing checkout. Click the payment button below to retry, or choose Pay on Arrival.'
      );
    };

    payhere.onError = (errorMessage: string) => {
      setIsSubmitting(false);
      setFormError(
        errorMessage
          ? `PayHere payment could not be completed: ${errorMessage}`
          : 'PayHere payment could not be completed. Please try again or choose Pay on Arrival.'
      );
    };

    payhere.startPayment(payherePayload);
  };

  // Submit booking (PayHere Checkout, Sandbox Card, or Pay on Arrival Hold)
  const handleConfirmBooking = async (e: FormEvent) => {
    e.preventDefault();

    if (currentStep === 1) {
      handleContinueToPayment();
      return;
    }

    setFormError(null);

    const step1Error = validateStep1();
    if (step1Error) {
      setFormError(step1Error);
      setCurrentStep(1);
      scrollModalToTop();
      return;
    }

    if (paymentMethod === 'card' && !isPayHereEnabled) {
      setFormError(
        'Online card payment is temporarily unavailable. Please choose Pay at Property or Bank Transfer.'
      );
      return;
    }

    if (paymentMethod === 'card' && !isPayHereMode) {
      const cardError = validateCardFields({
        cardholderName,
        cardNumber,
        expiry: cardExpiry,
        cvc: cardCvc,
      });
      if (cardError) {
        setFormError(cardError);
        return;
      }
    }

    if (paymentMethod === 'BANK_TRANSFER' && !paymentSlipFile) {
      const slipMsg =
        'Please upload your bank transfer payment slip (JPG, PNG, WebP, or PDF, max 5MB) before confirming.';
      setPaymentSlipError(slipMsg);
      setFormError(slipMsg);
      return;
    }

    if (!selectedCabana) return;

    const cleanCardDigits = cardNumber.replace(/\D/g, '');
    const submittedMeta: ConfirmedReceiptMeta = {
      cabanaName: selectedCabana.name,
      checkIn,
      checkOut,
      nights,
      checkInTime,
      checkOutTime,
      hasEarlyFee: hasEarlyCheckInFee,
      hasLateFee: hasLateCheckOutFee,
      earlyFeeLkr: earlyCheckInFeeLkr,
      lateFeeLkr: lateCheckOutFeeLkr,
      cardBrand: isPayHereMode ? 'PayHere' : detectedCardBrand || 'Card',
      cardLast4: isPayHereMode ? '' : cleanCardDigits.slice(-4),
    };

    const sessionSignature = JSON.stringify({
      cabanaId: selectedCabana._id,
      guestName: guestName.trim(),
      guestEmail: guestEmail.trim().toLowerCase(),
      guestPhone: guestPhone.trim(),
      checkIn,
      checkOut,
      checkInTime,
      checkOutTime,
      guests,
      currency,
      totalUSD,
      totalLKR,
      notes: notes.trim(),
      addOns: selectedAddOnIds,
    });

    // If the user dismissed a PayHere popup and clicked Pay again with unchanged details,
    // reuse the existing pending order instead of creating a conflicting duplicate booking.
    if (
      paymentMethod === 'card' &&
      isPayHereMode &&
      pendingPayHereSessionRef.current?.signature === sessionSignature
    ) {
      setIsSubmitting(true);
      launchPayHereCheckout(
        pendingPayHereSessionRef.current.booking,
        pendingPayHereSessionRef.current.payherePayload,
        submittedMeta
      );
      return;
    }

    setIsSubmitting(true);
    try {
      const result = await createGuestBooking({
        cabanaId: selectedCabana._id,
        guestName: guestName.trim(),
        guestEmail: guestEmail.trim(),
        guestPhone: guestPhone.trim(),
        checkIn,
        checkOut,
        checkInTime,
        checkOutTime,
        adults: guests,
        children: 0,
        addOns: selectedAddOns,
        currency,
        exchangeRate: usdToLkrRate,
        paymentMethod,
        ...(paymentMethod === 'BANK_TRANSFER' && paymentSlipFile
          ? { paymentSlip: paymentSlipFile }
          : {}),
        ...(paymentMethod === 'card' && !isPayHereMode
          ? {
              paymentDetails: {
                cardholderName: cardholderName.trim(),
                cardNumber: cleanCardDigits,
                expiry: cardExpiry.trim(),
                cvc: cardCvc.trim(),
              },
            }
          : {}),
        notes: notes.trim(),
      });

      if (isPayHereEnabled && result.payherePayload) {
        pendingPayHereSessionRef.current = {
          signature: sessionSignature,
          booking: result.booking,
          payherePayload: result.payherePayload,
        };
        launchPayHereCheckout(
          result.booking,
          result.payherePayload,
          submittedMeta
        );
        return;
      }

      finalizeBookingConfirmation(result.booking, submittedMeta);
    } catch (err) {
      setIsSubmitting(false);
      setFormError(
        extractApiErrorMessage(
          err,
          paymentMethod === 'card'
            ? 'Payment could not be completed. Please try again or select Pay on Arrival.'
            : 'Could not submit your reservation. Please try again.'
        )
      );
    }
  };

  const bookingReferenceId = confirmedBooking
    ? confirmedBooking.bookingReference ||
      `#JL-${confirmedBooking._id.slice(-4).toUpperCase()}`
    : '';

  const isPaidOnlineConfirmation = confirmedBooking?.paymentStatus === 'paid';
  const isBankTransferConfirmation =
    confirmedBooking?.paymentMethod === 'BANK_TRANSFER' ||
    confirmedBooking?.paymentStatus === 'SLIP_UPLOADED_PENDING_VERIFICATION';
  const isPayAtPropertyConfirmation =
    Boolean(confirmedBooking) &&
    !isPaidOnlineConfirmation &&
    !isBankTransferConfirmation;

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

  const handleCopyBankDetails = async (mode: 'accountNumber' | 'all') => {
    const textToCopy =
      mode === 'accountNumber'
        ? BANK_TRANSFER_DETAILS.accountNumber
        : [
            `Account Name: ${BANK_TRANSFER_DETAILS.accountName}`,
            `Account Number: ${BANK_TRANSFER_DETAILS.accountNumber}`,
            `Branch: ${BANK_TRANSFER_DETAILS.branch}`,
          ].join('\n');
    try {
      await navigator.clipboard.writeText(textToCopy);
      setCopiedBankField(mode);
      setTimeout(() => setCopiedBankField(null), 2200);
    } catch {
      // Ignore clipboard permission errors
    }
  };

  const confirmationWhatsAppUrl = useMemo(() => {
    if (!confirmedBooking) return '';
    const roomName =
      confirmedMeta?.cabanaName ||
      (typeof confirmedBooking.cabanaId === 'object'
        ? confirmedBooking.cabanaId.name
        : selectedCabana?.name) ||
      'Kumbuk Forest Cabana';
    const checkInDisplay = formatReadableDate(
      confirmedMeta?.checkIn || confirmedBooking.checkIn.slice(0, 10)
    );
    const checkOutDisplay = formatReadableDate(
      confirmedMeta?.checkOut || confirmedBooking.checkOut.slice(0, 10)
    );
    const guestCount = confirmedBooking.adults + confirmedBooking.children;
    const totalLkrVal =
      confirmedBooking.totalLKR > 0
        ? confirmedBooking.totalLKR
        : convertUsdToLkr(confirmedBooking.totalUSD);
    const totalFormatted = `${formatUsdSimple(confirmedBooking.totalUSD)} USD (approx. ${formatApproxLkr(totalLkrVal)})`;
    const paymentMethodLabel = getPaymentMethodDisplayName(
      confirmedBooking.paymentMethod
    );

    const lines = [
      `Ayubowan Jungle Life Sigiriya! I have submitted a booking request:`,
      ``,
      `Booking Ref: ${bookingReferenceId}`,
      `Room: ${roomName}`,
      `Guest: ${confirmedBooking.guestName}`,
      `Check-in: ${checkInDisplay}`,
      `Check-out: ${checkOutDisplay}`,
      `Guests: ${guestCount} ${guestCount === 1 ? 'Guest' : 'Guests'}`,
      `Total Amount: ${totalFormatted}`,
      `Payment Method: ${paymentMethodLabel}`,
      ...(confirmedBooking.paymentMethod === 'BANK_TRANSFER'
        ? [
            ``,
            `I have uploaded my bank transfer payment slip for verification.`,
          ]
        : []),
    ];

    return `https://wa.me/${BANK_TRANSFER_DETAILS.whatsappNumber}?text=${encodeURIComponent(
      lines.join('\n')
    )}`;
  }, [
    confirmedBooking,
    confirmedMeta,
    selectedCabana,
    bookingReferenceId,
    convertUsdToLkr,
  ]);

  const handleDownloadPdf = async () => {
    if (!confirmedBooking || !pdfTemplateRef.current || isDownloadingPdf) {
      return;
    }

    setIsDownloadingPdf(true);
    try {
      const safeRef = bookingReferenceId.replace(/[^A-Za-z0-9_-]/g, '');
      const filename = isPaidOnlineConfirmation
        ? `Jungle-Life-Official-Receipt-${safeRef || 'Booking'}.pdf`
        : `Jungle-Life-Booking-Summary-${safeRef || 'Booking'}.pdf`;

      await downloadElementAsPdf(pdfTemplateRef.current, filename);
    } catch {
      setFormError(
        'Unable to generate the PDF right now. Please try again in a moment.'
      );
    } finally {
      setIsDownloadingPdf(false);
    }
  };

  return (
    <AnimatePresence>
      {isOpen && (
        <motion.div
          ref={modalScrollRef}
          role={standalone ? 'main' : 'dialog'}
          aria-modal={standalone ? undefined : true}
          aria-labelledby="booking-modal-heading"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.22, ease: 'easeOut' }}
          className={
            standalone
              ? 'flex min-h-screen w-full flex-col bg-[#FAF8F5] text-charcoal'
              : 'fixed inset-0 z-50 flex min-h-screen w-full flex-col overflow-y-auto bg-[#FAF8F5] text-charcoal'
          }
        >
          {/* Clean Sticky Top Bar */}
          <header className="sticky top-0 z-30 border-b border-stone-200/80 bg-[#FAF8F5]/95 backdrop-blur-md">
            <div className="mx-auto flex w-full max-w-6xl items-center justify-between gap-3 px-4 py-3.5 sm:px-6 md:px-8">
              <button
                type="button"
                onClick={closeBookingModal}
                className="text-left focus:outline-none"
                aria-label="Return to Jungle Life Sigiriya home"
              >
                <BrandLogo variant="dark" size="sm" />
              </button>

              <div className="flex items-center gap-2 sm:gap-3">
                {!confirmedBooking && (
                  <CurrencySwitcher
                    variant="dark"
                    layoutGroupId="booking-modal-currency"
                  />
                )}
                <button
                  type="button"
                  onClick={closeBookingModal}
                  className="hidden items-center gap-1.5 rounded-full border border-stone-200 bg-white px-3.5 py-2 text-xs font-semibold text-forest transition-colors hover:border-[#C88A55]/60 hover:bg-cream-soft sm:inline-flex"
                >
                  <ArrowLeft className="h-3.5 w-3.5" />
                  Back to Sanctuary
                </button>
                <button
                  type="button"
                  onClick={closeBookingModal}
                  aria-label="Close booking view"
                  className="flex h-9 w-9 items-center justify-center rounded-full border border-stone-200 bg-white text-forest transition-colors hover:border-[#C88A55]/60 hover:bg-cream-soft sm:h-10 sm:w-10"
                >
                  <X className="h-4 w-4 sm:h-5 sm:w-5" />
                </button>
              </div>
            </div>
          </header>

          {/* Spacious Full-Page Content Container (Single Natural Page Scrollbar) */}
          <div className="mx-auto w-full max-w-6xl flex-1 px-4 py-6 sm:px-6 md:px-8 md:py-8">
            {/* Page Heading & 2-Step Checkout Progress Stepper */}
            <div className="mb-6 border-b border-stone-200/75 pb-5 md:mb-8">
              <div className="flex flex-wrap items-end justify-between gap-4">
                <div>
                  <span className="eyebrow-label text-[10px]">
                    <Sparkles className="h-3 w-3" />
                    Direct Sanctuary Reservation
                  </span>
                  <h1
                    id="booking-modal-heading"
                    className="mt-1 font-serif text-3xl font-medium text-forest sm:text-4xl"
                  >
                    {confirmedBooking
                      ? isPaidOnlineConfirmation
                        ? 'Reservation Confirmed'
                        : 'Booking Request Received'
                      : currentStep === 1
                        ? 'Reserve Your Eco-Luxury Stay'
                        : isPayHereEnabled
                          ? 'Review & Secure Payment'
                          : 'Review & Confirm Reservation'}
                  </h1>
                </div>

                {!confirmedBooking &&
                  !isLoadingCabanas &&
                  availableCabanas.length > 0 && (
                    <span className="hidden rounded-full border border-stone-200 bg-white px-3.5 py-1.5 text-[11px] font-semibold uppercase tracking-[0.16em] text-forest/75 sm:inline-flex">
                      Step {currentStep} of 2
                    </span>
                  )}
              </div>

              {/* 2-Step Luxury Checkout Progress Indicator */}
              {!confirmedBooking &&
                !isLoadingCabanas &&
                availableCabanas.length > 0 && (
                  <div
                    aria-label="Booking progress"
                    className="mt-4 flex flex-wrap items-center gap-2 sm:gap-3"
                  >
                    {/* Step 1 Pill */}
                    <button
                      type="button"
                      onClick={handleBackToDetails}
                      disabled={currentStep === 1}
                      className={`group inline-flex items-center gap-2 rounded-full px-3.5 py-1.5 text-xs font-semibold transition-all ${
                        currentStep === 1
                          ? 'bg-[#1B362D] text-cream shadow-sm'
                          : 'bg-emerald-50 text-emerald-800 hover:bg-emerald-100'
                      }`}
                    >
                      <span
                        className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full text-[11px] font-bold ${
                          currentStep === 1
                            ? 'bg-[#C88A55] text-forest-950'
                            : 'bg-emerald-600 text-white'
                        }`}
                      >
                        {currentStep === 2 ? (
                          <Check className="h-3 w-3" />
                        ) : (
                          '1'
                        )}
                      </span>
                      <span className="whitespace-nowrap">
                        1. Stay &amp; Guest Details
                      </span>
                    </button>

                    {/* Connector Track */}
                    <div className="h-0.5 min-w-[24px] max-w-[140px] flex-1 overflow-hidden rounded-full bg-stone-200">
                      <div
                        className={`h-full rounded-full bg-[#C88A55] transition-all duration-300 ${
                          currentStep === 2 ? 'w-full' : 'w-0'
                        }`}
                      />
                    </div>

                    {/* Step 2 Pill */}
                    <button
                      type="button"
                      onClick={() => {
                        if (currentStep === 1) {
                          handleContinueToPayment();
                        }
                      }}
                      disabled={currentStep === 2}
                      className={`inline-flex items-center gap-2 rounded-full px-3.5 py-1.5 text-xs font-semibold transition-all ${
                        currentStep === 2
                          ? 'bg-[#1B362D] text-cream shadow-sm'
                          : 'border border-stone-200 bg-white text-charcoal-muted hover:border-[#C88A55]/50 hover:text-forest'
                      }`}
                    >
                      <span
                        className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full text-[11px] font-bold ${
                          currentStep === 2
                            ? 'bg-[#C88A55] text-forest-950'
                            : 'bg-stone-200 text-stone-600'
                        }`}
                      >
                        2
                      </span>
                      <span className="whitespace-nowrap">
                        {isPayHereEnabled
                          ? '2. Review & Payment'
                          : '2. Review & Confirm'}
                      </span>
                    </button>
                  </div>
                )}
            </div>

            {/* Main Booking Flow Area */}
            <div>
              {confirmedBooking && (confirmedMeta || selectedCabana) ? (
                /* ===================== CONFIRMATION RECEIPT SCREEN ===================== */
                <motion.div
                  initial={{ opacity: 0, y: 12 }}
                  animate={{ opacity: 1, y: 0 }}
                  className="mx-auto max-w-2xl py-4 text-center"
                >
                  <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-emerald-100 text-emerald-700 shadow-sm">
                    <CheckCircle2 className="h-9 w-9" />
                  </div>

                  {isPaidOnlineConfirmation ? (
                    <div className="mt-4 inline-flex items-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-50 px-4 py-1.5 text-[11px] font-bold uppercase tracking-[0.18em] text-emerald-800">
                      <ShieldCheck className="h-3.5 w-3.5 text-emerald-600" />
                      VERIFIED / PAID
                    </div>
                  ) : isBankTransferConfirmation ? (
                    <div className="mt-4 inline-flex items-center gap-1.5 rounded-full border border-amber-300 bg-amber-50 px-4 py-1.5 text-[11px] font-bold uppercase tracking-[0.18em] text-amber-900">
                      <Clock className="h-3.5 w-3.5 text-amber-700" />
                      PAYMENT SLIP RECEIVED &bull; PENDING VERIFICATION
                    </div>
                  ) : (
                    <div className="mt-4 inline-flex items-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-50 px-4 py-1.5 text-[11px] font-bold uppercase tracking-[0.18em] text-emerald-800">
                      <Clock className="h-3.5 w-3.5 text-emerald-700" />
                      RESERVATION REQUEST RECEIVED &bull; AWAITING CONFIRMATION
                    </div>
                  )}

                  <h3 className="mt-3 font-serif text-3xl font-medium text-forest sm:text-4xl">
                    Ayubowan, {confirmedBooking.guestName}!
                  </h3>
                  <p className="mx-auto mt-2.5 max-w-lg text-sm leading-relaxed text-charcoal-muted">
                    {isPaidOnlineConfirmation ? (
                      <>
                        Your stay at{' '}
                        <strong className="text-forest">
                          {confirmedMeta?.cabanaName ||
                            selectedCabana?.name ||
                            'Kumbuk Forest Cabana'}
                        </strong>{' '}
                        is verified and confirmed. Your dates are now locked on
                        our sanctuary calendar.
                      </>
                    ) : isBankTransferConfirmation ? (
                      <>
                        We have received your bank transfer payment slip for{' '}
                        <strong className="text-forest">
                          {confirmedMeta?.cabanaName ||
                            selectedCabana?.name ||
                            'Kumbuk Forest Cabana'}
                        </strong>
                        . Our team is verifying your transfer and has emailed a
                        summary to{' '}
                        <span className="font-medium text-forest">
                          {confirmedBooking.guestEmail}
                        </span>
                        .
                      </>
                    ) : (
                      <>
                        We have received your reservation request for{' '}
                        <strong className="text-forest">
                          {confirmedMeta?.cabanaName ||
                            selectedCabana?.name ||
                            'Kumbuk Forest Cabana'}
                        </strong>
                        . A summary has been sent to{' '}
                        <span className="font-medium text-forest">
                          {confirmedBooking.guestEmail}
                        </span>
                        .
                      </>
                    )}
                  </p>

                  {/* Booking Reference & Transaction ID Strip */}
                  <div className="mt-6 flex flex-wrap items-stretch justify-center gap-3">
                    <div className="inline-flex items-center gap-3 rounded-2xl border border-gold/40 bg-white px-5 py-3 shadow-luxury-sm">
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

                    {confirmedBooking.transactionId && (
                      <div className="inline-flex flex-col justify-center rounded-2xl border border-emerald-200 bg-emerald-50/70 px-5 py-3 text-left shadow-luxury-sm">
                        <span className="block text-[10px] font-semibold uppercase tracking-[0.2em] text-emerald-700">
                          Transaction ID
                        </span>
                        <span className="font-mono text-sm font-bold tracking-wide text-emerald-900">
                          {confirmedBooking.transactionId}
                        </span>
                      </div>
                    )}
                  </div>

                  {/* Itemized Receipt Card */}
                  <div className="mt-6 rounded-2xl border border-stone-200/80 bg-white p-5 text-left text-sm shadow-luxury-sm sm:p-6">
                    <div className="grid gap-4 border-b border-stone-200/70 pb-4 sm:grid-cols-2">
                      <div>
                        <span className="text-[11px] uppercase tracking-wider text-charcoal-muted">
                          Cabana
                        </span>
                        <p className="font-semibold text-forest">
                          {confirmedMeta?.cabanaName || selectedCabana?.name}
                        </p>
                      </div>
                      <div>
                        <span className="text-[11px] uppercase tracking-wider text-charcoal-muted">
                          Dates ({confirmedMeta?.nights ?? nights}{' '}
                          {(confirmedMeta?.nights ?? nights) === 1
                            ? 'night'
                            : 'nights'}
                          )
                        </span>
                        <p className="font-semibold text-forest">
                          {formatReadableDate(confirmedMeta?.checkIn || checkIn)}{' '}
                          →{' '}
                          {formatReadableDate(
                            confirmedMeta?.checkOut || checkOut
                          )}
                        </p>
                        <p className="mt-0.5 text-[11px] text-charcoal-muted">
                          In:{' '}
                          {confirmedBooking.checkInTime ||
                            confirmedMeta?.checkInTime ||
                            DEFAULT_CHECK_IN_TIME}
                        </p>
                        <p className="text-[11px] text-charcoal-muted">
                          Out:{' '}
                          {confirmedBooking.checkOutTime ||
                            confirmedMeta?.checkOutTime ||
                            DEFAULT_CHECK_OUT_TIME}
                        </p>
                      </div>
                      <div>
                        <span className="text-[11px] uppercase tracking-wider text-charcoal-muted">
                          Guests
                        </span>
                        <p className="font-semibold text-forest">
                          {confirmedBooking.adults + confirmedBooking.children}{' '}
                          {confirmedBooking.adults +
                            confirmedBooking.children ===
                          1
                            ? 'Guest'
                            : 'Guests'}
                        </p>
                      </div>
                      <div>
                        <span className="text-[11px] uppercase tracking-wider text-charcoal-muted">
                          Payment Summary
                        </span>
                        {isPaidOnlineConfirmation ? (
                          <p className="mt-0.5 inline-flex items-center gap-1.5 font-semibold text-emerald-700">
                            <CreditCard className="h-3.5 w-3.5 shrink-0" />
                            <span>
                              Paid via{' '}
                              {confirmedMeta?.cardBrand ||
                                confirmedBooking.cardBrand ||
                                'Card'}{' '}
                              &bull;&bull;&bull;&bull;{' '}
                              {confirmedMeta?.cardLast4 ||
                                confirmedBooking.cardLast4 ||
                                '****'}
                            </span>
                          </p>
                        ) : isBankTransferConfirmation ? (
                          <p className="mt-0.5 inline-flex items-center gap-1.5 font-semibold text-terracotta-700">
                            <Landmark className="h-3.5 w-3.5 shrink-0" />
                            <span>Bank Transfer (50% or Full Advance)</span>
                          </p>
                        ) : (
                          <p className="mt-0.5 inline-flex items-center gap-1.5 font-semibold text-emerald-800">
                            <Banknote className="h-3.5 w-3.5 shrink-0" />
                            <span>Pay at Property (Cash LKR / USD)</span>
                          </p>
                        )}
                      </div>
                    </div>

                    {(confirmedMeta?.hasEarlyFee ||
                      confirmedMeta?.hasLateFee ||
                      confirmedBooking.addOns.length > 0) && (
                      <div className="border-b border-stone-200/70 py-3">
                        <span className="text-[11px] uppercase tracking-wider text-charcoal-muted">
                          Extras &amp; Timing Fees
                        </span>
                        <ul className="mt-1.5 space-y-1 text-xs text-forest">
                          {confirmedMeta?.hasEarlyFee && (
                            <li className="flex justify-between gap-2">
                              <span>Early Check-in (Before 11:00 AM)</span>
                              <span className="font-medium">
                                {formatPrice(
                                  EARLY_CHECK_IN_FEE_USD,
                                  confirmedMeta.earlyFeeLkr
                                )}
                              </span>
                            </li>
                          )}
                          {confirmedMeta?.hasLateFee && (
                            <li className="flex justify-between gap-2">
                              <span>Late Check-out (After 2:00 PM)</span>
                              <span className="font-medium">
                                {formatPrice(
                                  LATE_CHECK_OUT_FEE_USD,
                                  confirmedMeta.lateFeeLkr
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
                                {formatPrice(a.priceUSD)}
                              </span>
                            </li>
                          ))}
                        </ul>
                      </div>
                    )}

                    <div className="flex flex-wrap items-center justify-between gap-3 pt-4">
                      <div>
                        <span className="font-semibold text-forest">
                          {isPaidOnlineConfirmation
                            ? 'Total Paid'
                            : 'Total Amount'}
                        </span>
                        <p className="text-[11px] text-charcoal-muted">
                          Complimentary morning Ceylon bed tea &amp; free
                          private parking included
                        </p>
                      </div>
                      <div className="text-right">
                        <span className="block shrink-0 whitespace-nowrap font-serif text-2xl font-semibold text-forest sm:text-3xl">
                          {formatUsdSimple(confirmedBooking.totalUSD)} USD
                        </span>
                        <span className="block text-xs font-medium text-charcoal-muted">
                          approx.{' '}
                          {formatApproxLkr(
                            confirmedBooking.totalLKR > 0
                              ? confirmedBooking.totalLKR
                              : convertUsdToLkr(confirmedBooking.totalUSD)
                          )}
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* Status Card — Split by Payment Method (No Bank Account Details Here) */}
                  <div className="mt-5 rounded-2xl border border-stone-200/80 bg-cream-soft px-5 py-4 text-left text-xs leading-relaxed text-charcoal-muted">
                    {isPaidOnlineConfirmation ? (
                      <div className="space-y-1.5">
                        <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-emerald-800">
                          Official Payment Verified
                        </p>
                        <p>
                          Keep your Booking Reference{' '}
                          <span className="font-mono font-semibold text-forest">
                            {bookingReferenceId}
                          </span>{' '}
                          for smooth check-in at Sigiriya Sanctuary Road,
                          Kimbissa. You can download your Official Payment
                          Receipt PDF below.
                        </p>
                        <p className="font-medium text-forest">
                          Policy: {CANCELLATION_POLICY_NOTE}
                        </p>
                      </div>
                    ) : isBankTransferConfirmation ? (
                      <div className="space-y-2">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span className="text-xs font-bold text-amber-900 sm:text-sm">
                            Payment Slip Received &mdash; Pending Verification
                          </span>
                          <span className="rounded-full border border-amber-300 bg-amber-50 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-amber-900">
                            Pending Verification
                          </span>
                        </div>
                        {confirmedBooking.paymentSlipFilename && (
                          <div className="inline-flex max-w-full items-center gap-2 rounded-xl border border-stone-200 bg-white px-3 py-1.5 text-[11px] font-medium text-forest">
                            <FileText className="h-3.5 w-3.5 shrink-0 text-terracotta-600" />
                            <span className="truncate">
                              Uploaded slip:{' '}
                              {confirmedBooking.paymentSlipFilename}
                            </span>
                          </div>
                        )}
                        <p>
                          Your bank transfer slip has been sent to our
                          reservations team for verification against our bank
                          statement. Once verified, we will confirm your booking
                          and issue your Official Payment Receipt via email.
                        </p>
                        <p className="font-medium text-forest">
                          Policy: {CANCELLATION_POLICY_NOTE}
                        </p>
                      </div>
                    ) : (
                      <div className="space-y-2">
                        <p className="text-xs font-bold text-forest sm:text-sm">
                          Reservation Request Received &mdash; Awaiting
                          Confirmation
                        </p>
                        <p>
                          Our team will call you shortly to confirm your
                          reservation. You may also call or WhatsApp us at{' '}
                          <a
                            href={`tel:+${BANK_TRANSFER_DETAILS.whatsappNumber}`}
                            className="font-semibold text-forest underline-offset-2 hover:underline"
                          >
                            {BANK_TRANSFER_DETAILS.whatsappDisplay}
                          </a>{' '}
                          to check your reservation status.
                        </p>
                        <p className="font-medium text-forest">
                          Policy: {CANCELLATION_POLICY_NOTE}
                        </p>
                      </div>
                    )}
                  </div>

                  {formError && (
                    <div className="mt-4 flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-left text-xs font-medium text-rose-700">
                      <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                      <span>{formError}</span>
                    </div>
                  )}

                  {/* Prominent WhatsApp Action + Payment-Method-Aware PDF Export & Return Controls */}
                  <div className="mt-6 space-y-3">
                    <a
                      href={confirmationWhatsAppUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex w-full items-center justify-center gap-2.5 rounded-full bg-[#1F7A4C] px-6 py-3.5 text-sm font-semibold text-white shadow-luxury-sm transition-all hover:bg-[#19663F] focus:outline-none focus:ring-2 focus:ring-[#1F7A4C]/50 focus:ring-offset-2"
                    >
                      <MessageCircle className="h-5 w-5 shrink-0" />
                      <span>Send Booking Request via WhatsApp</span>
                    </a>

                    <div className="flex flex-col justify-center gap-3 sm:flex-row">
                      <button
                        type="button"
                        onClick={() => void handleDownloadPdf()}
                        disabled={isDownloadingPdf}
                        className={
                          isPayAtPropertyConfirmation
                            ? 'inline-flex flex-1 items-center justify-center gap-2 rounded-full border border-forest/20 bg-white px-6 py-3 text-sm font-semibold text-forest shadow-sm transition-colors hover:border-[#C88A55] hover:bg-cream-soft disabled:opacity-60 sm:flex-initial'
                            : 'btn-primary flex-1 disabled:opacity-60 sm:flex-initial'
                        }
                      >
                        {isDownloadingPdf ? (
                          <Loader2
                            className={`h-4 w-4 animate-spin ${
                              isPayAtPropertyConfirmation
                                ? 'text-terracotta-600'
                                : 'text-gold-light'
                            }`}
                          />
                        ) : (
                          <Download
                            className={`h-4 w-4 ${
                              isPayAtPropertyConfirmation
                                ? 'text-terracotta-600'
                                : 'text-gold-light'
                            }`}
                          />
                        )}
                        {isDownloadingPdf
                          ? 'Generating PDF...'
                          : isPaidOnlineConfirmation
                            ? 'Official Payment Receipt (PDF)'
                            : isBankTransferConfirmation
                              ? 'Booking Request Summary (PDF)'
                              : 'Download Booking Summary (PDF)'}
                      </button>
                      <button
                        type="button"
                        onClick={closeBookingModal}
                        className="btn-outline flex-1 sm:flex-initial"
                      >
                        Return to Sanctuary
                      </button>
                    </div>
                  </div>

                  {/* Off-screen Branded PDF Template (excludes UI buttons & Bank Account Details) */}
                  <div
                    aria-hidden="true"
                    className="pointer-events-none fixed -left-[99999px] top-0 opacity-100"
                  >
                    <BookingDocumentTemplate
                      ref={pdfTemplateRef}
                      booking={confirmedBooking}
                      variant={
                        isPaidOnlineConfirmation
                          ? 'official_receipt'
                          : isBankTransferConfirmation
                            ? 'request_summary'
                            : 'pay_at_property_summary'
                      }
                      cabanaName={
                        confirmedMeta?.cabanaName ||
                        selectedCabana?.name ||
                        'Kumbuk Forest Cabana'
                      }
                      checkIn={confirmedMeta?.checkIn}
                      checkOut={confirmedMeta?.checkOut}
                      nights={confirmedMeta?.nights}
                      checkInTime={confirmedMeta?.checkInTime}
                      checkOutTime={confirmedMeta?.checkOutTime}
                      hasEarlyFee={confirmedMeta?.hasEarlyFee}
                      hasLateFee={confirmedMeta?.hasLateFee}
                      earlyFeeUSD={EARLY_CHECK_IN_FEE_USD}
                      earlyFeeLKR={confirmedMeta?.earlyFeeLkr}
                      lateFeeUSD={LATE_CHECK_OUT_FEE_USD}
                      lateFeeLKR={confirmedMeta?.lateFeeLkr}
                      usdToLkrRate={usdToLkrRate}
                      propertyAddress={settings.propertyAddress}
                    />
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
                      'Ayubowan! I would like to inquire about upcoming cabana availability at Jungle Life in Sigiriya.'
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
                /* ===================== 2-STEP BALANCED LUXURY CHECKOUT ===================== */
                <form onSubmit={handleConfirmBooking} noValidate>
                  <AnimatePresence mode="wait" initial={false}>
                    {currentStep === 1 ? (
                      /* --------------------- STEP 1: STAY & GUEST DETAILS --------------------- */
                      <motion.div
                        key="checkout-step-1"
                        initial={{ opacity: 0, x: -16 }}
                        animate={{ opacity: 1, x: 0 }}
                        exit={{ opacity: 0, x: -16 }}
                        transition={{ duration: 0.22, ease: 'easeOut' }}
                        className="grid gap-6 lg:grid-cols-12 lg:gap-8"
                      >
                        {/* LEFT COLUMN: Your Sanctuary, Stay Dates & Times, Guests, Optional Add-ons */}
                        <div className="space-y-5 lg:col-span-6">
                          {/* Selected Sanctuary */}
                          <div>
                            <span className="block text-[11px] font-semibold uppercase tracking-[0.2em] text-forest/75">
                              Your Sanctuary
                            </span>

                            {availableCabanas.length > 1 ? (
                              <div className="mt-2.5 grid gap-3 sm:grid-cols-2">
                                {availableCabanas.map((cabana) => {
                                  const active =
                                    cabana._id === selectedCabana?._id;
                                  return (
                                    <button
                                      key={cabana._id}
                                      type="button"
                                      onClick={() =>
                                        setSelectedCabanaId(cabana._id)
                                      }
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
                                          {formatPrice(cabana.priceUSD)} / night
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
                                      src={getPrimaryCabanaImage(
                                        selectedCabana
                                      )}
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
                                        Max {effectiveMaxGuests} Guests
                                      </span>
                                    </div>
                                    <p className="mt-1 truncate font-serif text-xl font-semibold text-forest">
                                      {selectedCabana.name}
                                    </p>
                                    <p className="mt-0.5 text-xs font-medium text-terracotta-700">
                                      <span className="whitespace-nowrap font-semibold">
                                        {formatUsdSimple(selectedCabana.priceUSD)}{' '}
                                        / night
                                      </span>{' '}
                                      <span className="text-charcoal-muted">
                                        (approx.{' '}
                                        {formatApproxLkr(nightlyStayLKR)})
                                      </span>{' '}
                                      &middot; Room Only &bull; Complimentary
                                      Ceylon Bed Tea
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
                              Standard Check-in: 2:00 PM &bull; Check-out: 11:00
                              AM. Early check-in &amp; late check-out are
                              complimentary subject to availability, or can be
                              guaranteed in advance.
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
                                      } included in your estimated total.`
                                    : 'Our host will confirm complimentary early/late availability via email.'}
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

                          {/* Guests (1–2 Guests per Cabana) */}
                          <div className="rounded-2xl border border-stone-200/80 bg-white p-5 shadow-luxury-sm">
                            <div className="mb-3 flex items-center justify-between gap-2">
                              <span className="text-[11px] font-semibold uppercase tracking-[0.2em] text-forest/75">
                                Guests
                              </span>
                              <span className="text-[11px] text-charcoal-muted">
                                Max 2 guests per cabana
                              </span>
                            </div>

                            <LuxurySelect
                              id="booking-guests"
                              variant="field"
                              icon={Users}
                              openOnHover
                              hoverCloseDelayMs={150}
                              value={guests}
                              options={guestOptions}
                              onChange={setGuests}
                            />
                          </div>

                          {/* Optional Experiences & Add-ons — Only rendered when active items exist in Admin */}
                          {bookableAddOns.length > 0 && (
                            <div className="rounded-2xl border border-stone-200/80 bg-white p-5 shadow-luxury-sm">
                              <span className="block text-[11px] font-semibold uppercase tracking-[0.2em] text-forest/75">
                                Optional Experiences &amp; Add-ons
                              </span>

                              <div className="mt-3 space-y-2.5">
                                {bookableAddOns.map((addon) => {
                                  const Icon =
                                    EXPERIENCE_ICON_MAP[addon.icon] ?? Sparkles;
                                  const checked = selectedAddOnIds.includes(
                                    addon._id
                                  );
                                  const priceLKR = convertUsdToLkr(
                                    addon.priceUSD
                                  );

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
                                            +
                                            {formatPrice(
                                              addon.priceUSD,
                                              priceLKR
                                            )}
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

                        {/* RIGHT COLUMN: Guest Details Form + Compact Mini-Summary & Continue CTA */}
                        <div className="flex flex-col justify-between gap-5 lg:col-span-6">
                          {/* Guest Details Form */}
                          <div className="flex-1 rounded-2xl border border-stone-200/80 bg-white p-5 shadow-luxury-sm sm:p-6">
                            <h3 className="text-[11px] font-semibold uppercase tracking-[0.2em] text-forest/75">
                              Guest Details
                            </h3>
                            <p className="mt-1 text-xs text-charcoal-muted">
                              Your booking confirmation and receipt will be
                              issued under these contact details.
                            </p>

                            <div className="mt-5 space-y-4">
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
                                    onChange={(e) =>
                                      setGuestEmail(e.target.value)
                                    }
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
                                    onChange={(e) =>
                                      setGuestPhone(e.target.value)
                                    }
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
                                  rows={4}
                                  value={notes}
                                  onChange={(e) => setNotes(e.target.value)}
                                  placeholder="Arrival notes, dietary preferences, honeymoon setup, or special occasion..."
                                  className="mt-1.5 w-full rounded-xl border border-stone-200 bg-[#FAF8F5] px-4 py-2.5 text-sm text-forest transition-colors focus:border-[#C88A55] focus:bg-white focus:outline-none"
                                />
                              </label>
                            </div>
                          </div>

                          {/* Compact Mini-Summary Bar & Continue to Payment CTA */}
                          <div className="rounded-2xl border border-gold/30 bg-[#1B362D] p-5 text-cream shadow-luxury sm:p-6">
                            <div className="flex flex-wrap items-center justify-between gap-3">
                              <div>
                                <span className="block text-[10px] font-semibold uppercase tracking-[0.2em] text-gold-light">
                                  Estimated Stay Total ({currency})
                                </span>
                                <p className="mt-1 text-xs text-cream/80">
                                  {nights > 0 ? (
                                    <>
                                      {nights}{' '}
                                      {nights === 1 ? 'Night' : 'Nights'}
                                      {checkIn && checkOut
                                        ? ` · ${formatReadableDate(checkIn)} – ${formatReadableDate(checkOut)}`
                                        : ''}
                                    </>
                                  ) : (
                                    'Select check-in & check-out dates'
                                  )}
                                </p>
                              </div>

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
                                          <span className="text-sm font-medium text-gold-light/85">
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

                            <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-white/15 pt-3 text-[11px] text-gold-light/90">
                              <span>
                                Morning Ceylon bed tea &amp; private parking
                              </span>
                              <span className="font-medium">Complimentary</span>
                            </div>

                            {formError && (
                              <div className="mt-4 flex items-start gap-2 rounded-xl border border-rose-300/40 bg-rose-950/60 px-3.5 py-2.5 text-xs text-rose-100">
                                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-300" />
                                <span>{formError}</span>
                              </div>
                            )}

                            <button
                              type="submit"
                              disabled={
                                nights < 1 || hasOverlap || isPastCheckIn
                              }
                              className="btn-terracotta group mt-5 w-full py-3.5 text-sm font-semibold shadow-gold-glow disabled:cursor-not-allowed disabled:opacity-50"
                            >
                              <span>
                                {isPayHereEnabled
                                  ? 'Continue to Payment'
                                  : 'Continue to Confirmation'}
                              </span>
                              <ArrowRight className="h-4 w-4 shrink-0 transition-transform duration-200 group-hover:translate-x-0.5" />
                            </button>

                            <p className="mt-3 text-center text-[11px] text-cream/70">
                              {isPayHereEnabled
                                ? 'Next step: Review itemized summary & choose instant card payment or pay on arrival.'
                                : `${CANCELLATION_POLICY_NOTE} Choose Pay at Property or Bank Transfer next.`}
                            </p>
                          </div>
                        </div>
                      </motion.div>
                    ) : (
                      /* --------------------- STEP 2: REVIEW & SECURE PAYMENT --------------------- */
                      <motion.div
                        key="checkout-step-2"
                        initial={{ opacity: 0, x: 16 }}
                        animate={{ opacity: 1, x: 0 }}
                        exit={{ opacity: 0, x: 16 }}
                        transition={{ duration: 0.22, ease: 'easeOut' }}
                        className="grid gap-6 lg:grid-cols-12 lg:gap-8"
                      >
                        {/* LEFT COLUMN: Complete Reservation Summary & Price Breakdown + Edit Button */}
                        <div className="flex flex-col justify-between gap-4 lg:col-span-6">
                          <div className="overflow-hidden rounded-2xl border border-stone-200/80 bg-white shadow-luxury-sm">
                            {/* Summary Header & Cabana Preview */}
                            <div className="border-b border-stone-200/70 p-5 sm:p-6">
                              <div className="flex items-center justify-between gap-2">
                                <span className="text-[11px] font-semibold uppercase tracking-[0.2em] text-forest/75">
                                  Reservation Summary
                                </span>
                                <span className="rounded-full bg-[#1B362D]/10 px-2.5 py-0.5 text-[11px] font-semibold text-[#1B362D]">
                                  {nights} {nights === 1 ? 'Night' : 'Nights'}
                                </span>
                              </div>

                              {selectedCabana && (
                                <div className="mt-4 flex items-center gap-4">
                                  <div className="h-20 w-24 shrink-0 overflow-hidden rounded-xl bg-cream-deep">
                                    <SmartImage
                                      src={getPrimaryCabanaImage(
                                        selectedCabana
                                      )}
                                      alt={selectedCabana.name}
                                      loading="eager"
                                      className="h-full w-full object-cover"
                                    />
                                  </div>
                                  <div className="min-w-0 flex-1">
                                    <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-0.5 text-[10px] font-semibold text-emerald-700">
                                      <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
                                      Available for Selected Dates
                                    </span>
                                    <h3 className="mt-1 truncate font-serif text-xl font-semibold text-forest">
                                      {selectedCabana.name}
                                    </h3>
                                    <p className="mt-0.5 text-xs font-medium text-terracotta-700">
                                      <span className="font-semibold">
                                        {formatUsdSimple(
                                          selectedCabana.priceUSD
                                        )}{' '}
                                        / night
                                      </span>{' '}
                                      <span className="text-charcoal-muted">
                                        (approx.{' '}
                                        {formatApproxLkr(nightlyStayLKR)})
                                      </span>
                                    </p>
                                  </div>
                                </div>
                              )}
                            </div>

                            {/* Dates, Times, Guests & Guest Contact Details */}
                            <div className="space-y-4 border-b border-stone-200/70 p-5 text-xs sm:p-6">
                              <div className="grid gap-3 sm:grid-cols-2">
                                <div className="rounded-xl border border-stone-200/70 bg-[#FAF8F5] p-3">
                                  <span className="block text-[10px] font-semibold uppercase tracking-wider text-charcoal-muted">
                                    Check-in
                                  </span>
                                  <p className="mt-0.5 text-sm font-semibold text-forest">
                                    {formatReadableDate(checkIn)}
                                  </p>
                                  <p className="mt-0.5 text-[11px] text-charcoal-muted">
                                    {checkInTime}
                                  </p>
                                </div>
                                <div className="rounded-xl border border-stone-200/70 bg-[#FAF8F5] p-3">
                                  <span className="block text-[10px] font-semibold uppercase tracking-wider text-charcoal-muted">
                                    Check-out
                                  </span>
                                  <p className="mt-0.5 text-sm font-semibold text-forest">
                                    {formatReadableDate(checkOut)}
                                  </p>
                                  <p className="mt-0.5 text-[11px] text-charcoal-muted">
                                    {checkOutTime}
                                  </p>
                                </div>
                              </div>

                              <div className="space-y-2 rounded-xl border border-stone-200/70 bg-[#FAF8F5] p-3.5 text-forest">
                                <div className="flex items-center justify-between gap-2">
                                  <span className="inline-flex items-center gap-1.5 text-charcoal-muted">
                                    <Users className="h-3.5 w-3.5 text-[#C88A55]" />
                                    Guests
                                  </span>
                                  <span className="font-semibold">
                                    {guests}{' '}
                                    {guests === 1 ? 'Guest' : 'Guests'}
                                  </span>
                                </div>
                                <div className="flex items-center justify-between gap-2">
                                  <span className="inline-flex items-center gap-1.5 text-charcoal-muted">
                                    <User className="h-3.5 w-3.5 text-[#C88A55]" />
                                    Guest
                                  </span>
                                  <span className="truncate font-semibold">
                                    {guestName}
                                  </span>
                                </div>
                                <div className="flex items-center justify-between gap-2">
                                  <span className="inline-flex items-center gap-1.5 text-charcoal-muted">
                                    <Mail className="h-3.5 w-3.5 text-[#C88A55]" />
                                    Email
                                  </span>
                                  <span className="truncate font-medium">
                                    {guestEmail}
                                  </span>
                                </div>
                                <div className="flex items-center justify-between gap-2">
                                  <span className="inline-flex items-center gap-1.5 text-charcoal-muted">
                                    <Phone className="h-3.5 w-3.5 text-[#C88A55]" />
                                    Phone
                                  </span>
                                  <span className="font-medium">
                                    {guestPhone}
                                  </span>
                                </div>
                                {notes.trim() && (
                                  <div className="border-t border-stone-200/80 pt-2 text-[11px] text-charcoal-muted">
                                    <span className="font-semibold text-forest">
                                      Special Requests:
                                    </span>{' '}
                                    {notes.trim()}
                                  </div>
                                )}
                              </div>
                            </div>

                            {/* Itemized Price Breakdown */}
                            <div className="bg-[#FAF8F5]/70 p-5 sm:p-6">
                              <span className="block text-[11px] font-semibold uppercase tracking-[0.2em] text-forest/75">
                                Price Breakdown ({currency})
                              </span>

                              <div className="mt-3.5 space-y-2.5 text-sm">
                                {selectedCabana && nights > 0 && (
                                  <div className="flex items-center justify-between gap-2 text-forest">
                                    <span className="whitespace-nowrap">
                                      {formatPrice(
                                        selectedCabana.priceUSD,
                                        nightlyStayLKR
                                      )}{' '}
                                      &times; {nights}{' '}
                                      {nights === 1 ? 'night' : 'nights'}
                                    </span>
                                    <span className="shrink-0 whitespace-nowrap font-semibold">
                                      {formatPrice(stayUSD, stayLKR)}
                                    </span>
                                  </div>
                                )}

                                {hasEarlyCheckInFee && (
                                  <div className="flex items-start justify-between gap-3 text-xs text-forest/85">
                                    <span className="leading-snug">
                                      Early Check-in (Before 11:00 AM)
                                    </span>
                                    <span className="shrink-0 whitespace-nowrap font-semibold text-forest">
                                      {formatPrice(
                                        EARLY_CHECK_IN_FEE_USD,
                                        earlyCheckInFeeLkr
                                      )}
                                    </span>
                                  </div>
                                )}

                                {hasLateCheckOutFee && (
                                  <div className="flex items-start justify-between gap-3 text-xs text-forest/85">
                                    <span className="leading-snug">
                                      Late Check-out (After 2:00 PM)
                                    </span>
                                    <span className="shrink-0 whitespace-nowrap font-semibold text-forest">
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
                                    className="flex items-start justify-between gap-3 text-xs text-forest/85"
                                  >
                                    <span className="leading-snug">
                                      {addon.name}
                                    </span>
                                    <span className="shrink-0 whitespace-nowrap font-semibold text-forest">
                                      {formatPrice(
                                        addon.priceUSD,
                                        addon.priceLKR
                                      )}
                                    </span>
                                  </div>
                                ))}

                                <div className="flex items-center justify-between border-t border-stone-200/80 pt-3 text-xs text-terracotta-700">
                                  <span>
                                    Morning Ceylon Bed Tea &amp; Private Parking
                                  </span>
                                  <span className="shrink-0 whitespace-nowrap font-semibold">
                                    Complimentary
                                  </span>
                                </div>

                                <div className="flex items-baseline justify-between gap-3 border-t border-forest/15 pt-3.5">
                                  <div>
                                    <span className="block text-sm font-semibold text-forest">
                                      Total Estimated Price
                                    </span>
                                    {nights > 0 && (
                                      <span className="mt-0.5 block text-[11px] text-charcoal-muted">
                                        {currency === 'USD'
                                          ? `approx. ${formatApproxLkr(totalLKR)}`
                                          : `${formatUsdSimple(totalUSD)} USD`}
                                      </span>
                                    )}
                                  </div>
                                  {(() => {
                                    const totalParts = getPriceParts(
                                      totalUSD,
                                      totalLKR
                                    );
                                    return (
                                      <span className="inline-flex shrink-0 items-baseline gap-1.5 whitespace-nowrap">
                                        {currency === 'LKR' ? (
                                          <>
                                            <span className="text-base font-medium text-stone-600">
                                              {totalParts.prefix}
                                            </span>
                                            <span className="font-serif text-2xl font-semibold text-[#1B362D] sm:text-3xl">
                                              {totalParts.amount}
                                            </span>
                                          </>
                                        ) : (
                                          <span className="font-serif text-3xl font-semibold text-[#1B362D]">
                                            {totalParts.prefix}
                                            {totalParts.amount}
                                          </span>
                                        )}
                                      </span>
                                    );
                                  })()}
                                </div>

                                <div className="flex items-center gap-2 rounded-xl border border-emerald-200/80 bg-emerald-50/70 px-3 py-2 text-[11px] font-medium text-emerald-900">
                                  <ShieldCheck className="h-3.5 w-3.5 shrink-0 text-emerald-700" />
                                  <span>{CANCELLATION_POLICY_NOTE}</span>
                                </div>
                              </div>
                            </div>
                          </div>

                          {/* Back to Step 1 Button */}
                          <button
                            type="button"
                            onClick={handleBackToDetails}
                            disabled={isSubmitting}
                            className="inline-flex w-fit items-center gap-2 rounded-full border border-stone-200 bg-white px-4 py-2 text-xs font-semibold text-forest transition-colors hover:border-[#C88A55]/50 hover:text-terracotta-700 disabled:opacity-50"
                          >
                            <ArrowLeft className="h-3.5 w-3.5" />
                            Edit Stay &amp; Guest Details
                          </button>
                        </div>

                        {/* RIGHT COLUMN: Payment Method Selector & Reservation Confirmation CTA */}
                        <div className="lg:col-span-6">
                          <div className="flex h-full flex-col justify-between rounded-2xl border border-gold/30 bg-[#1B362D] p-5 text-cream shadow-luxury sm:p-6">
                            <div>
                              <div className="flex flex-wrap items-center justify-between gap-2">
                                <span className="text-[11px] font-semibold uppercase tracking-[0.2em] text-gold-light">
                                  Payment Method
                                </span>
                                <span className="inline-flex items-center gap-1 text-[10px] font-medium text-emerald-300/90">
                                  <ShieldCheck className="h-3.5 w-3.5" />
                                  {isPayHereEnabled
                                    ? 'SSL Secured'
                                    : 'No Hidden Fees'}
                                </span>
                              </div>

                              {/* Standard Nightly Rate (USD + Approx LKR) & Policy Strip */}
                              {selectedCabana && (
                                <div className="mt-3 rounded-xl border border-white/15 bg-white/5 px-3.5 py-2.5 text-xs">
                                  <div className="flex flex-wrap items-baseline justify-between gap-2">
                                    <span className="text-cream/75">
                                      Standard Rate
                                    </span>
                                    <span className="font-semibold text-gold-light">
                                      {formatUsdSimple(selectedCabana.priceUSD)}
                                      /night{' '}
                                      <span className="font-normal text-cream/75">
                                        (approx.{' '}
                                        {formatApproxLkr(nightlyStayLKR)})
                                      </span>
                                    </span>
                                  </div>
                                  <p className="mt-1 flex items-center gap-1.5 text-[11px] text-emerald-200/90">
                                    <Check className="h-3 w-3 shrink-0" />
                                    <span>{CANCELLATION_POLICY_NOTE}</span>
                                  </p>
                                </div>
                              )}

                              <div className="mt-3.5 space-y-3">
                                {/* PayHere / Online Card Option — preserved & gated by VITE_ENABLE_PAYHERE / ENABLE_PAYHERE */}
                                {isPayHereEnabled && (
                                  <>
                                    <button
                                      type="button"
                                      onClick={() => {
                                        setPaymentMethod('card');
                                        setFormError(null);
                                      }}
                                      aria-pressed={paymentMethod === 'card'}
                                      className={`flex w-full items-start gap-3 rounded-2xl border p-3.5 text-left transition-all ${
                                        paymentMethod === 'card'
                                          ? 'border-[#C88A55] bg-white/12 shadow-sm'
                                          : 'border-white/15 bg-white/5 hover:border-white/30 hover:bg-white/10'
                                      }`}
                                    >
                                      <span
                                        className={`mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded-full border ${
                                          paymentMethod === 'card'
                                            ? 'border-[#C88A55] bg-[#C88A55]'
                                            : 'border-white/40'
                                        }`}
                                      >
                                        {paymentMethod === 'card' && (
                                          <span className="h-1.5 w-1.5 rounded-full bg-forest-950" />
                                        )}
                                      </span>
                                      <div className="min-w-0 flex-1">
                                        <div className="flex flex-wrap items-center justify-between gap-2">
                                          <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-cream sm:text-sm">
                                            <CreditCard className="h-4 w-4 text-gold-light" />
                                            Pay Online by Card
                                          </span>
                                          <span className="rounded-full bg-emerald-400/20 px-2 py-0.5 text-[10px] font-semibold text-emerald-200">
                                            Instant Confirmation
                                          </span>
                                        </div>
                                        <p className="mt-1 text-[11px] leading-snug text-cream/70">
                                          Lock your dates immediately with Visa,
                                          Mastercard, or Amex.
                                        </p>
                                      </div>
                                    </button>

                                    {/* Online Payment Panel: PayHere Checkout Notice OR Sandbox Card Form */}
                                    <AnimatePresence initial={false}>
                                      {paymentMethod === 'card' && (
                                        <motion.div
                                          initial={{ opacity: 0, height: 0 }}
                                          animate={{ opacity: 1, height: 'auto' }}
                                          exit={{ opacity: 0, height: 0 }}
                                          transition={{
                                            duration: 0.22,
                                            ease: 'easeOut',
                                          }}
                                          className="overflow-hidden"
                                        >
                                          {isPayHereMode ? (
                                            <div className="rounded-2xl border border-gold/30 bg-[#FAF8F5] p-4 text-forest shadow-inner">
                                              <div className="flex flex-wrap items-center justify-between gap-2">
                                                <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-[0.16em] text-forest/85">
                                                  <Lock className="h-3 w-3 text-[#B0703E]" />
                                                  PayHere Secure Checkout
                                                </span>
                                                {settings.payhereSandbox && (
                                                  <span className="rounded-full border border-amber-300 bg-amber-50 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-amber-800">
                                                    Sandbox Mode
                                                  </span>
                                                )}
                                              </div>

                                              <p className="mt-2.5 text-xs leading-relaxed text-charcoal-muted">
                                                When you continue, the official{' '}
                                                <strong className="text-forest">
                                                  PayHere
                                                </strong>{' '}
                                                checkout popup will open so you
                                                can pay safely with your card or
                                                digital wallet. Your card
                                                details are never entered or
                                                stored on our servers.
                                              </p>

                                              <div className="mt-3 flex flex-wrap items-center gap-1.5 text-[10px] font-bold tracking-wider">
                                                <span className="rounded border border-stone-200 bg-white px-2 py-0.5 text-[#1A1F71]">
                                                  VISA
                                                </span>
                                                <span className="rounded border border-stone-200 bg-white px-2 py-0.5 text-[#EB001B]">
                                                  MASTERCARD
                                                </span>
                                                <span className="rounded border border-stone-200 bg-white px-2 py-0.5 text-[#006FCF]">
                                                  AMEX
                                                </span>
                                                <span className="rounded border border-stone-200 bg-white px-2 py-0.5 text-forest">
                                                  LANKAQR / FRIMI
                                                </span>
                                              </div>

                                              <div className="mt-3 flex items-center justify-between gap-2 border-t border-stone-200/80 pt-2.5 text-[10px] text-charcoal-muted">
                                                <span className="inline-flex items-center gap-1 font-medium text-emerald-700">
                                                  <ShieldCheck className="h-3.5 w-3.5 shrink-0" />
                                                  PCI-DSS Certified Gateway
                                                </span>
                                                <span className="text-stone-500">
                                                  Powered by PayHere
                                                </span>
                                              </div>
                                            </div>
                                          ) : (
                                            <div className="rounded-2xl border border-gold/30 bg-[#FAF8F5] p-4 text-forest shadow-inner">
                                              <div className="flex flex-wrap items-center justify-between gap-2">
                                                <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-[0.16em] text-forest/80">
                                                  <Lock className="h-3 w-3 text-[#B0703E]" />
                                                  Card Details
                                                </span>
                                                <div className="flex items-center gap-1.5 text-[10px] font-bold tracking-wider">
                                                  <span
                                                    className={`rounded px-2 py-0.5 transition-colors ${
                                                      detectedCardBrand === 'Visa'
                                                        ? 'bg-[#1A1F71] text-white shadow-sm'
                                                        : 'border border-stone-200 bg-white text-stone-500'
                                                    }`}
                                                  >
                                                    VISA
                                                  </span>
                                                  <span
                                                    className={`rounded px-2 py-0.5 transition-colors ${
                                                      detectedCardBrand ===
                                                      'Mastercard'
                                                        ? 'bg-[#EB001B] text-white shadow-sm'
                                                        : 'border border-stone-200 bg-white text-stone-500'
                                                    }`}
                                                  >
                                                    MASTERCARD
                                                  </span>
                                                  {detectedCardBrand === 'Amex' && (
                                                    <span className="rounded bg-[#006FCF] px-2 py-0.5 text-white shadow-sm">
                                                      AMEX
                                                    </span>
                                                  )}
                                                </div>
                                              </div>

                                              <div className="mt-3 space-y-3">
                                                <label className="block">
                                                  <span className="text-[10px] font-semibold uppercase tracking-wider text-charcoal-muted">
                                                    Cardholder Name *
                                                  </span>
                                                  <input
                                                    type="text"
                                                    autoComplete="cc-name"
                                                    value={cardholderName}
                                                    onChange={(e) =>
                                                      setCardholderName(
                                                        e.target.value
                                                      )
                                                    }
                                                    placeholder={
                                                      guestName.trim() ||
                                                      'Dilshan Fernando'
                                                    }
                                                    className="mt-1 w-full rounded-xl border border-stone-200 bg-white px-3.5 py-2 text-sm text-forest transition-colors focus:border-[#C88A55] focus:outline-none"
                                                  />
                                                </label>

                                                <label className="block">
                                                  <span className="text-[10px] font-semibold uppercase tracking-wider text-charcoal-muted">
                                                    Card Number *
                                                  </span>
                                                  <div className="relative mt-1">
                                                    <input
                                                      type="text"
                                                      inputMode="numeric"
                                                      autoComplete="cc-number"
                                                      maxLength={19}
                                                      value={cardNumber}
                                                      onChange={(e) =>
                                                        setCardNumber(
                                                          formatCardNumberInput(
                                                            e.target.value
                                                          )
                                                        )
                                                      }
                                                      placeholder="4242 4242 4242 4242"
                                                      className="w-full rounded-xl border border-stone-200 bg-white py-2 pl-3.5 pr-20 font-mono text-sm tracking-wider text-forest transition-colors focus:border-[#C88A55] focus:outline-none"
                                                    />
                                                    <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-[10px] font-bold uppercase tracking-wider text-terracotta-700">
                                                      {detectedCardBrand ||
                                                        'Card'}
                                                    </span>
                                                  </div>
                                                </label>

                                                <div className="grid grid-cols-2 gap-3">
                                                  <label className="block">
                                                    <span className="text-[10px] font-semibold uppercase tracking-wider text-charcoal-muted">
                                                      Expiry (MM/YY) *
                                                    </span>
                                                    <input
                                                      type="text"
                                                      inputMode="numeric"
                                                      autoComplete="cc-exp"
                                                      maxLength={5}
                                                      value={cardExpiry}
                                                      onChange={(e) =>
                                                        setCardExpiry(
                                                          formatCardExpiryInput(
                                                            e.target.value
                                                          )
                                                        )
                                                      }
                                                      placeholder="12/28"
                                                      className="mt-1 w-full rounded-xl border border-stone-200 bg-white px-3.5 py-2 font-mono text-sm text-forest transition-colors focus:border-[#C88A55] focus:outline-none"
                                                    />
                                                  </label>

                                                  <label className="block">
                                                    <span className="text-[10px] font-semibold uppercase tracking-wider text-charcoal-muted">
                                                      CVC *
                                                    </span>
                                                    <input
                                                      type="password"
                                                      inputMode="numeric"
                                                      autoComplete="cc-csc"
                                                      maxLength={4}
                                                      value={cardCvc}
                                                      onChange={(e) =>
                                                        setCardCvc(
                                                          e.target.value
                                                            .replace(/\D/g, '')
                                                            .slice(0, 4)
                                                        )
                                                      }
                                                      placeholder="•••"
                                                      className="mt-1 w-full rounded-xl border border-stone-200 bg-white px-3.5 py-2 font-mono text-sm text-forest transition-colors focus:border-[#C88A55] focus:outline-none"
                                                    />
                                                  </label>
                                                </div>
                                              </div>

                                              <div className="mt-3 flex items-center justify-between gap-2 border-t border-stone-200/80 pt-2.5 text-[10px] text-charcoal-muted">
                                                <span className="inline-flex items-center gap-1 font-medium text-emerald-700">
                                                  <ShieldCheck className="h-3.5 w-3.5 shrink-0" />
                                                  256-bit SSL Encrypted Checkout
                                                </span>
                                                <span className="text-stone-500">
                                                  PCI-DSS Ready
                                                </span>
                                              </div>
                                            </div>
                                          )}
                                        </motion.div>
                                      )}
                                    </AnimatePresence>
                                  </>
                                )}

                                {/* Option 1: Pay at Property (Recommended for Foreign Guests) */}
                                <button
                                  type="button"
                                  onClick={() => {
                                    setPaymentMethod('PAY_AT_PROPERTY');
                                    setFormError(null);
                                  }}
                                  aria-pressed={
                                    paymentMethod === 'PAY_AT_PROPERTY'
                                  }
                                  className={`flex w-full items-start gap-3 rounded-2xl border p-4 text-left transition-all ${
                                    paymentMethod === 'PAY_AT_PROPERTY'
                                      ? 'border-[#C88A55] bg-white/12 shadow-sm'
                                      : 'border-white/15 bg-white/5 hover:border-white/30 hover:bg-white/10'
                                  }`}
                                >
                                  <span
                                    className={`mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded-full border ${
                                      paymentMethod === 'PAY_AT_PROPERTY'
                                        ? 'border-[#C88A55] bg-[#C88A55]'
                                        : 'border-white/40'
                                    }`}
                                  >
                                    {paymentMethod === 'PAY_AT_PROPERTY' && (
                                      <span className="h-1.5 w-1.5 rounded-full bg-forest-950" />
                                    )}
                                  </span>
                                  <div className="min-w-0 flex-1">
                                    <div className="flex flex-wrap items-center justify-between gap-2">
                                      <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-cream sm:text-sm">
                                        <Banknote className="h-4 w-4 shrink-0 text-gold-light" />
                                        <span>
                                          Pay at Property{' '}
                                          <span className="font-normal text-gold-light">
                                            (Recommended for Foreign Guests)
                                          </span>
                                        </span>
                                      </span>
                                      <span className="rounded-full bg-emerald-400/20 px-2 py-0.5 text-[10px] font-semibold text-emerald-200">
                                        No Prepayment
                                      </span>
                                    </div>
                                    <p className="mt-1.5 text-[11px] leading-relaxed text-cream/75">
                                      No prepayment required. Reserve now and
                                      pay in cash (LKR or USD) upon arrival at
                                      Jungle Life Sigiriya.
                                    </p>
                                  </div>
                                </button>

                                {/* Option 2: Bank Transfer (50% or Full Advance) */}
                                <button
                                  type="button"
                                  onClick={() => {
                                    setPaymentMethod('BANK_TRANSFER');
                                    setFormError(null);
                                  }}
                                  aria-pressed={
                                    paymentMethod === 'BANK_TRANSFER'
                                  }
                                  className={`flex w-full items-start gap-3 rounded-2xl border p-4 text-left transition-all ${
                                    paymentMethod === 'BANK_TRANSFER'
                                      ? 'border-[#C88A55] bg-white/12 shadow-sm'
                                      : 'border-white/15 bg-white/5 hover:border-white/30 hover:bg-white/10'
                                  }`}
                                >
                                  <span
                                    className={`mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded-full border ${
                                      paymentMethod === 'BANK_TRANSFER'
                                        ? 'border-[#C88A55] bg-[#C88A55]'
                                        : 'border-white/40'
                                    }`}
                                  >
                                    {paymentMethod === 'BANK_TRANSFER' && (
                                      <span className="h-1.5 w-1.5 rounded-full bg-forest-950" />
                                    )}
                                  </span>
                                  <div className="min-w-0 flex-1">
                                    <div className="flex flex-wrap items-center justify-between gap-2">
                                      <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-cream sm:text-sm">
                                        <Landmark className="h-4 w-4 shrink-0 text-gold-light" />
                                        Bank Transfer (50% or Full Advance)
                                      </span>
                                      <span className="rounded-full bg-white/12 px-2 py-0.5 text-[10px] font-semibold text-gold-light">
                                        Direct Bank
                                      </span>
                                    </div>
                                    <p className="mt-1.5 text-[11px] leading-relaxed text-cream/75">
                                      Confirm immediately via bank transfer and
                                      send the payment slip to our WhatsApp or{' '}
                                      <span className="font-medium text-gold-light">
                                        {BANK_TRANSFER_DETAILS.reservationsEmail}
                                      </span>
                                      .
                                    </p>
                                  </div>
                                </button>

                                {/* Expandable Copyable Bank Details Box */}
                                <AnimatePresence initial={false}>
                                  {paymentMethod === 'BANK_TRANSFER' && (
                                    <motion.div
                                      initial={{ opacity: 0, height: 0 }}
                                      animate={{ opacity: 1, height: 'auto' }}
                                      exit={{ opacity: 0, height: 0 }}
                                      transition={{
                                        duration: 0.22,
                                        ease: 'easeOut',
                                      }}
                                      className="overflow-hidden"
                                    >
                                      <div className="rounded-2xl border border-gold/35 bg-[#FAF8F5] p-4 text-forest shadow-inner">
                                        <div className="flex flex-wrap items-center justify-between gap-2">
                                          <span className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-[0.16em] text-forest/85">
                                            <Landmark className="h-3.5 w-3.5 text-[#B0703E]" />
                                            Bank Transfer Details
                                          </span>
                                          <button
                                            type="button"
                                            onClick={() =>
                                              void handleCopyBankDetails('all')
                                            }
                                            className="inline-flex items-center gap-1 rounded-full border border-forest/15 bg-white px-2.5 py-1 text-[10px] font-semibold text-forest transition-colors hover:border-[#C88A55] hover:bg-cream"
                                          >
                                            {copiedBankField === 'all' ? (
                                              <>
                                                <Check className="h-3 w-3 text-emerald-600" />
                                                Copied All
                                              </>
                                            ) : (
                                              <>
                                                <Copy className="h-3 w-3" />
                                                Copy All
                                              </>
                                            )}
                                          </button>
                                        </div>

                                        <div className="mt-3 space-y-2 rounded-xl border border-stone-200/80 bg-white p-3 text-xs">
                                          <div className="flex flex-wrap items-center justify-between gap-1.5">
                                            <span className="text-[11px] text-charcoal-muted">
                                              Account Name
                                            </span>
                                            <span className="font-semibold text-forest">
                                              {BANK_TRANSFER_DETAILS.accountName}
                                            </span>
                                          </div>
                                          <div className="flex flex-wrap items-center justify-between gap-1.5 border-t border-stone-100 pt-2">
                                            <span className="text-[11px] text-charcoal-muted">
                                              Account Number
                                            </span>
                                            <span className="inline-flex items-center gap-2">
                                              <span className="font-mono text-sm font-bold tracking-wider text-forest">
                                                {
                                                  BANK_TRANSFER_DETAILS.accountNumber
                                                }
                                              </span>
                                              <button
                                                type="button"
                                                onClick={() =>
                                                  void handleCopyBankDetails(
                                                    'accountNumber'
                                                  )
                                                }
                                                className="inline-flex items-center gap-1 rounded-full border border-stone-200 bg-[#FAF8F5] px-2 py-0.5 text-[10px] font-semibold text-forest transition-colors hover:border-[#C88A55]"
                                              >
                                                {copiedBankField ===
                                                'accountNumber' ? (
                                                  <>
                                                    <Check className="h-2.5 w-2.5 text-emerald-600" />
                                                    Copied
                                                  </>
                                                ) : (
                                                  <>
                                                    <Copy className="h-2.5 w-2.5" />
                                                    Copy
                                                  </>
                                                )}
                                              </button>
                                            </span>
                                          </div>
                                          <div className="flex flex-wrap items-center justify-between gap-1.5 border-t border-stone-100 pt-2">
                                            <span className="text-[11px] text-charcoal-muted">
                                              Branch
                                            </span>
                                            <span className="font-semibold text-forest">
                                              {BANK_TRANSFER_DETAILS.branch}
                                            </span>
                                          </div>
                                        </div>

                                        <p className="mt-2.5 text-[11px] leading-relaxed text-charcoal-muted">
                                          Transfer <strong>50%</strong> or{' '}
                                          <strong>full amount</strong>, then
                                          upload your payment slip below so our
                                          team can verify it against our bank
                                          statement.
                                        </p>

                                        {/* Upload Payment Slip Input (JPG, PNG, WebP, PDF — max 5MB) */}
                                        <div className="mt-3.5 border-t border-stone-200/80 pt-3.5">
                                          <div className="flex flex-wrap items-center justify-between gap-2">
                                            <span className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-[0.14em] text-forest">
                                              <Upload className="h-3.5 w-3.5 text-[#B0703E]" />
                                              Upload Payment Slip *
                                            </span>
                                            <span className="text-[10px] font-medium text-charcoal-muted">
                                              JPG, PNG, WebP or PDF &bull; Max
                                              5MB
                                            </span>
                                          </div>

                                          <input
                                            ref={slipInputRef}
                                            id="booking-payment-slip"
                                            type="file"
                                            accept=".jpg,.jpeg,.png,.webp,.pdf,image/jpeg,image/png,image/webp,application/pdf"
                                            onChange={handlePaymentSlipSelect}
                                            className="sr-only"
                                          />

                                          {!paymentSlipFile ? (
                                            <label
                                              htmlFor="booking-payment-slip"
                                              className={`mt-2 flex cursor-pointer flex-col items-center justify-center rounded-xl border-2 border-dashed px-4 py-4 text-center transition-colors ${
                                                paymentSlipError
                                                  ? 'border-rose-300 bg-rose-50/50 hover:border-rose-400'
                                                  : 'border-stone-300 bg-white hover:border-[#C88A55] hover:bg-cream/60'
                                              }`}
                                            >
                                              <div className="flex h-9 w-9 items-center justify-center rounded-full bg-forest/10 text-forest">
                                                <Upload className="h-4 w-4" />
                                              </div>
                                              <span className="mt-2 text-xs font-semibold text-forest">
                                                Click to upload transfer receipt
                                                / slip
                                              </span>
                                              <span className="mt-0.5 text-[11px] text-charcoal-muted">
                                                Screenshot or bank PDF (up to
                                                5MB)
                                              </span>
                                            </label>
                                          ) : (
                                            <div className="mt-2 flex items-center gap-3 rounded-xl border border-emerald-200 bg-white p-2.5 shadow-sm">
                                              {paymentSlipPreviewUrl ? (
                                                <img
                                                  src={paymentSlipPreviewUrl}
                                                  alt="Payment slip preview"
                                                  className="h-14 w-14 shrink-0 rounded-lg border border-stone-200 object-cover"
                                                />
                                              ) : (
                                                <div className="flex h-14 w-14 shrink-0 flex-col items-center justify-center rounded-lg border border-terracotta/25 bg-terracotta-50 text-terracotta-700">
                                                  <FileText className="h-5 w-5" />
                                                  <span className="mt-0.5 text-[9px] font-bold uppercase">
                                                    PDF
                                                  </span>
                                                </div>
                                              )}

                                              <div className="min-w-0 flex-1">
                                                <p className="truncate text-xs font-semibold text-forest">
                                                  {paymentSlipFile.name}
                                                </p>
                                                <p className="mt-0.5 text-[11px] text-emerald-700">
                                                  {formatFileSize(
                                                    paymentSlipFile.size
                                                  )}{' '}
                                                  &bull; Ready to upload
                                                </p>
                                                <div className="mt-1.5 flex flex-wrap items-center gap-2">
                                                  <button
                                                    type="button"
                                                    onClick={() =>
                                                      slipInputRef.current?.click()
                                                    }
                                                    className="inline-flex items-center gap-1 rounded-full border border-stone-200 bg-[#FAF8F5] px-2.5 py-0.5 text-[10px] font-semibold text-forest transition-colors hover:border-[#C88A55]"
                                                  >
                                                    <RotateCcw className="h-2.5 w-2.5" />
                                                    Replace
                                                  </button>
                                                  <button
                                                    type="button"
                                                    onClick={
                                                      handleRemovePaymentSlip
                                                    }
                                                    className="inline-flex items-center gap-1 rounded-full border border-rose-200 bg-rose-50 px-2.5 py-0.5 text-[10px] font-semibold text-rose-700 transition-colors hover:bg-rose-100"
                                                  >
                                                    <Trash2 className="h-2.5 w-2.5" />
                                                    Remove
                                                  </button>
                                                </div>
                                              </div>
                                            </div>
                                          )}

                                          {paymentSlipError && (
                                            <p className="mt-2 flex items-start gap-1.5 text-[11px] font-medium text-rose-700">
                                              <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                                              <span>{paymentSlipError}</span>
                                            </p>
                                          )}
                                        </div>
                                      </div>
                                    </motion.div>
                                  )}
                                </AnimatePresence>
                              </div>
                            </div>

                            {/* Validation Error Alert & Final Checkout CTA */}
                            <div className="mt-5">
                              {formError && (
                                <div className="mb-4 flex items-start gap-2 rounded-xl border border-rose-300/40 bg-rose-950/60 px-3.5 py-2.5 text-xs text-rose-100">
                                  <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-300" />
                                  <span>{formError}</span>
                                </div>
                              )}

                              <button
                                type="submit"
                                disabled={
                                  isSubmitting ||
                                  nights < 1 ||
                                  hasOverlap ||
                                  isPastCheckIn
                                }
                                className="btn-terracotta w-full py-3.5 text-sm font-semibold shadow-gold-glow disabled:cursor-not-allowed disabled:opacity-50"
                              >
                                {isSubmitting ? (
                                  <Loader2 className="h-4 w-4 animate-spin" />
                                ) : isPayHereEnabled &&
                                  paymentMethod === 'card' ? (
                                  <Lock className="h-4 w-4" />
                                ) : (
                                  <CalendarCheck className="h-4 w-4" />
                                )}
                                {isSubmitting
                                  ? isPayHereEnabled &&
                                    paymentMethod === 'card'
                                    ? isPayHereMode
                                      ? 'Opening PayHere Checkout...'
                                      : 'Processing Secure Payment...'
                                    : 'Confirming Reservation...'
                                  : isPayHereEnabled &&
                                      paymentMethod === 'card'
                                    ? nights > 0
                                      ? isPayHereMode
                                        ? `Pay ${formatPrice(totalUSD, totalLKR)} via PayHere`
                                        : `Pay ${formatPrice(totalUSD, totalLKR)} & Confirm Stay`
                                      : isPayHereMode
                                        ? 'Pay via PayHere'
                                        : 'Pay & Confirm Stay'
                                    : 'Confirm Reservation'}
                              </button>

                              <p className="mt-3 text-center text-[11px] text-cream/70">
                                {isPayHereEnabled && paymentMethod === 'card'
                                  ? isPayHereMode
                                    ? 'Opens PayHere PCI-DSS encrypted checkout · Card details never touch our servers.'
                                    : 'Instant confirmation & printable receipt · Protected by 256-bit SSL encryption.'
                                  : `${CANCELLATION_POLICY_NOTE} Confirmation emailed from ${BANK_TRANSFER_DETAILS.reservationsEmail}.`}
                              </p>
                            </div>
                          </div>
                        </div>
                      </motion.div>
                    )}
                  </AnimatePresence>
                </form>
              )}
            </div>
          </div>

          {/* Subtle Full-Page Footer Strip */}
          <footer className="mt-auto border-t border-stone-200/75 bg-[#FAF8F5]">
            <div className="mx-auto flex w-full max-w-6xl flex-wrap items-center justify-between gap-2 px-4 py-4 text-[11px] text-charcoal-muted sm:px-6 md:px-8">
              <span>
                Jungle Life Sigiriya &bull; Direct Sanctuary Reservations
              </span>
              <span>
                Need assistance? Call or WhatsApp{' '}
                <a
                  href={`tel:+${BANK_TRANSFER_DETAILS.whatsappNumber}`}
                  className="font-semibold text-forest hover:underline"
                >
                  {BANK_TRANSFER_DETAILS.whatsappDisplay}
                </a>
              </span>
            </div>
          </footer>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

export default BookingModal;
