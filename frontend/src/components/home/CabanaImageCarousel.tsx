import { useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { SmartImage } from '@/components/common/SmartImage';

interface CabanaImageCarouselProps {
  images: string[];
  alt: string;
  heightClass?: string;
  onImageClick?: () => void;
}

const DEFAULT_FALLBACK_IMAGES = [
  'https://images.unsplash.com/photo-1582719478250-c89cae4dc85b?auto=format&fit=crop&w=1400&q=80',
];

export function CabanaImageCarousel({
  images,
  alt,
  heightClass = 'h-72 sm:h-96 lg:h-full',
  onImageClick,
}: CabanaImageCarouselProps) {
  const safeImages = images.length > 0 ? images : DEFAULT_FALLBACK_IMAGES;
  const [currentIndex, setCurrentIndex] = useState(0);

  const goPrev = () => {
    setCurrentIndex((prev) => (prev === 0 ? safeImages.length - 1 : prev - 1));
  };

  const goNext = () => {
    setCurrentIndex((prev) => (prev === safeImages.length - 1 ? 0 : prev + 1));
  };

  return (
    <div
      className={`group relative w-full overflow-hidden bg-forest-900 ${heightClass}`}
    >
      <AnimatePresence mode="wait">
        <motion.div
          key={`${safeImages[currentIndex]}-${currentIndex}`}
          initial={{ opacity: 0.35, scale: 1.03 }}
          animate={{ opacity: 1, scale: 1 }}
          exit={{ opacity: 0.35 }}
          transition={{ duration: 0.45, ease: 'easeOut' }}
          onClick={onImageClick}
          className={`h-full w-full ${onImageClick ? 'cursor-pointer' : ''}`}
        >
          <SmartImage
            src={safeImages[currentIndex]}
            alt={`${alt} — photo ${currentIndex + 1}`}
            className="h-full w-full object-cover"
          />
        </motion.div>
      </AnimatePresence>

      {/* Subtle bottom vignette for dot legibility */}
      <div className="pointer-events-none absolute inset-x-0 bottom-0 h-24 bg-gradient-to-t from-forest-950/65 to-transparent" />

      {safeImages.length > 1 && (
        <>
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              goPrev();
            }}
            aria-label="Previous cabana photo"
            className="absolute left-3 top-1/2 flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-full border border-white/25 bg-forest-950/55 text-cream backdrop-blur-md transition-all hover:bg-forest-950/80 sm:opacity-0 sm:group-hover:opacity-100"
          >
            <ChevronLeft className="h-4 w-4" />
          </button>

          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              goNext();
            }}
            aria-label="Next cabana photo"
            className="absolute right-3 top-1/2 flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-full border border-white/25 bg-forest-950/55 text-cream backdrop-blur-md transition-all hover:bg-forest-950/80 sm:opacity-0 sm:group-hover:opacity-100"
          >
            <ChevronRight className="h-4 w-4" />
          </button>

          {/* Counter Pill */}
          <div className="absolute right-4 top-4 rounded-full border border-white/20 bg-forest-950/55 px-2.5 py-1 text-[11px] font-medium text-cream backdrop-blur-md">
            {currentIndex + 1} / {safeImages.length}
          </div>

          {/* Dot Indicators */}
          <div className="absolute bottom-4 left-1/2 flex -translate-x-1/2 items-center gap-1.5">
            {safeImages.map((_, idx) => (
              <button
                key={idx}
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  setCurrentIndex(idx);
                }}
                aria-label={`View photo ${idx + 1}`}
                className={`h-2 rounded-full transition-all duration-300 ${
                  idx === currentIndex
                    ? 'w-6 bg-gold-light'
                    : 'w-2 bg-white/55 hover:bg-white/85'
                }`}
              />
            ))}
          </div>
        </>
      )}
    </div>
  );
}
