import crypto from 'crypto';
import { Request, Response } from 'express';
import mongoose from 'mongoose';
import {
  BOOKING_STATUSES,
  Booking,
  BookingStatus,
  CURRENCIES,
  Cabana,
  Currency,
  DEFAULT_CHECK_IN_TIME,
  DEFAULT_CHECK_OUT_TIME,
  DEFAULT_SETTINGS,
  PAYMENT_METHODS,
  PaymentMethod,
  PaymentStatus,
  Settings,
} from '../models';
import {
  resolveAdminAlertRecipients,
  sendAdminNewBookingAlertEmail,
  sendBookingConfirmationEmail,
  type BookingEmailParams,
} from '../services/emailService';
import { uploadPaymentSlipBuffer } from '../services/cloudinaryService';
import {
  generatePayHereCheckoutPayload,
  isPayHereActive,
  isPayHereEnabled,
  processCardPayment,
  verifyPayHereNotification,
  type CardPaymentInput,
  type PayHereCheckoutPayload,
  type PayHereNotificationBody,
} from '../services/paymentService';
import { AppError } from '../utils/AppError';
import { asyncHandler } from '../utils/asyncHandler';
import {
  expandDateRangeToNights,
  formatDateOnlyUtc,
  getNightsBetween,
  getTodayUtc,
  normalizeToUtcDate,
} from '../utils/dateUtils';
import {
  calculateBookingTotals,
  getTimingFees,
  normalizeAddOns,
} from '../utils/pricingUtils';

const BOOKING_REF_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

const createRandomBookingReference = (length = 4): string => {
  const bytes = crypto.randomBytes(length);
  let suffix = '';
  for (let i = 0; i < length; i += 1) {
    suffix += BOOKING_REF_ALPHABET[bytes[i] % BOOKING_REF_ALPHABET.length];
  }
  return `#JL-${suffix}`;
};

const generateUniqueBookingReference = async (): Promise<string> => {
  for (let attempt = 0; attempt < 10; attempt += 1) {
    const candidate = createRandomBookingReference(attempt < 6 ? 4 : 6);
    const exists = await Booking.exists({ bookingReference: candidate });
    if (!exists) {
      return candidate;
    }
  }
  return `#JL-${Date.now().toString(36).slice(-5).toUpperCase()}`;
};

const dispatchBookingEmails = async (
  emailParams: BookingEmailParams,
  source: 'sandbox' | 'payhere' | 'direct_reservation'
): Promise<void> => {
  const bookingRef =
    emailParams.bookingReference ||
    `#JL-${emailParams.bookingId.slice(-4).toUpperCase()}`;
  const adminRecipients = resolveAdminAlertRecipients(process.env.ADMIN_EMAIL);
  const adminRecipientsDisplay = adminRecipients.join(', ');

  console.log(
    `[Booking Emails] Dispatching notifications (${source}) for ${bookingRef} -> guest: ${emailParams.guestEmail || '(none)'}, admin: [${adminRecipientsDisplay}]`
  );

  const guestTask = emailParams.guestEmail
    ? sendBookingConfirmationEmail(emailParams)
    : Promise.resolve(null);

  const adminTask = sendAdminNewBookingAlertEmail({
    ...emailParams,
    adminEmail: adminRecipients,
  });

  const [guestResult, adminResult] = await Promise.allSettled([
    guestTask,
    adminTask,
  ]);

  if (guestResult.status === 'fulfilled') {
    if (guestResult.value) {
      console.log(
        `[Booking Emails] Guest confirmation (${bookingRef}) delivered via ${guestResult.value.deliveredVia} (messageId: ${guestResult.value.messageId ?? 'n/a'})`
      );
    }
  } else {
    console.error(
      `[Booking Emails] Guest confirmation (${bookingRef}) FAILED:`,
      guestResult.reason
    );
  }

  if (adminResult.status === 'fulfilled') {
    console.log(
      `[Booking Emails] Admin alert (${bookingRef}) delivered via ${adminResult.value.deliveredVia} to [${adminRecipientsDisplay}] (messageId: ${adminResult.value.messageId ?? 'n/a'})`
    );
  } else {
    console.error(
      `[Booking Emails] Admin alert (${bookingRef}) FAILED for [${adminRecipientsDisplay}]:`,
      adminResult.reason
    );
  }
};

const ACTIVE_BOOKING_STATUSES: BookingStatus[] = ['Pending', 'Confirmed'];

const PAID_BOOKING_IMMUTABLE_MESSAGE =
  'Paid online card reservations cannot be cancelled or deleted.';

const isPaidBooking = (booking: { paymentStatus?: string }): boolean =>
  booking.paymentStatus === 'paid';

const isValidBookingStatus = (status: unknown): status is BookingStatus => {
  return (
    typeof status === 'string' &&
    (BOOKING_STATUSES as readonly string[]).includes(status)
  );
};

const isValidCurrency = (currency: unknown): currency is Currency => {
  return (
    typeof currency === 'string' &&
    (CURRENCIES as readonly string[]).includes(currency)
  );
};

const isValidPaymentMethod = (method: unknown): method is PaymentMethod => {
  return (
    typeof method === 'string' &&
    (PAYMENT_METHODS as readonly string[]).includes(method)
  );
};

/**
 * Checks whether any active (Pending or Confirmed) booking or manual block
 * overlaps [checkIn, checkOut). Standard hotel interval overlap:
 * existing.checkIn < requested.checkOut AND existing.checkOut > requested.checkIn
 */
const findOverlappingBooking = async (params: {
  cabanaId: mongoose.Types.ObjectId | string;
  checkIn: Date;
  checkOut: Date;
  excludeBookingId?: string;
  statuses?: BookingStatus[];
}) => {
  const {
    cabanaId,
    checkIn,
    checkOut,
    excludeBookingId,
    statuses = ACTIVE_BOOKING_STATUSES,
  } = params;

  const query: Record<string, unknown> = {
    cabanaId,
    status: { $in: statuses },
    checkIn: { $lt: checkOut },
    checkOut: { $gt: checkIn },
  };

  if (excludeBookingId) {
    query._id = { $ne: excludeBookingId };
  }

  return Booking.findOne(query).lean();
};

export const createBooking = asyncHandler(
  async (req: Request, res: Response) => {
    const {
      cabanaId,
      guestName,
      guestEmail,
      guestPhone,
      checkIn: rawCheckIn,
      checkOut: rawCheckOut,
      checkInTime: rawCheckInTime,
      checkOutTime: rawCheckOutTime,
      adults: rawAdults,
      children: rawChildren,
      addOns: rawAddOns,
      currency: rawCurrency,
      exchangeRate: rawExchangeRate,
      paymentMethod: rawPaymentMethod,
      paymentDetails: rawPaymentDetails,
      notes,
    } = req.body as Record<string, unknown>;

    if (
      typeof cabanaId !== 'string' ||
      !mongoose.Types.ObjectId.isValid(cabanaId)
    ) {
      throw new AppError('Valid cabanaId is required.', 400);
    }

    const cabana = await Cabana.findById(cabanaId);
    if (!cabana) {
      throw new AppError('Selected cabana not found.', 404);
    }

    if (cabana.status !== 'Available') {
      throw new AppError(
        `"${cabana.name}" is currently marked as "${cabana.status}" and is not open for bookings.`,
        400
      );
    }

    if (typeof guestName !== 'string' || !guestName.trim()) {
      throw new AppError('Guest name is required.', 400);
    }

    if (
      typeof guestEmail !== 'string' ||
      !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(guestEmail.trim())
    ) {
      throw new AppError('A valid guest email address is required.', 400);
    }

    if (typeof guestPhone !== 'string' || guestPhone.trim().length < 6) {
      throw new AppError('A valid guest phone number is required.', 400);
    }

    const checkIn = normalizeToUtcDate(rawCheckIn as string | Date, 'checkIn');
    const checkOut = normalizeToUtcDate(
      rawCheckOut as string | Date,
      'checkOut'
    );

    const today = getTodayUtc();
    if (checkIn.getTime() < today.getTime()) {
      throw new AppError('Check-in date cannot be in the past.', 400);
    }

    const nights = getNightsBetween(checkIn, checkOut);
    if (nights < 1) {
      throw new AppError(
        'Check-out date must be at least 1 night after check-in date.',
        400
      );
    }

    const adults = Number(rawAdults ?? 1);
    const children = Number(rawChildren ?? 0);

    if (!Number.isInteger(adults) || adults < 1) {
      throw new AppError('At least 1 adult guest is required.', 400);
    }
    if (!Number.isInteger(children) || children < 0) {
      throw new AppError('Children count must be 0 or greater.', 400);
    }

    const totalGuests = adults + children;
    if (totalGuests > cabana.maxGuests) {
      throw new AppError(
        `Guest count (${totalGuests}) exceeds the maximum capacity (${cabana.maxGuests}) for "${cabana.name}".`,
        400
      );
    }

    const currency: Currency =
      rawCurrency !== undefined
        ? isValidCurrency(rawCurrency)
          ? rawCurrency
          : (() => {
              throw new AppError('Currency must be USD or LKR.', 400);
            })()
        : 'USD';

    const paymentMethod: PaymentMethod =
      rawPaymentMethod !== undefined
        ? isValidPaymentMethod(rawPaymentMethod)
          ? rawPaymentMethod
          : (() => {
              throw new AppError(
                'paymentMethod must be "PAY_AT_PROPERTY", "BANK_TRANSFER", "card", or "pay_at_property".',
                400
              );
            })()
        : 'PAY_AT_PROPERTY';

    if (paymentMethod === 'card' && !isPayHereEnabled()) {
      throw new AppError(
        'Online card payments via PayHere are temporarily unavailable. Please select Pay at Property or Bank Transfer.',
        400
      );
    }

    // Validate date overlap against Pending & Confirmed bookings and manual blocks
    const overlapping = await findOverlappingBooking({
      cabanaId: cabana._id as mongoose.Types.ObjectId,
      checkIn,
      checkOut,
    });

    if (overlapping) {
      throw new AppError(
        `Selected dates (${formatDateOnlyUtc(checkIn)} to ${formatDateOnlyUtc(
          checkOut
        )}) overlap with an existing reservation or blocked period.`,
        409
      );
    }

    const settings = await Settings.findOne().lean();
    const fallbackRate = settings?.usdToLkrRate ?? DEFAULT_SETTINGS.usdToLkrRate;
    const parsedLiveRate = Number(rawExchangeRate);
    const usdToLkrRate =
      Number.isFinite(parsedLiveRate) &&
      parsedLiveRate >= 100 &&
      parsedLiveRate <= 1000
        ? parsedLiveRate
        : fallbackRate;

    const checkInTime =
      typeof rawCheckInTime === 'string' && rawCheckInTime.trim()
        ? rawCheckInTime.trim().slice(0, 140)
        : DEFAULT_CHECK_IN_TIME;
    const checkOutTime =
      typeof rawCheckOutTime === 'string' && rawCheckOutTime.trim()
        ? rawCheckOutTime.trim().slice(0, 140)
        : DEFAULT_CHECK_OUT_TIME;

    const addOnsSource =
      typeof rawAddOns === 'string'
        ? (() => {
            try {
              return JSON.parse(rawAddOns);
            } catch {
              return [];
            }
          })()
        : rawAddOns;
    const addOns = normalizeAddOns(addOnsSource, usdToLkrRate);
    const {
      earlyCheckInFeeUSD,
      earlyCheckInFeeLKR,
      lateCheckOutFeeUSD,
      lateCheckOutFeeLKR,
    } = getTimingFees({
      checkInTime,
      checkOutTime,
      usdToLkrRate,
    });

    const nightlyLKR = Math.round(cabana.priceUSD * usdToLkrRate);

    const { totalUSD, totalLKR } = calculateBookingTotals({
      nights,
      nightlyUSD: cabana.priceUSD,
      nightlyLKR,
      addOns,
      extraFeesUSD: earlyCheckInFeeUSD + lateCheckOutFeeUSD,
      extraFeesLKR: earlyCheckInFeeLKR + lateCheckOutFeeLKR,
    });

    let bookingStatus: BookingStatus = 'Pending';
    let paymentStatus: PaymentStatus =
      paymentMethod === 'card'
        ? 'pending'
        : paymentMethod === 'BANK_TRANSFER'
          ? 'SLIP_UPLOADED_PENDING_VERIFICATION'
          : 'PENDING_CONFIRMATION';
    let transactionId = '';
    let cardBrand = '';
    let cardLast4 = '';
    let paymentSlipUrl = '';
    let paymentSlipFilename = '';
    let paymentSlipMimeType = '';
    let paymentSlipAttachment:
      | { filename: string; content: Buffer; contentType: string }
      | undefined;
    let amountPaidUSD = 0;
    let amountPaidLKR = 0;
    let paymentVerifiedAt: Date | null = null;
    let payherePayload: PayHereCheckoutPayload | undefined;

    if (paymentMethod === 'BANK_TRANSFER') {
      if (!req.file || !req.file.buffer) {
        throw new AppError(
          'Please upload your bank transfer payment slip (JPG, PNG, WebP, or PDF, max 5MB) before confirming.',
          400
        );
      }

      const uploadedSlip = await uploadPaymentSlipBuffer({
        buffer: req.file.buffer,
        originalName: req.file.originalname,
        mimeType: req.file.mimetype,
      });

      paymentSlipUrl = uploadedSlip.url;
      paymentSlipFilename = uploadedSlip.filename;
      paymentSlipMimeType = uploadedSlip.mimeType;
      paymentSlipAttachment = {
        filename: req.file.originalname,
        content: req.file.buffer,
        contentType: req.file.mimetype,
      };
    }

    const usePayHereCheckout = paymentMethod === 'card' && isPayHereActive();

    if (paymentMethod === 'card' && isPayHereEnabled() && !usePayHereCheckout) {
      const paymentResult = await processCardPayment({
        amount: currency === 'LKR' ? totalLKR : totalUSD,
        currency,
        customerName: guestName.trim(),
        customerEmail: guestEmail.trim().toLowerCase(),
        description: `${cabana.name} (${nights} ${nights === 1 ? 'night' : 'nights'})`,
        card: rawPaymentDetails as CardPaymentInput,
      });

      bookingStatus = 'Confirmed';
      paymentStatus = 'paid';
      transactionId = paymentResult.transactionId;
      cardBrand = paymentResult.cardBrand;
      cardLast4 = paymentResult.cardLast4;
      amountPaidUSD = totalUSD;
      amountPaidLKR = totalLKR;
      paymentVerifiedAt = new Date();
    }

    const bookingReference = await generateUniqueBookingReference();

    const booking = await Booking.create({
      bookingReference,
      cabanaId: cabana._id,
      guestName: guestName.trim(),
      guestEmail: guestEmail.trim().toLowerCase(),
      guestPhone: guestPhone.trim(),
      checkIn,
      checkOut,
      checkInTime,
      checkOutTime,
      adults,
      children,
      addOns,
      totalUSD,
      totalLKR,
      currency,
      status: bookingStatus,
      paymentStatus,
      paymentMethod,
      transactionId,
      cardBrand,
      cardLast4,
      paymentSlipUrl,
      paymentSlipFilename,
      paymentSlipMimeType,
      amountPaidUSD,
      amountPaidLKR,
      paymentVerifiedAt,
      isManualBlock: false,
      notes: typeof notes === 'string' ? notes.trim() : '',
    });

    if (usePayHereCheckout) {
      payherePayload = generatePayHereCheckoutPayload({
        orderId: String(booking._id),
        items: `${cabana.name} (${nights} ${nights === 1 ? 'night' : 'nights'})`,
        amount: currency === 'LKR' ? totalLKR : totalUSD,
        currency,
        guestName: booking.guestName,
        email: booking.guestEmail,
        phone: booking.guestPhone,
      });
    }

    const populated = await booking.populate('cabanaId', 'name slug status');

    if (paymentStatus === 'paid' && bookingStatus === 'Confirmed') {
      await dispatchBookingEmails(
        {
          bookingId: String(booking._id),
          bookingReference: booking.bookingReference,
          guestName: booking.guestName,
          guestEmail: booking.guestEmail,
          guestPhone: booking.guestPhone,
          cabanaName: cabana.name,
          checkIn: formatDateOnlyUtc(booking.checkIn),
          checkOut: formatDateOnlyUtc(booking.checkOut),
          checkInTime: booking.checkInTime || DEFAULT_CHECK_IN_TIME,
          checkOutTime: booking.checkOutTime || DEFAULT_CHECK_OUT_TIME,
          guests: (booking.adults || 1) + (booking.children || 0),
          totalUSD: booking.totalUSD,
          totalLKR: booking.totalLKR,
          currency: booking.currency,
          paymentMethod: booking.paymentMethod,
          paymentStatus: booking.paymentStatus,
          transactionId: booking.transactionId,
          cardBrand: booking.cardBrand,
          cardLast4: booking.cardLast4,
          addOns: booking.addOns,
          notes: booking.notes,
        },
        'sandbox'
      );
    } else if (!usePayHereCheckout && paymentMethod !== 'card') {
      const publicSlipUrl =
        booking.paymentSlipUrl && booking.paymentSlipUrl.startsWith('/')
          ? `${req.protocol}://${req.get('host')}${booking.paymentSlipUrl}`
          : booking.paymentSlipUrl || undefined;

      await dispatchBookingEmails(
        {
          bookingId: String(booking._id),
          bookingReference: booking.bookingReference,
          guestName: booking.guestName,
          guestEmail: booking.guestEmail,
          guestPhone: booking.guestPhone,
          cabanaName: cabana.name,
          checkIn: formatDateOnlyUtc(booking.checkIn),
          checkOut: formatDateOnlyUtc(booking.checkOut),
          checkInTime: booking.checkInTime || DEFAULT_CHECK_IN_TIME,
          checkOutTime: booking.checkOutTime || DEFAULT_CHECK_OUT_TIME,
          guests: (booking.adults || 1) + (booking.children || 0),
          totalUSD: booking.totalUSD,
          totalLKR: booking.totalLKR,
          currency: booking.currency,
          paymentMethod: booking.paymentMethod,
          paymentStatus: booking.paymentStatus,
          paymentSlipUrl: publicSlipUrl,
          paymentSlipFilename: booking.paymentSlipFilename || undefined,
          paymentSlipAttachment,
          transactionId: booking.transactionId,
          addOns: booking.addOns,
          notes: booking.notes,
        },
        'direct_reservation'
      );
    }

    res.status(201).json({
      success: true,
      message: usePayHereCheckout
        ? 'Reservation initialized. Please complete payment in PayHere.'
        : paymentStatus === 'paid'
          ? 'Payment processed and reservation confirmed.'
          : paymentStatus === 'SLIP_UPLOADED_PENDING_VERIFICATION'
            ? 'Payment slip received. Your booking is pending verification.'
            : 'Reservation request received. Confirmation details have been emailed to you.',
      data: populated,
      ...(payherePayload ? { payherePayload } : {}),
    });
  }
);

const normalizePayHereCardBrand = (rawMethod: unknown): string => {
  if (typeof rawMethod !== 'string') return '';
  const upper = rawMethod.trim().toUpperCase();
  if (upper === 'VISA') return 'Visa';
  if (upper === 'MASTER' || upper === 'MASTERCARD') return 'Mastercard';
  if (upper === 'AMEX') return 'Amex';
  if (upper === 'DISCOVER') return 'Discover';
  return rawMethod.trim().slice(0, 40);
};

const extractMaskedLast4 = (rawCardNo: unknown): string => {
  if (typeof rawCardNo !== 'string') return '';
  const digits = rawCardNo.replace(/\D/g, '');
  return digits.length >= 4 ? digits.slice(-4) : '';
};

/**
 * Public PayHere IPN Webhook: POST /api/bookings/payment/notify
 * Receives application/x-www-form-urlencoded server-to-server notifications from PayHere.
 */
export const handlePayHereNotify = asyncHandler(
  async (req: Request, res: Response) => {
    // Safely bypass PayHere IPN webhook while ENABLE_PAYHERE=false (keep handler intact for re-enabling)
    if (!isPayHereEnabled()) {
      console.warn(
        '[PayHere Webhook] Received notification while ENABLE_PAYHERE=false; ignoring.'
      );
      res.status(503).json({
        success: false,
        message: 'PayHere payment gateway is temporarily disabled.',
      });
      return;
    }

    const body = (req.body || {}) as PayHereNotificationBody;

    if (!verifyPayHereNotification(body)) {
      console.warn(
        '[PayHere Webhook] Rejected notification with invalid md5sig or merchant_id',
        {
          orderId: body.order_id || '(missing)',
          statusCode: body.status_code || '(missing)',
        }
      );
      res.status(400).json({
        success: false,
        message: 'Invalid PayHere notification signature.',
      });
      return;
    }

    const orderId = String(body.order_id || '').trim();
    const statusCode = String(body.status_code || '').trim();
    const paymentId = String(body.payment_id || '').trim();

    if (!mongoose.Types.ObjectId.isValid(orderId)) {
      console.warn(
        `[PayHere Webhook] Verified signature but invalid order_id format: ${orderId}`
      );
      res.status(200).json({ success: true });
      return;
    }

    const booking = await Booking.findById(orderId).populate(
      'cabanaId',
      'name slug status'
    );

    if (!booking) {
      console.warn(
        `[PayHere Webhook] Booking not found for verified order_id: ${orderId}`
      );
      res.status(200).json({ success: true });
      return;
    }

    if (statusCode === '2') {
      const wasAlreadyPaid =
        booking.paymentStatus === 'paid' && booking.status === 'Confirmed';

      booking.paymentStatus = 'paid';
      booking.status = 'Confirmed';
      booking.amountPaidUSD = booking.totalUSD;
      booking.amountPaidLKR = booking.totalLKR;
      booking.paymentVerifiedAt = new Date();
      if (paymentId) {
        booking.transactionId = paymentId;
      }

      const methodBrand = normalizePayHereCardBrand(body.method);
      if (methodBrand) {
        booking.cardBrand = methodBrand;
      }

      const maskedLast4 = extractMaskedLast4(body.card_no);
      if (maskedLast4) {
        booking.cardLast4 = maskedLast4;
      }

      await booking.save();

      console.log(
        `[PayHere Webhook] Booking ${orderId} confirmed & marked paid (payment_id: ${paymentId})`
      );

      if (!wasAlreadyPaid) {
        const cabanaName =
          booking.cabanaId &&
          typeof booking.cabanaId === 'object' &&
          'name' in booking.cabanaId
            ? String((booking.cabanaId as { name?: string }).name || 'Jungle Life Cabana')
            : 'Jungle Life Cabana';

        await dispatchBookingEmails(
          {
            bookingId: String(booking._id),
            bookingReference: booking.bookingReference,
            guestName: booking.guestName,
            guestEmail: booking.guestEmail,
            guestPhone: booking.guestPhone,
            cabanaName,
            checkIn: formatDateOnlyUtc(booking.checkIn),
            checkOut: formatDateOnlyUtc(booking.checkOut),
            checkInTime: booking.checkInTime || DEFAULT_CHECK_IN_TIME,
            checkOutTime: booking.checkOutTime || DEFAULT_CHECK_OUT_TIME,
            guests: (booking.adults || 1) + (booking.children || 0),
            totalUSD: booking.totalUSD,
            totalLKR: booking.totalLKR,
            currency: booking.currency,
            paymentMethod: booking.paymentMethod,
            paymentStatus: booking.paymentStatus,
            transactionId: booking.transactionId || paymentId,
            cardBrand: booking.cardBrand,
            cardLast4: booking.cardLast4,
            addOns: booking.addOns,
            notes: booking.notes,
          },
          'payhere'
        );
      }
    } else if (statusCode === '-1' || statusCode === '-2') {
      if (booking.paymentStatus !== 'paid') {
        booking.status = 'Cancelled';
        booking.paymentStatus = 'unpaid';
        await booking.save();
        console.log(
          `[PayHere Webhook] Booking ${orderId} cancelled after PayHere status_code=${statusCode}`
        );
      }
    } else if (statusCode === '-3') {
      console.warn(
        `[PayHere Webhook] Chargeback notification (status_code=-3) received for booking ${orderId} (payment_id: ${paymentId})`
      );
    }

    res.status(200).json({ success: true });
  }
);

/**
 * Public lightweight payment status lookup for post-PayHere popup confirmation.
 * Returns only non-PII status fields.
 */
export const getBookingPaymentStatus = asyncHandler(
  async (req: Request, res: Response) => {
    const { id } = req.params;
    if (!mongoose.Types.ObjectId.isValid(id)) {
      throw new AppError('Invalid booking ID.', 400);
    }

    const booking = await Booking.findById(id)
      .select('_id status paymentStatus transactionId cardBrand cardLast4')
      .lean();

    if (!booking) {
      throw new AppError('Booking not found.', 404);
    }

    res.status(200).json({
      success: true,
      data: booking,
    });
  }
);

/**
 * Public endpoint to retrieve unavailable & blocked date ranges for a specific cabana.
 * Excludes guest PII and returns both date ranges and expanded YYYY-MM-DD night strings.
 */
export const getUnavailableDates = asyncHandler(
  async (req: Request, res: Response) => {
    const { cabanaId } = req.params;
    if (!mongoose.Types.ObjectId.isValid(cabanaId)) {
      throw new AppError('Invalid cabana ID.', 400);
    }

    const cabana = await Cabana.findById(cabanaId)
      .select('_id name slug status')
      .lean();
    if (!cabana) {
      throw new AppError('Cabana not found.', 404);
    }

    const fromDate = req.query.from
      ? normalizeToUtcDate(String(req.query.from), 'from')
      : getTodayUtc();
    const toDate = req.query.to
      ? normalizeToUtcDate(String(req.query.to), 'to')
      : undefined;

    if (toDate && toDate.getTime() <= fromDate.getTime()) {
      throw new AppError('"to" date must be after "from" date.', 400);
    }

    const query: Record<string, unknown> = {
      cabanaId,
      status: { $in: ACTIVE_BOOKING_STATUSES },
      checkOut: { $gt: fromDate },
    };

    if (toDate) {
      query.checkIn = { $lt: toDate };
    }

    const activeBookings = await Booking.find(query)
      .select('checkIn checkOut status isManualBlock')
      .sort({ checkIn: 1 })
      .lean();

    const blockedDateSet = new Set<string>();
    const ranges = activeBookings.map((booking) => {
      const nights = expandDateRangeToNights(
        booking.checkIn,
        booking.checkOut,
        fromDate,
        toDate
      );
      nights.forEach((d) => blockedDateSet.add(d));

      return {
        checkIn: formatDateOnlyUtc(booking.checkIn),
        checkOut: formatDateOnlyUtc(booking.checkOut),
        status: booking.status,
        isManualBlock: booking.isManualBlock,
      };
    });

    res.status(200).json({
      success: true,
      data: {
        cabanaId: String(cabana._id),
        cabanaName: cabana.name,
        cabanaStatus: cabana.status,
        ranges,
        blockedDates: Array.from(blockedDateSet).sort(),
      },
    });
  }
);

export const getAllBookings = asyncHandler(
  async (req: Request, res: Response) => {
    const filter: Record<string, unknown> = {};

    if (req.query.status) {
      if (!isValidBookingStatus(req.query.status)) {
        throw new AppError(
          `Invalid booking status. Allowed values: ${BOOKING_STATUSES.join(', ')}.`,
          400
        );
      }
      filter.status = req.query.status;
    }

    if (req.query.cabanaId) {
      const cabanaId = String(req.query.cabanaId);
      if (!mongoose.Types.ObjectId.isValid(cabanaId)) {
        throw new AppError('Invalid cabanaId filter.', 400);
      }
      filter.cabanaId = cabanaId;
    }

    if (req.query.isManualBlock !== undefined) {
      filter.isManualBlock = req.query.isManualBlock === 'true';
    }

    if (req.query.from) {
      const fromDate = normalizeToUtcDate(String(req.query.from), 'from');
      filter.checkOut = { $gt: fromDate };
    }

    if (req.query.to) {
      const toDate = normalizeToUtcDate(String(req.query.to), 'to');
      filter.checkIn = { $lt: toDate };
    }

    const bookings = await Booking.find(filter)
      .populate('cabanaId', 'name slug status priceUSD priceLKR')
      .sort({ createdAt: -1 });

    res.status(200).json({
      success: true,
      count: bookings.length,
      data: bookings,
    });
  }
);

export const getBookingById = asyncHandler(
  async (req: Request, res: Response) => {
    const { id } = req.params;
    if (!mongoose.Types.ObjectId.isValid(id)) {
      throw new AppError('Invalid booking ID.', 400);
    }

    const booking = await Booking.findById(id).populate(
      'cabanaId',
      'name slug status priceUSD priceLKR'
    );

    if (!booking) {
      throw new AppError('Booking not found.', 404);
    }

    res.status(200).json({
      success: true,
      data: booking,
    });
  }
);

export const approveBooking = asyncHandler(
  async (req: Request, res: Response) => {
    const { id } = req.params;
    if (!mongoose.Types.ObjectId.isValid(id)) {
      throw new AppError('Invalid booking ID.', 400);
    }

    const booking = await Booking.findById(id);
    if (!booking) {
      throw new AppError('Booking not found.', 404);
    }

    if (booking.status === 'Confirmed') {
      res.status(200).json({
        success: true,
        message: 'Booking is already confirmed.',
        data: await booking.populate('cabanaId', 'name slug status'),
      });
      return;
    }

    const overlapping = await findOverlappingBooking({
      cabanaId: booking.cabanaId,
      checkIn: booking.checkIn,
      checkOut: booking.checkOut,
      excludeBookingId: String(booking._id),
    });

    if (overlapping) {
      throw new AppError(
        'Cannot approve booking because these dates overlap with another active booking or date block.',
        409
      );
    }

    booking.status = 'Confirmed';
    if (typeof req.body?.notes === 'string' && req.body.notes.trim()) {
      booking.notes = req.body.notes.trim();
    }
    if (req.body?.markAsPaid === true) {
      booking.paymentStatus = 'paid';
      const paidUsd = Number(req.body?.amountPaidUSD);
      const paidLkr = Number(req.body?.amountPaidLKR);
      booking.amountPaidUSD =
        Number.isFinite(paidUsd) && paidUsd >= 0 ? paidUsd : booking.totalUSD;
      booking.amountPaidLKR =
        Number.isFinite(paidLkr) && paidLkr >= 0 ? paidLkr : booking.totalLKR;
      booking.paymentVerifiedAt = new Date();
    }
    await booking.save();

    res.status(200).json({
      success: true,
      message: 'Booking approved and confirmed.',
      data: await booking.populate('cabanaId', 'name slug status'),
    });
  }
);

export const rejectBooking = asyncHandler(
  async (req: Request, res: Response) => {
    const { id } = req.params;
    if (!mongoose.Types.ObjectId.isValid(id)) {
      throw new AppError('Invalid booking ID.', 400);
    }

    const booking = await Booking.findById(id);
    if (!booking) {
      throw new AppError('Booking not found.', 404);
    }

    if (isPaidBooking(booking)) {
      throw new AppError(PAID_BOOKING_IMMUTABLE_MESSAGE, 403);
    }

    booking.status = 'Cancelled';
    const rejectionNotes =
      typeof req.body?.notes === 'string' ? req.body.notes.trim() : '';
    if (rejectionNotes) {
      booking.notes = booking.notes
        ? `${booking.notes}\n[Admin]: ${rejectionNotes}`
        : `[Admin]: ${rejectionNotes}`;
    }

    await booking.save();

    res.status(200).json({
      success: true,
      message: 'Booking rejected / cancelled and dates released.',
      data: await booking.populate('cabanaId', 'name slug status'),
    });
  }
);

export const updateBookingStatus = asyncHandler(
  async (req: Request, res: Response) => {
    const { id } = req.params;
    if (!mongoose.Types.ObjectId.isValid(id)) {
      throw new AppError('Invalid booking ID.', 400);
    }

    const { status: rawStatus, notes } = req.body as {
      status?: unknown;
      notes?: unknown;
    };

    const normalizedStatus =
      typeof rawStatus === 'string'
        ? BOOKING_STATUSES.find(
            (s) => s.toLowerCase() === rawStatus.trim().toLowerCase()
          )
        : undefined;

    if (!isValidBookingStatus(normalizedStatus)) {
      throw new AppError(
        `Invalid status. Allowed values: ${BOOKING_STATUSES.join(', ')}.`,
        400
      );
    }

    const booking = await Booking.findById(id);
    if (!booking) {
      throw new AppError('Booking not found.', 404);
    }

    if (normalizedStatus === 'Cancelled' && isPaidBooking(booking)) {
      throw new AppError(PAID_BOOKING_IMMUTABLE_MESSAGE, 403);
    }

    if (
      ACTIVE_BOOKING_STATUSES.includes(normalizedStatus) &&
      booking.status === 'Cancelled'
    ) {
      const overlapping = await findOverlappingBooking({
        cabanaId: booking.cabanaId,
        checkIn: booking.checkIn,
        checkOut: booking.checkOut,
        excludeBookingId: String(booking._id),
      });

      if (overlapping) {
        throw new AppError(
          'Cannot reactivate booking because the dates are now occupied.',
          409
        );
      }
    }

    booking.status = normalizedStatus;
    if (typeof notes === 'string') {
      booking.notes = notes.trim();
    }

    await booking.save();

    res.status(200).json({
      success: true,
      message: `Booking status updated to "${normalizedStatus}".`,
      data: await booking.populate('cabanaId', 'name slug status'),
    });
  }
);

/**
 * Admin route to manually block dates (e.g., Airbnb / Booking.com sync or owner hold).
 */
export const createManualDateBlock = asyncHandler(
  async (req: Request, res: Response) => {
    const {
      cabanaId,
      checkIn: rawCheckIn,
      checkOut: rawCheckOut,
      guestName,
      source,
      notes,
    } = req.body as Record<string, unknown>;

    if (
      typeof cabanaId !== 'string' ||
      !mongoose.Types.ObjectId.isValid(cabanaId)
    ) {
      throw new AppError('Valid cabanaId is required.', 400);
    }

    const cabana = await Cabana.findById(cabanaId);
    if (!cabana) {
      throw new AppError('Cabana not found.', 404);
    }

    const checkIn = normalizeToUtcDate(rawCheckIn as string | Date, 'checkIn');
    const checkOut = normalizeToUtcDate(
      rawCheckOut as string | Date,
      'checkOut'
    );

    const nights = getNightsBetween(checkIn, checkOut);
    if (nights < 1) {
      throw new AppError(
        'Check-out date must be at least 1 day after check-in date.',
        400
      );
    }

    const overlapping = await findOverlappingBooking({
      cabanaId: cabana._id as mongoose.Types.ObjectId,
      checkIn,
      checkOut,
    });

    if (overlapping) {
      throw new AppError(
        `Cannot block dates (${formatDateOnlyUtc(checkIn)} to ${formatDateOnlyUtc(
          checkOut
        )}): overlaps with an existing active booking or block.`,
        409
      );
    }

    const blockLabel =
      typeof guestName === 'string' && guestName.trim()
        ? guestName.trim()
        : typeof source === 'string' && source.trim()
          ? `Blocked (${source.trim()})`
          : 'Manual Date Block (External Channel)';

    const block = await Booking.create({
      cabanaId: cabana._id,
      guestName: blockLabel,
      guestEmail: '',
      guestPhone: '',
      checkIn,
      checkOut,
      adults: 0,
      children: 0,
      addOns: [],
      totalUSD: 0,
      totalLKR: 0,
      currency: 'USD',
      status: 'Confirmed',
      paymentStatus: 'unpaid',
      paymentMethod: 'pay_at_property',
      transactionId: '',
      cardBrand: '',
      cardLast4: '',
      isManualBlock: true,
      notes: typeof notes === 'string' ? notes.trim() : '',
    });

    res.status(201).json({
      success: true,
      message: 'Dates blocked successfully.',
      data: await block.populate('cabanaId', 'name slug status'),
    });
  }
);

export const deleteBooking = asyncHandler(
  async (req: Request, res: Response) => {
    const { id } = req.params;
    if (!mongoose.Types.ObjectId.isValid(id)) {
      throw new AppError('Invalid booking ID.', 400);
    }

    const booking = await Booking.findById(id);
    if (!booking) {
      throw new AppError('Booking or manual block not found.', 404);
    }

    if (isPaidBooking(booking)) {
      throw new AppError(PAID_BOOKING_IMMUTABLE_MESSAGE, 403);
    }

    await booking.deleteOne();

    res.status(200).json({
      success: true,
      message: booking.isManualBlock
        ? 'Manual date block removed.'
        : 'Booking deleted successfully.',
    });
  }
);
