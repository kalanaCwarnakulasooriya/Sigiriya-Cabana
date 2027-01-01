import dotenv from 'dotenv';
import path from 'path';

dotenv.config({ path: path.resolve(process.cwd(), '.env') });

const parsePort = (value: string | undefined, fallback: number): number => {
  const parsed = Number(value);
  return Number.isInteger(parsed) && parsed > 0 ? parsed : fallback;
};

const DEFAULT_DEV_ORIGINS = [
  'http://localhost:5173',
  'http://127.0.0.1:5173',
  'http://localhost:4173',
  'http://127.0.0.1:4173',
];

const parseOrigins = (value: string | undefined): string[] => {
  if (!value || value.trim() === '' || value.trim() === '*') {
    return DEFAULT_DEV_ORIGINS;
  }
  const origins = value
    .split(',')
    .map((origin) => origin.trim())
    .filter((origin) => Boolean(origin) && origin !== '*');
  return origins.length > 0 ? origins : DEFAULT_DEV_ORIGINS;
};

const DEFAULT_ADMIN_ALERT_EMAILS = [
  'support@junglelifesigiriya.com',
  'reservations@junglelifesigiriya.com',
] as const;

const parseEmailList = (
  value: string | undefined,
  fallback: readonly string[]
): string[] => {
  if (!value || !value.trim()) {
    return [...fallback];
  }
  const parsed = value
    .split(',')
    .map((email) => email.trim())
    .filter(Boolean);
  return parsed.length > 0 ? parsed : [...fallback];
};

const adminAlertEmails = parseEmailList(
  process.env.ADMIN_EMAIL,
  DEFAULT_ADMIN_ALERT_EMAILS
);

const jwtSecret =
  process.env.JWT_SECRET ||
  'dev-jungle-life-sigiriya-jwt-secret-change-in-production';

const jwtRefreshSecret =
  process.env.JWT_REFRESH_SECRET || `${jwtSecret}-refresh-rotation`;

const humanChallengeSecret =
  process.env.HUMAN_CHALLENGE_SECRET || `${jwtSecret}-human-challenge`;

export const env = {
  nodeEnv: process.env.NODE_ENV || 'development',
  isProd: process.env.NODE_ENV === 'production',
  port: parsePort(process.env.PORT, 5000),
  mongodbUri:
    process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/sigiriya-cabana',
  jwtSecret,
  jwtRefreshSecret,
  humanChallengeSecret,
  jwtAccessExpiresIn: process.env.JWT_ACCESS_EXPIRES_IN || '24h',
  jwtRefreshExpiresIn: process.env.JWT_REFRESH_EXPIRES_IN || '7d',
  corsOrigins: parseOrigins(process.env.CORS_ORIGIN),
  frontendUrl: (
    process.env.FRONTEND_URL || 'https://junglelifesigiriya.com'
  ).replace(/\/+$/, ''),
  maxUploadSizeBytes:
    parsePort(process.env.MAX_UPLOAD_SIZE_MB, 5) * 1024 * 1024,
  uploadsDir: path.resolve(process.cwd(), 'uploads'),
  enablePayHere: process.env.ENABLE_PAYHERE === 'true',
  paymentProvider: (
    (process.env.PAYMENT_PROVIDER || 'sandbox').trim().toLowerCase() ===
    'payhere'
      ? 'payhere'
      : 'sandbox'
  ) as 'payhere' | 'sandbox',
  payhereMerchantId: (process.env.PAYHERE_MERCHANT_ID || '').trim(),
  payhereMerchantSecret: (process.env.PAYHERE_MERCHANT_SECRET || '').trim(),
  payhereSandbox: process.env.PAYHERE_SANDBOX !== 'false',
  payhereNotifyUrl: (
    process.env.PAYHERE_NOTIFY_URL ||
    'https://jungle-life-api.onrender.com/api/bookings/payment/notify'
  ).trim(),
  stripeSecretKey: process.env.STRIPE_SECRET_KEY || '',
  adminDefaultEmail: adminAlertEmails[0],
  adminAlertEmails,
  inquiryReceiverEmail: (
    process.env.INQUIRY_RECEIVER_EMAIL ||
    adminAlertEmails[0] ||
    'support@junglelifesigiriya.com'
  ).trim(),
  smtpHost: process.env.SMTP_HOST || '',
  smtpPort: parsePort(process.env.SMTP_PORT, 587),
  smtpSecure: process.env.SMTP_SECURE === 'true',
  smtpUser: process.env.SMTP_USER || '',
  smtpPass: process.env.SMTP_PASS || '',
  smtpFrom:
    process.env.SMTP_FROM ||
    'Jungle Life Sigiriya <support@junglelifesigiriya.com>',
  reservationsFromEmail: (
    process.env.RESERVATIONS_FROM_EMAIL ||
    'Jungle Life Sigiriya <reservations@junglelifesigiriya.com>'
  ).trim(),
  cloudinaryCloudName: (process.env.CLOUDINARY_CLOUD_NAME || '').trim(),
  cloudinaryApiKey: (process.env.CLOUDINARY_API_KEY || '').trim(),
  cloudinaryApiSecret: (process.env.CLOUDINARY_API_SECRET || '').trim(),
} as const;

if (env.isProd && !process.env.JWT_SECRET) {
  throw new Error('JWT_SECRET environment variable must be set in production.');
}
