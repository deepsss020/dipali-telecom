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

// All Reveal blocks that mount together are measured in ONE batch inside requestAnimationFrame
// (all reads first, then all writes). Measuring each block separately inside its own effect forced the
// browser to recalculate layout dozens of times during start-up ("forced reflow").
type Pending = { el: HTMLElement; start: () => void };
let pending: Pending[] = [];
let scheduled = false;

function flushPending() {
  scheduled = false;
  const batch = pending;
  pending = [];
  const limit = window.innerHeight * 0.96; // single layout read for the whole batch
  const tops = batch.map((p) => p.el.getBoundingClientRect().top);
  batch.forEach((p, i) => {
    if (tops[i] < limit) p.el.setAttribute('data-dt-visible', 'true');
    else p.start();
  });
}

function schedule(item: Pending) {
  pending.push(item);
  if (!scheduled) {
    scheduled = true;
    requestAnimationFrame(flushPending);
  }
}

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

    // Blocks already inside (or above) the viewport are shown immediately; the rest animate in when scrolled to.
    // Until the batch has run, blocks stay fully visible, so there is never a blank flash.
    let observer: IntersectionObserver | null = null;
    let cancelled = false;
    schedule({
      el,
      start: () => {
        if (cancelled) return;
        el.setAttribute('data-dt-ready', 'true');
        observer = new IntersectionObserver(
          (entries) => {
            for (const entry of entries) {
              if (entry.isIntersecting) {
                el.setAttribute('data-dt-visible', 'true');
                observer?.disconnect();
                break;
              }
            }
          },
          { threshold: 0.06, rootMargin: '0px 0px -28px 0px' }
        );
        observer.observe(el);
      },
    });
    return () => {
      cancelled = true;
      pending = pending.filter((p) => p.el !== el);
      observer?.disconnect();
    };
  }, []);

  const style = delay > 0 ? ({ '--dt-delay': `${delay}ms` } as React.CSSProperties) : undefined;

  return (
    <div ref={ref} style={style} className={`${VARIANT_CLASS[variant]} ${className}`}>
      {children}
    </div>
  );
}
