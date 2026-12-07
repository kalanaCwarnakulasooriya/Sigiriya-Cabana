import crypto from 'crypto';
import { Request } from 'express';
import mongoose from 'mongoose';
import { env } from '../config/env';
import { SecurityAuditLog, SecurityEventType } from '../models';
import { AppError } from './AppError';

// ---------- Cryptographic Hashing ----------
export const hashSecretToken = (raw: string): string => {
  return crypto.createHash('sha256').update(raw).digest('hex');
};

export const timingSafeStringEqual = (a: string, b: string): boolean => {
  const bufA = Buffer.from(a, 'utf8');
  const bufB = Buffer.from(b, 'utf8');
  if (bufA.length !== bufB.length) {
    return false;
  }
  return crypto.timingSafeEqual(bufA, bufB);
};

// ---------- Strong Password Enforcement ----------
export interface PasswordStrengthResult {
  valid: boolean;
  error?: string;
}

export const validateStrongPassword = (
  password: string
): PasswordStrengthResult => {
  if (typeof password !== 'string' || password.length < 8) {
    return {
      valid: false,
      error: 'Password must be at least 8 characters long.',
    };
  }
  if (!/[A-Z]/.test(password)) {
    return {
      valid: false,
      error: 'Password must contain at least one uppercase letter.',
    };
  }
  if (!/[a-z]/.test(password)) {
    return {
      valid: false,
      error: 'Password must contain at least one lowercase letter.',
    };
  }
  if (!/[0-9]/.test(password)) {
    return {
      valid: false,
      error: 'Password must contain at least one number.',
    };
  }
  return { valid: true };
};

// ---------- Request Metadata & Audit Logging ----------
export const getRequestMeta = (
  req: Request
): { ipAddress: string; userAgent: string } => {
  const forwarded = req.headers['x-forwarded-for'];
  let ipAddress = '';
  if (typeof forwarded === 'string' && forwarded.trim()) {
    ipAddress = forwarded.split(',')[0]?.trim() || '';
  } else if (Array.isArray(forwarded) && forwarded.length > 0) {
    ipAddress = forwarded[0]?.trim() || '';
  }

  if (!ipAddress) {
    ipAddress = req.ip || req.socket?.remoteAddress || 'unknown';
  }

  // Clean IPv4-mapped IPv6 prefix for readability
  if (ipAddress.startsWith('::ffff:')) {
    ipAddress = ipAddress.slice(7);
  }
  if (ipAddress === '::1') {
    ipAddress = '127.0.0.1';
  }

  const rawUa = req.headers['user-agent'];
  const userAgent =
    typeof rawUa === 'string' && rawUa.trim()
      ? rawUa.trim().slice(0, 380)
      : 'unknown';

  return { ipAddress: ipAddress.slice(0, 96), userAgent };
};

export const recordSecurityEvent = async (params: {
  eventType: SecurityEventType;
  adminId?: string | mongoose.Types.ObjectId | null;
  username: string;
  req: Request;
  details?: string;
}): Promise<void> => {
  try {
    const { ipAddress, userAgent } = getRequestMeta(params.req);
    await SecurityAuditLog.create({
      eventType: params.eventType,
      adminId: params.adminId ?? null,
      username: (params.username || 'unknown').trim().toLowerCase(),
      ipAddress,
      userAgent,
      details: params.details || '',
    });
  } catch (err) {
    console.error('[SecurityAudit] Failed to record audit log:', err);
  }
};

// ---------- Offline Human Verification Challenge (Anti-Bot) ----------
export type HumanChallengeKind = 'math' | 'nature';

export interface NatureChallengeOption {
  id: 'leaf' | 'trees' | 'sun' | 'mountain' | 'bird' | 'flower';
  label: string;
}

const NATURE_ICON_POOL: readonly NatureChallengeOption[] = [
  { id: 'leaf', label: 'Jungle Leaf' },
  { id: 'trees', label: 'Forest Trees' },
  { id: 'sun', label: 'Morning Sun' },
  { id: 'mountain', label: 'Sigiriya Rock' },
  { id: 'bird', label: 'Forest Bird' },
  { id: 'flower', label: 'Lotus Flower' },
] as const;

const CHALLENGE_TTL_MS = 5 * 60 * 1000; // 5 minutes
const usedChallengeNonces = new Map<string, number>();

const pruneExpiredNonces = (now: number): void => {
  if (usedChallengeNonces.size < 200) return;
  for (const [nonce, expiresAt] of usedChallengeNonces.entries()) {
    if (expiresAt <= now) {
      usedChallengeNonces.delete(nonce);
    }
  }
};

interface SignedChallengePayload {
  nonce: string;
  kind: HumanChallengeKind;
  answerHash: string;
  exp: number;
}

const signChallengePayload = (payloadB64: string): string => {
  return crypto
    .createHmac('sha256', env.humanChallengeSecret)
    .update(payloadB64)
    .digest('base64url');
};

export interface PublicHumanChallenge {
  challengeToken: string;
  kind: HumanChallengeKind;
  prompt: string;
  options?: NatureChallengeOption[];
  expiresInSeconds: number;
}

export const generateHumanChallenge = (): PublicHumanChallenge => {
  const kind: HumanChallengeKind =
    crypto.randomInt(0, 2) === 0 ? 'math' : 'nature';
  const nonce = crypto.randomBytes(12).toString('hex');
  const exp = Date.now() + CHALLENGE_TTL_MS;

  let prompt = '';
  let expectedAnswer = '';
  let options: NatureChallengeOption[] | undefined;

  if (kind === 'math') {
    const useAddition = crypto.randomInt(0, 2) === 0;
    if (useAddition) {
      const a = crypto.randomInt(3, 15);
      const b = crypto.randomInt(2, 12);
      prompt = `What is ${a} + ${b}?`;
      expectedAnswer = String(a + b);
    } else {
      const a = crypto.randomInt(10, 21);
      const b = crypto.randomInt(2, 9);
      prompt = `What is ${a} − ${b}?`;
      expectedAnswer = String(a - b);
    }
  } else {
    // Shuffle nature pool and pick 4 distinct options
    const shuffled = [...NATURE_ICON_POOL].sort(
      () => crypto.randomInt(-1, 2)
    );
    options = shuffled.slice(0, 4);
    const target = options[crypto.randomInt(0, options.length)];
    prompt = `Select the ${target.label} icon`;
    expectedAnswer = target.id;
  }

  const payload: SignedChallengePayload = {
    nonce,
    kind,
    answerHash: hashSecretToken(expectedAnswer.trim().toLowerCase()),
    exp,
  };

  const payloadB64 = Buffer.from(JSON.stringify(payload), 'utf8').toString(
    'base64url'
  );
  const sig = signChallengePayload(payloadB64);

  return {
    challengeToken: `${payloadB64}.${sig}`,
    kind,
    prompt,
    ...(options ? { options } : {}),
    expiresInSeconds: Math.round(CHALLENGE_TTL_MS / 1000),
  };
};

export const verifyHumanChallenge = (input: {
  challengeToken?: unknown;
  challengeAnswer?: unknown;
  honeypot?: unknown;
}): void => {
  // 1. Hidden honeypot trap — bots that auto-fill hidden fields are rejected immediately
  if (typeof input.honeypot === 'string' && input.honeypot.trim().length > 0) {
    throw new AppError(
      'Human verification failed. Please refresh and try again.',
      400
    );
  }

  if (
    typeof input.challengeToken !== 'string' ||
    !input.challengeToken.includes('.') ||
    (typeof input.challengeAnswer !== 'string' &&
      typeof input.challengeAnswer !== 'number')
  ) {
    throw new AppError(
      'Please complete the human verification challenge before continuing.',
      400
    );
  }

  const normalizedAnswer = String(input.challengeAnswer).trim().toLowerCase();
  if (!normalizedAnswer) {
    throw new AppError(
      'Please complete the human verification challenge before continuing.',
      400
    );
  }

  const [payloadB64, receivedSig] = input.challengeToken.split('.');
  if (!payloadB64 || !receivedSig) {
    throw new AppError(
      'Invalid verification challenge. Please refresh the challenge and try again.',
      400
    );
  }

  const expectedSig = signChallengePayload(payloadB64);
  if (!timingSafeStringEqual(receivedSig, expectedSig)) {
    throw new AppError(
      'Verification challenge signature is invalid. Please refresh and try again.',
      400
    );
  }

  let payload: SignedChallengePayload;
  try {
    payload = JSON.parse(
      Buffer.from(payloadB64, 'base64url').toString('utf8')
    ) as SignedChallengePayload;
  } catch {
    throw new AppError(
      'Invalid verification challenge. Please refresh and try again.',
      400
    );
  }

  const now = Date.now();
  pruneExpiredNonces(now);

  if (!payload.exp || payload.exp < now) {
    throw new AppError(
      'Verification challenge expired. Please complete the refreshed challenge.',
      400
    );
  }

  if (!payload.nonce || usedChallengeNonces.has(payload.nonce)) {
    throw new AppError(
      'Verification challenge was already used. Please complete a new challenge.',
      400
    );
  }

  const providedHash = hashSecretToken(normalizedAnswer);
  if (!timingSafeStringEqual(providedHash, payload.answerHash)) {
    throw new AppError(
      'Incorrect human verification answer. Please try again.',
      400
    );
  }

  // Mark nonce as spent so the same challenge cannot be replayed
  usedChallengeNonces.set(payload.nonce, payload.exp);
};
