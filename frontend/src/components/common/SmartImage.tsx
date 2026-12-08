import { useEffect, useRef, useState, type ImgHTMLAttributes } from 'react';
import { ImageOff } from 'lucide-react';
import { resolveMediaUrl } from '@/api/client';

interface SmartImageProps
  extends Omit<ImgHTMLAttributes<HTMLImageElement>, 'src'> {
  src: string;
}

export function SmartImage({
  src,
  alt = '',
  className = '',
  loading = 'lazy',
  ...rest
}: SmartImageProps) {
  const imgRef = useRef<HTMLImageElement | null>(null);
  const resolved = resolveMediaUrl(src);
  const [loaded, setLoaded] = useState(false);
  const [failed, setFailed] = useState(!resolved);

  useEffect(() => {
    setLoaded(false);
    setFailed(!resolved);
  }, [resolved]);

  // Immediately mark loaded if the image is already cached in the browser
  useEffect(() => {
    const img = imgRef.current;
    if (img && img.complete && img.naturalWidth > 0) {
      setLoaded(true);
    }
  }, [resolved]);

  if (!resolved || failed) {
    return (
      <div
        role="img"
        aria-label={alt || 'Image unavailable'}
        className={`flex items-center justify-center bg-forest-900/90 text-cream/40 ${className}`}
      >
        <ImageOff className="h-6 w-6" />
      </div>
    );
  }

  return (
    <img
      ref={imgRef}
      src={resolved}
      alt={alt}
      loading={loading}
      onLoad={() => setLoaded(true)}
      onError={() => {
        setFailed(true);
        setLoaded(true);
      }}
      className={`transition-opacity duration-300 ${
        loaded ? 'opacity-100' : 'opacity-0'
      } ${className}`}
      {...rest}
    />
  );
}
