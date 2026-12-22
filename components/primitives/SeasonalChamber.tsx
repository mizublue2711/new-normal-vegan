'use client';

import React, { useEffect, useRef, useState } from 'react';
import { cn } from '@/lib/utils';

interface SeasonalChamberProps {
  /** Stable DOM id for the season wrapper (e.g. "season-spring"). */
  id: string;
  /** Accessible label for the chamber. */
  ariaLabel?: string;
  /** Fallback minHeight used before the first ResizeObserver measurement. */
  defaultMinHeight?: string;
  /** IntersectionObserver rootMargin controlling mount/unmount hysteresis. */
  rootMargin?: string;
  /** Mount children on initial render (true for Spring so scrollY=0 renders immediately). */
  initiallyMounted?: boolean;
  /** Extra classes (strictly avoid overflow-hidden or transform). */
  className?: string;
  children: React.ReactNode;
}

/**
 * Isolated seasonal RAM lifecycle wrapper:
 * - Observes proximity via IntersectionObserver with generous rootMargin (default 120% 0px).
 * - Measures exact rendered height via ResizeObserver before unmounting out-of-view children.
 * - Preserves `minHeight` in pixels when unmounted so scroll position & downstream ScrollTrigger
 *   offsets never jump when heavy canvas/GPU layers (like Spring's 222-frame sequence) unmount.
 */
export function SeasonalChamber({
  id,
  ariaLabel,
  defaultMinHeight = '100vh',
  rootMargin = '120% 0px',
  initiallyMounted = false,
  className,
  children,
}: SeasonalChamberProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const innerRef = useRef<HTMLDivElement>(null);
  const [isMounted, setIsMounted] = useState(initiallyMounted);
  const [lockedHeightPx, setLockedHeightPx] = useState<number | null>(null);

  // Track viewport proximity with generous vertical buffer.
  useEffect(() => {
    const el = containerRef.current;
    if (!el || typeof IntersectionObserver === 'undefined') {
      setIsMounted(true);
      return;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        const entry = entries[0];
        if (!entry) return;
        if (entry.isIntersecting) {
          setIsMounted(true);
        } else {
          // Snapshot exact natural content height right before unmounting children.
          const measured = (innerRef.current ?? el).getBoundingClientRect().height;
          if (measured > 0) {
            setLockedHeightPx(measured);
          }
          setIsMounted(false);
        }
      },
      {
        root: null,
        rootMargin,
        threshold: 0,
      }
    );

    observer.observe(el);
    return () => observer.disconnect();
  }, [rootMargin]);

  // Continuously track natural inner content height while mounted so height lock
  // never self-ratchets to a stale larger minHeight across viewport resizes.
  useEffect(() => {
    if (!isMounted) return;
    const contentEl = innerRef.current;
    if (!contentEl || typeof ResizeObserver === 'undefined') return;

    const updateHeight = () => {
      const h = contentEl.getBoundingClientRect().height;
      if (h > 0) {
        setLockedHeightPx(h);
      }
    };

    const rafId = window.requestAnimationFrame(updateHeight);
    const resizeObserver = new ResizeObserver(updateHeight);
    resizeObserver.observe(contentEl);

    return () => {
      window.cancelAnimationFrame(rafId);
      resizeObserver.disconnect();
    };
  }, [isMounted]);

  return (
    <div
      ref={containerRef}
      id={id}
      aria-label={ariaLabel}
      data-slot="seasonal-chamber"
      data-season-mounted={isMounted ? 'true' : 'false'}
      data-locked-height={lockedHeightPx ? Math.round(lockedHeightPx) : undefined}
      style={{
        minHeight: isMounted
          ? undefined
          : lockedHeightPx !== null && lockedHeightPx > 0
            ? `${Math.ceil(lockedHeightPx)}px`
            : defaultMinHeight,
      }}
      className={cn('relative w-full overflow-x-clip bg-transparent', className)}
    >
      {isMounted ? (
        <div ref={innerRef} className="w-full overflow-x-clip">
          {children}
        </div>
      ) : null}
    </div>
  );
}
