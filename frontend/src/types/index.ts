export type Currency = 'USD' | 'LKR';

export type CabanaStatus = 'Available' | 'Coming Soon' | 'Maintenance';

export type BookingStatus = 'Pending' | 'Confirmed' | 'Cancelled';

export type PaymentStatus =
  | 'paid'
  | 'pending'
  | 'unpaid'
  | 'PENDING_CONFIRMATION'
  | 'SLIP_UPLOADED_PENDING_VERIFICATION';

export type PaymentMethod =
  | 'card'
  | 'pay_at_property'
  | 'PAY_AT_PROPERTY'
  | 'BANK_TRANSFER';

export type PaymentProvider = 'sandbox' | 'payhere' | 'stripe';

export interface PayHereCheckoutPayload {
  sandbox: boolean;
  merchant_id: string;
  return_url: string;
  cancel_url: string;
  notify_url: string;
  order_id: string;
  items: string;
  amount: string;
  currency: Currency;
  first_name: string;
  last_name: string;
  email: string;
  phone: string;
  address: string;
  city: string;
  country: string;
  hash: string;
}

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
  bookingReference?: string;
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
  paymentSlipUrl?: string;
  paymentSlipFilename?: string;
  paymentSlipMimeType?: string;
  amountPaidUSD?: number;
  amountPaidLKR?: number;
  paymentVerifiedAt?: string | null;
  isManualBlock: boolean;
  notes: string;
  createdAt?: string;
  updatedAt?: string;
}

export interface SiteSettings {
  _id?: string;
  usdToLkrRate: number;
  whatsappNumber: string;
  whatsappReservations?: string;
  whatsappHelp?: string;
  whatsappGulf?: string;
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
  enablePayHere?: boolean;
  paymentProvider?: PaymentProvider;
  payhereSandbox?: boolean;
  updatedAt?: string;
}

export type AdminRole =
  | 'super_admin'
  | 'reservation_manager'
  | 'content_editor';

export type AdminStatus = 'active' | 'suspended';

export interface AdminUser {
  id: string;
  username: string;
  fullName?: string;
  email?: string;
  role: AdminRole;
  status?: AdminStatus;
  mustChangePassword?: boolean;
  isPrimarySuperAdmin?: boolean;
  lastLoginAt?: string | null;
  createdAt?: string;
}

export type SecurityEventType =
  | 'LOGIN_SUCCESS'
  | 'LOGIN_FAILED'
  | 'ACCOUNT_LOCKED'
  | 'PASSWORD_RESET'
  | 'PASSWORD_CHANGED'
  | 'FIRST_LOGIN_PASSWORD_SET'
  | 'LOGOUT'
  | 'USER_CREATED'
  | 'USER_ROLE_UPDATED'
  | 'USER_DELETED';

export type SecurityAuditCategory = 'all' | 'logins' | 'failed' | 'changes';

export interface SecurityAuditLogEntry {
  _id: string;
  eventType: SecurityEventType;
  adminId?: string | null;
  username: string;
  ipAddress: string;
  userAgent: string;
  details?: string;
  createdAt: string;
}

export type HumanChallengeKind = 'math' | 'nature';

export interface NatureChallengeOption {
  id: 'leaf' | 'trees' | 'sun' | 'mountain' | 'bird' | 'flower';
  label: string;
}

export interface HumanChallengeData {
  challengeToken: string;
  kind: HumanChallengeKind;
  prompt: string;
  options?: NatureChallengeOption[];
  expiresInSeconds: number;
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
