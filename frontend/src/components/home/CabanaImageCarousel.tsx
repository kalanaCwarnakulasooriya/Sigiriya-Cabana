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
          initial={{ opacity: 0.4 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0.4 }}
          transition={{ duration: 0.4, ease: 'easeOut' }}
          onClick={onImageClick}
          className={`h-full w-full overflow-hidden ${
            onImageClick ? 'cursor-pointer' : ''
          }`}
        >
          <SmartImage
            src={safeImages[currentIndex]}
            alt={`${alt} — photo ${currentIndex + 1}`}
            className="h-full w-full object-cover transition-transform duration-700 ease-out group-hover:scale-105"
          />
        </motion.div>
      </AnimatePresence>

      {/* Subtle dark bottom gradient for thumbnail & control legibility */}
      <div className="pointer-events-none absolute inset-x-0 bottom-0 h-32 bg-gradient-to-t from-forest-950/85 via-forest-950/35 to-transparent" />

      {/* Bottom Interactive Thumbnail Strip + Arrows & Counter */}
      {safeImages.length > 1 && (
        <div
          onClick={(e) => e.stopPropagation()}
          className="absolute inset-x-0 bottom-0 z-10 flex items-center justify-between gap-3 px-4 pb-3.5 pt-6"
        >
          {/* Clickable Mini-Thumbnails */}
          <div className="flex min-w-0 items-center gap-2 overflow-x-auto py-0.5">
            {safeImages.map((src, idx) => {
              const isActive = idx === currentIndex;
              return (
                <button
                  key={`${src}-${idx}`}
                  type="button"
                  onClick={() => setCurrentIndex(idx)}
                  aria-label={`View photo ${idx + 1} of ${safeImages.length}`}
                  aria-current={isActive ? 'true' : undefined}
                  className={`relative h-11 w-14 shrink-0 overflow-hidden rounded-lg transition-all duration-300 focus:outline-none sm:h-12 sm:w-16 ${
                    isActive
                      ? 'border-2 border-white ring-1 ring-gold-light opacity-100 shadow-md'
                      : 'border border-white/40 opacity-70 hover:border-white/85 hover:opacity-100'
                  }`}
                >
                  <SmartImage
                    src={src}
                    alt={`${alt} thumbnail ${idx + 1}`}
                    className="h-full w-full object-cover"
                  />
                </button>
              );
            })}
          </div>

          {/* Subtle Prev / Counter / Next Control Pill */}
          <div className="flex shrink-0 items-center gap-1 rounded-full border border-white/20 bg-forest-950/60 p-1 text-cream backdrop-blur-md">
            <button
              type="button"
              onClick={goPrev}
              aria-label="Previous cabana photo"
              className="flex h-7 w-7 items-center justify-center rounded-full text-cream/90 transition-colors hover:bg-white/15 hover:text-white"
            >
              <ChevronLeft className="h-3.5 w-3.5" />
            </button>
            <span className="min-w-[2.25rem] text-center text-[11px] font-medium tracking-wider text-cream/95">
              {currentIndex + 1}/{safeImages.length}
            </span>
            <button
              type="button"
              onClick={goNext}
              aria-label="Next cabana photo"
              className="flex h-7 w-7 items-center justify-center rounded-full text-cream/90 transition-colors hover:bg-white/15 hover:text-white"
            >
              <ChevronRight className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
