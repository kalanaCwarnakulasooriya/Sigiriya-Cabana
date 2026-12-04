import { useEffect, useRef, useState, type ImgHTMLAttributes } from 'react';
import { resolveMediaUrl } from '@/api/client';

const FALLBACK_RESORT_IMAGE =
  'https://images.unsplash.com/photo-1582719478250-c89cae4dc85b?auto=format&fit=crop&w=1400&q=80';

interface SmartImageProps
  extends Omit<ImgHTMLAttributes<HTMLImageElement>, 'src'> {
  src: string;
  fallbackSrc?: string;
}

export function SmartImage({
  src,
  fallbackSrc = FALLBACK_RESORT_IMAGE,
  alt = '',
  className = '',
  loading = 'lazy',
  ...rest
}: SmartImageProps) {
  const imgRef = useRef<HTMLImageElement | null>(null);
  const resolved = resolveMediaUrl(src) || fallbackSrc;
  const [currentSrc, setCurrentSrc] = useState(resolved);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    const next = resolveMediaUrl(src) || fallbackSrc;
    if (next !== currentSrc) {
      setCurrentSrc(next);
      setLoaded(false);
    }
  }, [src, fallbackSrc, currentSrc]);

  // Immediately mark loaded if the image is already cached in the browser
  useEffect(() => {
    const img = imgRef.current;
    if (img && img.complete && img.naturalWidth > 0) {
      setLoaded(true);
    }
  }, [currentSrc]);

  return (
    <img
      ref={imgRef}
      src={currentSrc}
      alt={alt}
      loading={loading}
      onLoad={() => setLoaded(true)}
      onError={() => {
        if (currentSrc !== fallbackSrc) {
          setCurrentSrc(fallbackSrc);
        } else {
          setLoaded(true);
        }
      }}
      className={`transition-opacity duration-300 ${
        loaded ? 'opacity-100' : 'opacity-0'
      } ${className}`}
      {...rest}
    />
  );
}
