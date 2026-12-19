'use client';

import React, { useEffect, useRef, useState } from 'react';
import { Sprout } from 'lucide-react';
import { cn } from '@/lib/utils';

interface VignetteMediaProps {
  posterUrl: string;
  alt: string;
  videoWebmUrl?: string;
  videoMp4Url?: string;
  className?: string;
  imageClassName?: string;
  vignette?: boolean;
  priority?: boolean;
  fallbackTitle?: string;
  slot?: string;
}

export function VignetteMedia({
  posterUrl,
  alt,
  videoWebmUrl,
  videoMp4Url,
  className,
  imageClassName,
  vignette = true,
  priority = false,
  fallbackTitle,
  slot,
}: VignetteMediaProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [inView, setInView] = useState(false);
  const [failedUrl, setFailedUrl] = useState<string | null>(null);

  const hasVideo = Boolean(videoWebmUrl || videoMp4Url);
  const hasError = failedUrl === posterUrl;

  // Poster-first lazy video mounting with IntersectionObserver src unloading
  useEffect(() => {
    if (!hasVideo || !containerRef.current) return;
    if (typeof IntersectionObserver === 'undefined') return;

    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          setInView(entry.isIntersecting);
        }
      },
      { rootMargin: '120px 0px', threshold: 0.05 }
    );

    observer.observe(containerRef.current);
    return () => observer.disconnect();
  }, [hasVideo]);

  return (
    <div
      ref={containerRef}
      data-slot={slot}
      data-state={hasVideo ? (inView ? 'playing-live' : 'poster-first') : undefined}
      className={cn(
        'relative w-full h-full overflow-hidden bg-botanical',
        className
      )}
    >
      {hasError ? (
        <div
          className="w-full h-full flex flex-col items-center justify-center gap-gutter-sm bg-leaf border border-moss p-gutter-md text-center"
          role="img"
          aria-label={alt}
        >
          <Sprout className="w-6 h-6 text-sage" strokeWidth={1.25} />
          {fallbackTitle ? (
            <span className="type-telemetry-tag text-sage">{fallbackTitle}</span>
          ) : null}
        </div>
      ) : (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={posterUrl}
          alt={alt}
          loading={priority ? 'eager' : 'lazy'}
          decoding={priority ? 'sync' : 'async'}
          referrerPolicy="no-referrer"
          onError={() => setFailedUrl(posterUrl)}
          className={cn(
            'w-full h-full object-cover transition-opacity duration-300',
            vignette && 'photo-vignette-mask',
            imageClassName
          )}
        />
      )}

      {hasVideo && inView && !hasError ? (
        <video
          autoPlay
          muted
          loop
          playsInline
          poster={posterUrl}
          aria-label={alt}
          className={cn(
            'absolute inset-0 w-full h-full object-cover pointer-events-none',
            vignette && 'photo-vignette-mask',
            imageClassName
          )}
        >
          {videoWebmUrl ? <source src={videoWebmUrl} type="video/webm" /> : null}
          {videoMp4Url ? <source src={videoMp4Url} type="video/mp4" /> : null}
        </video>
      ) : null}
    </div>
  );
}
