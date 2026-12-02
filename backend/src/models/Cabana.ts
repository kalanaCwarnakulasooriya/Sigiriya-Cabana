import mongoose, { Document, Model, Schema } from 'mongoose';

export const CABANA_STATUSES = [
  'Available',
  'Coming Soon',
  'Maintenance',
] as const;

export type CabanaStatus = (typeof CABANA_STATUSES)[number];

export interface ICabana {
  name: string;
  slug: string;
  tagline: string;
  description: string;
  priceUSD: number;
  priceLKR: number;
  maxGuests: number;
  amenities: string[];
  images: string[];
  status: CabanaStatus;
  createdAt?: Date;
  updatedAt?: Date;
}

export interface ICabanaDocument extends ICabana, Document {}

const cabanaSchema = new Schema<ICabanaDocument>(
  {
    name: {
      type: String,
      required: [true, 'Cabana name is required'],
      trim: true,
      maxlength: [120, 'Cabana name cannot exceed 120 characters'],
    },
    slug: {
      type: String,
      required: [true, 'Cabana slug is required'],
      unique: true,
      lowercase: true,
      trim: true,
      match: [
        /^[a-z0-9]+(?:-[a-z0-9]+)*$/,
        'Slug must be URL-friendly (lowercase letters, numbers, and hyphens)',
      ],
    },
    tagline: {
      type: String,
      required: [true, 'Cabana tagline is required'],
      trim: true,
      maxlength: [200, 'Tagline cannot exceed 200 characters'],
    },
    description: {
      type: String,
      required: [true, 'Cabana description is required'],
      trim: true,
    },
    priceUSD: {
      type: Number,
      required: [true, 'Price in USD is required'],
      min: [0, 'Price in USD cannot be negative'],
    },
    priceLKR: {
      type: Number,
      required: [true, 'Price in LKR is required'],
      min: [0, 'Price in LKR cannot be negative'],
    },
    maxGuests: {
      type: Number,
      required: [true, 'Maximum guests count is required'],
      min: [1, 'Maximum guests must be at least 1'],
      max: [20, 'Maximum guests cannot exceed 20'],
    },
    amenities: {
      type: [String],
      default: [],
    },
    images: {
      type: [String],
      default: [],
    },
    status: {
      type: String,
      enum: {
        values: CABANA_STATUSES,
        message: 'Status must be Available, Coming Soon, or Maintenance',
      },
      default: 'Available',
      index: true,
    },
  },
  {
    timestamps: true,
    versionKey: false,
  }
);

export const Cabana: Model<ICabanaDocument> =
  mongoose.models.Cabana ||
  mongoose.model<ICabanaDocument>('Cabana', cabanaSchema);
