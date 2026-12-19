import React, { useEffect, useRef } from 'react';

type RevealVariant = 'up' | 'left' | 'fade' | 'mask' | 'divider';

interface RevealProps {
  children?: React.ReactNode;
  variant?: RevealVariant;
  delay?: number;
  className?: string;
}

const VARIANT_CLASS: Record<RevealVariant, string> = {
  up: 'dt-reveal',
  left: 'dt-reveal-left',
  fade: 'dt-reveal-fade',
  mask: 'dt-reveal-mask',
  divider: 'dt-reveal-divider',
};

/**
 * Lightweight IntersectionObserver reveal wrapper.
 * Progressive enhancement: elements stay visible if IntersectionObserver is unavailable
 * or if reduced motion is requested, and animate only once per page visit.
 */
export function Reveal({
  children,
  variant = 'up',
  delay = 0,
  className = '',
}: RevealProps) {
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;

    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    if (prefersReduced || typeof IntersectionObserver === 'undefined') {
      el.setAttribute('data-dt-visible', 'true');
      return;
    }

    // If element is already inside or above the viewport on mount, reveal immediately without blank flash
    const rect = el.getBoundingClientRect();
    if (rect.top < window.innerHeight * 0.96) {
      el.setAttribute('data-dt-visible', 'true');
      return;
    }

    el.setAttribute('data-dt-ready', 'true');

    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            el.setAttribute('data-dt-visible', 'true');
            observer.disconnect();
            break;
          }
        }
      },
      { threshold: 0.06, rootMargin: '0px 0px -28px 0px' }
    );

    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  const style = delay > 0 ? ({ '--dt-delay': `${delay}ms` } as React.CSSProperties) : undefined;

  return (
    <div ref={ref} style={style} className={`${VARIANT_CLASS[variant]} ${className}`}>
      {children}
    </div>
  );
}
