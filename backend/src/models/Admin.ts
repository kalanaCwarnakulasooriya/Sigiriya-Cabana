import mongoose, { Document, Model, Schema } from 'mongoose';

export interface IAdmin {
  username: string;
  passwordHash: string;
  createdAt?: Date;
  updatedAt?: Date;
}

export interface IAdminDocument extends IAdmin, Document {}

const adminSchema = new Schema<IAdminDocument>(
  {
    username: {
      type: String,
      required: [true, 'Username is required'],
      unique: true,
      trim: true,
      lowercase: true,
      minlength: [3, 'Username must be at least 3 characters'],
      maxlength: [50, 'Username cannot exceed 50 characters'],
    },
    passwordHash: {
      type: String,
      required: [true, 'Password hash is required'],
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
