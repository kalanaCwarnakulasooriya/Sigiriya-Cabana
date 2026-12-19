import bcrypt from 'bcryptjs';
import { Request, Response } from 'express';
import mongoose from 'mongoose';
import {
  ADMIN_ROLES,
  ADMIN_STATUSES,
  Admin,
  AdminRole,
  AdminStatus,
  IAdminDocument,
} from '../models';
import { sendAdminWelcomeEmail } from '../services/emailService';
import { AppError } from '../utils/AppError';
import { asyncHandler } from '../utils/asyncHandler';
import {
  recordSecurityEvent,
  validateStrongPassword,
} from '../utils/securityUtils';

const isValidRole = (value: unknown): value is AdminRole =>
  typeof value === 'string' &&
  (ADMIN_ROLES as readonly string[]).includes(value);

const isValidStatus = (value: unknown): value is AdminStatus =>
  typeof value === 'string' &&
  (ADMIN_STATUSES as readonly string[]).includes(value);

const serializeAdminUser = (doc: {
  _id: unknown;
  fullName?: string;
  username: string;
  email?: string;
  role?: AdminRole;
  status?: AdminStatus;
  mustChangePassword?: boolean;
  isPrimarySuperAdmin?: boolean;
  lastLoginAt?: Date | null;
  createdAt?: Date;
}) => ({
  id: String(doc._id),
  fullName: doc.fullName || doc.username,
  username: doc.username,
  email: doc.email || '',
  role: doc.role || 'super_admin',
  status: doc.status || 'active',
  mustChangePassword: Boolean(doc.mustChangePassword),
  isPrimarySuperAdmin:
    Boolean(doc.isPrimarySuperAdmin) || doc.username === 'admin',
  lastLoginAt: doc.lastLoginAt ? new Date(doc.lastLoginAt).toISOString() : null,
  createdAt: doc.createdAt ? new Date(doc.createdAt).toISOString() : undefined,
});

// ---------- GET /api/users ----------
export const listAdminUsers = asyncHandler(
  async (_req: Request, res: Response) => {
    const users = await Admin.find()
      .select(
        '_id fullName username email role status mustChangePassword isPrimarySuperAdmin lastLoginAt createdAt'
      )
      .sort({ isPrimarySuperAdmin: -1, createdAt: 1 })
      .lean();

    res.status(200).json({
      success: true,
      count: users.length,
      data: users.map(serializeAdminUser),
    });
  }
);

// ---------- POST /api/users ----------
export const createAdminUser = asyncHandler(
  async (req: Request, res: Response) => {
    const { fullName, username, email, role, temporaryPassword } = req.body as {
      fullName?: string;
      username?: string;
      email?: string;
      role?: string;
      temporaryPassword?: string;
    };

    const cleanFullName = typeof fullName === 'string' ? fullName.trim() : '';
    const cleanUsername =
      typeof username === 'string' ? username.trim().toLowerCase() : '';
    const cleanEmail =
      typeof email === 'string' ? email.trim().toLowerCase() : '';

    if (cleanFullName.length < 2) {
      throw new AppError('Full name must be at least 2 characters.', 400);
    }

    if (!/^[a-z0-9._-]{3,50}$/.test(cleanUsername)) {
      throw new AppError(
        'Username must be 3–50 characters using letters, numbers, dots, underscores, or hyphens.',
        400
      );
    }

    if (!cleanEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      throw new AppError('Please provide a valid email address.', 400);
    }

    if (!isValidRole(role)) {
      throw new AppError(
        `Invalid role. Allowed roles: ${ADMIN_ROLES.join(', ')}.`,
        400
      );
    }

    const strength = validateStrongPassword(temporaryPassword || '');
    if (!strength.valid) {
      throw new AppError(
        strength.error || 'Temporary password does not meet security rules.',
        400
      );
    }

    const existing = await Admin.findOne({ username: cleanUsername }).lean();
    if (existing) {
      throw new AppError(
        `Username "${cleanUsername}" is already registered.`,
        409
      );
    }

    const passwordHash = await bcrypt.hash(temporaryPassword as string, 12);
    const created = await Admin.create({
      fullName: cleanFullName,
      username: cleanUsername,
      email: cleanEmail,
      role,
      status: 'active',
      mustChangePassword: true,
      isPrimarySuperAdmin: false,
      passwordHash,
    });

    const emailDelivery = await sendAdminWelcomeEmail({
      toEmail: created.email,
      fullName: created.fullName,
      username: created.username,
      temporaryPassword: temporaryPassword as string,
      role: created.role,
    });

    await recordSecurityEvent({
      eventType: 'USER_CREATED',
      adminId: req.admin?.id ?? null,
      username: req.admin?.username || 'super_admin',
      req,
      details: `Created user "${created.username}" (${created.role}); welcome email delivered via ${emailDelivery.deliveredVia}`,
    });

    res.status(201).json({
      success: true,
      message:
        emailDelivery.deliveredVia !== 'console'
          ? `Created "${created.fullName}" and emailed login credentials to ${created.email}.`
          : `Created "${created.fullName}". Welcome email payload logged to server console (SMTP not configured).`,
      data: serializeAdminUser(created),
      emailDelivery: {
        deliveredVia: emailDelivery.deliveredVia,
        recipientEmail: created.email,
      },
    });
  }
);

// ---------- PATCH / PUT /api/users/:id ----------
export const updateAdminUser = asyncHandler(
  async (req: Request, res: Response) => {
    const { id } = req.params;
    if (!mongoose.Types.ObjectId.isValid(id)) {
      throw new AppError('Invalid user ID.', 400);
    }

    const { fullName, username, email, role, status } = req.body as {
      fullName?: string;
      username?: string;
      email?: string;
      role?: string;
      status?: string;
    };

    const target = await Admin.findById(id).select('+refreshTokenHashes');
    if (!target) {
      throw new AppError('Admin user not found.', 404);
    }

    const isPrimary =
      Boolean(target.isPrimarySuperAdmin) || target.username === 'admin';
    const isSelf = req.admin?.id === String(target._id);

    const changes: string[] = [];

    if (fullName !== undefined) {
      const cleanName = fullName.trim();
      if (cleanName.length < 2) {
        throw new AppError('Full name must be at least 2 characters.', 400);
      }
      target.fullName = cleanName;
    }

    if (username !== undefined) {
      if (typeof username !== 'string') {
        throw new AppError('Username must be a valid string.', 400);
      }
      const cleanUsername = username.trim().toLowerCase();
      if (cleanUsername !== target.username) {
        if (!/^[a-z0-9._]{3,30}$/.test(cleanUsername)) {
          throw new AppError(
            'Username must be 3–30 characters using lowercase letters, numbers, underscores, or dots.',
            400
          );
        }

        const existingUsername = await Admin.findOne({
          username: cleanUsername,
          _id: { $ne: target._id },
        }).lean();

        if (existingUsername) {
          throw new AppError(
            `Username "${cleanUsername}" is already taken.`,
            409
          );
        }

        if (isPrimary && !target.isPrimarySuperAdmin) {
          target.isPrimarySuperAdmin = true;
        }

        const previousUsername = target.username;
        changes.push(`username: ${previousUsername} -> ${cleanUsername}`);
        target.username = cleanUsername;
      }
    }

    if (email !== undefined) {
      const cleanEmail = email.trim().toLowerCase();
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
        throw new AppError('Please provide a valid email address.', 400);
      }
      target.email = cleanEmail;
    }

    if (role !== undefined) {
      if (!isValidRole(role)) {
        throw new AppError(
          `Invalid role. Allowed roles: ${ADMIN_ROLES.join(', ')}.`,
          400
        );
      }
      if (role !== target.role) {
        if (isPrimary && role !== 'super_admin') {
          throw new AppError(
            'The primary Super Admin role cannot be downgraded.',
            400
          );
        }
        if (isSelf && role !== 'super_admin') {
          throw new AppError(
            'You cannot downgrade your own Super Admin role.',
            400
          );
        }
        changes.push(`role: ${target.role} -> ${role}`);
        target.role = role;
      }
    }

    if (status !== undefined) {
      if (!isValidStatus(status)) {
        throw new AppError(
          `Invalid status. Allowed values: ${ADMIN_STATUSES.join(', ')}.`,
          400
        );
      }
      if (status !== target.status) {
        if (isPrimary && status === 'suspended') {
          throw new AppError(
            'The primary Super Admin account cannot be suspended.',
            400
          );
        }
        if (isSelf && status === 'suspended') {
          throw new AppError('You cannot suspend your own account.', 400);
        }
        changes.push(`status: ${target.status} -> ${status}`);
        target.status = status;
        if (status === 'suspended') {
          // Immediately revoke active sessions
          target.refreshTokenHashes = [];
        }
      }
    }

    await target.save();

    await recordSecurityEvent({
      eventType: 'USER_ROLE_UPDATED',
      adminId: req.admin?.id ?? null,
      username: req.admin?.username || 'super_admin',
      req,
      details:
        changes.length > 0
          ? `Updated "${target.username}" (${changes.join(', ')})`
          : `Updated profile details for "${target.username}"`,
    });

    res.status(200).json({
      success: true,
      message: `Updated "${target.fullName}" (${target.username}).`,
      data: serializeAdminUser(target),
    });
  }
);

// ---------- POST /api/users/:id/reset-password ----------
export const adminResetUserPassword = asyncHandler(
  async (req: Request, res: Response) => {
    const { id } = req.params;
    if (!mongoose.Types.ObjectId.isValid(id)) {
      throw new AppError('Invalid user ID.', 400);
    }

    const { temporaryPassword } = req.body as { temporaryPassword?: string };
    const strength = validateStrongPassword(temporaryPassword || '');
    if (!strength.valid) {
      throw new AppError(
        strength.error || 'Temporary password does not meet security rules.',
        400
      );
    }

    const target = await Admin.findById(id).select(
      '+passwordHash +refreshTokenHashes'
    );
    if (!target) {
      throw new AppError('Admin user not found.', 404);
    }

    target.passwordHash = await bcrypt.hash(temporaryPassword as string, 12);
    target.mustChangePassword = true;
    target.failedLoginAttempts = 0;
    target.lockUntil = null;
    target.refreshTokenHashes = [];
    await target.save();

    await recordSecurityEvent({
      eventType: 'PASSWORD_RESET',
      adminId: target._id as IAdminDocument['_id'],
      username: target.username,
      req,
      details: `Temporary password reset issued by ${
        req.admin?.username || 'super_admin'
      }; active sessions revoked`,
    });

    res.status(200).json({
      success: true,
      message: `Reset password for "${target.username}". They will be prompted to set a new password on next sign-in.`,
      data: serializeAdminUser(target),
    });
  }
);

// ---------- DELETE /api/users/:id ----------
export const deleteAdminUser = asyncHandler(
  async (req: Request, res: Response) => {
    const { id } = req.params;
    if (!mongoose.Types.ObjectId.isValid(id)) {
      throw new AppError('Invalid user ID.', 400);
    }

    const target = await Admin.findById(id);
    if (!target) {
      throw new AppError('Admin user not found.', 404);
    }

    const isPrimary =
      Boolean(target.isPrimarySuperAdmin) || target.username === 'admin';
    const isSelf = req.admin?.id === String(target._id);

    if (isSelf) {
      throw new AppError('You cannot delete your own active account.', 400);
    }

    if (isPrimary) {
      throw new AppError(
        'The primary Super Admin account is protected and cannot be deleted.',
        400
      );
    }

    if (target.role === 'super_admin') {
      const remainingSuperAdmins = await Admin.countDocuments({
        _id: { $ne: target._id },
        role: 'super_admin',
        status: 'active',
      });
      if (remainingSuperAdmins < 1) {
        throw new AppError(
          'At least one active Super Admin account must remain.',
          400
        );
      }
    }

    await target.deleteOne();

    await recordSecurityEvent({
      eventType: 'USER_DELETED',
      adminId: req.admin?.id ?? null,
      username: req.admin?.username || 'super_admin',
      req,
      details: `Deleted admin user "${target.username}" (${target.role})`,
    });

    res.status(200).json({
      success: true,
      message: `Deleted user "${target.username}".`,
    });
  }
);
