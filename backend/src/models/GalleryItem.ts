import mongoose, { Document, Model, Schema } from 'mongoose';

export const GALLERY_CATEGORIES = [
  'Cabana',
  'Nature & Views',
  'Tea & Rituals',
] as const;

export type GalleryCategory = (typeof GALLERY_CATEGORIES)[number];

export interface IGalleryItem {
  title: string;
  category: GalleryCategory;
  imageUrl: string;
  isVisible: boolean;
  sortOrder: number;
  createdAt?: Date;
  updatedAt?: Date;
}

export interface IGalleryItemDocument extends IGalleryItem, Document {}

export const LEGACY_GALLERY_TITLE_MAP: Record<string, string> = {
  'Reclaimed Teak Bedroom Sanctuary':
    'Kumbuk Forest Cabana — Reclaimed Teak Bedroom',
  'Morning Mist Over Sigiriya Lion Rock':
    'Nearby Sigiriya Lion Rock (7 min drive)',
  'Morning Ceylon Bed Tea on the Veranda':
    'Morning Ceylon Bed Tea at Jungle Life Sanctuary',
  'Forest Canopy Timber Interior':
    'Kumbuk Forest Cabana — Ground-Level Timber Interior',
  'Golden Hour Canopy & Tranquil Lakes':
    'Nearby Kandalama Lake & Forest Trails',
  'Welcome Herbal Infusion & Refreshments':
    'Jungle Life Sanctuary — Welcome Herbal Refreshments',
  'Private Jungle Plunge Pool & Deck':
    'Kumbuk Forest Cabana — Private Forest Plunge Pool',
  'Wild Elephants of Minneriya Reserve':
    'Wild Elephants of Nearby Minneriya Reserve',
  'High-Grown Single-Estate Ceylon Tea Ritual':
    'Single-Estate Ceylon Tea Ritual at Jungle Life',
};

export const DEFAULT_GALLERY_ITEMS: Omit<
  IGalleryItem,
  'createdAt' | 'updatedAt'
>[] = [
  {
    title: 'Kumbuk Forest Cabana — Reclaimed Teak Bedroom',
    category: 'Cabana',
    imageUrl:
      'https://images.unsplash.com/photo-1582719478250-c89cae4dc85b?auto=format&fit=crop&w=1400&q=80',
    isVisible: true,
    sortOrder: 0,
  },
  {
    title: 'Nearby Sigiriya Lion Rock (7 min drive)',
    category: 'Nature & Views',
    imageUrl: '/images/sigiriya-lion-rock.jpg',
    isVisible: true,
    sortOrder: 1,
  },
  {
    title: 'Morning Ceylon Bed Tea at Jungle Life Sanctuary',
    category: 'Tea & Rituals',
    imageUrl: '/images/ceylon-bed-tea-veranda.jpg',
    isVisible: true,
    sortOrder: 2,
  },
  {
    title: 'Kumbuk Forest Cabana — Ground-Level Timber Interior',
    category: 'Cabana',
    imageUrl: '/images/kandalama-treehouse-interior.jpg',
    isVisible: true,
    sortOrder: 3,
  },
  {
    title: 'Nearby Kandalama Lake & Forest Trails',
    category: 'Nature & Views',
    imageUrl: '/images/kandalama-reservoir.jpg',
    isVisible: true,
    sortOrder: 4,
  },
  {
    title: 'Jungle Life Sanctuary — Welcome Herbal Refreshments',
    category: 'Tea & Rituals',
    imageUrl: '/images/welcome-herbal-refreshments.jpg',
    isVisible: true,
    sortOrder: 5,
  },
  {
    title: 'Kumbuk Forest Cabana — Private Forest Plunge Pool',
    category: 'Cabana',
    imageUrl:
      'https://images.unsplash.com/photo-1675657144236-37e527572cae?auto=format&fit=crop&w=1400&q=80',
    isVisible: true,
    sortOrder: 6,
  },
  {
    title: 'Wild Elephants of Nearby Minneriya Reserve',
    category: 'Nature & Views',
    imageUrl:
      'https://images.unsplash.com/photo-1564760055775-d63b17a55c44?auto=format&fit=crop&w=1400&q=80',
    isVisible: true,
    sortOrder: 7,
  },
  {
    title: 'Single-Estate Ceylon Tea Ritual at Jungle Life',
    category: 'Tea & Rituals',
    imageUrl:
      'https://images.unsplash.com/photo-1544787219-7f47ccb76574?auto=format&fit=crop&w=1400&q=80',
    isVisible: true,
    sortOrder: 8,
  },
];

const galleryItemSchema = new Schema<IGalleryItemDocument>(
  {
    title: {
      type: String,
      required: [true, 'Caption / title is required'],
      trim: true,
      maxlength: [160, 'Caption cannot exceed 160 characters'],
    },
    category: {
      type: String,
      enum: {
        values: GALLERY_CATEGORIES,
        message: 'Category must be Cabana, Nature & Views, or Tea & Rituals',
      },
      default: 'Cabana',
      index: true,
    },
    imageUrl: {
      type: String,
      required: [true, 'Image URL is required'],
      trim: true,
      maxlength: [600, 'Image URL cannot exceed 600 characters'],
    },
    isVisible: {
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

galleryItemSchema.index({ isVisible: 1, sortOrder: 1, createdAt: 1 });

export const GalleryItem: Model<IGalleryItemDocument> =
  mongoose.models.GalleryItem ||
  mongoose.model<IGalleryItemDocument>('GalleryItem', galleryItemSchema);
