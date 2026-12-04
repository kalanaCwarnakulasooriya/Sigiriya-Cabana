import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import type { Cabana } from '@/types';

export const BOOKING_DRAFT_STORAGE_KEY = 'sigiriya_cabana_booking_draft';

export interface BookingDraft {
  cabanaId?: string;
  checkIn: string;
  checkOut: string;
  checkInTime: string;
  checkOutTime: string;
  adults: number;
  children: number;
  guestName: string;
  guestEmail: string;
  guestPhone: string;
  notes: string;
  selectedAddOnIds: string[];
}

export interface BookingModalPrefill {
  cabana?: Cabana | null;
  cabanaId?: string;
  checkIn?: string;
  checkOut?: string;
  guests?: number;
}

interface BookingModalContextValue {
  isOpen: boolean;
  prefill: BookingModalPrefill;
  draft: BookingDraft | null;
  lastSubmittedAt: number | null;
  openBookingModal: (options?: BookingModalPrefill) => void;
  closeBookingModal: () => void;
  saveDraft: (nextDraft: BookingDraft) => void;
  clearDraft: (options?: { submitted?: boolean }) => void;
}

const readStoredDraft = (): BookingDraft | null => {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.sessionStorage.getItem(BOOKING_DRAFT_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<BookingDraft>;
    if (!parsed || typeof parsed !== 'object') return null;
    return {
      cabanaId: typeof parsed.cabanaId === 'string' ? parsed.cabanaId : undefined,
      checkIn: typeof parsed.checkIn === 'string' ? parsed.checkIn : '',
      checkOut: typeof parsed.checkOut === 'string' ? parsed.checkOut : '',
      checkInTime:
        typeof parsed.checkInTime === 'string' ? parsed.checkInTime : '',
      checkOutTime:
        typeof parsed.checkOutTime === 'string' ? parsed.checkOutTime : '',
      adults:
        typeof parsed.adults === 'number' && parsed.adults >= 1
          ? parsed.adults
          : 2,
      children:
        typeof parsed.children === 'number' && parsed.children >= 0
          ? parsed.children
          : 0,
      guestName: typeof parsed.guestName === 'string' ? parsed.guestName : '',
      guestEmail:
        typeof parsed.guestEmail === 'string' ? parsed.guestEmail : '',
      guestPhone:
        typeof parsed.guestPhone === 'string' ? parsed.guestPhone : '',
      notes: typeof parsed.notes === 'string' ? parsed.notes : '',
      selectedAddOnIds: Array.isArray(parsed.selectedAddOnIds)
        ? parsed.selectedAddOnIds.filter((id): id is string => typeof id === 'string')
        : [],
    };
  } catch {
    return null;
  }
};

const writeStoredDraft = (draft: BookingDraft | null) => {
  if (typeof window === 'undefined') return;
  try {
    if (draft) {
      window.sessionStorage.setItem(
        BOOKING_DRAFT_STORAGE_KEY,
        JSON.stringify(draft)
      );
    } else {
      window.sessionStorage.removeItem(BOOKING_DRAFT_STORAGE_KEY);
    }
  } catch {
    // Ignore storage quota or privacy-mode errors
  }
};

const BookingModalContext = createContext<BookingModalContextValue | undefined>(
  undefined
);

export function BookingModalProvider({ children }: { children: ReactNode }) {
  const [isOpen, setIsOpen] = useState(false);
  const [prefill, setPrefill] = useState<BookingModalPrefill>({});
  const [draft, setDraft] = useState<BookingDraft | null>(readStoredDraft);
  const [lastSubmittedAt, setLastSubmittedAt] = useState<number | null>(null);

  const openBookingModal = useCallback((options: BookingModalPrefill = {}) => {
    setPrefill(options);
    setIsOpen(true);
  }, []);

  const closeBookingModal = useCallback(() => {
    setIsOpen(false);
  }, []);

  const saveDraft = useCallback((nextDraft: BookingDraft) => {
    setDraft(nextDraft);
    writeStoredDraft(nextDraft);
  }, []);

  const clearDraft = useCallback((options?: { submitted?: boolean }) => {
    setDraft(null);
    writeStoredDraft(null);
    if (options?.submitted) {
      setLastSubmittedAt(Date.now());
    }
  }, []);

  const value = useMemo<BookingModalContextValue>(
    () => ({
      isOpen,
      prefill,
      draft,
      lastSubmittedAt,
      openBookingModal,
      closeBookingModal,
      saveDraft,
      clearDraft,
    }),
    [
      isOpen,
      prefill,
      draft,
      lastSubmittedAt,
      openBookingModal,
      closeBookingModal,
      saveDraft,
      clearDraft,
    ]
  );

  return (
    <BookingModalContext.Provider value={value}>
      {children}
    </BookingModalContext.Provider>
  );
}

export const useBookingModal = (): BookingModalContextValue => {
  const ctx = useContext(BookingModalContext);
  if (!ctx) {
    throw new Error(
      'useBookingModal must be used within a BookingModalProvider.'
    );
  }
  return ctx;
};
