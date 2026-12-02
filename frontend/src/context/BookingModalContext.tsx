import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import type { Cabana } from '@/types';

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
  openBookingModal: (options?: BookingModalPrefill) => void;
  closeBookingModal: () => void;
}

const BookingModalContext = createContext<BookingModalContextValue | undefined>(
  undefined
);

export function BookingModalProvider({ children }: { children: ReactNode }) {
  const [isOpen, setIsOpen] = useState(false);
  const [prefill, setPrefill] = useState<BookingModalPrefill>({});

  const openBookingModal = useCallback((options: BookingModalPrefill = {}) => {
    setPrefill(options);
    setIsOpen(true);
  }, []);

  const closeBookingModal = useCallback(() => {
    setIsOpen(false);
  }, []);

  const value = useMemo<BookingModalContextValue>(
    () => ({
      isOpen,
      prefill,
      openBookingModal,
      closeBookingModal,
    }),
    [isOpen, prefill, openBookingModal, closeBookingModal]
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
