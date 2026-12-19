import bcrypt from 'bcryptjs';
import crypto from 'crypto';
import { CookieOptions, Request, Response } from 'express';
import jwt, { JwtPayload, SignOptions } from 'jsonwebtoken';
import { env } from '../config/env';
import {
  Admin,
  AdminRole,
  IAdminDocument,
  SecurityAuditLog,
  SecurityEventType,
} from '../models';
import {
  ACCESS_COOKIE_NAME,
  REFRESH_COOKIE_NAME,
} from '../middleware/auth';
import { sendPasswordResetOtpEmail } from '../services/emailService';
import { AppError } from '../utils/AppError';
import { asyncHandler } from '../utils/asyncHandler';
import {
  generateHumanChallenge,
  getRequestMeta,
  hashSecretToken,
  recordSecurityEvent,
  timingSafeStringEqual,
  validateStrongPassword,
  verifyHumanChallenge,
} from '../utils/securityUtils';

const ACCESS_TOKEN_MAX_AGE_MS = 24 * 60 * 60 * 1000; // 24 hours
const REFRESH_TOKEN_MAX_AGE_MS = 7 * 24 * 60 * 60 * 1000; // 7 days
const SETUP_TOKEN_MAX_AGE_MS = 10 * 60 * 1000; // 10 minutes
const SETUP_COOKIE_NAME = 'jl_setup_token';
const MAX_FAILED_LOGIN_ATTEMPTS = 5;
const ACCOUNT_LOCKOUT_MS = 15 * 60 * 1000; // 15 minutes
const OTP_TTL_MS = 10 * 60 * 1000; // 10 minutes
const MAX_OTP_ATTEMPTS = 5;
const MAX_ACTIVE_REFRESH_TOKENS = 5;

interface RefreshTokenPayload extends JwtPayload {
  id: string;
  username: string;
  jti: string;
  type: 'refresh';
}

interface FirstLoginSetupPayload extends JwtPayload {
  id: string;
  username: string;
  type: 'first_login_setup';
}

const getBaseCookieOptions = (): CookieOptions => {
  const isProduction = process.env.NODE_ENV === 'production';
  return {
    httpOnly: true,
    secure: isProduction,
    sameSite: isProduction ? 'none' : 'lax',
    path: '/',
  };
};

const setAuthCookies = (
  res: Response,
  accessToken: string,
  refreshToken: string
): void => {
  const base = getBaseCookieOptions();
  res.cookie(ACCESS_COOKIE_NAME, accessToken, {
    ...base,
    maxAge: ACCESS_TOKEN_MAX_AGE_MS,
  });
  res.cookie(REFRESH_COOKIE_NAME, refreshToken, {
    ...base,
    maxAge: REFRESH_TOKEN_MAX_AGE_MS,
  });
  res.clearCookie(SETUP_COOKIE_NAME, base);
};

const setSetupCookie = (res: Response, setupToken: string): void => {
  const base = getBaseCookieOptions();
  res.clearCookie(ACCESS_COOKIE_NAME, base);
  res.clearCookie(REFRESH_COOKIE_NAME, base);
  res.cookie(SETUP_COOKIE_NAME, setupToken, {
    ...base,
    maxAge: SETUP_TOKEN_MAX_AGE_MS,
  });
};

const clearAuthCookies = (res: Response): void => {
  const base = getBaseCookieOptions();
  res.clearCookie(ACCESS_COOKIE_NAME, base);
  res.clearCookie(REFRESH_COOKIE_NAME, base);
  res.clearCookie(SETUP_COOKIE_NAME, base);
};

const signFirstLoginSetupToken = (id: string, username: string): string => {
  return jwt.sign(
    { id, username, type: 'first_login_setup' },
    env.jwtSecret,
    { expiresIn: '10m' }
  );
};

const signAccessToken = (
  id: string,
  username: string,
  role: AdminRole
): string => {
  const options: SignOptions = {
    expiresIn: env.jwtAccessExpiresIn as SignOptions['expiresIn'],
  };
  return jwt.sign({ id, username, role, type: 'access' }, env.jwtSecret, options);
};

const signRefreshToken = (
  id: string,
  username: string,
  role: AdminRole
): string => {
  const jti = crypto.randomBytes(16).toString('hex');
  const options: SignOptions = {
    expiresIn: env.jwtRefreshExpiresIn as SignOptions['expiresIn'],
  };
  return jwt.sign(
    { id, username, role, jti, type: 'refresh' },
    env.jwtRefreshSecret,
    options
  );
};

const serializeSessionAdmin = (admin: IAdminDocument) => ({
  id: String(admin._id),
  username: admin.username,
  fullName: admin.fullName || admin.username,
  email: admin.email || env.adminDefaultEmail,
  role: (admin.role as AdminRole) || 'super_admin',
  status: admin.status || 'active',
  mustChangePassword: Boolean(admin.mustChangePassword),
  isPrimarySuperAdmin:
    Boolean(admin.isPrimarySuperAdmin) || admin.username === 'admin',
});

const pruneAndStoreRefreshToken = (
  admin: IAdminDocument,
  rawRefreshToken: string,
  req: Request,
  tokenHashToRemove?: string
): void => {
  const now = Date.now();
  const { ipAddress, userAgent } = getRequestMeta(req);
  const nextHash = hashSecretToken(rawRefreshToken);

  const existing = (admin.refreshTokenHashes || []).filter((entry) => {
    if (!entry.expiresAt || entry.expiresAt.getTime() <= now) {
      return false;
    }
    if (tokenHashToRemove && entry.tokenHash === tokenHashToRemove) {
      return false;
    }
    return true;
  });

  existing.push({
    tokenHash: nextHash,
    expiresAt: new Date(now + REFRESH_TOKEN_MAX_AGE_MS),
    createdAt: new Date(now),
    ipAddress,
    userAgent,
  });

  // Cap stored refresh sessions to most recent 5
  admin.refreshTokenHashes = existing.slice(-MAX_ACTIVE_REFRESH_TOKENS);
};

const findAdminByIdentifier = async (
  identifier: string,
  selectFields: string
): Promise<IAdminDocument | null> => {
  const normalized = identifier.trim().toLowerCase();
  if (!normalized) return null;
  return Admin.findOne({
    $or: [{ username: normalized }, { email: normalized }],
  }).select(selectFields);
};

// ---------- GET /api/auth/challenge ----------
export const getHumanChallenge = asyncHandler(
  async (_req: Request, res: Response) => {
    const challenge = generateHumanChallenge();
    res.status(200).json({
      success: true,
      data: challenge,
    });
  }
);

// ---------- POST /api/auth/login ----------
export const login = asyncHandler(async (req: Request, res: Response) => {
  const { username, password, challengeToken, challengeAnswer, honeypot } =
    req.body as {
      username?: string;
      password?: string;
      challengeToken?: string;
      challengeAnswer?: string | number;
      honeypot?: string;
    };

  // 1. Validate offline human verification challenge & honeypot first
  verifyHumanChallenge({ challengeToken, challengeAnswer, honeypot });

  if (!username || !password) {
    throw new AppError('Username and password are required.', 400);
  }

  const normalizedIdentifier = username.trim().toLowerCase();
  const admin = await findAdminByIdentifier(
    normalizedIdentifier,
    '+passwordHash +refreshTokenHashes'
  );

  if (!admin) {
    await recordSecurityEvent({
      eventType: 'LOGIN_FAILED',
      username: normalizedIdentifier,
      req,
      details: 'Unknown admin username or email',
    });
    throw new AppError('Invalid username or password.', 401);
  }

  if (admin.status === 'suspended') {
    await recordSecurityEvent({
      eventType: 'LOGIN_FAILED',
      adminId: admin._id as IAdminDocument['_id'],
      username: admin.username,
      req,
      details: 'Blocked login attempt for suspended account',
    });
    throw new AppError(
      'Your admin account has been suspended. Please contact a Super Admin.',
      403
    );
  }

  // 2. Check brute-force account lockout
  const now = Date.now();
  if (admin.lockUntil && admin.lockUntil.getTime() > now) {
    const remainingMs = admin.lockUntil.getTime() - now;
    const remainingSeconds = Math.ceil(remainingMs / 1000);
    const remainingMinutes = Math.max(1, Math.ceil(remainingMs / 60000));

    await recordSecurityEvent({
      eventType: 'LOGIN_FAILED',
      adminId: admin._id as IAdminDocument['_id'],
      username: admin.username,
      req,
      details: `Blocked login attempt while account locked (${remainingMinutes} min remaining)`,
    });

    throw new AppError(
      `Too many failed attempts. Account locked for ${remainingMinutes} ${
        remainingMinutes === 1 ? 'minute' : 'minutes'
      }.`,
      423,
      {
        lockedUntil: admin.lockUntil.toISOString(),
        remainingSeconds,
      }
    );
  }

  // Clear expired lockout window cleanly
  if (admin.lockUntil && admin.lockUntil.getTime() <= now) {
    admin.lockUntil = null;
    admin.failedLoginAttempts = 0;
  }

  // 3. Verify password
  const isMatch = await bcrypt.compare(password, admin.passwordHash);
  if (!isMatch) {
    admin.failedLoginAttempts = (admin.failedLoginAttempts || 0) + 1;

    if (admin.failedLoginAttempts >= MAX_FAILED_LOGIN_ATTEMPTS) {
      const lockUntil = new Date(now + ACCOUNT_LOCKOUT_MS);
      admin.lockUntil = lockUntil;
      await admin.save();

      await recordSecurityEvent({
        eventType: 'ACCOUNT_LOCKED',
        adminId: admin._id as IAdminDocument['_id'],
        username: admin.username,
        req,
        details: `Account locked for 15 minutes after ${MAX_FAILED_LOGIN_ATTEMPTS} consecutive failed login attempts`,
      });

      throw new AppError(
        'Too many failed attempts. Account locked for 15 minutes.',
        423,
        {
          lockedUntil: lockUntil.toISOString(),
          remainingSeconds: Math.round(ACCOUNT_LOCKOUT_MS / 1000),
        }
      );
    }

    await admin.save();
    const attemptsLeft = MAX_FAILED_LOGIN_ATTEMPTS - admin.failedLoginAttempts;

    await recordSecurityEvent({
      eventType: 'LOGIN_FAILED',
      adminId: admin._id as IAdminDocument['_id'],
      username: admin.username,
      req,
      details: `Invalid password (${admin.failedLoginAttempts}/${MAX_FAILED_LOGIN_ATTEMPTS} failed attempts)`,
    });

    throw new AppError(
      `Invalid username or password. ${attemptsLeft} ${
        attemptsLeft === 1 ? 'attempt' : 'attempts'
      } remaining before 15-minute lockout.`,
      401
    );
  }

  // 4. First-time login with temporary password -> require personal password setup BEFORE granting session
  if (admin.mustChangePassword) {
    admin.failedLoginAttempts = 0;
    admin.lockUntil = null;
    await admin.save();

    const setupToken = signFirstLoginSetupToken(
      String(admin._id),
      admin.username
    );
    setSetupCookie(res, setupToken);

    res.status(200).json({
      success: true,
      data: {
        requiresPasswordChange: true,
        username: admin.username,
        fullName: admin.fullName || admin.username,
      },
    });
    return;
  }

  // 5. Successful login — reset lockout counters & issue rotated HttpOnly cookies
  admin.failedLoginAttempts = 0;
  admin.lockUntil = null;
  admin.lastLoginAt = new Date();
  if (!admin.email) {
    admin.email = env.adminDefaultEmail;
  }
  if (!admin.role) {
    admin.role = 'super_admin';
  }
  if (!admin.fullName) {
    admin.fullName =
      admin.username === 'admin' ? 'Primary Super Admin' : admin.username;
  }

  const adminId = String(admin._id);
  const accessToken = signAccessToken(adminId, admin.username, admin.role);
  const refreshToken = signRefreshToken(adminId, admin.username, admin.role);

  pruneAndStoreRefreshToken(admin, refreshToken, req);
  await admin.save();

  setAuthCookies(res, accessToken, refreshToken);

  await recordSecurityEvent({
    eventType: 'LOGIN_SUCCESS',
    adminId: admin._id as IAdminDocument['_id'],
    username: admin.username,
    req,
    details: `Authenticated (${admin.role}) via HttpOnly cookie session`,
  });

  res.status(200).json({
    success: true,
    data: {
      admin: serializeSessionAdmin(admin),
    },
  });
});

// ---------- POST /api/auth/refresh ----------
export const refreshSession = asyncHandler(
  async (req: Request, res: Response) => {
    const rawRefreshToken =
      typeof req.cookies?.[REFRESH_COOKIE_NAME] === 'string'
        ? req.cookies[REFRESH_COOKIE_NAME].trim()
        : '';

    if (!rawRefreshToken) {
      clearAuthCookies(res);
      throw new AppError('Refresh token missing. Please sign in again.', 401);
    }

    let decoded: RefreshTokenPayload;
    try {
      decoded = jwt.verify(
        rawRefreshToken,
        env.jwtRefreshSecret
      ) as RefreshTokenPayload;
    } catch {
      clearAuthCookies(res);
      throw new AppError(
        'Refresh token expired or invalid. Please sign in again.',
        401
      );
    }

    if (
      !decoded ||
      typeof decoded.id !== 'string' ||
      decoded.type !== 'refresh'
    ) {
      clearAuthCookies(res);
      throw new AppError('Invalid refresh token payload.', 401);
    }

    const admin = await Admin.findById(decoded.id).select(
      '+refreshTokenHashes'
    );
    if (!admin) {
      clearAuthCookies(res);
      throw new AppError('Admin account no longer exists.', 401);
    }

    if (admin.status === 'suspended') {
      clearAuthCookies(res);
      throw new AppError(
        'Your admin account has been suspended. Please contact a Super Admin.',
        403
      );
    }

    const incomingHash = hashSecretToken(rawRefreshToken);
    const now = Date.now();
    const matchedToken = (admin.refreshTokenHashes || []).find(
      (entry) =>
        entry.tokenHash === incomingHash &&
        entry.expiresAt &&
        entry.expiresAt.getTime() > now
    );

    if (!matchedToken) {
      clearAuthCookies(res);
      throw new AppError(
        'Session has been revoked or rotated. Please sign in again.',
        401
      );
    }

    // Rotate refresh token + mint fresh 24h access token
    const adminId = String(admin._id);
    const role: AdminRole = (admin.role as AdminRole) || 'super_admin';
    const nextAccessToken = signAccessToken(adminId, admin.username, role);
    const nextRefreshToken = signRefreshToken(adminId, admin.username, role);

    pruneAndStoreRefreshToken(admin, nextRefreshToken, req, incomingHash);
    await admin.save();

    setAuthCookies(res, nextAccessToken, nextRefreshToken);

    res.status(200).json({
      success: true,
      data: {
        admin: serializeSessionAdmin(admin),
      },
    });
  }
);

// ---------- POST /api/auth/logout ----------
export const logout = asyncHandler(async (req: Request, res: Response) => {
  const rawRefreshToken =
    typeof req.cookies?.[REFRESH_COOKIE_NAME] === 'string'
      ? req.cookies[REFRESH_COOKIE_NAME].trim()
      : '';
  const rawAccessToken =
    typeof req.cookies?.[ACCESS_COOKIE_NAME] === 'string'
      ? req.cookies[ACCESS_COOKIE_NAME].trim()
      : '';

  let loggedOutAdminId: string | null = null;
  let loggedOutUsername = 'admin';

  if (rawRefreshToken) {
    try {
      const decoded = jwt.verify(
        rawRefreshToken,
        env.jwtRefreshSecret
      ) as RefreshTokenPayload;
      if (decoded?.id) {
        loggedOutAdminId = decoded.id;
        loggedOutUsername = decoded.username || loggedOutUsername;
        const incomingHash = hashSecretToken(rawRefreshToken);
        await Admin.updateOne(
          { _id: decoded.id },
          { $pull: { refreshTokenHashes: { tokenHash: incomingHash } } }
        );
      }
    } catch {
      // Refresh token may already be expired; still clear cookies cleanly
    }
  } else if (rawAccessToken) {
    try {
      const decoded = jwt.verify(rawAccessToken, env.jwtSecret) as JwtPayload;
      if (typeof decoded?.id === 'string') {
        loggedOutAdminId = decoded.id;
        loggedOutUsername =
          typeof decoded.username === 'string'
            ? decoded.username
            : loggedOutUsername;
      }
    } catch {
      // Ignore expired access token on logout
    }
  }

  clearAuthCookies(res);

  await recordSecurityEvent({
    eventType: 'LOGOUT',
    adminId: loggedOutAdminId,
    username: loggedOutUsername,
    req,
    details: 'Signed out and revoked refresh cookie',
  });

  res.status(200).json({
    success: true,
    message: 'Signed out successfully.',
  });
});

// ---------- GET /api/auth/me ----------
export const getCurrentAdmin = asyncHandler(
  async (req: Request, res: Response) => {
    if (!req.admin) {
      throw new AppError('Not authenticated.', 401);
    }

    res.status(200).json({
      success: true,
      data: {
        admin: req.admin,
      },
    });
  }
);

// ---------- PUT /api/auth/change-password ----------
export const changePassword = asyncHandler(
  async (req: Request, res: Response) => {
    if (!req.admin) {
      throw new AppError('Not authenticated.', 401);
    }

    const { currentPassword, newPassword } = req.body as {
      currentPassword?: string;
      newPassword?: string;
    };

    if (!currentPassword || !newPassword) {
      throw new AppError(
        'Both currentPassword and newPassword are required.',
        400
      );
    }

    const strength = validateStrongPassword(newPassword);
    if (!strength.valid) {
      throw new AppError(strength.error || 'Password is too weak.', 400);
    }

    if (currentPassword === newPassword) {
      throw new AppError(
        'New password must be different from the current password.',
        400
      );
    }

    const admin = await Admin.findById(req.admin.id).select(
      '+passwordHash +refreshTokenHashes'
    );
    if (!admin) {
      throw new AppError('Admin account not found.', 404);
    }

    const isCurrentValid = await bcrypt.compare(
      currentPassword,
      admin.passwordHash
    );
    if (!isCurrentValid) {
      throw new AppError('Current password is incorrect.', 401);
    }

    admin.passwordHash = await bcrypt.hash(newPassword, 12);
    admin.mustChangePassword = false;
    // Immediately revoke all active refresh tokens and invalidate cookies so old sessions cannot be reused
    admin.refreshTokenHashes = [];
    await admin.save();

    clearAuthCookies(res);

    await recordSecurityEvent({
      eventType: 'PASSWORD_CHANGED',
      adminId: admin._id as IAdminDocument['_id'],
      username: admin.username,
      req,
      details: 'Password updated; all active sessions and cookies invalidated',
    });

    res.status(200).json({
      success: true,
      message:
        'Password updated successfully. Please sign in with your new password.',
    });
  }
);

// ---------- POST /api/auth/forgot-password ----------
export const forgotPassword = asyncHandler(
  async (req: Request, res: Response) => {
    const { identifier, challengeToken, challengeAnswer, honeypot } =
      req.body as {
        identifier?: string;
        challengeToken?: string;
        challengeAnswer?: string | number;
        honeypot?: string;
      };

    // 1. Validate offline human verification challenge & honeypot
    verifyHumanChallenge({ challengeToken, challengeAnswer, honeypot });

    if (!identifier || !identifier.trim()) {
      throw new AppError(
        'Please enter your admin username or email address.',
        400
      );
    }

    const admin = await findAdminByIdentifier(
      identifier,
      '+resetOtpHash +resetOtpExpiresAt +resetOtpAttempts'
    );

    let deliveredVia: 'resend' | 'smtp' | 'console' | 'none' = 'none';

    if (admin) {
      const otpCode = String(crypto.randomInt(100000, 1000000));
      admin.resetOtpHash = hashSecretToken(otpCode);
      admin.resetOtpExpiresAt = new Date(Date.now() + OTP_TTL_MS);
      admin.resetOtpAttempts = 0;
      await admin.save();

      const emailResult = await sendPasswordResetOtpEmail({
        toEmail: admin.email || env.adminDefaultEmail,
        username: admin.username,
        otpCode,
        expiresInMinutes: Math.round(OTP_TTL_MS / 60000),
      });
      deliveredVia = emailResult.deliveredVia;
    }

    res.status(200).json({
      success: true,
      message:
        'If an admin account matches that username or email, a 6-digit verification code has been issued (valid for 10 minutes).',
      data: {
        expiresInMinutes: Math.round(OTP_TTL_MS / 60000),
        ...(!env.isProd && deliveredVia === 'console'
          ? {
              devNotice:
                'SMTP is not configured locally — check your backend server terminal for the 6-digit OTP code.',
            }
          : {}),
      },
    });
  }
);

// ---------- POST /api/auth/reset-password ----------
export const resetPassword = asyncHandler(
  async (req: Request, res: Response) => {
    const { identifier, otp, newPassword } = req.body as {
      identifier?: string;
      otp?: string;
      newPassword?: string;
    };

    if (!identifier || !identifier.trim()) {
      throw new AppError('Admin username or email is required.', 400);
    }

    const cleanOtp = typeof otp === 'string' ? otp.trim() : '';
    if (!/^\d{6}$/.test(cleanOtp)) {
      throw new AppError(
        'Please enter a valid 6-digit verification code.',
        400
      );
    }

    const strength = validateStrongPassword(newPassword || '');
    if (!strength.valid) {
      throw new AppError(strength.error || 'Password is too weak.', 400);
    }

    const admin = await findAdminByIdentifier(
      identifier,
      '+passwordHash +resetOtpHash +resetOtpExpiresAt +resetOtpAttempts +refreshTokenHashes'
    );

    if (
      !admin ||
      !admin.resetOtpHash ||
      !admin.resetOtpExpiresAt ||
      admin.resetOtpExpiresAt.getTime() < Date.now()
    ) {
      throw new AppError(
        'Verification code is invalid or has expired. Please request a new code.',
        400
      );
    }

    if ((admin.resetOtpAttempts || 0) >= MAX_OTP_ATTEMPTS) {
      admin.resetOtpHash = null;
      admin.resetOtpExpiresAt = null;
      admin.resetOtpAttempts = 0;
      await admin.save();
      throw new AppError(
        'Too many incorrect OTP attempts. Please request a new verification code.',
        429
      );
    }

    const providedHash = hashSecretToken(cleanOtp);
    if (!timingSafeStringEqual(providedHash, admin.resetOtpHash)) {
      admin.resetOtpAttempts = (admin.resetOtpAttempts || 0) + 1;
      await admin.save();
      throw new AppError(
        'Incorrect 6-digit verification code. Please check and try again.',
        400
      );
    }

    // Reset password, clear OTP, unlock account, clear first-login flag, and revoke all existing refresh tokens
    admin.passwordHash = await bcrypt.hash(newPassword as string, 12);
    admin.mustChangePassword = false;
    admin.resetOtpHash = null;
    admin.resetOtpExpiresAt = null;
    admin.resetOtpAttempts = 0;
    admin.failedLoginAttempts = 0;
    admin.lockUntil = null;
    admin.refreshTokenHashes = [];
    await admin.save();

    clearAuthCookies(res);

    await recordSecurityEvent({
      eventType: 'PASSWORD_RESET',
      adminId: admin._id as IAdminDocument['_id'],
      username: admin.username,
      req,
      details: 'Password reset via 6-digit OTP; all refresh tokens revoked',
    });

    res.status(200).json({
      success: true,
      message:
        'Password reset successfully. You can now sign in with your new password.',
    });
  }
);

// ---------- POST /api/auth/first-login-password ----------
export const completeFirstLoginPassword = asyncHandler(
  async (req: Request, res: Response) => {
    const rawSetupToken =
      typeof req.cookies?.[SETUP_COOKIE_NAME] === 'string'
        ? req.cookies[SETUP_COOKIE_NAME].trim()
        : '';

    if (!rawSetupToken) {
      clearAuthCookies(res);
      throw new AppError(
        'Your first-login setup session has expired. Please sign in again with your temporary password.',
        401
      );
    }

    let decoded: FirstLoginSetupPayload;
    try {
      decoded = jwt.verify(
        rawSetupToken,
        env.jwtSecret
      ) as FirstLoginSetupPayload;
    } catch {
      clearAuthCookies(res);
      throw new AppError(
        'Your first-login setup session has expired. Please sign in again with your temporary password.',
        401
      );
    }

    if (
      !decoded ||
      typeof decoded.id !== 'string' ||
      decoded.type !== 'first_login_setup'
    ) {
      clearAuthCookies(res);
      throw new AppError('Invalid setup session token.', 401);
    }

    const { newPassword } = req.body as { newPassword?: string };
    const strength = validateStrongPassword(newPassword || '');
    if (!strength.valid) {
      throw new AppError(strength.error || 'Password is too weak.', 400);
    }

    const admin = await Admin.findById(decoded.id).select(
      '+passwordHash +refreshTokenHashes'
    );
    if (!admin) {
      clearAuthCookies(res);
      throw new AppError('Admin account not found.', 404);
    }

    if (admin.status === 'suspended') {
      clearAuthCookies(res);
      throw new AppError(
        'Your admin account has been suspended. Please contact a Super Admin.',
        403
      );
    }

    if (!admin.mustChangePassword) {
      clearAuthCookies(res);
      throw new AppError(
        'Password has already been configured. Please sign in normally.',
        400
      );
    }

    const isSameAsTemp = await bcrypt.compare(
      newPassword as string,
      admin.passwordHash
    );
    if (isSameAsTemp) {
      throw new AppError(
        'Your new password must be different from the temporary password.',
        400
      );
    }

    admin.passwordHash = await bcrypt.hash(newPassword as string, 12);
    admin.mustChangePassword = false;
    admin.failedLoginAttempts = 0;
    admin.lockUntil = null;
    admin.refreshTokenHashes = [];
    await admin.save();

    clearAuthCookies(res);

    await recordSecurityEvent({
      eventType: 'FIRST_LOGIN_PASSWORD_SET',
      adminId: admin._id as IAdminDocument['_id'],
      username: admin.username,
      req,
      details:
        'Set personal strong password on first sign-in; temporary credentials invalidated',
    });

    res.status(200).json({
      success: true,
      message:
        'Your new password is set. Please sign in with your new password to continue.',
    });
  }
);

// ---------- GET /api/auth/audit-logs ----------
const AUDIT_CATEGORY_MAP: Record<string, SecurityEventType[]> = {
  logins: ['LOGIN_SUCCESS', 'LOGOUT'],
  failed: ['LOGIN_FAILED', 'ACCOUNT_LOCKED'],
  changes: [
    'PASSWORD_CHANGED',
    'PASSWORD_RESET',
    'FIRST_LOGIN_PASSWORD_SET',
    'USER_CREATED',
    'USER_ROLE_UPDATED',
    'USER_DELETED',
  ],
};

export const getSecurityAuditLogs = asyncHandler(
  async (req: Request, res: Response) => {
    const rawLimit = Number(req.query.limit);
    const limit =
      Number.isInteger(rawLimit) && rawLimit > 0
        ? Math.min(rawLimit, 100)
        : 25;

    const category =
      typeof req.query.category === 'string'
        ? req.query.category.trim().toLowerCase()
        : 'all';

    const filter: Record<string, unknown> = {};
    if (category && category !== 'all' && AUDIT_CATEGORY_MAP[category]) {
      filter.eventType = { $in: AUDIT_CATEGORY_MAP[category] };
    }

    const logs = await SecurityAuditLog.find(filter)
      .sort({ createdAt: -1 })
      .limit(limit)
      .lean();

    res.status(200).json({
      success: true,
      count: logs.length,
      data: logs,
    });
  }
);
