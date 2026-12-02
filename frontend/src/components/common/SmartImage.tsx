import { useEffect, useState, type ImgHTMLAttributes } from 'react';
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
  ...rest
}: SmartImageProps) {
  const resolved = resolveMediaUrl(src) || fallbackSrc;
  const [currentSrc, setCurrentSrc] = useState(resolved);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    const next = resolveMediaUrl(src) || fallbackSrc;
    setCurrentSrc(next);
    setLoaded(false);
  }, [src, fallbackSrc]);

  return (
    <img
      src={currentSrc}
      alt={alt}
      loading="lazy"
      onLoad={() => setLoaded(true)}
      onError={() => {
        if (currentSrc !== fallbackSrc) {
          setCurrentSrc(fallbackSrc);
        }
        setLoaded(true);
      }}
      className={`transition-opacity duration-500 ${
        loaded ? 'opacity-100' : 'opacity-0'
      } ${className}`}
      {...rest}
    />
  );
}
