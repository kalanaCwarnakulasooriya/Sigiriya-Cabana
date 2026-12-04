import mongoose, { Document, Model, Schema } from 'mongoose';

export const EXPERIENCE_ICONS = [
  'sparkles',
  'car',
  'utensils',
  'mountain',
  'bike',
  'coffee',
  'waves',
] as const;

export type ExperienceIconKey = (typeof EXPERIENCE_ICONS)[number];

export interface IExperience {
  name: string;
  description: string;
  priceUSD: number;
  priceLKR: number;
  icon: ExperienceIconKey;
  isBookableAddon: boolean;
  isActive: boolean;
  sortOrder: number;
  createdAt?: Date;
  updatedAt?: Date;
}

export interface IExperienceDocument extends IExperience, Document {}

const experienceSchema = new Schema<IExperienceDocument>(
  {
    name: {
      type: String,
      required: [true, 'Experience name is required'],
      trim: true,
      maxlength: [140, 'Experience name cannot exceed 140 characters'],
    },
    description: {
      type: String,
      default: '',
      trim: true,
      maxlength: [500, 'Description cannot exceed 500 characters'],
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
    icon: {
      type: String,
      enum: {
        values: EXPERIENCE_ICONS,
        message: 'Invalid experience icon',
      },
      default: 'sparkles',
    },
    isBookableAddon: {
      type: Boolean,
      default: true,
      index: true,
    },
    isActive: {
      type: Boolean,
      default: true,
      index: true,
    },
    sortOrder: {
      type: Number,
      default: 0,
    },
  },
  {
    timestamps: true,
    versionKey: false,
  }
);

export const Experience: Model<IExperienceDocument> =
  mongoose.models.Experience ||
  mongoose.model<IExperienceDocument>('Experience', experienceSchema);
