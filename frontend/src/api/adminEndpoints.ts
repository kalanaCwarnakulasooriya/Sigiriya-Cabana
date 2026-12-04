import apiClient from './client';
import type {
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
  SiteSettings,
} from '@/types';

export interface LoginResponseData {
  token: string;
  admin: AdminUser;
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

// ---------- Auth ----------
export const adminLogin = async (
  username: string,
  password: string
): Promise<LoginResponseData> => {
  const { data } = await apiClient.post<ApiResponse<LoginResponseData>>(
    '/auth/login',
    { username, password }
  );
  return data.data;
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

export const approveBooking = async (id: string): Promise<Booking> => {
  const { data } = await apiClient.patch<ApiResponse<Booking>>(
    `/bookings/${encodeURIComponent(id)}/approve`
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

export const deleteUploadedImage = async (filename: string): Promise<void> => {
  await apiClient.delete(`/upload/${encodeURIComponent(filename)}`);
};
