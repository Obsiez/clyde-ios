import React, { useEffect, useLayoutEffect, useRef, useSyncExternalStore } from 'react';
import { formatNumber, Language } from '../lib/translations';
import { useNumberFormat } from '../lib/currency';

// ---------------------------------------------------------------------------
// Singleton Reduced Motion + User "Disable All Transitions" Subscription
// ---------------------------------------------------------------------------
export const DISABLE_TRANSITIONS_STORAGE_KEY = 'clyde_disable_transitions';

let reducedMotionQuery: MediaQueryList | null = null;
const reducedMotionListeners = new Set<() => void>();

export function areTransitionsDisabled(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    return localStorage.getItem(DISABLE_TRANSITIONS_STORAGE_KEY) === 'true';
  } catch {
    return false;
  }
}

export function setTransitionsDisabled(disabled: boolean) {
  if (typeof window === 'undefined') return;
  try {
    localStorage.setItem(DISABLE_TRANSITIONS_STORAGE_KEY, disabled ? 'true' : 'false');
  } catch {}
  if (typeof document !== 'undefined') {
    document.documentElement.classList.toggle('reduce-motion', disabled);
  }
  reducedMotionListeners.forEach((cb) => cb());
  window.dispatchEvent(new CustomEvent('transitions-toggle-changed', { detail: { disabled } }));
}

// Sync initial class on module load
if (typeof document !== 'undefined') {
  document.documentElement.classList.toggle('reduce-motion', areTransitionsDisabled());
}

function subscribeReducedMotion(listener: () => void) {
  if (typeof window === 'undefined') {
    return () => {};
  }
  if (!reducedMotionQuery && window.matchMedia) {
    reducedMotionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
    reducedMotionQuery.addEventListener('change', () => {
      reducedMotionListeners.forEach((cb) => cb());
    });
  }
  const onStorage = (e: StorageEvent) => {
    if (e.key === DISABLE_TRANSITIONS_STORAGE_KEY) {
      document.documentElement.classList.toggle('reduce-motion', areTransitionsDisabled());
      reducedMotionListeners.forEach((cb) => cb());
    }
  };
  window.addEventListener('storage', onStorage);
  reducedMotionListeners.add(listener);
  return () => {
    reducedMotionListeners.delete(listener);
    window.removeEventListener('storage', onStorage);
  };
}

function getReducedMotionSnapshot(): boolean {
  if (typeof window === 'undefined') return false;
  if (areTransitionsDisabled()) return true;
  if (!window.matchMedia) return false;
  if (!reducedMotionQuery) {
    reducedMotionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
  }
  return reducedMotionQuery.matches;
}

export function usePrefersReducedMotion(): boolean {
  return useSyncExternalStore(
    subscribeReducedMotion,
    getReducedMotionSnapshot,
    () => false
  );
}

// ---------------------------------------------------------------------------
// Singleton IntersectionObserver for StaggerReveal (0 per-card observers, 0 React re-renders)
// ---------------------------------------------------------------------------
const revealCallbacks = new WeakMap<Element, () => void>();
let sharedRevealObserver: IntersectionObserver | null = null;

function getSharedRevealObserver(): IntersectionObserver | null {
  if (typeof window === 'undefined' || typeof IntersectionObserver === 'undefined') {
    return null;
  }
  if (!sharedRevealObserver) {
    sharedRevealObserver = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            const cb = revealCallbacks.get(entry.target);
            if (cb) {
              revealCallbacks.delete(entry.target);
              sharedRevealObserver?.unobserve(entry.target);
              cb();
            }
          }
        }
      },
      { threshold: 0.01, rootMargin: '0px 0px 260px 0px' }
    );
  }
  return sharedRevealObserver;
}

interface StaggerRevealProps {
  children: React.ReactNode;
  index?: number;
  staggerMs?: number;
  fast?: boolean;
  className?: string;
  as?: 'div' | 'section' | 'li';
}

export function StaggerReveal({
  children,
  index = 0,
  staggerMs = 24,
  fast = false,
  className = '',
  as = 'div',
}: StaggerRevealProps) {
  const ref = useRef<HTMLDivElement>(null);
  const isVisibleRef = useRef<boolean>(false);
  const reducedMotion = usePrefersReducedMotion();

  if (reducedMotion) {
    isVisibleRef.current = true;
  }

  useEffect(() => {
    const el = ref.current;
    if (!el) return;

    let settleTimer: number | null = null;
    const markSettledLater = () => {
      if (settleTimer !== null) window.clearTimeout(settleTimer);
      const delayMs = Math.min(index, 4) * staggerMs + (fast ? 170 : 280);
      settleTimer = window.setTimeout(() => {
        el.classList.add('reveal-settled');
      }, delayMs);
    };

    if (reducedMotion) {
      isVisibleRef.current = true;
      el.classList.add('is-visible', 'reveal-settled');
      return;
    }

    if (isVisibleRef.current) {
      el.classList.add('is-visible', 'reveal-settled');
      return;
    }

    const observer = getSharedRevealObserver();
    if (!observer) {
      isVisibleRef.current = true;
      el.classList.add('is-visible', 'reveal-settled');
      return;
    }

    revealCallbacks.set(el, () => {
      isVisibleRef.current = true;
      el.classList.add('is-visible');
      markSettledLater();
    });
    observer.observe(el);

    return () => {
      if (settleTimer !== null) window.clearTimeout(settleTimer);
      revealCallbacks.delete(el);
      observer.unobserve(el);
    };
  }, [reducedMotion, index, staggerMs, fast]);

  const delay = Math.min(index, 4) * staggerMs;
  const Tag = as as any;

  return (
    <Tag
      ref={ref}
      className={`motion-stagger-item ${fast ? 'reveal-fast' : ''} ${isVisibleRef.current ? 'is-visible reveal-settled' : ''} ${className}`}
      style={
        reducedMotion
          ? undefined
          : ({ '--reveal-delay': `${delay}ms` } as React.CSSProperties)
      }
    >
      {children}
    </Tag>
  );
}

interface ScrollParallaxStageProps {
  children: React.ReactNode;
  className?: string;
  rangePx?: number;
  disabled?: boolean;
}

/**
 * Passive GPU-only scroll parallax stage for open hero balance sections.
 * Gently scales down and softens opacity as the user scrolls past on mobile & desktop.
 */
export function ScrollParallaxStage({
  children,
  className = '',
  rangePx = 220,
  disabled = false,
}: ScrollParallaxStageProps) {
  const ref = useRef<HTMLDivElement>(null);
  const reducedMotion = usePrefersReducedMotion();

  useEffect(() => {
    const el = ref.current;
    if (disabled || reducedMotion || typeof window === 'undefined') {
      if (el) {
        el.style.transform = '';
        el.style.opacity = '';
      }
      return;
    }
    let rafId: number | null = null;

    const update = () => {
      const node = ref.current;
      if (!node) return;
      const scrollY = Math.max(0, window.scrollY || window.pageYOffset || 0);
      const progress = Math.min(1, scrollY / rangePx);
      if (progress <= 0.001) {
        if (node.style.transform) node.style.transform = '';
        if (node.style.opacity) node.style.opacity = '';
        return;
      }
      const scale = 1 - progress * 0.032;
      const translateY = progress * 10;
      const opacity = 1 - progress * 0.24;
      node.style.transform = `translate3d(0, ${translateY.toFixed(1)}px, 0) scale(${scale.toFixed(4)})`;
      node.style.opacity = opacity.toFixed(3);
    };

    const onScroll = () => {
      if (rafId !== null) return;
      rafId = requestAnimationFrame(() => {
        rafId = null;
        update();
      });
    };

    update();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => {
      window.removeEventListener('scroll', onScroll);
      if (rafId !== null) cancelAnimationFrame(rafId);
    };
  }, [reducedMotion, rangePx, disabled]);

  return (
    <div
      ref={ref}
      className={`origin-top ${disabled || reducedMotion ? '' : 'will-change-transform'} ${className}`}
    >
      {children}
    </div>
  );
}

// ---------------------------------------------------------------------------
// Optimized Coordinator for Clients List Cards:
// - Pure IntersectionObserver + single RAF-throttled scroll pass (zero forced layout thrash)
// - Crisp bottom-entry blurry reveal (cleared to filter:none on settle)
// - Smooth top-card shrink only on the 1–3 cards currently straddling the top exit zone
// - Cards scrolled back into view immediately snap back crisp & opaque
// ---------------------------------------------------------------------------
interface ClientCardRegistration {
  revealEl: HTMLElement;
  shrinkEl: HTMLElement;
  revealAnimated: () => void;
  settleImmediately: () => void;
  isSettled: () => boolean;
  wasShrunk: boolean;
}

const allClientStageCards = new Set<ClientCardRegistration>();
const pendingRevealCards = new Set<ClientCardRegistration>();
let sharedClientRevealObserver: IntersectionObserver | null = null;
let clientCoordBound = false;
let clientCoordRafId: number | null = null;

function getSharedClientRevealObserver(): IntersectionObserver | null {
  if (typeof window === 'undefined' || typeof IntersectionObserver === 'undefined') {
    return null;
  }
  if (!sharedClientRevealObserver) {
    sharedClientRevealObserver = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting || entry.boundingClientRect.top < window.innerHeight + 120) {
            const cb = revealCallbacks.get(entry.target);
            if (cb) {
              revealCallbacks.delete(entry.target);
              sharedClientRevealObserver?.unobserve(entry.target);
              cb();
            }
          }
        }
      },
      { threshold: 0.02, rootMargin: '120px 0px 140px 0px' }
    );
  }
  return sharedClientRevealObserver;
}

function runClientCardFrame() {
  clientCoordRafId = null;
  if (typeof window === 'undefined' || allClientStageCards.size === 0) return;

  const vh = window.innerHeight || 900;
  const topTriggerY = window.innerWidth >= 768 ? 18 : 14;
  const shrinkZone = 96;

  // Pass 1: batched geometry reads only (never interleave reads & writes!)
  const toSettle: ClientCardRegistration[] = [];
  const toAnimate: ClientCardRegistration[] = [];
  const shrinkUpdates: Array<{ reg: ClientCardRegistration; scale: number; opacity: number; reset: boolean }> = [];

  allClientStageCards.forEach((reg) => {
    const rect = reg.revealEl.getBoundingClientRect();

    // Pending reveal check
    if (pendingRevealCards.has(reg)) {
      if (rect.bottom < 0) {
        toSettle.push(reg);
      } else if (rect.top < vh + 140) {
        toAnimate.push(reg);
      }
    }

    // Top-card shrink check: only mutate cards actively straddling the top edge
    if (document.documentElement.dataset.rubberBanding !== 'true') {
      if (rect.top < topTriggerY && rect.bottom > -20) {
        const exitPx = Math.max(0, topTriggerY - rect.top);
        const progress = Math.min(1, exitPx / Math.max(48, Math.min(shrinkZone, rect.height)));
        const eased = progress * progress; // smooth ease-in exit
        const scale = 1 - eased * 0.075;
        const opacity = Math.max(0.28, 1 - eased * 0.72);
        shrinkUpdates.push({ reg, scale, opacity, reset: false });
      } else if (reg.wasShrunk) {
        shrinkUpdates.push({ reg, scale: 1, opacity: 1, reset: true });
      }
    }
  });

  // Pass 2: batched writes only (zero forced reflows)
  for (let i = 0; i < toSettle.length; i++) {
    toSettle[i].settleImmediately();
  }
  for (let i = 0; i < toAnimate.length; i++) {
    toAnimate[i].revealAnimated();
  }
  for (let i = 0; i < shrinkUpdates.length; i++) {
    const { reg, scale, opacity, reset } = shrinkUpdates[i];
    const el = reg.shrinkEl;
    if (reset) {
      el.style.transform = '';
      el.style.opacity = '';
      el.style.willChange = '';
      reg.wasShrunk = false;
    } else {
      el.style.willChange = 'transform, opacity';
      el.style.transform = `scale3d(${scale.toFixed(4)}, ${scale.toFixed(4)}, 1)`;
      el.style.opacity = opacity.toFixed(3);
      reg.wasShrunk = true;
    }
  }
}

function scheduleClientCardFrame() {
  if (clientCoordRafId !== null || typeof window === 'undefined') return;
  clientCoordRafId = window.requestAnimationFrame(runClientCardFrame);
}

function ensureClientCoordListeners(bind: boolean) {
  if (typeof window === 'undefined') return;
  if (bind && !clientCoordBound) {
    window.addEventListener('scroll', scheduleClientCardFrame, { passive: true });
    window.addEventListener('scrollend', scheduleClientCardFrame, { passive: true });
    window.addEventListener('resize', scheduleClientCardFrame, { passive: true });
    clientCoordBound = true;
  } else if (!bind && clientCoordBound) {
    window.removeEventListener('scroll', scheduleClientCardFrame);
    window.removeEventListener('scrollend', scheduleClientCardFrame);
    window.removeEventListener('resize', scheduleClientCardFrame);
    clientCoordBound = false;
    if (clientCoordRafId !== null) {
      window.cancelAnimationFrame(clientCoordRafId);
      clientCoordRafId = null;
    }
  }
}

interface ClientCardStageProps {
  children: React.ReactNode;
  index?: number;
  className?: string;
}

export function ClientCardStage({
  children,
  index = 0,
  className = '',
}: ClientCardStageProps) {
  const revealRef = useRef<HTMLDivElement>(null);
  const shrinkRef = useRef<HTMLDivElement>(null);
  const revealedRef = useRef<boolean>(false);
  const settledRef = useRef<boolean>(false);
  const reducedMotion = usePrefersReducedMotion();

  useEffect(() => {
    const revealEl = revealRef.current;
    const shrinkEl = shrinkRef.current;
    if (!revealEl || !shrinkEl) return;

    if (reducedMotion) {
      revealedRef.current = true;
      settledRef.current = true;
      revealEl.classList.remove('client-card-reveal');
      revealEl.classList.add('is-visible', 'reveal-settled');
      shrinkEl.style.transform = '';
      shrinkEl.style.opacity = '';
      shrinkEl.style.willChange = '';
      return;
    }

    let settleTimer: number | null = null;

    const finishReveal = () => {
      if (settledRef.current) return;
      if (settleTimer !== null) window.clearTimeout(settleTimer);
      const delayMs = Math.min(index % 4, 3) * 16 + 260;
      settleTimer = window.setTimeout(() => {
        settledRef.current = true;
        revealEl.classList.add('reveal-settled');
        pendingRevealCards.delete(reg);
      }, delayMs);
    };

    const revealAnimated = () => {
      if (revealedRef.current) return;
      revealedRef.current = true;
      pendingRevealCards.delete(reg);
      revealCallbacks.delete(revealEl);
      sharedClientRevealObserver?.unobserve(revealEl);
      revealEl.classList.add('is-visible');
      finishReveal();
    };

    const settleImmediately = () => {
      revealedRef.current = true;
      settledRef.current = true;
      if (settleTimer !== null) window.clearTimeout(settleTimer);
      pendingRevealCards.delete(reg);
      revealCallbacks.delete(revealEl);
      sharedClientRevealObserver?.unobserve(revealEl);
      revealEl.classList.add('is-visible', 'reveal-settled');
    };

    const reg: ClientCardRegistration = {
      revealEl,
      shrinkEl,
      revealAnimated,
      settleImmediately,
      isSettled: () => settledRef.current,
      wasShrunk: false,
    };

    allClientStageCards.add(reg);
    ensureClientCoordListeners(true);

    if (settledRef.current) {
      revealEl.classList.add('is-visible', 'reveal-settled');
    } else {
      revealEl.classList.add('client-card-reveal');
      const rect = revealEl.getBoundingClientRect();
      const vh = window.innerHeight || 900;
      if (rect.top < vh + 40) {
        settleImmediately();
      } else {
        pendingRevealCards.add(reg);
        const observer = getSharedClientRevealObserver();
        if (!observer) {
          settleImmediately();
        } else {
          revealCallbacks.set(revealEl, revealAnimated);
          observer.observe(revealEl);
        }
      }
    }

    scheduleClientCardFrame();

    return () => {
      if (settleTimer !== null) window.clearTimeout(settleTimer);
      pendingRevealCards.delete(reg);
      revealCallbacks.delete(revealEl);
      sharedClientRevealObserver?.unobserve(revealEl);
      allClientStageCards.delete(reg);
      if (allClientStageCards.size === 0) {
        ensureClientCoordListeners(false);
      }
    };
  }, [reducedMotion, index]);

  const delay = Math.min(index % 4, 3) * 16;

  return (
    <div
      ref={revealRef}
      className={`client-card-reveal ${
        reducedMotion || settledRef.current
          ? 'is-visible reveal-settled'
          : revealedRef.current
          ? 'is-visible'
          : ''
      } ${className}`}
      style={
        reducedMotion
          ? undefined
          : ({ '--reveal-delay': `${delay}ms` } as React.CSSProperties)
      }
    >
      <div ref={shrinkRef} className="origin-top">
        {children}
      </div>
    </div>
  );
}

interface CircularGaugeProps {
  percent: number;
  size?: number;
  strokeWidth?: number;
  colorClass?: string;
  strokeColor?: string;
  trackColorClass?: string;
  label?: React.ReactNode;
  className?: string;
}

/**
 * Ultra-minimal SVG radial arc gauge for Collection Efficiency and Goal Progress rings.
 */
export function CircularGauge({
  percent,
  size = 64,
  strokeWidth = 4,
  colorClass = 'text-[var(--accent-color)]',
  strokeColor,
  trackColorClass = 'text-slate-900/10 dark:text-white/10',
  label,
  className = '',
}: CircularGaugeProps) {
  const clamped = Math.max(0, Math.min(100, percent));
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;
  const dashOffset = circumference * (1 - clamped / 100);

  return (
    <div
      className={`relative inline-flex items-center justify-center shrink-0 ${className}`}
      style={{ width: size, height: size }}
    >
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} className="-rotate-90">
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke="currentColor"
          strokeWidth={strokeWidth}
          className={trackColorClass}
        />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke={strokeColor || 'currentColor'}
          strokeWidth={strokeWidth}
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={dashOffset}
          className={`${strokeColor ? '' : colorClass} transition-[stroke-dashoffset] duration-700 ease-out`}
        />
      </svg>
      {label !== undefined && (
        <div className="absolute inset-0 flex items-center justify-center">
          {label}
        </div>
      )}
    </div>
  );
}

interface SpotlightCardProps extends React.HTMLAttributes<HTMLDivElement> {
  children: React.ReactNode;
  className?: string;
}

export function SpotlightCard({
  children,
  className = '',
  onPointerMove,
  onPointerLeave,
  ...rest
}: SpotlightCardProps) {
  const cardRef = useRef<HTMLDivElement>(null);
  const rafRef = useRef<number | null>(null);
  const isInsideRef = useRef<boolean>(false);
  const reducedMotion = usePrefersReducedMotion();

  useEffect(() => {
    return () => {
      if (rafRef.current !== null) {
        cancelAnimationFrame(rafRef.current);
      }
    };
  }, []);

  const clearSpotlight = () => {
    isInsideRef.current = false;
    if (rafRef.current !== null) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    const el = cardRef.current;
    if (el) {
      el.style.setProperty('--spot-opacity', '0');
    }
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (onPointerMove) onPointerMove(e);
    if (reducedMotion || e.pointerType === 'touch') return;
    const el = cardRef.current;
    if (!el) return;

    isInsideRef.current = true;
    const clientX = e.clientX;
    const clientY = e.clientY;

    if (rafRef.current !== null) {
      cancelAnimationFrame(rafRef.current);
    }

    rafRef.current = requestAnimationFrame(() => {
      if (!isInsideRef.current) {
        el.style.setProperty('--spot-opacity', '0');
        return;
      }
      const rect = el.getBoundingClientRect();
      const x = clientX - rect.left;
      const y = clientY - rect.top;
      el.style.setProperty('--spot-x', `${x}px`);
      el.style.setProperty('--spot-y', `${y}px`);
      el.style.setProperty('--spot-opacity', '1');
    });
  };

  const handlePointerLeave = (e: React.PointerEvent<HTMLDivElement>) => {
    if (onPointerLeave) onPointerLeave(e);
    clearSpotlight();
  };

  const handleMouseLeave = (e: React.MouseEvent<HTMLDivElement>) => {
    if ((rest as any).onMouseLeave) (rest as any).onMouseLeave(e);
    clearSpotlight();
  };

  return (
    <div
      ref={cardRef}
      onPointerMove={handlePointerMove}
      onPointerLeave={handlePointerLeave}
      onMouseLeave={handleMouseLeave}
      className={`spotlight-surface relative overflow-hidden ${className}`}
      style={rest.style}
      {...(() => {
        const { style: _ignored, ...other } = rest;
        return other;
      })()}
    >
      {children}
    </div>
  );
}

interface ViewTransitionProps {
  viewKey: string;
  children: React.ReactNode;
  className?: string;
}

export function ViewTransition({ viewKey, children, className = '' }: ViewTransitionProps) {
  return (
    <div key={viewKey} className={`motion-view-enter ${className}`}>
      {children}
    </div>
  );
}

/**
 * Shared count-up display keeping an empty React-owned <span> so imperative textContent
 * updates never collide with React 19 Fiber text-node reconciliation during language switches.
 */
export function CountUpSpan({
  value,
  lang,
  enabled = true,
  prefix = '',
  suffix = '',
  duration = 560,
}: {
  value: number;
  lang: Language;
  enabled?: boolean;
  prefix?: string;
  suffix?: string;
  duration?: number;
}) {
  const spanRef = useRef<HTMLSpanElement>(null);
  const numberFormat = useNumberFormat();

  useLayoutEffect(() => {
    const el = spanRef.current;
    if (!el) return;
    el.textContent = `${prefix}${formatNumber(!enabled || value === 0 ? value : 0, lang)}${suffix}`;
  }, [value, lang, numberFormat, enabled, prefix, suffix]);

  useEffect(() => {
    const el = spanRef.current;
    if (!el) return;

    if (!enabled || value === 0) {
      el.textContent = `${prefix}${formatNumber(value, lang)}${suffix}`;
      return;
    }

    let startTime: number | null = null;
    let rafId: number;
    let lastRendered = -1;

    const step = (timestamp: number) => {
      if (startTime === null) startTime = timestamp;
      const elapsed = timestamp - startTime;
      const progress = Math.min(1, elapsed / duration);
      const eased = 1 - Math.pow(1 - progress, 3);
      const current = Math.round(value * eased);

      if (current !== lastRendered) {
        lastRendered = current;
        el.textContent = `${prefix}${formatNumber(current, lang)}${suffix}`;
      }

      if (progress < 1) {
        rafId = requestAnimationFrame(step);
      } else {
        el.textContent = `${prefix}${formatNumber(value, lang)}${suffix}`;
      }
    };

    rafId = requestAnimationFrame(step);
    return () => cancelAnimationFrame(rafId);
  }, [value, lang, numberFormat, enabled, prefix, suffix, duration]);

  return <span ref={spanRef} />;
}

/**
 * Smoothly animates container height changes (both growing and shrinking) using
 * ResizeObserver so modals and tabbed panels never snap height abruptly.
 */
export function SmoothHeightBox({
  children,
  className = '',
  innerClassName = '',
  durationMs = 280,
}: {
  children: React.ReactNode;
  className?: string;
  innerClassName?: string;
  durationMs?: number;
}) {
  const outerRef = useRef<HTMLDivElement>(null);
  const innerRef = useRef<HTMLDivElement>(null);
  const reducedMotion = usePrefersReducedMotion();

  useLayoutEffect(() => {
    const outer = outerRef.current;
    const inner = innerRef.current;
    if (!outer || !inner) return;

    if (reducedMotion || typeof ResizeObserver === 'undefined') {
      outer.style.height = '';
      outer.style.overflow = '';
      outer.style.transition = '';
      return;
    }

    let settledTimer: number | null = null;
    let lastHeight = Math.round(inner.getBoundingClientRect().height);
    let initialized = false;

    const clearTimer = () => {
      if (settledTimer !== null) {
        window.clearTimeout(settledTimer);
        settledTimer = null;
      }
    };

    const scheduleRelease = () => {
      clearTimer();
      settledTimer = window.setTimeout(() => {
        settledTimer = null;
        if (outerRef.current) {
          outerRef.current.style.height = 'auto';
          outerRef.current.style.overflow = '';
        }
      }, durationMs + 40);
    };

    const applyHeight = (nextHeight: number) => {
      const rounded = Math.round(nextHeight);
      if (!initialized) {
        initialized = true;
        lastHeight = rounded;
        outer.style.height = 'auto';
        outer.style.overflow = '';
        return;
      }
      if (Math.abs(rounded - lastHeight) < 1) return;

      const startHeight =
        outer.style.height === '' || outer.style.height === 'auto'
          ? Math.round(outer.getBoundingClientRect().height) || lastHeight
          : parseFloat(outer.style.height) || lastHeight;

      lastHeight = rounded;
      clearTimer();

      outer.style.overflow = 'hidden';
      outer.style.transition = 'none';
      outer.style.height = `${startHeight}px`;
      // Force layout flush so the transition starts cleanly from the exact current height
      void outer.offsetHeight;
      outer.style.transition = `height ${durationMs}ms cubic-bezier(0.22, 1, 0.36, 1)`;
      outer.style.height = `${rounded}px`;
      scheduleRelease();
    };

    applyHeight(lastHeight);

    const observer = new ResizeObserver((entries) => {
      const entry = entries[0];
      if (!entry) return;
      const measured =
        entry.borderBoxSize && entry.borderBoxSize.length > 0
          ? entry.borderBoxSize[0].blockSize
          : inner.getBoundingClientRect().height;
      applyHeight(measured);
    });
    observer.observe(inner);

    return () => {
      clearTimer();
      observer.disconnect();
      if (outerRef.current) {
        outerRef.current.style.height = '';
        outerRef.current.style.overflow = '';
        outerRef.current.style.transition = '';
      }
    };
  }, [reducedMotion, durationMs]);

  return (
    <div ref={outerRef} className={className}>
      <div ref={innerRef} className={innerClassName}>
        {children}
      </div>
    </div>
  );
}

