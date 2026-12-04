export type Currency = 'USD' | 'LKR';

export type CabanaStatus = 'Available' | 'Coming Soon' | 'Maintenance';

export type BookingStatus = 'Pending' | 'Confirmed' | 'Cancelled';

export type PaymentStatus = 'paid' | 'pending' | 'unpaid';

export type PaymentMethod = 'card' | 'pay_at_property';

export interface Cabana {
  _id: string;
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
  createdAt?: string;
  updatedAt?: string;
}

export interface BookingAddOn {
  name: string;
  priceUSD: number;
  priceLKR: number;
  quantity: number;
}

export type ExperienceIconKey =
  | 'sparkles'
  | 'car'
  | 'utensils'
  | 'mountain'
  | 'bike'
  | 'coffee'
  | 'waves';

export type AttractionIconKey =
  | 'mountain'
  | 'sunrise'
  | 'waves'
  | 'leaf'
  | 'trees'
  | 'landmark'
  | 'binoculars'
  | 'compass';

export interface Attraction {
  _id: string;
  title: string;
  subtitle: string;
  description: string;
  distance: string;
  travelTime: string;
  bestTime: string;
  mapUrl: string;
  imageUrl: string;
  icon: AttractionIconKey;
  isActive: boolean;
  sortOrder: number;
  createdAt?: string;
  updatedAt?: string;
}

export type GalleryCategory = 'Cabana' | 'Nature & Views' | 'Tea & Rituals';

export interface GalleryItem {
  _id: string;
  title: string;
  category: GalleryCategory;
  imageUrl: string;
  isVisible: boolean;
  sortOrder: number;
  createdAt?: string;
  updatedAt?: string;
}

export interface Experience {
  _id: string;
  name: string;
  description: string;
  priceUSD: number;
  priceLKR: number;
  icon: ExperienceIconKey;
  isBookableAddon: boolean;
  isActive: boolean;
  sortOrder: number;
  createdAt?: string;
  updatedAt?: string;
}

export interface Booking {
  _id: string;
  cabanaId: string | Pick<Cabana, '_id' | 'name' | 'slug' | 'status'>;
  guestName: string;
  guestEmail: string;
  guestPhone: string;
  checkIn: string;
  checkOut: string;
  checkInTime?: string;
  checkOutTime?: string;
  adults: number;
  children: number;
  addOns: BookingAddOn[];
  totalUSD: number;
  totalLKR: number;
  currency: Currency;
  status: BookingStatus;
  paymentStatus?: PaymentStatus;
  paymentMethod?: PaymentMethod;
  transactionId?: string;
  cardBrand?: string;
  cardLast4?: string;
  isManualBlock: boolean;
  notes: string;
  createdAt?: string;
  updatedAt?: string;
}

export interface SiteSettings {
  _id?: string;
  usdToLkrRate: number;
  whatsappNumber: string;
  contactEmail: string;
  heroTitle: string;
  heroSubtitle: string;
  heroImage: string;
  propertyAddress?: string;
  mapCoordinates?: string;
  mapPinUrl?: string;
  checkInTime?: string;
  checkOutTime?: string;
  instagramUrl?: string;
  facebookUrl?: string;
  updatedAt?: string;
}

export interface AdminUser {
  id: string;
  username: string;
}

export interface ApiResponse<T> {
  success: boolean;
  data: T;
  message?: string;
  count?: number;
}

export interface ApiErrorPayload {
  success: false;
  message: string;
  details?: unknown;
}
