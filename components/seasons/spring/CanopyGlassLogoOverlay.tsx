'use client';

import React, { useEffect, useRef, useState } from 'react';
import { motion, useMotionValueEvent, useTransform, type MotionValue } from 'motion/react';

interface CanopyGlassLogoOverlayProps {
  /** Isolated scroll progress scoped strictly to #canopy-intro (0.00 -> 1.00). */
  introProgress: MotionValue<number>;
}

const UNMOUNT_PROGRESS_THRESHOLD = 0.70;

/**
 * Landing page brand emblem overlay mounted at z-[28]:
 * - Strictly in front of CanopyGateIntro (z-[25])
 * - Strictly below ScrollPartingHeadline (z-30) and HudHeader (z-40)
 * - Uses the New Normal botanical circular emblem with subtle cursor 3D tilt (zero WebGL overhead)
 * - Smoothly fades & scales out across introProgress 0.00 -> 0.65
 * - Unmounts completely once introProgress >= 0.70
 * - Respects prefers-reduced-motion: reduce
 */
export function CanopyGlassLogoOverlay({
  introProgress,
}: CanopyGlassLogoOverlayProps) {
  const [isMounted, setIsMounted] = useState(
    () => introProgress.get() < UNMOUNT_PROGRESS_THRESHOLD
  );
  const [reducedMotion, setReducedMotion] = useState(false);
  const tiltRef = useRef<HTMLDivElement>(null);
  const targetRef = useRef<[number, number]>([0, 0]);
  const currentRef = useRef<[number, number]>([0, 0]);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    const update = () => setReducedMotion(mq.matches);
    update();
    mq.addEventListener?.('change', update);
    return () => mq.removeEventListener?.('change', update);
  }, []);

  useEffect(() => {
    if (reducedMotion || !isMounted) {
      targetRef.current = [0, 0];
      currentRef.current = [0, 0];
      if (tiltRef.current) {
        tiltRef.current.style.transform = 'perspective(900px) rotateX(0deg) rotateY(0deg)';
      }
      return;
    }

    let rafId = 0;
    let lastTime = performance.now();

    const tick = (now: number) => {
      const dt = Math.min((now - lastTime) / 1000, 0.05);
      lastTime = now;

      const [tx, ty] = targetRef.current;
      const [cx, cy] = currentRef.current;
      const factor = 1 - Math.exp(-6.0 * dt);
      const nx = cx + (tx - cx) * factor;
      const ny = cy + (ty - cy) * factor;
      currentRef.current = [nx, ny];

      if (tiltRef.current) {
        const rotX = (-ny * 10).toFixed(2);
        const rotY = (nx * 12).toFixed(2);
        tiltRef.current.style.transform = `perspective(900px) rotateX(${rotX}deg) rotateY(${rotY}deg)`;
      }

      rafId = window.requestAnimationFrame(tick);
    };

    const onPointerMove = (e: PointerEvent) => {
      const vw = Math.max(1, window.innerWidth);
      const vh = Math.max(1, window.innerHeight);
      const nx = (e.clientX / vw) * 2 - 1;
      const ny = -((e.clientY / vh) * 2 - 1);
      targetRef.current = [
        Math.max(-1, Math.min(1, nx)),
        Math.max(-1, Math.min(1, ny)),
      ];
    };

    const onPointerLeave = () => {
      targetRef.current = [0, 0];
    };

    rafId = window.requestAnimationFrame(tick);
    window.addEventListener('pointermove', onPointerMove, { passive: true });
    document.addEventListener('pointerleave', onPointerLeave, { passive: true });

    return () => {
      window.cancelAnimationFrame(rafId);
      window.removeEventListener('pointermove', onPointerMove);
      document.removeEventListener('pointerleave', onPointerLeave);
    };
  }, [reducedMotion, isMounted]);

  useMotionValueEvent(introProgress, 'change', (latest) => {
    const shouldBeMounted = latest < UNMOUNT_PROGRESS_THRESHOLD;
    setIsMounted((prev) => (prev === shouldBeMounted ? prev : shouldBeMounted));
  });

  const logoOpacity = useTransform(introProgress, [0, 0.42, 0.65], [1, 0.85, 0]);
  const logoScale = useTransform(introProgress, [0, 0.65], [1, 0.86]);

  if (!isMounted) return null;

  return (
    <motion.div
      aria-hidden="true"
      data-slot="canopy-glass-logo-overlay"
      style={{
        opacity: logoOpacity,
        scale: logoScale,
      }}
      className="fixed inset-0 z-[28] flex items-center justify-center pointer-events-none overflow-x-clip select-none will-change-transform"
    >
      <div
        ref={tiltRef}
        className="w-[min(82vw,360px)] h-[min(82vw,360px)] sm:w-[min(58vh,460px)] sm:h-[min(58vh,460px)] md:w-[min(60vh,500px)] md:h-[min(60vh,500px)] flex items-center justify-center will-change-transform"
      >
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src="/images/new-normal-logo.svg"
          alt="New Normal Vegan"
          draggable={false}
          className="block w-full h-full object-contain select-none drop-shadow-[0_18px_36px_rgba(4,10,7,0.85)]"
        />
      </div>
    </motion.div>
  );
}

export default CanopyGlassLogoOverlay;
