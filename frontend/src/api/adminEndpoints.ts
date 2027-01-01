import apiClient from './client';
import type {
  AdminRole,
  AdminStatus,
  AdminUser,
  ApiResponse,
  Attraction,
  AttractionIconKey,
  Booking,
  Cabana,
  CabanaStatus,
  Experience,
  ExperienceIconKey,
  GalleryCategory,
  GalleryItem,
  HumanChallengeData,
  SecurityAuditCategory,
  SecurityAuditLogEntry,
  SiteSettings,
} from '@/types';

export interface LoginPayload {
  username: string;
  password: string;
  challengeToken: string;
  challengeAnswer: string;
  honeypot?: string;
}

export type LoginResponseData =
  | {
      requiresPasswordChange?: false;
      admin: AdminUser;
    }
  | {
      requiresPasswordChange: true;
      username: string;
      fullName?: string;
    };

export interface ForgotPasswordPayload {
  identifier: string;
  challengeToken: string;
  challengeAnswer: string;
  honeypot?: string;
}

export interface ForgotPasswordResponseData {
  message: string;
  expiresInMinutes: number;
  devNotice?: string;
}

export interface ResetPasswordPayload {
  identifier: string;
  otp: string;
  newPassword: string;
}

export interface UploadedFileData {
  filename: string;
  originalName: string;
  mimetype: string;
  size: number;
  url: string;
}

export interface UpdateCabanaPayload {
  name?: string;
  slug?: string;
  tagline?: string;
  description?: string;
  priceUSD?: number;
  priceLKR?: number;
  maxGuests?: number;
  amenities?: string[];
  images?: string[];
  status?: CabanaStatus;
}

export interface CreateManualBlockPayload {
  cabanaId: string;
  checkIn: string;
  checkOut: string;
  guestName?: string;
  source?: string;
  notes?: string;
}

export interface UpdateSettingsPayload {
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
}

export interface UpsertExperiencePayload {
  name: string;
  description: string;
  priceUSD: number;
  priceLKR?: number;
  icon: ExperienceIconKey;
  isBookableAddon: boolean;
  isActive: boolean;
  sortOrder?: number;
}

export interface UpsertAttractionPayload {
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
  sortOrder?: number;
}

export interface UpsertGalleryItemPayload {
  title: string;
  category: GalleryCategory;
  imageUrl: string;
  isVisible: boolean;
  sortOrder?: number;
}

// ---------- Auth & Security ----------
export const fetchHumanChallenge = async (): Promise<HumanChallengeData> => {
  const { data } = await apiClient.get<ApiResponse<HumanChallengeData>>(
    '/auth/challenge'
  );
  return data.data;
};

export const adminLogin = async (
  payload: LoginPayload
): Promise<LoginResponseData> => {
  const { data } = await apiClient.post<ApiResponse<LoginResponseData>>(
    '/auth/login',
    payload
  );
  return data.data;
};

export const completeFirstLoginPassword = async (
  newPassword: string
): Promise<string> => {
  const { data } = await apiClient.post<{ success: boolean; message: string }>(
    '/auth/first-login-password',
    { newPassword }
  );
  return (
    data.message ||
    'Your new password is set. Please sign in with your new password to continue.'
  );
};

export const adminLogout = async (): Promise<void> => {
  await apiClient.post('/auth/logout');
};

export const fetchCurrentAdmin = async (): Promise<AdminUser> => {
  const { data } = await apiClient.get<ApiResponse<{ admin: AdminUser }>>(
    '/auth/me'
  );
  return data.data.admin;
};

export const changeAdminPassword = async (
  currentPassword: string,
  newPassword: string
): Promise<string> => {
  const { data } = await apiClient.put<{ success: boolean; message: string }>(
    '/auth/change-password',
    { currentPassword, newPassword }
  );
  return data.message;
};

export const requestPasswordResetOtp = async (
  payload: ForgotPasswordPayload
): Promise<ForgotPasswordResponseData> => {
  const { data } = await apiClient.post<
    ApiResponse<{ expiresInMinutes: number; devNotice?: string }> & {
      message?: string;
    }
  >('/auth/forgot-password', payload);
  return {
    message:
      data.message ||
      'If an account matches that username or email, a 6-digit OTP has been issued.',
    expiresInMinutes: data.data?.expiresInMinutes ?? 10,
    devNotice: data.data?.devNotice,
  };
};

export const resetAdminPassword = async (
  payload: ResetPasswordPayload
): Promise<string> => {
  const { data } = await apiClient.post<{ success: boolean; message: string }>(
    '/auth/reset-password',
    payload
  );
  return data.message;
};

export const fetchSecurityAuditLogs = async (
  limit = 25,
  category: SecurityAuditCategory = 'all'
): Promise<SecurityAuditLogEntry[]> => {
  const { data } = await apiClient.get<ApiResponse<SecurityAuditLogEntry[]>>(
    '/auth/audit-logs',
    { params: { limit, category } }
  );
  return data.data;
};

// ---------- Team & Admin Users (RBAC — Super Admin only) ----------
export interface CreateAdminUserPayload {
  fullName: string;
  username: string;
  email: string;
  role: AdminRole;
  temporaryPassword: string;
}

export interface UpdateAdminUserPayload {
  fullName?: string;
  username?: string;
  email?: string;
  role?: AdminRole;
  status?: AdminStatus;
}

export const fetchAdminUsers = async (): Promise<AdminUser[]> => {
  const { data } = await apiClient.get<ApiResponse<AdminUser[]>>('/users');
  return data.data;
};

export interface CreateAdminUserResponse {
  user: AdminUser;
  message: string;
  emailDelivery: {
    deliveredVia: 'resend' | 'smtp' | 'console';
    recipientEmail: string;
  };
}

export const createAdminUser = async (
  payload: CreateAdminUserPayload
): Promise<CreateAdminUserResponse> => {
  const { data } = await apiClient.post<
    ApiResponse<AdminUser> & {
      emailDelivery?: {
        deliveredVia: 'resend' | 'smtp' | 'console';
        recipientEmail: string;
      };
    }
  >('/users', payload);
  return {
    user: data.data,
    message: data.message || 'Admin user created successfully.',
    emailDelivery: data.emailDelivery ?? {
      deliveredVia: 'console',
      recipientEmail: payload.email,
    },
  };
};

export const updateAdminUser = async (
  id: string,
  payload: UpdateAdminUserPayload
): Promise<{ user: AdminUser; message: string }> => {
  const { data } = await apiClient.patch<ApiResponse<AdminUser>>(
    `/users/${encodeURIComponent(id)}`,
    payload
  );
  return {
    user: data.data,
    message: data.message || 'Admin user updated successfully.',
  };
};

export const resetAdminUserPassword = async (
  id: string,
  temporaryPassword: string
): Promise<{ user: AdminUser; message: string }> => {
  const { data } = await apiClient.post<ApiResponse<AdminUser>>(
    `/users/${encodeURIComponent(id)}/reset-password`,
    { temporaryPassword }
  );
  return {
    user: data.data,
    message: data.message || 'User password reset successfully.',
  };
};

export const deleteAdminUser = async (id: string): Promise<string> => {
  const { data } = await apiClient.delete<{ success: boolean; message: string }>(
    `/users/${encodeURIComponent(id)}`
  );
  return data.message || 'Admin user deleted.';
};

// ---------- Cabanas ----------
export const createCabana = async (
  payload: UpdateCabanaPayload
): Promise<Cabana> => {
  const { data } = await apiClient.post<ApiResponse<Cabana>>(
    '/cabanas',
    payload
  );
  return data.data;
};

export const updateCabana = async (
  id: string,
  payload: UpdateCabanaPayload
): Promise<Cabana> => {
  const { data } = await apiClient.put<ApiResponse<Cabana>>(
    `/cabanas/${encodeURIComponent(id)}`,
    payload
  );
  return data.data;
};

export const updateCabanaStatus = async (
  id: string,
  status: CabanaStatus
): Promise<Cabana> => {
  const { data } = await apiClient.patch<ApiResponse<Cabana>>(
    `/cabanas/${encodeURIComponent(id)}/status`,
    { status }
  );
  return data.data;
};

export const deleteCabana = async (
  id: string,
  force = false
): Promise<void> => {
  await apiClient.delete(`/cabanas/${encodeURIComponent(id)}`, {
    params: force ? { force: 'true' } : undefined,
  });
};

// ---------- Bookings & Manual Blocks ----------
export const fetchAllBookings = async (params?: {
  status?: string;
  cabanaId?: string;
  isManualBlock?: boolean;
}): Promise<Booking[]> => {
  const { data } = await apiClient.get<ApiResponse<Booking[]>>('/bookings', {
    params,
  });
  return data.data;
};

export const approveBooking = async (
  id: string,
  options?: {
    markAsPaid?: boolean;
    amountPaidUSD?: number;
    amountPaidLKR?: number;
    notes?: string;
  }
): Promise<Booking> => {
  const { data } = await apiClient.patch<ApiResponse<Booking>>(
    `/bookings/${encodeURIComponent(id)}/approve`,
    options || {}
  );
  return data.data;
};

export const rejectBooking = async (
  id: string,
  notes?: string
): Promise<Booking> => {
  const { data } = await apiClient.patch<ApiResponse<Booking>>(
    `/bookings/${encodeURIComponent(id)}/reject`,
    notes ? { notes } : {}
  );
  return data.data;
};

export const createManualDateBlock = async (
  payload: CreateManualBlockPayload
): Promise<Booking> => {
  const { data } = await apiClient.post<ApiResponse<Booking>>(
    '/bookings/block',
    payload
  );
  return data.data;
};

export const deleteBooking = async (id: string): Promise<void> => {
  await apiClient.delete(`/bookings/${encodeURIComponent(id)}`);
};

// ---------- Experiences & Add-ons ----------
export const createExperience = async (
  payload: UpsertExperiencePayload
): Promise<Experience> => {
  const { data } = await apiClient.post<ApiResponse<Experience>>(
    '/experiences',
    payload
  );
  return data.data;
};

export const updateExperience = async (
  id: string,
  payload: Partial<UpsertExperiencePayload>
): Promise<Experience> => {
  const { data } = await apiClient.put<ApiResponse<Experience>>(
    `/experiences/${encodeURIComponent(id)}`,
    payload
  );
  return data.data;
};

export const deleteExperience = async (id: string): Promise<void> => {
  await apiClient.delete(`/experiences/${encodeURIComponent(id)}`);
};

// ---------- Nearby Attractions ----------
export const createAttraction = async (
  payload: UpsertAttractionPayload
): Promise<Attraction> => {
  const { data } = await apiClient.post<ApiResponse<Attraction>>(
    '/attractions',
    payload
  );
  return data.data;
};

export const updateAttraction = async (
  id: string,
  payload: Partial<UpsertAttractionPayload>
): Promise<Attraction> => {
  const { data } = await apiClient.put<ApiResponse<Attraction>>(
    `/attractions/${encodeURIComponent(id)}`,
    payload
  );
  return data.data;
};

export const deleteAttraction = async (id: string): Promise<void> => {
  await apiClient.delete(`/attractions/${encodeURIComponent(id)}`);
};

// ---------- Gallery ----------
export const createGalleryItem = async (
  payload: UpsertGalleryItemPayload
): Promise<GalleryItem> => {
  const { data } = await apiClient.post<ApiResponse<GalleryItem>>(
    '/gallery',
    payload
  );
  return data.data;
};

export const updateGalleryItem = async (
  id: string,
  payload: Partial<UpsertGalleryItemPayload>
): Promise<GalleryItem> => {
  const { data } = await apiClient.put<ApiResponse<GalleryItem>>(
    `/gallery/${encodeURIComponent(id)}`,
    payload
  );
  return data.data;
};

export const deleteGalleryItem = async (id: string): Promise<void> => {
  await apiClient.delete(`/gallery/${encodeURIComponent(id)}`);
};

// ---------- Settings ----------
export const updateSiteSettings = async (
  payload: UpdateSettingsPayload
): Promise<SiteSettings> => {
  const { data } = await apiClient.put<ApiResponse<SiteSettings>>(
    '/settings',
    payload
  );
  return data.data;
};

// ---------- Uploads ----------
export const uploadSingleImage = async (
  file: File
): Promise<UploadedFileData> => {
  const formData = new FormData();
  formData.append('image', file);
  const { data } = await apiClient.post<ApiResponse<UploadedFileData>>(
    '/upload',
    formData,
    {
      headers: { 'Content-Type': 'multipart/form-data' },
    }
  );
  return data.data;
};

export const uploadMultipleImages = async (
  files: File[]
): Promise<UploadedFileData[]> => {
  const formData = new FormData();
  files.forEach((file) => formData.append('images', file));
  const { data } = await apiClient.post<ApiResponse<UploadedFileData[]>>(
    '/upload/multiple',
    formData,
    {
      headers: { 'Content-Type': 'multipart/form-data' },
    }
  );
  return data.data;
};

export const deleteUploadedImage = async (
  urlOrFilename: string
): Promise<void> => {
  const trimmed = urlOrFilename.trim();
  if (!trimmed) return;
  if (/^https?:\/\//i.test(trimmed) || trimmed.includes('/')) {
    await apiClient.delete('/upload', {
      params: { url: trimmed },
    });
    return;
  }
  await apiClient.delete(`/upload/${encodeURIComponent(trimmed)}`);
};
