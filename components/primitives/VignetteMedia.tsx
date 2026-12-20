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

const VIDEO_MOUNT_DEBOUNCE_MS = 250;

function releaseVideoDecoder(video: HTMLVideoElement | null): void {
  if (!video) return;
  video.pause();
  video.removeAttribute('src');
  video.querySelectorAll('source').forEach((source) => {
    source.removeAttribute('src');
  });
  video.load();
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
  const videoRef = useRef<HTMLVideoElement>(null);
  const [inView, setInView] = useState(false);
  const [shouldMountVideo, setShouldMountVideo] = useState(false);
  const [failedUrl, setFailedUrl] = useState<string | null>(null);

  const hasVideo = Boolean(videoWebmUrl || videoMp4Url);
  const hasError = failedUrl === posterUrl;

  // Poster-first lazy visibility tracking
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

  // 250ms scroll-idle debounce before mounting <video> elements during rapid corridor scrolling
  useEffect(() => {
    if (!hasVideo || !inView || hasError) {
      setShouldMountVideo(false);
      return;
    }

    let timer: ReturnType<typeof setTimeout> | null = null;

    const scheduleMount = () => {
      if (timer) clearTimeout(timer);
      timer = setTimeout(() => {
        setShouldMountVideo(true);
      }, VIDEO_MOUNT_DEBOUNCE_MS);
    };

    const handleScroll = () => {
      setShouldMountVideo(false);
      scheduleMount();
    };

    scheduleMount();
    window.addEventListener('scroll', handleScroll, { passive: true });

    return () => {
      if (timer) clearTimeout(timer);
      window.removeEventListener('scroll', handleScroll);
    };
  }, [hasVideo, inView, hasError]);

  // Explicit hardware decoder memory release on out-of-view or unmount
  useEffect(() => {
    const videoEl = videoRef.current;
    if (!shouldMountVideo) {
      releaseVideoDecoder(videoEl);
      return;
    }

    return () => {
      releaseVideoDecoder(videoEl);
    };
  }, [shouldMountVideo, videoWebmUrl, videoMp4Url]);

  const isVideoActive = hasVideo && shouldMountVideo && !hasError;

  return (
    <div
      ref={containerRef}
      data-slot={slot}
      data-state={
        hasVideo ? (isVideoActive ? 'playing-live' : 'poster-first') : undefined
      }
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

      {isVideoActive ? (
        <video
          ref={videoRef}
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
