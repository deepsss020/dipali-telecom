import React, { useEffect, useState } from 'react';
import { Smartphone } from 'lucide-react';
import { IMAGE_VARIANTS } from '../shared/imageVariants';

const LOCAL_JPG = /^\/src\/assets\/images\/([\w-]+)\.jpg$/;

/** Responsive WebP candidates for a bundled JPG, or null for any other image (external/admin-added), which is shown as before. */
export function webpSrcSet(src: string): string | null {
  const match = LOCAL_JPG.exec(src);
  const widths = match ? IMAGE_VARIANTS[match[1]] : undefined;
  if (!match || !widths) return null;
  return widths.map((w) => `/src/assets/images/${match[1]}-${w}.webp ${w}w`).join(', ');
}

interface ResilientImageProps {
  src?: string;
  alt: string;
  className?: string;
  loading?: 'lazy' | 'eager';
  fetchPriority?: 'high' | 'low' | 'auto';
  decoding?: 'async' | 'sync' | 'auto';
  fallbackLabel?: string;
  /** CSS `sizes` hint: how wide the picture is on screen, so the browser downloads the smallest sufficient file. */
  sizes?: string;
}

export function ResilientImage({
  src,
  alt,
  className = '',
  loading = 'lazy',
  fetchPriority = 'auto',
  decoding = 'async',
  fallbackLabel,
  sizes = '100vw',
}: ResilientImageProps) {
  const [errored, setErrored] = useState(false);

  useEffect(() => {
    setErrored(false);
  }, [src]);

  if (!src || errored) {
    return (
      <div
        role="img"
        aria-label={alt}
        className={`flex flex-col items-center justify-center bg-[#F4F3EF] text-[#71717A] border border-[#E4E4E7] ${className}`}
      >
        <Smartphone className="w-8 h-8 text-[#EA580C] mb-2" strokeWidth={1.5} />
        <span className="text-xs font-medium px-3 text-center">
          {fallbackLabel || alt}
        </span>
      </div>
    );
  }

  const srcSet = webpSrcSet(src);
  const img = (
    <img
      src={src}
      alt={alt}
      loading={loading}
      decoding={decoding}
      fetchPriority={fetchPriority}
      referrerPolicy="no-referrer"
      onError={() => setErrored(true)}
      className={className}
    />
  );
  if (!srcSet) return img;
  return (
    <picture className="contents">
      <source type="image/webp" srcSet={srcSet} sizes={sizes} />
      {img}
    </picture>
  );
}
