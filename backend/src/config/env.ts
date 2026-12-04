import dotenv from 'dotenv';
import path from 'path';

dotenv.config({ path: path.resolve(process.cwd(), '.env') });

const parsePort = (value: string | undefined, fallback: number): number => {
  const parsed = Number(value);
  return Number.isInteger(parsed) && parsed > 0 ? parsed : fallback;
};

const parseOrigins = (value: string | undefined): string[] | '*' => {
  if (!value || value.trim() === '*') {
    return '*';
  }
  const origins = value
    .split(',')
    .map((origin) => origin.trim())
    .filter(Boolean);
  return origins.length > 0 ? origins : '*';
};

export const env = {
  nodeEnv: process.env.NODE_ENV || 'development',
  isProd: process.env.NODE_ENV === 'production',
  port: parsePort(process.env.PORT, 5000),
  mongodbUri:
    process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/sigiriya-cabana',
  jwtSecret:
    process.env.JWT_SECRET ||
    'dev-sigiriya-cabana-jwt-secret-change-in-production',
  jwtExpiresIn: process.env.JWT_EXPIRES_IN || '7d',
  corsOrigin: parseOrigins(process.env.CORS_ORIGIN),
  maxUploadSizeBytes:
    parsePort(process.env.MAX_UPLOAD_SIZE_MB, 5) * 1024 * 1024,
  uploadsDir: path.resolve(process.cwd(), 'uploads'),
  paymentProvider: (process.env.PAYMENT_PROVIDER || 'sandbox').toLowerCase(),
  payhereMerchantId: process.env.PAYHERE_MERCHANT_ID || '',
  payhereMerchantSecret: process.env.PAYHERE_MERCHANT_SECRET || '',
  payhereSandbox: process.env.PAYHERE_SANDBOX !== 'false',
  stripeSecretKey: process.env.STRIPE_SECRET_KEY || '',
} as const;

if (env.isProd && !process.env.JWT_SECRET) {
  throw new Error('JWT_SECRET environment variable must be set in production.');
}
