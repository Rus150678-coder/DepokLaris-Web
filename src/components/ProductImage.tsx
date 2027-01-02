import { useEffect, useState } from 'react';
import { Package } from 'lucide-react';
import { safeUrl } from '../lib/format';
import { getCatalogProductPhoto } from '../lib/productPhotos';

interface ProductImageProps {
  productId?: string | null;
  src?: string | null;
  fallbackSrc?: string | null;
  emoji?: string | null;
  alt: string;
  className?: string;
  emojiSizeClass?: string;
}

export function ProductImage({
  productId,
  src,
  fallbackSrc,
  emoji,
  alt,
  className = '',
  emojiSizeClass = 'text-4xl',
}: ProductImageProps) {
  const primary = safeUrl(src);
  const secondary = safeUrl(fallbackSrc);
  const catalogFallback = getCatalogProductPhoto(productId, alt);
  const [activeSrc, setActiveSrc] = useState<string | null>(
    primary || secondary || catalogFallback
  );

  useEffect(() => {
    setActiveSrc(primary || secondary || catalogFallback);
  }, [primary, secondary, catalogFallback]);

  const handleError = () => {
    if (activeSrc && secondary && activeSrc !== secondary && activeSrc !== catalogFallback) {
      setActiveSrc(secondary);
    } else if (activeSrc && catalogFallback && activeSrc !== catalogFallback) {
      setActiveSrc(catalogFallback);
    } else {
      setActiveSrc(null);
    }
  };

  if (!activeSrc) {
    return (
      <div
        className={`flex flex-col items-center justify-center bg-[#ECFDF5] text-[#0B8A4B] ${className}`}
        role="img"
        aria-label={alt}
      >
        {emoji && emoji.trim() ? (
          <span className={`leading-none select-none ${emojiSizeClass}`} aria-hidden="true">
            {emoji}
          </span>
        ) : (
          <Package className="h-8 w-8 stroke-[1.5] text-[#0B8A4B]/60" aria-hidden="true" />
        )}
      </div>
    );
  }

  return (
    <img
      src={activeSrc}
      alt={alt}
      referrerPolicy="no-referrer"
      onError={handleError}
      className={`object-cover ${className}`}
    />
  );
}
