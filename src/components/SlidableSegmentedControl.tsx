import React, { useEffect, useRef } from 'react';
import { SolarIcon, type DynamicSolarComponent } from './SolarIcon';
import type { SolarIconWeightId } from '../lib/accentTheme';
import { triggerHaptic } from '../lib/haptics';
import { playSound } from '../lib/sounds';

export interface SlidableSegmentOption<T extends string = string> {
  value: T;
  label: React.ReactNode;
  icon?: DynamicSolarComponent;
  iconClassName?: string;
  activeWeight?: SolarIconWeightId;
  inactiveWeight?: SolarIconWeightId;
  title?: string;
  ariaLabel?: string;
  id?: string;
}

export interface SlidableSegmentedControlProps<T extends string = string> {
  value: T;
  onChange: (
    nextValue: T,
    meta: { origin?: { x: number; y: number }; source: 'toggle' | 'swipe' }
  ) => void;
  options: ReadonlyArray<SlidableSegmentOption<T>>;
  className?: string;
  thumbClassName?: string;
  buttonClassName?: string;
  activeTextClassName?: string;
  inactiveTextClassName?: string;
  inline?: boolean;
  compact?: boolean;
  variant?: 'accent' | 'neutral';
  playSounds?: boolean;
}

/**
 * Unified horizontal slidable segmented capsule for 2+ option groups.
 * Uses direct-DOM requestAnimationFrame GPU transform/opacity interpolation
 * for zero React re-renders during drag and seamless dual-layer icon fill morphing.
 */
export default function SlidableSegmentedControl<T extends string = string>({
  value,
  onChange,
  options,
  className = '',
  thumbClassName,
  buttonClassName = 'py-2 px-3 text-xs',
  activeTextClassName,
  inactiveTextClassName = 'text-slate-600 dark:text-slate-300 hover:text-slate-950 dark:hover:text-white',
  inline = false,
  compact = false,
  playSounds = true,
}: SlidableSegmentedControlProps<T>) {
  const trackRef = useRef<HTMLDivElement>(null);
  const thumbRef = useRef<HTMLDivElement>(null);
  const btnRefs = useRef<Array<HTMLButtonElement | null>>([]);
  const rafIdRef = useRef<number | null>(null);
  const pendingStepRef = useRef<number>(0);
  const dragRef = useRef<{
    startX: number;
    startY: number;
    startStep: number;
    colW: number;
    active: boolean;
    lastIdx: number;
  } | null>(null);
  const suppressClickRef = useRef(false);

  const count = Math.max(1, options.length);
  const currentIdx = Math.max(0, options.findIndex((o) => o.value === value));

  const padPx = compact ? 2 : 4;
  const insetCls = compact ? 'top-0.5 bottom-0.5 left-0.5' : 'top-1 bottom-1 left-1';
  const defaultThumbCls = 'neu-active-pill border-0';
  const resolvedThumbCls = thumbClassName ?? defaultThumbCls;
  const resolvedActiveText = activeTextClassName ?? 'text-zinc-900 dark:text-zinc-100';

  const applyStepVisuals = (step: number) => {
    const thumb = thumbRef.current;
    if (thumb) {
      thumb.style.transform = `translate3d(${step * 100}%, 0, 0)`;
    }
    for (let i = 0; i < count; i += 1) {
      const btn = btnRefs.current[i];
      if (btn) {
        const proximity = Math.max(0, Math.min(1, 1 - Math.abs(step - i)));
        btn.style.setProperty('--seg-p', proximity.toFixed(3));
      }
    }
  };

  const scheduleStepVisuals = (step: number) => {
    pendingStepRef.current = step;
    if (rafIdRef.current !== null) return;
    rafIdRef.current = requestAnimationFrame(() => {
      rafIdRef.current = null;
      applyStepVisuals(pendingStepRef.current);
    });
  };

  useEffect(() => {
    if (dragRef.current?.active) return;
    applyStepVisuals(currentIdx);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [currentIdx, count]);

  useEffect(() => {
    const clearSlidingFlag = () => {
      window.setTimeout(() => {
        if (dragRef.current && !dragRef.current.active) {
          dragRef.current = null;
        }
        delete document.documentElement.dataset.controlSliding;
      }, 0);
    };
    window.addEventListener('pointerup', clearSlidingFlag);
    window.addEventListener('pointercancel', clearSlidingFlag);
    return () => {
      window.removeEventListener('pointerup', clearSlidingFlag);
      window.removeEventListener('pointercancel', clearSlidingFlag);
      if (rafIdRef.current !== null) {
        cancelAnimationFrame(rafIdRef.current);
        rafIdRef.current = null;
      }
      clearSlidingFlag();
    };
  }, []);

  const emitChange = (
    nextValue: T,
    nextIdx: number,
    source: 'toggle' | 'swipe',
    origin?: { x: number; y: number }
  ) => {
    if (nextValue === value) return;
    triggerHaptic('single');
    if (playSounds) {
      playSound('touch');
      playSound(source, nextIdx > currentIdx ? 'on' : 'off');
    }
    onChange(nextValue, { origin, source });
  };

  const endDrag = (snapStep: number) => {
    if (rafIdRef.current !== null) {
      cancelAnimationFrame(rafIdRef.current);
      rafIdRef.current = null;
    }
    const track = trackRef.current;
    if (track) {
      track.removeAttribute('data-dragging');
    }
    // Force a single clean transition start to the snapped integer slot
    applyStepVisuals(snapStep);
  };

  return (
    <div
      ref={trackRef}
      onPointerDown={(e) => {
        if (e.button !== 0 && e.pointerType === 'mouse') return;
        document.documentElement.dataset.controlSliding = 'true';
        const track = trackRef.current;
        const colW = Math.max(24, track ? track.getBoundingClientRect().width / count : 80);
        dragRef.current = {
          startX: e.clientX,
          startY: e.clientY,
          startStep: currentIdx,
          colW,
          active: false,
          lastIdx: currentIdx,
        };
      }}
      onPointerMove={(e) => {
        const drag = dragRef.current;
        const track = trackRef.current;
        if (!drag || !track) return;
        const dx = e.clientX - drag.startX;
        const dy = e.clientY - drag.startY;
        if (!drag.active) {
          if (Math.abs(dx) > 6 && Math.abs(dx) >= Math.abs(dy)) {
            drag.active = true;
            drag.colW = Math.max(24, track.getBoundingClientRect().width / count);
            track.setAttribute('data-dragging', 'true');
            try {
              track.setPointerCapture(e.pointerId);
            } catch {}
          } else if (Math.abs(dy) > 10) {
            return;
          } else {
            return;
          }
        }
        const nextStep = Math.max(0, Math.min(count - 1, drag.startStep + dx / drag.colW));
        const nextIdx = Math.round(nextStep);
        if (nextIdx !== drag.lastIdx) {
          drag.lastIdx = nextIdx;
          triggerHaptic('tick');
        }
        scheduleStepVisuals(nextStep);
      }}
      onPointerUp={(e) => {
        const drag = dragRef.current;
        dragRef.current = null;
        delete document.documentElement.dataset.controlSliding;
        const track = trackRef.current;
        if (track && track.hasPointerCapture(e.pointerId)) {
          try {
            track.releasePointerCapture(e.pointerId);
          } catch {}
        }
        if (drag?.active) {
          suppressClickRef.current = true;
          requestAnimationFrame(() => {
            suppressClickRef.current = false;
          });
          const finalStep = Math.max(
            0,
            Math.min(count - 1, drag.startStep + (e.clientX - drag.startX) / drag.colW)
          );
          const targetIdx = Math.max(0, Math.min(count - 1, Math.round(finalStep)));
          endDrag(targetIdx);
          const targetOpt = options[targetIdx];
          if (targetOpt && targetOpt.value !== value) {
            emitChange(targetOpt.value, targetIdx, 'swipe', { x: e.clientX, y: e.clientY });
          }
        }
      }}
      onPointerCancel={() => {
        const wasActive = Boolean(dragRef.current?.active);
        dragRef.current = null;
        delete document.documentElement.dataset.controlSliding;
        if (wasActive) {
          endDrag(currentIdx);
        }
      }}
      className={`slidable-seg-track relative ${inline ? 'inline-grid' : 'grid'} ${
        compact ? 'p-0.5' : 'p-1'
      } rounded-full neu-recessed-track border-0 touch-none select-none cursor-grab active:cursor-grabbing ${className}`}
      style={{ gridTemplateColumns: `repeat(${count}, minmax(0, 1fr))` }}
    >
      <div
        ref={thumbRef}
        aria-hidden="true"
        className={`slidable-seg-thumb pointer-events-none absolute ${insetCls} rounded-full ${resolvedThumbCls}`}
        style={{
          width: `calc((100% - ${padPx * 2}px) / ${count})`,
          transform: `translate3d(${currentIdx * 100}%, 0, 0)`,
        }}
      />
      {options.map((opt, idx) => {
        const isActive = value === opt.value;
        const iconCls = opt.iconClassName ?? 'w-4 h-4';
        const hasIcon = Boolean(opt.icon);
        return (
          <button
            key={opt.value}
            ref={(el) => {
              btnRefs.current[idx] = el;
            }}
            id={opt.id}
            type="button"
            data-sound="none"
            aria-checked={isActive}
            aria-label={opt.ariaLabel}
            title={opt.title}
            style={{ '--seg-p': isActive ? 1 : 0 } as React.CSSProperties}
            onClick={(e) => {
              if (suppressClickRef.current) return;
              if (opt.value === value) return;
              const rect = e.currentTarget.getBoundingClientRect();
              emitChange(opt.value, idx, 'toggle', {
                x: rect.left + rect.width / 2,
                y: rect.top + rect.height / 2,
              });
            }}
            className={`slidable-seg-btn relative z-10 rounded-full font-medium flex items-center justify-center cursor-pointer whitespace-nowrap min-w-0 ${buttonClassName} ${
              isActive ? resolvedActiveText : inactiveTextClassName
            }`}
          >
            <span className="slidable-seg-content flex items-center justify-center gap-1.5 min-w-0">
              {hasIcon && opt.icon && (
                <span className={`slidable-seg-morph-wrap relative inline-flex items-center justify-center shrink-0 ${iconCls}`}>
                  <SolarIcon
                    icon={opt.icon}
                    weight={opt.inactiveWeight}
                    className={`slidable-seg-icon-base ${iconCls}`}
                  />
                  <SolarIcon
                    icon={opt.icon}
                    weight={opt.activeWeight ?? 'Bold'}
                    className={`slidable-seg-icon-fill absolute inset-0 ${iconCls}`}
                  />
                </span>
              )}
              {opt.label}
            </span>
          </button>
        );
      })}
    </div>
  );
}
