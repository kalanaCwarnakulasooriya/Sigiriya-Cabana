import mongoose, { Document, Model, Schema } from 'mongoose';

export const ADMIN_ROLES = [
  'super_admin',
  'reservation_manager',
  'content_editor',
] as const;

export type AdminRole = (typeof ADMIN_ROLES)[number];

export const ADMIN_STATUSES = ['active', 'suspended'] as const;

export type AdminStatus = (typeof ADMIN_STATUSES)[number];

export interface IRefreshTokenRecord {
  tokenHash: string;
  expiresAt: Date;
  createdAt: Date;
  ipAddress?: string;
  userAgent?: string;
}

export interface IAdmin {
  fullName: string;
  username: string;
  email: string;
  role: AdminRole;
  status: AdminStatus;
  mustChangePassword: boolean;
  isPrimarySuperAdmin: boolean;
  lastLoginAt: Date | null;
  passwordHash: string;
  failedLoginAttempts: number;
  lockUntil: Date | null;
  refreshTokenHashes: IRefreshTokenRecord[];
  resetOtpHash: string | null;
  resetOtpExpiresAt: Date | null;
  resetOtpAttempts: number;
  createdAt?: Date;
  updatedAt?: Date;
}

export interface IAdminDocument extends IAdmin, Document {}

const refreshTokenSchema = new Schema<IRefreshTokenRecord>(
  {
    tokenHash: {
      type: String,
      required: true,
    },
    expiresAt: {
      type: Date,
      required: true,
    },
    createdAt: {
      type: Date,
      default: Date.now,
    },
    ipAddress: {
      type: String,
      default: '',
    },
    userAgent: {
      type: String,
      default: '',
    },
  },
  { _id: false }
);

const adminSchema = new Schema<IAdminDocument>(
  {
    fullName: {
      type: String,
      trim: true,
      default: 'Property Administrator',
      maxlength: [100, 'Full name cannot exceed 100 characters'],
    },
    username: {
      type: String,
      required: [true, 'Username is required'],
      unique: true,
      trim: true,
      lowercase: true,
      minlength: [3, 'Username must be at least 3 characters'],
      maxlength: [50, 'Username cannot exceed 50 characters'],
    },
    email: {
      type: String,
      trim: true,
      lowercase: true,
      default: 'reservations@junglelifesigiriya.com',
      maxlength: [160, 'Email cannot exceed 160 characters'],
    },
    role: {
      type: String,
      enum: {
        values: ADMIN_ROLES,
        message: 'Invalid admin role',
      },
      default: 'super_admin',
      index: true,
    },
    status: {
      type: String,
      enum: {
        values: ADMIN_STATUSES,
        message: 'Invalid account status',
      },
      default: 'active',
      index: true,
    },
    mustChangePassword: {
      type: Boolean,
      default: false,
    },
    isPrimarySuperAdmin: {
      type: Boolean,
      default: false,
    },
    lastLoginAt: {
      type: Date,
      default: null,
    },
    passwordHash: {
      type: String,
      required: [true, 'Password hash is required'],
      select: false,
    },
    failedLoginAttempts: {
      type: Number,
      default: 0,
      min: 0,
    },
    lockUntil: {
      type: Date,
      default: null,
    },
    refreshTokenHashes: {
      type: [refreshTokenSchema],
      default: [],
      select: false,
    },
    resetOtpHash: {
      type: String,
      default: null,
      select: false,
    },
    resetOtpExpiresAt: {
      type: Date,
      default: null,
      select: false,
    },
    resetOtpAttempts: {
      type: Number,
      default: 0,
      select: false,
    },
  },
  {
    timestamps: true,
    versionKey: false,
  }
);

export const Admin: Model<IAdminDocument> =
  mongoose.models.Admin ||
  mongoose.model<IAdminDocument>('Admin', adminSchema);

export const AdminUser = Admin;
