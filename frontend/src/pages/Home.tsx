import { useCallback, useEffect, useState } from 'react';
import { fetchCabanas } from '@/api/endpoints';
import { extractApiErrorMessage } from '@/api/client';
import { useBookingModal } from '@/context/BookingModalContext';
import {
  HeroSection,
  type AvailabilitySearch,
} from '@/components/home/HeroSection';
import { CabanasSection } from '@/components/home/CabanasSection';
import { CabanaDetailModal } from '@/components/home/CabanaDetailModal';
import { ExperiencesSection } from '@/components/home/ExperiencesSection';
import { GallerySection } from '@/components/home/GallerySection';
import { ContactSection } from '@/components/home/ContactSection';
import { formatInputDate } from '@/utils/resortHelpers';
import type { Cabana } from '@/types';

const createDefaultSearch = (): AvailabilitySearch => {
  const now = new Date();
  const checkIn = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1);
  const checkOut = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 3);
  return {
    checkIn: formatInputDate(checkIn),
    checkOut: formatInputDate(checkOut),
    guests: 2,
  };
};

export function Home() {
  const { openBookingModal } = useBookingModal();

  const [cabanas, setCabanas] = useState<Cabana[]>([]);
  const [isLoadingCabanas, setIsLoadingCabanas] = useState(true);
  const [cabanasError, setCabanasError] = useState<string | null>(null);

  const [defaultSearch] = useState<AvailabilitySearch>(createDefaultSearch);
  const [activeSearch, setActiveSearch] = useState<AvailabilitySearch | null>(
    null
  );

  const [detailCabana, setDetailCabana] = useState<Cabana | null>(null);

  const loadCabanas = useCallback(async () => {
    setIsLoadingCabanas(true);
    setCabanasError(null);
    try {
      const data = await fetchCabanas();
      setCabanas(data);
    } catch (err) {
      setCabanasError(
        extractApiErrorMessage(
          err,
          'Could not connect to the reservation server. Please ensure the backend API is running.'
        )
      );
    } finally {
      setIsLoadingCabanas(false);
    }
  }, []);

  useEffect(() => {
    void loadCabanas();
  }, [loadCabanas]);

  const handleCheckAvailability = (search: AvailabilitySearch) => {
    setActiveSearch(search);
    openBookingModal({
      checkIn: search.checkIn,
      checkOut: search.checkOut,
      guests: search.guests,
    });
  };

  const handleBookCabana = (cabana: Cabana) => {
    openBookingModal({
      cabana,
      checkIn: activeSearch?.checkIn,
      checkOut: activeSearch?.checkOut,
      guests: activeSearch?.guests,
    });
  };

  return (
    <>
      <HeroSection
        cabanas={cabanas}
        initialSearch={defaultSearch}
        onCheckAvailability={handleCheckAvailability}
      />

      <CabanasSection
        cabanas={cabanas}
        isLoading={isLoadingCabanas}
        error={cabanasError}
        onRetry={() => void loadCabanas()}
        activeSearch={activeSearch}
        onClearSearch={() => setActiveSearch(null)}
        onViewDetails={(cabana) => setDetailCabana(cabana)}
        onBookCabana={handleBookCabana}
      />

      <ExperiencesSection />

      <GallerySection cabanas={cabanas} />

      <ContactSection />

      {/* Cabana Detail Modal */}
      <CabanaDetailModal
        cabana={detailCabana}
        activeSearch={activeSearch}
        onClose={() => setDetailCabana(null)}
        onBookCabana={handleBookCabana}
      />
    </>
  );
}

export default Home;
