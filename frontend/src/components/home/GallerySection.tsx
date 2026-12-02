import { useEffect, useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  Camera,
  ChevronLeft,
  ChevronRight,
  Expand,
  X,
} from 'lucide-react';
import { SmartImage } from '@/components/common/SmartImage';
import type { Cabana } from '@/types';

type GalleryCategory = 'All' | 'Cabana' | 'Nature & Views' | 'Dining';

interface GalleryPhoto {
  id: string;
  src: string;
  title: string;
  category: Exclude<GalleryCategory, 'All'>;
  aspectClass?: string;
}

const CATEGORIES: GalleryCategory[] = [
  'All',
  'Cabana',
  'Nature & Views',
  'Dining',
];

const CURATED_PHOTOS: GalleryPhoto[] = [
  {
    id: 'curated-cabana-1',
    src: 'https://images.unsplash.com/photo-1582719478250-c89cae4dc85b?auto=format&fit=crop&w=1400&q=80',
    title: 'Reclaimed Teak Bedroom Sanctuary',
    category: 'Cabana',
    aspectClass: 'sm:row-span-2',
  },
  {
    id: 'curated-nature-1',
    src: 'https://images.unsplash.com/photo-1588598198321-9735fd52df55?auto=format&fit=crop&w=1400&q=80',
    title: 'Morning Mist Over Sigiriya Lion Rock',
    category: 'Nature & Views',
  },
  {
    id: 'curated-dining-1',
    src: 'https://images.unsplash.com/photo-1596797038530-2c107229654b?auto=format&fit=crop&w=1400&q=80',
    title: 'Heirloom Clay-Pot Sri Lankan Rice & Curry',
    category: 'Dining',
  },
  {
    id: 'curated-cabana-2',
    src: 'https://images.unsplash.com/photo-1540541338287-41700207dee6?auto=format&fit=crop&w=1400&q=80',
    title: 'Private Plunge Pool & Sun Deck',
    category: 'Cabana',
  },
  {
    id: 'curated-nature-2',
    src: 'https://images.unsplash.com/photo-1506744038136-46273834b3fb?auto=format&fit=crop&w=1400&q=80',
    title: 'Golden Hour Canopy & Tranquil Lakes',
    category: 'Nature & Views',
    aspectClass: 'sm:row-span-2',
  },
  {
    id: 'curated-dining-2',
    src: 'https://images.unsplash.com/photo-1533089860892-a7c6f0a88666?auto=format&fit=crop&w=1400&q=80',
    title: 'Organic Ceylon Breakfast on the Veranda',
    category: 'Dining',
  },
  {
    id: 'curated-cabana-3',
    src: 'https://images.unsplash.com/photo-1571896349842-33c89424de2d?auto=format&fit=crop&w=1400&q=80',
    title: 'Lantern-Lit Evening Pavilion',
    category: 'Cabana',
  },
  {
    id: 'curated-nature-3',
    src: 'https://images.unsplash.com/photo-1564760055775-d63b17a55c44?auto=format&fit=crop&w=1400&q=80',
    title: 'Wild Elephants of Minneriya Reserve',
    category: 'Nature & Views',
  },
  {
    id: 'curated-dining-3',
    src: 'https://images.unsplash.com/photo-1544787219-7f47ccb76574?auto=format&fit=crop&w=1400&q=80',
    title: 'High-Grown Single-Estate Ceylon Tea Ritual',
    category: 'Dining',
  },
];

interface GallerySectionProps {
  cabanas: Cabana[];
}

export function GallerySection({ cabanas }: GallerySectionProps) {
  const [activeCategory, setActiveCategory] = useState<GalleryCategory>('All');
  const [lightboxIndex, setLightboxIndex] = useState<number | null>(null);

  // Merge uploaded/dynamic cabana photos (deduplicated) with curated sanctuary photography
  const allPhotos = useMemo<GalleryPhoto[]>(() => {
    const seen = new Set<string>();
    const dynamicCabanaPhotos: GalleryPhoto[] = [];

    for (const cabana of cabanas) {
      cabana.images.forEach((img, idx) => {
        if (img && !seen.has(img)) {
          seen.add(img);
          dynamicCabanaPhotos.push({
            id: `cabana-${cabana._id}-${idx}`,
            src: img,
            title: `${cabana.name} — View ${idx + 1}`,
            category: 'Cabana',
            aspectClass: idx === 0 ? 'sm:row-span-2' : undefined,
          });
        }
      });
    }

    const combined: GalleryPhoto[] = [...dynamicCabanaPhotos.slice(0, 4)];
    for (const photo of CURATED_PHOTOS) {
      if (!seen.has(photo.src)) {
        seen.add(photo.src);
        combined.push(photo);
      }
    }

    return combined;
  }, [cabanas]);

  const filteredPhotos = useMemo(() => {
    if (activeCategory === 'All') return allPhotos;
    return allPhotos.filter((p) => p.category === activeCategory);
  }, [allPhotos, activeCategory]);

  // Keyboard navigation for Lightbox
  useEffect(() => {
    if (lightboxIndex === null) return;

    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setLightboxIndex(null);
      } else if (e.key === 'ArrowRight') {
        setLightboxIndex((prev) =>
          prev === null ? null : (prev + 1) % filteredPhotos.length
        );
      } else if (e.key === 'ArrowLeft') {
        setLightboxIndex((prev) =>
          prev === null
            ? null
            : (prev - 1 + filteredPhotos.length) % filteredPhotos.length
        );
      }
    };

    document.body.style.overflow = 'hidden';
    window.addEventListener('keydown', handleKey);
    return () => {
      document.body.style.overflow = '';
      window.removeEventListener('keydown', handleKey);
    };
  }, [lightboxIndex, filteredPhotos.length]);

  const activePhoto =
    lightboxIndex !== null ? filteredPhotos[lightboxIndex] ?? null : null;

  return (
    <section id="gallery" className="scroll-mt-20 py-20 lg:py-28">
      <div className="container-luxury">
        {/* Heading */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, amount: 0.25 }}
          transition={{ duration: 0.6 }}
          className="mx-auto max-w-2xl text-center"
        >
          <span className="eyebrow-label">
            <Camera className="h-3.5 w-3.5" />
            Visual Journal
          </span>
          <h2 className="mt-3 font-serif text-4xl font-medium text-forest sm:text-5xl">
            Moments at the Sanctuary
          </h2>
          <p className="mt-4 text-sm leading-relaxed text-charcoal-muted sm:text-base">
            Step inside our architectural timber cabanas, misty morning views
            toward Lion Rock, and open-air island dining.
          </p>
        </motion.div>

        {/* Filter Tabs */}
        <div className="mt-10 flex flex-wrap items-center justify-center gap-2">
          {CATEGORIES.map((category) => {
            const isActive = activeCategory === category;
            return (
              <button
                key={category}
                type="button"
                onClick={() => {
                  setActiveCategory(category);
                  setLightboxIndex(null);
                }}
                className={`relative rounded-full px-5 py-2 text-xs font-semibold tracking-wide transition-colors sm:text-sm ${
                  isActive
                    ? 'text-cream'
                    : 'border border-forest/12 bg-white text-forest/75 hover:border-forest/30 hover:text-forest'
                }`}
              >
                {isActive && (
                  <motion.span
                    layoutId="gallery-filter-pill"
                    transition={{ type: 'spring', stiffness: 400, damping: 32 }}
                    className="absolute inset-0 rounded-full bg-forest shadow-luxury-sm"
                  />
                )}
                <span className="relative z-10">{category}</span>
              </button>
            );
          })}
        </div>

        {/* Responsive Masonry-Inspired Bento Grid */}
        <motion.div
          layout
          className="mt-12 grid auto-rows-[220px] grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3"
        >
          <AnimatePresence mode="popLayout">
            {filteredPhotos.map((photo, index) => (
              <motion.button
                key={photo.id}
                layout
                type="button"
                initial={{ opacity: 0, scale: 0.96 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.95 }}
                transition={{ duration: 0.35 }}
                onClick={() => setLightboxIndex(index)}
                className={`group relative overflow-hidden rounded-2xl bg-forest-900 text-left shadow-luxury-sm focus:outline-none focus:ring-2 focus:ring-terracotta ${
                  activeCategory === 'All' && photo.aspectClass
                    ? photo.aspectClass
                    : ''
                }`}
              >
                <SmartImage
                  src={photo.src}
                  alt={photo.title}
                  className="h-full w-full object-cover transition-transform duration-700 group-hover:scale-105"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-forest-950/80 via-forest-950/15 to-transparent opacity-80 transition-opacity duration-300 group-hover:opacity-95" />

                <div className="absolute right-3.5 top-3.5 flex h-9 w-9 items-center justify-center rounded-full border border-white/25 bg-forest-950/50 text-cream opacity-0 backdrop-blur-md transition-all duration-300 group-hover:opacity-100">
                  <Expand className="h-4 w-4" />
                </div>

                <div className="absolute inset-x-4 bottom-4">
                  <span className="inline-block rounded-full bg-white/15 px-2.5 py-0.5 text-[10px] font-semibold uppercase tracking-[0.18em] text-gold-light backdrop-blur-sm">
                    {photo.category}
                  </span>
                  <p className="mt-1.5 font-serif text-xl font-medium text-cream">
                    {photo.title}
                  </p>
                </div>
              </motion.button>
            ))}
          </AnimatePresence>
        </motion.div>
      </div>

      {/* Full-Screen Lightbox Preview Modal */}
      <AnimatePresence>
        {activePhoto && lightboxIndex !== null && (
          <motion.div
            role="dialog"
            aria-modal="true"
            aria-label={`Gallery preview: ${activePhoto.title}`}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setLightboxIndex(null)}
            className="fixed inset-0 z-50 flex items-center justify-center bg-forest-950/95 p-4 backdrop-blur-md sm:p-8"
          >
            {/* Close Button */}
            <button
              type="button"
              onClick={() => setLightboxIndex(null)}
              aria-label="Close lightbox"
              className="absolute right-5 top-5 z-20 flex h-11 w-11 items-center justify-center rounded-full border border-white/20 bg-white/10 text-cream transition-colors hover:bg-white/20"
            >
              <X className="h-5 w-5" />
            </button>

            {/* Counter */}
            <div className="absolute left-5 top-6 z-20 rounded-full border border-white/15 bg-white/10 px-3.5 py-1.5 text-xs font-medium text-cream">
              {lightboxIndex + 1} / {filteredPhotos.length}
            </div>

            {/* Prev / Next */}
            {filteredPhotos.length > 1 && (
              <>
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    setLightboxIndex(
                      (lightboxIndex - 1 + filteredPhotos.length) %
                        filteredPhotos.length
                    );
                  }}
                  aria-label="Previous image"
                  className="absolute left-4 top-1/2 z-20 flex h-11 w-11 -translate-y-1/2 items-center justify-center rounded-full border border-white/20 bg-white/10 text-cream transition-colors hover:bg-white/20 sm:left-8"
                >
                  <ChevronLeft className="h-5 w-5" />
                </button>
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    setLightboxIndex(
                      (lightboxIndex + 1) % filteredPhotos.length
                    );
                  }}
                  aria-label="Next image"
                  className="absolute right-4 top-1/2 z-20 flex h-11 w-11 -translate-y-1/2 items-center justify-center rounded-full border border-white/20 bg-white/10 text-cream transition-colors hover:bg-white/20 sm:right-8"
                >
                  <ChevronRight className="h-5 w-5" />
                </button>
              </>
            )}

            {/* Image Stage */}
            <motion.div
              key={activePhoto.id}
              initial={{ opacity: 0, scale: 0.96 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.96 }}
              transition={{ duration: 0.25 }}
              onClick={(e) => e.stopPropagation()}
              className="relative flex max-h-[85vh] max-w-5xl flex-col items-center"
            >
              <SmartImage
                src={activePhoto.src}
                alt={activePhoto.title}
                className="max-h-[75vh] w-auto rounded-2xl object-contain shadow-2xl"
              />
              <div className="mt-4 text-center">
                <span className="text-[11px] font-semibold uppercase tracking-[0.22em] text-gold-light">
                  {activePhoto.category}
                </span>
                <p className="mt-1 font-serif text-2xl font-medium text-cream">
                  {activePhoto.title}
                </p>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </section>
  );
}
