import React, { useEffect, useRef, useState } from 'react';
import { AltArrowRightIcon } from '@solar-icons/react/dynamic';
import { SolarIcon } from './SolarIcon';
import LoadingSpinner from './LoadingSpinner';
import { triggerHaptic } from '../lib/haptics';
import { playSound } from '../lib/sounds';

interface SlideToConfirmBarProps {
  id?: string;
  label: string;
  loadingLabel?: string;
  disabled?: boolean;
  onConfirm: () => void;
  className?: string;
}

const THUMB_SIZE = 44;
const TRACK_PAD = 4;
const CONFIRM_THRESHOLD = 0.78;

export default function SlideToConfirmBar({
  id,
  label,
  loadingLabel,
  disabled = false,
  onConfirm,
  className = '',
}: SlideToConfirmBarProps) {
  const trackRef = useRef<HTMLDivElement>(null);
  const draggingRef = useRef(false);
  const startXRef = useRef(0);
  const maxTravelRef = useRef(0);
  const progressRef = useRef(0);
  const confirmedRef = useRef(false);
  const resetTimerRef = useRef<number | null>(null);

  const [isDragging, setIsDragging] = useState(false);
  const [dragX, setDragX] = useState(0);
  const [progress, setProgress] = useState(0);

  useEffect(() => {
    if (!disabled && confirmedRef.current) {
      confirmedRef.current = false;
      setDragX(0);
      setProgress(0);
      progressRef.current = 0;
    }
  }, [disabled]);

  useEffect(() => {
    return () => {
      if (resetTimerRef.current !== null) {
        window.clearTimeout(resetTimerRef.current);
      }
      if (draggingRef.current) {
        delete document.documentElement.dataset.controlSliding;
      }
    };
  }, []);

  const resetSlider = () => {
    draggingRef.current = false;
    delete document.documentElement.dataset.controlSliding;
    setIsDragging(false);
    setDragX(0);
    setProgress(0);
    progressRef.current = 0;
  };

  const triggerConfirm = () => {
    confirmedRef.current = true;
    draggingRef.current = false;
    delete document.documentElement.dataset.controlSliding;
    setIsDragging(false);
    setDragX(maxTravelRef.current);
    setProgress(1);
    progressRef.current = 1;
    triggerHaptic('double');
    playSound('swipe', 'done');
    onConfirm();

    // Safety reset in case validation fails and modal stays open without disabling
    if (resetTimerRef.current !== null) {
      window.clearTimeout(resetTimerRef.current);
    }
    resetTimerRef.current = window.setTimeout(() => {
      if (!disabled) {
        confirmedRef.current = false;
        resetSlider();
      }
    }, 320);
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (disabled || confirmedRef.current) return;
    if (e.button !== 0 && e.pointerType === 'mouse') return;
    const track = trackRef.current;
    if (!track) return;

    const width = track.getBoundingClientRect().width;
    const maxTravel = Math.max(0, width - THUMB_SIZE - TRACK_PAD * 2);
    if (maxTravel <= 0) return;

    maxTravelRef.current = maxTravel;
    startXRef.current = e.clientX - dragX;
    draggingRef.current = true;
    document.documentElement.dataset.controlSliding = 'true';
    setIsDragging(true);
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {}
    triggerHaptic('tick');
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!draggingRef.current || disabled) return;
    const raw = e.clientX - startXRef.current;
    const clamped = Math.max(0, Math.min(maxTravelRef.current, raw));
    const ratio = maxTravelRef.current > 0 ? clamped / maxTravelRef.current : 0;
    setDragX(clamped);
    setProgress(ratio);
    progressRef.current = ratio;
  };

  const handlePointerUp = () => {
    if (!draggingRef.current) return;
    if (progressRef.current >= CONFIRM_THRESHOLD) {
      triggerConfirm();
    } else {
      resetSlider();
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    if (disabled) return;
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      triggerConfirm();
    }
  };

  return (
    <div
      ref={trackRef}
      id={id}
      role="button"
      tabIndex={disabled ? -1 : 0}
      aria-label={disabled && loadingLabel ? loadingLabel : label}
      aria-disabled={disabled}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerUp}
      onPointerCancel={handlePointerUp}
      onKeyDown={handleKeyDown}
      className={`relative w-full h-[52px] p-[4px] rounded-full neu-recessed-track overflow-hidden select-none touch-none flex items-center cursor-grab active:cursor-grabbing ${
        disabled ? 'opacity-70 cursor-not-allowed' : ''
      } ${className}`}
    >
      {/* Subtle monotone progress fill */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-y-[4px] left-[4px] rounded-full bg-zinc-900/[0.11] dark:bg-white/[0.14]"
        style={{
          width: `calc(${THUMB_SIZE}px + ${dragX.toFixed(1)}px)`,
          opacity: progress > 0.01 ? 1 : 0,
          transition: isDragging
            ? 'opacity 120ms ease'
            : 'width 260ms cubic-bezier(0.22, 1, 0.36, 1), opacity 180ms ease',
        }}
      />

      {/* Centered label text: progressive fade + left-to-right directional erasure */}
      {(() => {
        const eraseEdgePx = TRACK_PAD + dragX + THUMB_SIZE * 0.88;
        const featherStart = Math.max(0, eraseEdgePx - 26);
        const featherEnd = eraseEdgePx + 14;
        const useMask = !disabled && progress > 0.005;
        const maskValue = useMask
          ? `linear-gradient(to right, transparent ${featherStart.toFixed(1)}px, rgba(0,0,0,1) ${featherEnd.toFixed(1)}px)`
          : undefined;
        const labelOpacity = disabled ? 0.9 : Math.max(0, 1 - progress * 0.95);

        return (
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 flex items-center justify-center px-14"
            style={{
              opacity: labelOpacity,
              maskImage: maskValue,
              WebkitMaskImage: maskValue,
              transition: isDragging ? 'none' : 'opacity 220ms ease',
            }}
          >
            <span className="font-display text-[13.5px] font-medium tracking-tight text-zinc-800 dark:text-zinc-200 truncate text-center">
              {disabled && loadingLabel ? loadingLabel : label}
            </span>
          </div>
        );
      })()}

      {/* Raised neumorphic sliding thumb */}
      <div
        aria-hidden="true"
        className="relative z-10 w-[44px] h-[44px] rounded-full sig-btn-surface sig-no-shadow flex items-center justify-center shrink-0"
        style={{
          transform: `translate3d(${dragX.toFixed(1)}px, 0, 0)`,
          transition: isDragging ? 'none' : 'transform 280ms cubic-bezier(0.22, 1, 0.36, 1)',
        }}
      >
        {disabled ? (
          <LoadingSpinner size="xs" />
        ) : (
          <SolarIcon icon={AltArrowRightIcon} weight="Bold" className="w-4 h-4 shrink-0" />
        )}
      </div>
    </div>
  );
}
