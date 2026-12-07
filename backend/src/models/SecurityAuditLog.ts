import mongoose, { Document, Model, Schema } from 'mongoose';

export const SECURITY_EVENT_TYPES = [
  'LOGIN_SUCCESS',
  'LOGIN_FAILED',
  'ACCOUNT_LOCKED',
  'PASSWORD_RESET',
  'PASSWORD_CHANGED',
  'FIRST_LOGIN_PASSWORD_SET',
  'LOGOUT',
  'USER_CREATED',
  'USER_ROLE_UPDATED',
  'USER_DELETED',
] as const;

export type SecurityEventType = (typeof SECURITY_EVENT_TYPES)[number];

export interface ISecurityAuditLog {
  eventType: SecurityEventType;
  adminId?: mongoose.Types.ObjectId | null;
  username: string;
  ipAddress: string;
  userAgent: string;
  details?: string;
  createdAt?: Date;
}

export interface ISecurityAuditLogDocument extends ISecurityAuditLog, Document {}

const securityAuditLogSchema = new Schema<ISecurityAuditLogDocument>(
  {
    eventType: {
      type: String,
      enum: {
        values: SECURITY_EVENT_TYPES,
        message: 'Invalid security event type',
      },
      required: true,
      index: true,
    },
    adminId: {
      type: Schema.Types.ObjectId,
      ref: 'Admin',
      default: null,
    },
    username: {
      type: String,
      trim: true,
      lowercase: true,
      default: 'unknown',
      maxlength: 120,
    },
    ipAddress: {
      type: String,
      trim: true,
      default: 'unknown',
      maxlength: 100,
    },
    userAgent: {
      type: String,
      trim: true,
      default: 'unknown',
      maxlength: 400,
    },
    details: {
      type: String,
      trim: true,
      default: '',
      maxlength: 300,
    },
  },
  {
    timestamps: { createdAt: true, updatedAt: false },
    versionKey: false,
  }
);

securityAuditLogSchema.index({ createdAt: -1 });

export const SecurityAuditLog: Model<ISecurityAuditLogDocument> =
  mongoose.models.SecurityAuditLog ||
  mongoose.model<ISecurityAuditLogDocument>(
    'SecurityAuditLog',
    securityAuditLogSchema
  );
