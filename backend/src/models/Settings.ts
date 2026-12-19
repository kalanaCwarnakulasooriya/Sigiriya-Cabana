import mongoose, { Document, Model, Schema } from 'mongoose';

export interface ISettings {
  usdToLkrRate: number;
  whatsappNumber: string;
  whatsappReservations: string;
  whatsappHelp: string;
  whatsappGulf: string;
  contactEmail: string;
  heroTitle: string;
  heroSubtitle: string;
  heroImage: string;
  propertyAddress: string;
  mapCoordinates: string;
  mapPinUrl: string;
  checkInTime: string;
  checkOutTime: string;
  instagramUrl: string;
  facebookUrl: string;
  hasSeededAttractions?: boolean;
  hasSeededGallery?: boolean;
  createdAt?: Date;
  updatedAt?: Date;
}

export interface ISettingsDocument extends ISettings, Document {}

export const LEGACY_DEFAULT_CONTACT_EMAIL = 'reservations@sigiriyacabana.lk';

export const LEGACY_DEFAULT_HERO_IMAGE =
  'https://images.unsplash.com/photo-1586611292717-f828b167408c?auto=format&fit=crop&w=1920&q=80';

export const DEFAULT_HERO_IMAGE =
  'https://images.unsplash.com/photo-1705730639696-fa4fda20e008?auto=format&fit=crop&w=2400&q=85';

export const LEGACY_DEFAULT_HERO_TITLES = [
  'Eco-Luxury Sanctuary Beneath Sigiriya Rock',
] as const;

export const DEFAULT_HERO_TITLE = 'Nature’s Embrace in the Heart of Sigiriya';

export const LEGACY_DEFAULT_HERO_SUBTITLE =
  'Three architectural forest cabanas nestled in Sri Lanka’s Cultural Triangle — where ancient wilderness meets unhurried luxury.';

export const LEGACY_DEFAULT_HERO_SUBTITLES = [
  LEGACY_DEFAULT_HERO_SUBTITLE,
  'An intimate forest retreat in Sri Lanka’s Cultural Triangle — our flagship Lion Rock Canopy Cabana is open now for Phase 1 bookings, with two more architectural sanctuaries coming soon.',
] as const;

export const DEFAULT_HERO_SUBTITLE =
  'Step into Jungle Life—an intimate three-cabana eco-retreat nestled within Sigiriya’s tranquil forest wilderness, just 7 minutes from Lion Rock. Our flagship Kumbuk Forest Cabana is open now for Phase 1 stays, with two new woodland sanctuaries arriving soon.';

export const DEFAULT_SETTINGS: ISettings = {
  usdToLkrRate: 300,
  whatsappNumber: '+94 71 952 4213',
  whatsappReservations: '+94 71 952 4213',
  whatsappHelp: '+94 71 952 4213',
  whatsappGulf: '+965 504 29972',
  contactEmail: 'info@junglelifesigiriya.com',
  heroTitle: DEFAULT_HERO_TITLE,
  heroSubtitle: DEFAULT_HERO_SUBTITLE,
  heroImage: DEFAULT_HERO_IMAGE,
  propertyAddress:
    'Sigiriya Sanctuary Road, Kimbissa, Sigiriya 21120, Sri Lanka',
  mapCoordinates: '7.9368356,80.7249723',
  mapPinUrl:
    "https://www.google.com/maps/place/7%C2%B056'12.6%22N+80%C2%B043'29.9%22E/@7.9368356,80.7223974,17z",
  checkInTime: '2:00 PM',
  checkOutTime: '11:00 AM',
  instagramUrl: '',
  facebookUrl: '',
};

const settingsSchema = new Schema<ISettingsDocument>(
  {
    usdToLkrRate: {
      type: Number,
      required: [true, 'USD to LKR exchange rate is required'],
      min: [1, 'Exchange rate must be at least 1'],
      default: DEFAULT_SETTINGS.usdToLkrRate,
    },
    whatsappNumber: {
      type: String,
      required: [true, 'WhatsApp number is required'],
      trim: true,
      default: DEFAULT_SETTINGS.whatsappNumber,
    },
    whatsappReservations: {
      type: String,
      trim: true,
      default: DEFAULT_SETTINGS.whatsappReservations,
    },
    whatsappHelp: {
      type: String,
      trim: true,
      default: DEFAULT_SETTINGS.whatsappHelp,
    },
    whatsappGulf: {
      type: String,
      trim: true,
      default: DEFAULT_SETTINGS.whatsappGulf,
    },
    contactEmail: {
      type: String,
      required: [true, 'Contact email is required'],
      trim: true,
      lowercase: true,
      default: DEFAULT_SETTINGS.contactEmail,
    },
    heroTitle: {
      type: String,
      required: [true, 'Hero title is required'],
      trim: true,
      default: DEFAULT_SETTINGS.heroTitle,
    },
    heroSubtitle: {
      type: String,
      required: [true, 'Hero subtitle is required'],
      trim: true,
      default: DEFAULT_SETTINGS.heroSubtitle,
    },
    heroImage: {
      type: String,
      required: [true, 'Hero image URL is required'],
      trim: true,
      default: DEFAULT_SETTINGS.heroImage,
    },
    propertyAddress: {
      type: String,
      trim: true,
      default: DEFAULT_SETTINGS.propertyAddress,
    },
    mapCoordinates: {
      type: String,
      trim: true,
      default: DEFAULT_SETTINGS.mapCoordinates,
    },
    mapPinUrl: {
      type: String,
      trim: true,
      default: DEFAULT_SETTINGS.mapPinUrl,
    },
    checkInTime: {
      type: String,
      trim: true,
      default: DEFAULT_SETTINGS.checkInTime,
    },
    checkOutTime: {
      type: String,
      trim: true,
      default: DEFAULT_SETTINGS.checkOutTime,
    },
    instagramUrl: {
      type: String,
      trim: true,
      default: '',
    },
    facebookUrl: {
      type: String,
      trim: true,
      default: '',
    },
    hasSeededAttractions: {
      type: Boolean,
      default: false,
    },
    hasSeededGallery: {
      type: Boolean,
      default: false,
    },
  },
  {
    timestamps: true,
    versionKey: false,
  }
);

export const Settings: Model<ISettingsDocument> =
  mongoose.models.Settings ||
  mongoose.model<ISettingsDocument>('Settings', settingsSchema);
