import apiClient from './client';
import type {
  ApiResponse,
  Attraction,
  Booking,
  BookingAddOn,
  Cabana,
  Currency,
  Experience,
  GalleryItem,
  PayHereCheckoutPayload,
  PaymentMethod,
  PaymentStatus,
  BookingStatus,
  SiteSettings,
} from '@/types';

export interface UnavailableDatesResponse {
  cabanaId: string;
  cabanaName: string;
  cabanaStatus: string;
  ranges: {
    checkIn: string;
    checkOut: string;
    status: string;
    isManualBlock: boolean;
  }[];
  blockedDates: string[];
}

export interface CardPaymentPayload {
  cardholderName: string;
  cardNumber: string;
  expiry: string;
  cvc: string;
}

export interface CreateBookingPayload {
  cabanaId: string;
  guestName: string;
  guestEmail: string;
  guestPhone: string;
  checkIn: string;
  checkOut: string;
  checkInTime?: string;
  checkOutTime?: string;
  adults: number;
  children: number;
  addOns?: BookingAddOn[];
  currency: Currency;
  exchangeRate?: number;
  paymentMethod: PaymentMethod;
  paymentDetails?: CardPaymentPayload;
  paymentSlip?: File;
  notes?: string;
}

export const fetchSiteSettings = async (): Promise<SiteSettings> => {
  const { data } = await apiClient.get<ApiResponse<SiteSettings>>('/settings');
  return data.data;
};

export const fetchCabanas = async (): Promise<Cabana[]> => {
  const { data } = await apiClient.get<ApiResponse<Cabana[]>>('/cabanas');
  return data.data;
};

export const fetchCabanaByIdOrSlug = async (
  idOrSlug: string
): Promise<Cabana> => {
  const { data } = await apiClient.get<ApiResponse<Cabana>>(
    `/cabanas/${encodeURIComponent(idOrSlug)}`
  );
  return data.data;
};

export const fetchUnavailableDates = async (
  cabanaId: string
): Promise<UnavailableDatesResponse> => {
  const { data } = await apiClient.get<ApiResponse<UnavailableDatesResponse>>(
    `/bookings/unavailable/${encodeURIComponent(cabanaId)}`
  );
  return data.data;
};

export const fetchExperiences = async (): Promise<Experience[]> => {
  const { data } = await apiClient.get<ApiResponse<Experience[]>>(
    '/experiences'
  );
  return data.data;
};

export const fetchBookableExperiences = async (): Promise<Experience[]> => {
  const { data } = await apiClient.get<ApiResponse<Experience[]>>(
    '/experiences',
    { params: { bookableOnly: 'true' } }
  );
  return data.data;
};

export const fetchAttractions = async (
  activeOnly = false
): Promise<Attraction[]> => {
  const { data } = await apiClient.get<ApiResponse<Attraction[]>>(
    '/attractions',
    activeOnly ? { params: { activeOnly: 'true' } } : undefined
  );
  return data.data;
};

export const fetchGalleryItems = async (
  visibleOnly = false
): Promise<GalleryItem[]> => {
  const { data } = await apiClient.get<ApiResponse<GalleryItem[]>>(
    '/gallery',
    visibleOnly ? { params: { visibleOnly: 'true' } } : undefined
  );
  return data.data;
};

export interface CreateInquiryPayload {
  name: string;
  email: string;
  topic: string;
  message: string;
}

export interface GuestInquiryResult {
  message: string;
  deliveredVia: 'resend' | 'smtp' | 'console';
}

export interface CreateGuestBookingResult {
  booking: Booking;
  payherePayload?: PayHereCheckoutPayload;
  message?: string;
}

export interface BookingPaymentStatusResult {
  _id: string;
  status: BookingStatus;
  paymentStatus: PaymentStatus;
  transactionId?: string;
  cardBrand?: string;
  cardLast4?: string;
}

export const createGuestBooking = async (
  payload: CreateBookingPayload
): Promise<CreateGuestBookingResult> => {
  if (payload.paymentSlip) {
    const formData = new FormData();
    formData.append('cabanaId', payload.cabanaId);
    formData.append('guestName', payload.guestName);
    formData.append('guestEmail', payload.guestEmail);
    formData.append('guestPhone', payload.guestPhone);
    formData.append('checkIn', payload.checkIn);
    formData.append('checkOut', payload.checkOut);
    if (payload.checkInTime) {
      formData.append('checkInTime', payload.checkInTime);
    }
    if (payload.checkOutTime) {
      formData.append('checkOutTime', payload.checkOutTime);
    }
    formData.append('adults', String(payload.adults));
    formData.append('children', String(payload.children));
    if (payload.addOns && payload.addOns.length > 0) {
      formData.append('addOns', JSON.stringify(payload.addOns));
    }
    formData.append('currency', payload.currency);
    if (payload.exchangeRate !== undefined) {
      formData.append('exchangeRate', String(payload.exchangeRate));
    }
    formData.append('paymentMethod', payload.paymentMethod);
    if (payload.notes) {
      formData.append('notes', payload.notes);
    }
    formData.append('paymentSlip', payload.paymentSlip, payload.paymentSlip.name);

    const { data } = await apiClient.post<
      ApiResponse<Booking> & { payherePayload?: PayHereCheckoutPayload }
    >('/bookings', formData, {
      timeout: 30000,
      headers: {
        'Content-Type': 'multipart/form-data',
      },
    });
    return {
      booking: data.data,
      payherePayload: data.payherePayload,
      message: data.message,
    };
  }

  const { data } = await apiClient.post<
    ApiResponse<Booking> & { payherePayload?: PayHereCheckoutPayload }
  >('/bookings', payload);
  return {
    booking: data.data,
    payherePayload: data.payherePayload,
    message: data.message,
  };
};

export const fetchBookingPaymentStatus = async (
  orderId: string
): Promise<BookingPaymentStatusResult> => {
  const { data } = await apiClient.get<ApiResponse<BookingPaymentStatusResult>>(
    `/bookings/payment/status/${encodeURIComponent(orderId)}`
  );
  return data.data;
};

export const submitGuestInquiry = async (
  payload: CreateInquiryPayload
): Promise<GuestInquiryResult> => {
  const { data } = await apiClient.post<
    ApiResponse<{ deliveredVia: 'resend' | 'smtp' | 'console' }>
  >('/inquiries', payload);
  return {
    message:
      data.message ||
      'Thank you! Your inquiry has been sent to our Jungle Life concierge.',
    deliveredVia: data.data?.deliveredVia ?? 'console',
  };
};
