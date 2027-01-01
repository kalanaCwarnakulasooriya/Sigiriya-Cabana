import crypto from 'crypto';
import { env } from '../config/env';
import type { Currency } from '../models/Booking';
import { AppError } from '../utils/AppError';

export type PaymentProvider = 'sandbox' | 'payhere' | 'stripe';

export interface CardPaymentInput {
  cardholderName: string;
  cardNumber: string;
  expiry: string;
  cvc: string;
}

export interface ChargeCardRequest {
  amount: number;
  currency: Currency;
  customerName: string;
  customerEmail: string;
  description: string;
  card: CardPaymentInput;
}

export interface PaymentResult {
  success: true;
  provider: PaymentProvider;
  transactionId: string;
  cardBrand: string;
  cardLast4: string;
  chargedAmount: number;
  currency: Currency;
  processedAt: string;
}

export interface PayHereCheckoutParams {
  orderId: string;
  items: string;
  amount: number;
  currency: Currency;
  guestName: string;
  email: string;
  phone: string;
  address?: string;
  city?: string;
  country?: string;
  returnUrl?: string;
  cancelUrl?: string;
  notifyUrl?: string;
}

export interface PayHereCheckoutPayload {
  sandbox: boolean;
  merchant_id: string;
  return_url: string;
  cancel_url: string;
  notify_url: string;
  order_id: string;
  items: string;
  amount: string;
  currency: Currency;
  first_name: string;
  last_name: string;
  email: string;
  phone: string;
  address: string;
  city: string;
  country: string;
  hash: string;
}

export interface PayHereNotificationBody {
  merchant_id?: string;
  order_id?: string;
  payment_id?: string;
  payhere_amount?: string;
  payhere_currency?: string;
  status_code?: string;
  md5sig?: string;
  method?: string;
  status_message?: string;
  card_holder_name?: string;
  card_no?: string;
  card_expiry?: string;
  [key: string]: unknown;
}

interface ValidatedCard {
  cardholderName: string;
  digits: string;
  cardBrand: string;
  cardLast4: string;
  expMonth: number;
  expYear: number;
  cvc: string;
}

const SANDBOX_LATENCY_MS = 650;

const md5Upper = (value: string): string =>
  crypto.createHash('md5').update(value, 'utf8').digest('hex').toUpperCase();

const splitGuestName = (
  fullName: string
): { firstName: string; lastName: string } => {
  const parts = fullName.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) {
    return { firstName: 'Guest', lastName: 'Sigiriya' };
  }
  if (parts.length === 1) {
    return { firstName: parts[0], lastName: parts[0] };
  }
  return {
    firstName: parts[0],
    lastName: parts.slice(1).join(' '),
  };
};

export const getActivePaymentProvider = (): PaymentProvider => {
  if (env.enablePayHere && env.paymentProvider === 'payhere') {
    return 'payhere';
  }
  return 'sandbox';
};

export const isPayHereEnabled = (): boolean => env.enablePayHere;

export const isPayHereActive = (): boolean =>
  env.enablePayHere && getActivePaymentProvider() === 'payhere';

/**
 * Generates the signed PayHere Checkout JS SDK payload for a pending booking.
 * Hash formula:
 * md5(merchant_id + order_id + amountFormatted + currency + md5(merchant_secret).toUpperCase()).toUpperCase()
 */
export const generatePayHereCheckoutPayload = (
  params: PayHereCheckoutParams
): PayHereCheckoutPayload => {
  const merchantId = env.payhereMerchantId;
  const merchantSecret = env.payhereMerchantSecret;

  if (!merchantId || !merchantSecret) {
    throw new AppError(
      'PayHere gateway credentials are not configured on the server.',
      503
    );
  }

  if (!Number.isFinite(params.amount) || params.amount <= 0) {
    throw new AppError('Payment amount must be greater than zero.', 400);
  }

  const orderId = params.orderId.trim();
  const amountFormatted = Number(params.amount).toFixed(2);
  const currency: Currency = params.currency === 'LKR' ? 'LKR' : 'USD';
  const hashedSecret = md5Upper(merchantSecret);
  const hash = md5Upper(
    `${merchantId}${orderId}${amountFormatted}${currency}${hashedSecret}`
  );

  const { firstName, lastName } = splitGuestName(params.guestName);
  const baseFrontendUrl = env.frontendUrl.replace(/\/+$/, '');

  return {
    sandbox: env.payhereSandbox,
    merchant_id: merchantId,
    return_url:
      params.returnUrl ||
      `${baseFrontendUrl}/?payment=success&order_id=${encodeURIComponent(orderId)}`,
    cancel_url:
      params.cancelUrl ||
      `${baseFrontendUrl}/?payment=cancelled&order_id=${encodeURIComponent(orderId)}`,
    notify_url: params.notifyUrl || env.payhereNotifyUrl,
    order_id: orderId,
    items: params.items.trim() || 'Jungle Life Sigiriya Reservation',
    amount: amountFormatted,
    currency,
    first_name: firstName,
    last_name: lastName,
    email: params.email.trim(),
    phone: params.phone.trim(),
    address: (params.address || 'Sigiriya, Matale District').trim(),
    city: (params.city || 'Sigiriya').trim(),
    country: (params.country || 'Sri Lanka').trim(),
    hash,
  };
};

/**
 * Verifies the MD5 signature sent by PayHere on POST /api/bookings/payment/notify.
 * Expected md5sig:
 * md5(merchant_id + order_id + payhere_amount + payhere_currency + status_code + md5(merchant_secret).toUpperCase()).toUpperCase()
 */
export const verifyPayHereNotification = (
  body: PayHereNotificationBody | undefined | null
): boolean => {
  if (!body || typeof body !== 'object') {
    return false;
  }

  const merchantSecret = env.payhereMerchantSecret;
  const configuredMerchantId = env.payhereMerchantId;
  if (!merchantSecret || !configuredMerchantId) {
    return false;
  }

  const merchantId =
    typeof body.merchant_id === 'string' ? body.merchant_id.trim() : '';
  const orderId =
    typeof body.order_id === 'string' ? body.order_id.trim() : '';
  const payhereAmount =
    typeof body.payhere_amount === 'string'
      ? body.payhere_amount.trim()
      : body.payhere_amount !== undefined && body.payhere_amount !== null
        ? String(body.payhere_amount).trim()
        : '';
  const payhereCurrency =
    typeof body.payhere_currency === 'string'
      ? body.payhere_currency.trim()
      : '';
  const statusCode =
    typeof body.status_code === 'string'
      ? body.status_code.trim()
      : body.status_code !== undefined && body.status_code !== null
        ? String(body.status_code).trim()
        : '';
  const receivedSig =
    typeof body.md5sig === 'string' ? body.md5sig.trim().toUpperCase() : '';

  if (
    !merchantId ||
    !orderId ||
    !payhereAmount ||
    !payhereCurrency ||
    !statusCode ||
    !receivedSig
  ) {
    return false;
  }

  if (merchantId !== configuredMerchantId) {
    return false;
  }

  const hashedSecret = md5Upper(merchantSecret);
  const expectedSig = md5Upper(
    `${merchantId}${orderId}${payhereAmount}${payhereCurrency}${statusCode}${hashedSecret}`
  );

  const receivedBuf = Buffer.from(receivedSig, 'utf8');
  const expectedBuf = Buffer.from(expectedSig, 'utf8');
  if (receivedBuf.length !== expectedBuf.length) {
    return false;
  }

  return crypto.timingSafeEqual(receivedBuf, expectedBuf);
};

export const detectCardBrand = (digits: string): string => {
  if (/^4/.test(digits)) return 'Visa';
  if (/^(5[1-5]|222[1-9]|22[3-9]\d|2[3-6]\d{2}|27[01]\d|2720)/.test(digits)) {
    return 'Mastercard';
  }
  if (/^3[47]/.test(digits)) return 'Amex';
  if (/^(6011|65|64[4-9])/.test(digits)) return 'Discover';
  return 'Card';
};

export const isValidLuhn = (digits: string): boolean => {
  if (!/^\d{13,19}$/.test(digits)) {
    return false;
  }

  let sum = 0;
  let shouldDouble = false;

  for (let i = digits.length - 1; i >= 0; i -= 1) {
    let digit = Number(digits[i]);
    if (shouldDouble) {
      digit *= 2;
      if (digit > 9) {
        digit -= 9;
      }
    }
    sum += digit;
    shouldDouble = !shouldDouble;
  }

  return sum % 10 === 0;
};

export const validateCardInput = (raw: unknown): ValidatedCard => {
  if (!raw || typeof raw !== 'object') {
    throw new AppError(
      'Card payment details are required to complete online card checkout.',
      400
    );
  }

  const record = raw as Record<string, unknown>;
  const cardholderName =
    typeof record.cardholderName === 'string'
      ? record.cardholderName.trim()
      : '';
  const rawCardNumber =
    typeof record.cardNumber === 'string' ? record.cardNumber : '';
  const rawExpiry = typeof record.expiry === 'string' ? record.expiry.trim() : '';
  const rawCvc = typeof record.cvc === 'string' ? record.cvc.trim() : '';

  if (cardholderName.length < 2) {
    throw new AppError(
      'Please enter the cardholder name as shown on the card.',
      400
    );
  }

  const digits = rawCardNumber.replace(/\D/g, '');
  if (digits.length < 13 || digits.length > 19 || !isValidLuhn(digits)) {
    throw new AppError('Please enter a valid card number.', 400);
  }

  const expiryMatch = /^(0[1-9]|1[0-2])\s*\/\s*(\d{2}|\d{4})$/.exec(rawExpiry);
  if (!expiryMatch) {
    throw new AppError('Please enter a valid card expiry date (MM/YY).', 400);
  }

  const expMonth = Number(expiryMatch[1]);
  const rawYear = Number(expiryMatch[2]);
  const expYear = rawYear < 100 ? 2000 + rawYear : rawYear;

  const now = new Date();
  const currentYear = now.getUTCFullYear();
  const currentMonth = now.getUTCMonth() + 1;

  if (
    expYear < currentYear ||
    (expYear === currentYear && expMonth < currentMonth)
  ) {
    throw new AppError('This card has expired. Please use a valid card.', 400);
  }

  const cardBrand = detectCardBrand(digits);
  const expectedCvcPattern = cardBrand === 'Amex' ? /^\d{4}$/ : /^\d{3,4}$/;
  if (!expectedCvcPattern.test(rawCvc)) {
    throw new AppError(
      cardBrand === 'Amex'
        ? 'Please enter a valid 4-digit CVC security code.'
        : 'Please enter a valid 3 or 4-digit CVC security code.',
      400
    );
  }

  return {
    cardholderName,
    digits,
    cardBrand,
    cardLast4: digits.slice(-4),
    expMonth,
    expYear,
    cvc: rawCvc,
  };
};

const generateTransactionId = (prefix: string): string => {
  const now = new Date();
  const dateStamp = `${now.getUTCFullYear()}${String(
    now.getUTCMonth() + 1
  ).padStart(2, '0')}${String(now.getUTCDate()).padStart(2, '0')}`;
  const randomSuffix = crypto.randomBytes(4).toString('hex').toUpperCase();
  return `${prefix}-${dateStamp}-${randomSuffix}`;
};

const delay = (ms: number): Promise<void> =>
  new Promise((resolve) => setTimeout(resolve, ms));

/**
 * Interactive Sandbox / Demo payment processor fallback (used only when PAYMENT_PROVIDER !== 'payhere')
 * with Luhn/expiry/CVC validation and optional decline test card (ending in 0002).
 */
const processSandboxAdapter = async (
  req: ChargeCardRequest,
  card: ValidatedCard
): Promise<PaymentResult> => {
  await delay(SANDBOX_LATENCY_MS);

  // Standard test decline simulation (cards ending in 0002 decline cleanly)
  if (card.cardLast4 === '0002') {
    throw new AppError(
      'Your card was declined by the issuing bank. Please try another card or select Pay on Arrival.',
      402
    );
  }

  return {
    success: true,
    provider: 'sandbox',
    transactionId: generateTransactionId('TXN-SC'),
    cardBrand: card.cardBrand,
    cardLast4: card.cardLast4,
    chargedAmount: req.amount,
    currency: req.currency,
    processedAt: new Date().toISOString(),
  };
};

/**
 * Fallback inline card processor — active only when PAYMENT_PROVIDER !== 'payhere'.
 * Never persists or returns full card numbers or CVC codes.
 */
export const processCardPayment = async (
  req: ChargeCardRequest
): Promise<PaymentResult> => {
  if (isPayHereActive()) {
    throw new AppError(
      'Direct card processing is disabled when PayHere Checkout is active.',
      400
    );
  }

  if (!Number.isFinite(req.amount) || req.amount <= 0) {
    throw new AppError('Payment amount must be greater than zero.', 400);
  }

  const validatedCard = validateCardInput(req.card);
  return processSandboxAdapter(req, validatedCard);
};
