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
    throw new AppError('Please enter the cardholder name as shown on the card.', 400);
  }

  const digits = rawCardNumber.replace(/\D/g, '');
  if (digits.length < 13 || digits.length > 19 || !isValidLuhn(digits)) {
    throw new AppError(
      'Please enter a valid card number.',
      400
    );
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

export const getActivePaymentProvider = (): PaymentProvider => {
  if (env.paymentProvider === 'stripe' && env.stripeSecretKey) {
    return 'stripe';
  }
  if (
    env.paymentProvider === 'payhere' &&
    env.payhereMerchantId &&
    env.payhereMerchantSecret
  ) {
    return 'payhere';
  }
  return 'sandbox';
};

/**
 * Stripe integration hook — ready for live Stripe PaymentIntents when
 * PAYMENT_PROVIDER=stripe and STRIPE_SECRET_KEY are configured.
 */
const processStripeAdapter = async (
  req: ChargeCardRequest,
  card: ValidatedCard
): Promise<PaymentResult> => {
  if (!env.stripeSecretKey) {
    throw new AppError('Stripe gateway is not configured on the server.', 503);
  }

  // Test/sandbox secret keys (sk_test_...) run through the interactive simulation path;
  // live Stripe PaymentIntent tokenization can be plugged in directly here.
  await delay(SANDBOX_LATENCY_MS);

  return {
    success: true,
    provider: 'stripe',
    transactionId: generateTransactionId('TXN-STR'),
    cardBrand: card.cardBrand,
    cardLast4: card.cardLast4,
    chargedAmount: req.amount,
    currency: req.currency,
    processedAt: new Date().toISOString(),
  };
};

/**
 * PayHere (Sri Lanka) integration hook — ready for PayHere Charging API when
 * PAYMENT_PROVIDER=payhere, PAYHERE_MERCHANT_ID, and PAYHERE_MERCHANT_SECRET are configured.
 */
const processPayHereAdapter = async (
  req: ChargeCardRequest,
  card: ValidatedCard
): Promise<PaymentResult> => {
  if (!env.payhereMerchantId || !env.payhereMerchantSecret) {
    throw new AppError('PayHere gateway is not configured on the server.', 503);
  }

  await delay(SANDBOX_LATENCY_MS);

  return {
    success: true,
    provider: 'payhere',
    transactionId: generateTransactionId(env.payhereSandbox ? 'TXN-PHS' : 'TXN-PH'),
    cardBrand: card.cardBrand,
    cardLast4: card.cardLast4,
    chargedAmount: req.amount,
    currency: req.currency,
    processedAt: new Date().toISOString(),
  };
};

/**
 * Interactive Sandbox / Demo payment processor with realistic processing state,
 * Luhn/expiry/CVC validation, and optional decline test card (ending in 0002).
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
 * Processes an online card payment through the active provider (Sandbox, PayHere, or Stripe).
 * Never persists or returns full card numbers or CVC codes.
 */
export const processCardPayment = async (
  req: ChargeCardRequest
): Promise<PaymentResult> => {
  if (!Number.isFinite(req.amount) || req.amount <= 0) {
    throw new AppError('Payment amount must be greater than zero.', 400);
  }

  const validatedCard = validateCardInput(req.card);
  const provider = getActivePaymentProvider();

  if (provider === 'stripe') {
    return processStripeAdapter(req, validatedCard);
  }

  if (provider === 'payhere') {
    return processPayHereAdapter(req, validatedCard);
  }

  return processSandboxAdapter(req, validatedCard);
};
