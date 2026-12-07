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
  processCardPayment,
  type CardPaymentInput,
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
                'paymentMethod must be "card" or "pay_at_property".',
                400
              );
            })()
        : 'pay_at_property';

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

    const addOns = normalizeAddOns(rawAddOns, usdToLkrRate);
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
    let paymentStatus: PaymentStatus = 'pending';
    let transactionId = '';
    let cardBrand = '';
    let cardLast4 = '';

    if (paymentMethod === 'card') {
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
    }

    const booking = await Booking.create({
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
      isManualBlock: false,
      notes: typeof notes === 'string' ? notes.trim() : '',
    });

    const populated = await booking.populate('cabanaId', 'name slug status');

    res.status(201).json({
      success: true,
      message:
        paymentStatus === 'paid'
          ? 'Payment processed and reservation confirmed.'
          : 'Reservation request submitted successfully.',
      data: populated,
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
