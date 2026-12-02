export type Currency = 'USD' | 'LKR';

export type CabanaStatus = 'Available' | 'Coming Soon' | 'Maintenance';

export type BookingStatus = 'Pending' | 'Confirmed' | 'Cancelled';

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

export interface Booking {
  _id: string;
  cabanaId: string | Pick<Cabana, '_id' | 'name' | 'slug' | 'status'>;
  guestName: string;
  guestEmail: string;
  guestPhone: string;
  checkIn: string;
  checkOut: string;
  adults: number;
  children: number;
  addOns: BookingAddOn[];
  totalUSD: number;
  totalLKR: number;
  currency: Currency;
  status: BookingStatus;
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
