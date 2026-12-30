import { useEffect, RefObject } from 'react';

// Apple UIScrollView-inspired resistance tuned for generous, silky elasticity
const IOS_RUBBER_COEFF = 0.62;
const MAX_PULL_PX = 124;

// Softly damped harmonic spring for longer, natural OS scroll bounce carry & settle
const SPRING_STIFFNESS = 155;
const SPRING_DAMPING = 20.5;
const SETTLE_POS_EPS = 0.16;
const SETTLE_VEL_EPS = 1.4;
const LAYER_RELEASE_DELAY_MS = 220;
const WHEEL_RELEASE_DELAY_MS = 95;
const MOMENTUM_WINDOW_MS = 200;
const MIN_IMPACT_VEL = 160;
const IMPACT_VEL_SCALE = 0.58;
const MAX_IMPACT_VEL = 1650;
const NAVBAR_BLUR_THRESHOLD_PX = -4;

/**
 * Apple UIScrollView asymptotic resistance curve:
 * f(x, d) = (x * d * c) / (d + c * x)
 */
function iosRubberBand(rawOffset: number, dimension: number, maxPull = MAX_PULL_PX): number {
  const abs = Math.abs(rawOffset);
  if (abs === 0) return 0;
  const d = Math.max(300, dimension);
  const resisted = (abs * d * IOS_RUBBER_COEFF) / (d + IOS_RUBBER_COEFF * abs);
  return Math.sign(rawOffset) * Math.min(maxPull, resisted);
}

function approxInverseRubberBand(posY: number, dimension: number, maxPull = MAX_PULL_PX): number {
  const vh = Math.max(300, dimension);
  const absP = Math.min(maxPull - 1, Math.abs(posY));
  const approxRaw = (absP * vh) / (IOS_RUBBER_COEFF * Math.max(12, vh - absP));
  return Math.sign(posY) * approxRaw;
}

function isNativeIosSafari(): boolean {
  if (typeof navigator === 'undefined' || typeof window === 'undefined') return false;
  const ua = navigator.userAgent || '';
  const isIos =
    /iPad|iPhone|iPod/.test(ua) ||
    (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  if (!isIos) return false;
  const isOtherBrowser = /CriOS|FxiOS|EdgiOS|OPiOS|Android/.test(ua);
  const isStandalonePwa =
    window.matchMedia?.('(display-mode: standalone)').matches ||
    Boolean((navigator as { standalone?: boolean }).standalone);
  let isInIframe = false;
  try {
    isInIframe = window.top !== window.self;
  } catch {
    isInIframe = true;
  }
  return !isOtherBrowser && !isStandalonePwa && !isInIframe;
}

function isControlSlidingActive(): boolean {
  return document.documentElement.dataset.controlSliding === 'true';
}

function isInsideBlockedControl(target: EventTarget | null): boolean {
  if (!(target instanceof Element)) return false;
  return Boolean(
    target.closest(
      'input, textarea, select, [role="slider"], [data-no-rubberband], [data-dragging="true"], .slidable-seg-track, .horizontal-snap-strip, .numpad-surface'
    )
  );
}

function hasScrollableVerticalAncestor(target: EventTarget | null, stopEl: HTMLElement): boolean {
  if (!(target instanceof Element)) return false;
  let node: Element | null = target;
  while (node && node !== stopEl && node !== document.body && node !== document.documentElement) {
    if (node instanceof HTMLElement && node.scrollHeight > node.clientHeight + 2) {
      const style = window.getComputedStyle(node);
      const oy = style.overflowY;
      if (oy === 'auto' || oy === 'scroll' || oy === 'overlay') {
        return true;
      }
    }
    node = node.parentElement;
  }
  return false;
}

function getScrollMetrics() {
  const scrollEl = document.scrollingElement || document.documentElement;
  const scrollTop = Math.max(0, window.scrollY || scrollEl.scrollTop || 0);
  const maxScroll = Math.max(0, (scrollEl.scrollHeight || 0) - window.innerHeight);
  return { scrollTop, maxScroll };
}

interface VelocityTracker {
  lastScrollTop: number;
  lastScrollTs: number;
  vel: number;
  peakVel: number;
  peakTs: number;
  prevAtTop: boolean;
  prevAtBottom: boolean;
  lastImpactTs: number;
}

function createVelocityTracker(initialTop: number, maxScroll: number): VelocityTracker {
  const now = performance.now();
  return {
    lastScrollTop: initialTop,
    lastScrollTs: now,
    vel: 0,
    peakVel: 0,
    peakTs: now,
    prevAtTop: initialTop <= 1,
    prevAtBottom: initialTop >= maxScroll - 1,
    lastImpactTs: 0,
  };
}

function recordScrollVelocity(tracker: VelocityTracker, scrollTop: number, now: number) {
  const dt = now - tracker.lastScrollTs;
  const delta = scrollTop - tracker.lastScrollTop;

  // Accept slightly wider frame gaps (up to 160ms) so fast card loads never zero out momentum
  if (dt > 0 && dt <= 160 && Math.abs(delta) <= 640) {
    const instant = (delta / Math.max(4, dt)) * 1000;
    const clamped = Math.max(-3600, Math.min(3600, instant));
    tracker.vel = tracker.vel * 0.34 + clamped * 0.66;
    if (
      Math.abs(tracker.vel) >= Math.abs(tracker.peakVel) ||
      now - tracker.peakTs > MOMENTUM_WINDOW_MS ||
      Math.sign(tracker.vel) !== Math.sign(tracker.peakVel)
    ) {
      tracker.peakVel = tracker.vel;
      tracker.peakTs = now;
    }
  } else if (dt > 160) {
    tracker.vel = 0;
    tracker.peakVel = 0;
    tracker.peakTs = now;
  }

  tracker.lastScrollTop = scrollTop;
  tracker.lastScrollTs = now;
}

function getEffectiveVelocity(tracker: VelocityTracker, now: number): number {
  if (now - tracker.peakTs <= MOMENTUM_WINDOW_MS && Math.abs(tracker.peakVel) > Math.abs(tracker.vel)) {
    const ageRatio = 1 - Math.min(1, (now - tracker.peakTs) / MOMENTUM_WINDOW_MS);
    return tracker.peakVel * (0.65 + 0.35 * ageRatio);
  }
  return tracker.vel;
}

/**
 * OS-style rubber-band scroll bounce with rich spring physics for the main page.
 * Popups and modals intentionally use crisp native scrolling without rubber-band bounce.
 */
export function useIosRubberBand(
  targetRef: RefObject<HTMLElement | null>,
  activeKey?: string | number | boolean | null
) {
  useEffect(() => {
    if (typeof window === 'undefined') return;

    let cleanupListeners: (() => void) | null = null;
    let attachRafId: number | null = null;
    let disposed = false;

    const attach = (el: HTMLElement) => {
      let lastUnderNav = false;
      const emitNavBlurState = (y: number) => {
        const underNav = y < NAVBAR_BLUR_THRESHOLD_PX;
        if (underNav !== lastUnderNav) {
          lastUnderNav = underNav;
          window.dispatchEvent(new CustomEvent('clyde-rubberband-offset', { detail: { underNav } }));
        }
      };

      const releaseCompositorLayer = () => {
        el.style.transform = '';
        el.style.willChange = '';
        delete document.documentElement.dataset.rubberBanding;
        emitNavBlurState(0);
      };

      if (isNativeIosSafari()) {
        releaseCompositorLayer();
        return releaseCompositorLayer;
      }

      document.documentElement.classList.add('clyde-js-rubberband');

      let rafId: number | null = null;
      let lastFrameTs = 0;
      let wheelTimerId: number | null = null;
      let layerReleaseTimerId: number | null = null;

      let posY = 0;
      let velY = 0;
      let rawWheelAccum = 0;
      let lastWheelDir: -1 | 0 | 1 = 0;
      let layerActive = false;

      let isTouching = false;
      let isOverscrolling = false;
      let touchEdge: 'top' | 'bottom' | null = null;
      let touchRawAccum = 0;
      let touchLastY = 0;
      let touchLastTs = 0;
      let touchVelPxPerSec = 0;
      let touchBlocked = false;

      const initPageM = getScrollMetrics();
      const pageVel = createVelocityTracker(initPageM.scrollTop, initPageM.maxScroll);

      const cancelSpring = () => {
        if (rafId !== null) {
          window.cancelAnimationFrame(rafId);
          rafId = null;
        }
        lastFrameTs = 0;
      };

      const clearWheelTimer = () => {
        if (wheelTimerId !== null) {
          window.clearTimeout(wheelTimerId);
          wheelTimerId = null;
        }
      };

      const clearLayerReleaseTimer = () => {
        if (layerReleaseTimerId !== null) {
          window.clearTimeout(layerReleaseTimerId);
          layerReleaseTimerId = null;
        }
      };

      const scheduleLayerRelease = () => {
        clearLayerReleaseTimer();
        layerReleaseTimerId = window.setTimeout(() => {
          layerReleaseTimerId = null;
          if (!isTouching && !isOverscrolling && rafId === null && Math.abs(posY) < SETTLE_POS_EPS) {
            posY = 0;
            velY = 0;
            layerActive = false;
            releaseCompositorLayer();
          }
        }, LAYER_RELEASE_DELAY_MS);
      };

      const applyTransform = (y: number) => {
        posY = y;
        clearLayerReleaseTimer();
        if (!layerActive) {
          layerActive = true;
          el.style.willChange = 'transform';
          document.documentElement.dataset.rubberBanding = 'true';
        }
        el.style.transform = `translate3d(0, ${y.toFixed(2)}px, 0)`;
        emitNavBlurState(y);
      };

      const startSpringToZero = (initialVelocity = 0) => {
        cancelSpring();
        rawWheelAccum = 0;
        lastWheelDir = 0;
        touchRawAccum = 0;
        touchEdge = null;
        isOverscrolling = false;
        velY = initialVelocity;

        if (Math.abs(posY) < SETTLE_POS_EPS && Math.abs(velY) < SETTLE_VEL_EPS) {
          posY = 0;
          velY = 0;
          emitNavBlurState(0);
          if (layerActive) {
            el.style.transform = 'translate3d(0, 0px, 0)';
            scheduleLayerRelease();
          }
          return;
        }

        lastFrameTs = performance.now();
        const tick = (now: number) => {
          const dt = Math.min(0.032, Math.max(0.001, (now - lastFrameTs) / 1000));
          lastFrameTs = now;

          const force = -SPRING_STIFFNESS * posY - SPRING_DAMPING * velY;
          velY += force * dt;
          const nextY = posY + velY * dt;

          if (Math.abs(nextY) < SETTLE_POS_EPS && Math.abs(velY) < SETTLE_VEL_EPS) {
            rafId = null;
            lastFrameTs = 0;
            posY = 0;
            velY = 0;
            el.style.transform = 'translate3d(0, 0px, 0)';
            emitNavBlurState(0);
            scheduleLayerRelease();
            return;
          }

          applyTransform(nextY);
          rafId = window.requestAnimationFrame(tick);
        };

        rafId = window.requestAnimationFrame(tick);
      };

      const cancelAllAndRelease = () => {
        cancelSpring();
        clearWheelTimer();
        isOverscrolling = false;
        touchEdge = null;
        touchRawAccum = 0;
        rawWheelAccum = 0;
        lastWheelDir = 0;
        posY = 0;
        velY = 0;
        emitNavBlurState(0);
        if (layerActive) {
          el.style.transform = 'translate3d(0, 0px, 0)';
          scheduleLayerRelease();
        }
      };

      const onTouchStart = (e: TouchEvent) => {
        if (
          e.touches.length !== 1 ||
          document.body.dataset.modalOpen === 'true' ||
          isControlSlidingActive() ||
          isInsideBlockedControl(e.target)
        ) {
          touchBlocked = true;
          return;
        }

        if (hasScrollableVerticalAncestor(e.target, el)) {
          touchBlocked = true;
          return;
        }

        touchBlocked = false;
        clearWheelTimer();
        clearLayerReleaseTimer();
        isTouching = true;
        touchLastY = e.touches[0].clientY;
        touchLastTs = performance.now();
        touchVelPxPerSec = 0;
        const m = getScrollMetrics();
        pageVel.lastScrollTop = m.scrollTop;
        pageVel.lastScrollTs = touchLastTs;
        pageVel.vel = 0;
        pageVel.peakVel = 0;
        pageVel.peakTs = touchLastTs;
        pageVel.prevAtTop = m.scrollTop <= 1;
        pageVel.prevAtBottom = m.scrollTop >= m.maxScroll - 1;

        if (rafId !== null) {
          cancelSpring();
          if (Math.abs(posY) >= SETTLE_POS_EPS) {
            isOverscrolling = true;
            touchEdge = posY > 0 ? 'top' : 'bottom';
            touchRawAccum = approxInverseRubberBand(posY, window.innerHeight || 800);
            return;
          }
        }

        isOverscrolling = false;
        touchEdge = null;
        touchRawAccum = 0;
      };

      const onTouchMove = (e: TouchEvent) => {
        // Hard-lock scrolling while holding/sliding any slidable button or range control
        if (isControlSlidingActive()) {
          if (e.cancelable) e.preventDefault();
          return;
        }

        if (e.touches.length !== 1 || !isTouching || touchBlocked) return;
        if (document.body.dataset.modalOpen === 'true') {
          touchBlocked = true;
          cancelAllAndRelease();
          return;
        }

        const clientY = e.touches[0].clientY;
        const now = performance.now();
        const dt = Math.max(4, now - touchLastTs);
        const deltaY = clientY - touchLastY;
        touchLastY = clientY;
        touchLastTs = now;

        if (Math.abs(deltaY) < 0.05) return;

        const instantVel = (deltaY / dt) * 1000;
        touchVelPxPerSec =
          touchVelPxPerSec * 0.44 + Math.max(-1800, Math.min(1800, instantVel)) * 0.56;

        const { scrollTop, maxScroll } = getScrollMetrics();
        const atTop = scrollTop <= 1;
        const atBottom = scrollTop >= maxScroll - 1;

        if (!isOverscrolling) {
          if (atTop && deltaY > 0) {
            isOverscrolling = true;
            touchEdge = 'top';
            touchRawAccum = deltaY;
          } else if (atBottom && deltaY < 0) {
            isOverscrolling = true;
            touchEdge = 'bottom';
            touchRawAccum = deltaY;
          } else {
            return;
          }
        } else {
          touchRawAccum += deltaY;

          if (touchEdge === 'top' && touchRawAccum <= 0) {
            isOverscrolling = false;
            touchEdge = null;
            touchRawAccum = 0;
            applyTransform(0);
            scheduleLayerRelease();
            return;
          }
          if (touchEdge === 'bottom' && touchRawAccum >= 0) {
            isOverscrolling = false;
            touchEdge = null;
            touchRawAccum = 0;
            applyTransform(0);
            scheduleLayerRelease();
            return;
          }
        }

        if (e.cancelable) e.preventDefault();
        applyTransform(iosRubberBand(touchRawAccum, window.innerHeight || 800));
      };

      const onTouchEnd = () => {
        if (!isTouching) return;
        isTouching = false;
        touchBlocked = false;
        if (isOverscrolling || Math.abs(posY) >= SETTLE_POS_EPS) {
          startSpringToZero(touchVelPxPerSec * 0.22);
        } else if (layerActive) {
          scheduleLayerRelease();
        }
        touchVelPxPerSec = 0;
      };

      const onWheel = (e: WheelEvent) => {
        if (document.body.dataset.modalOpen === 'true') return;
        if (isControlSlidingActive() || e.ctrlKey || Math.abs(e.deltaX) > Math.abs(e.deltaY)) return;
        if (isInsideBlockedControl(e.target)) return;

        const dy = e.deltaY;
        if (dy === 0) return;
        if (hasScrollableVerticalAncestor(e.target, el)) return;

        const { scrollTop, maxScroll } = getScrollMetrics();
        const pushingTop = scrollTop <= 1 && dy < 0;
        const pushingBottom = scrollTop >= maxScroll - 1 && dy > 0;

        if (pushingTop || pushingBottom) {
          const dir: -1 | 1 = pushingTop ? 1 : -1;
          if (lastWheelDir !== 0 && lastWheelDir !== dir) {
            rawWheelAccum *= 0.45;
          }
          lastWheelDir = dir;

          const wasInFlightSpring = rafId !== null && !isOverscrolling && Math.abs(posY) >= SETTLE_POS_EPS;
          cancelSpring();
          clearLayerReleaseTimer();
          if (wasInFlightSpring) {
            rawWheelAccum = approxInverseRubberBand(posY, window.innerHeight || 800);
          }
          isOverscrolling = true;

          const step = Math.max(-44, Math.min(44, -dy * 0.78));
          rawWheelAccum = Math.max(-380, Math.min(380, rawWheelAccum + step));
          applyTransform(iosRubberBand(rawWheelAccum, window.innerHeight || 800));

          clearWheelTimer();
          wheelTimerId = window.setTimeout(() => {
            wheelTimerId = null;
            startSpringToZero(0);
          }, WHEEL_RELEASE_DELAY_MS);
        } else if (Math.abs(posY) >= SETTLE_POS_EPS || rafId !== null) {
          startSpringToZero(0);
        }
      };

      const onScroll = () => {
        const now = performance.now();
        const { scrollTop, maxScroll } = getScrollMetrics();
        const atTop = scrollTop <= 1;
        const atBottom = scrollTop >= maxScroll - 1;

        recordScrollVelocity(pageVel, scrollTop, now);

        if (isTouching && isOverscrolling) {
          pageVel.prevAtTop = atTop;
          pageVel.prevAtBottom = atBottom;
          return;
        }

        if (Math.abs(posY) >= SETTLE_POS_EPS) {
          const awayFromTop = posY > 0 && scrollTop > 3;
          const awayFromBottom = posY < 0 && scrollTop < maxScroll - 3;
          if (awayFromTop || awayFromBottom) {
            cancelAllAndRelease();
          }
          pageVel.prevAtTop = atTop;
          pageVel.prevAtBottom = atBottom;
          return;
        }

        const effectiveVel = getEffectiveVelocity(pageVel, now);
        const hitTopWithMomentum = atTop && !pageVel.prevAtTop && effectiveVel < -MIN_IMPACT_VEL;
        const hitBottomWithMomentum = atBottom && !pageVel.prevAtBottom && effectiveVel > MIN_IMPACT_VEL;

        pageVel.prevAtTop = atTop;
        pageVel.prevAtBottom = atBottom;

        if (
          (hitTopWithMomentum || hitBottomWithMomentum) &&
          !isTouching &&
          !isOverscrolling &&
          rafId === null &&
          wheelTimerId === null &&
          now - pageVel.lastImpactTs > 120 &&
          maxScroll > 0 &&
          document.body.dataset.modalOpen !== 'true'
        ) {
          pageVel.lastImpactTs = now;
          const clampedVel = Math.max(
            -MAX_IMPACT_VEL,
            Math.min(MAX_IMPACT_VEL, -effectiveVel * IMPACT_VEL_SCALE)
          );
          pageVel.vel = 0;
          pageVel.peakVel = 0;
          applyTransform(Math.sign(clampedVel) * 1.2);
          startSpringToZero(clampedVel);
        }
      };

      const onBlurOrHide = () => {
        isTouching = false;
        touchBlocked = false;
        touchVelPxPerSec = 0;
        pageVel.vel = 0;
        pageVel.peakVel = 0;
        delete document.documentElement.dataset.controlSliding;
        cancelAllAndRelease();
      };

      window.addEventListener('touchstart', onTouchStart, { passive: true });
      window.addEventListener('touchmove', onTouchMove, { passive: false });
      window.addEventListener('touchend', onTouchEnd, { passive: true });
      window.addEventListener('touchcancel', onTouchEnd, { passive: true });
      window.addEventListener('wheel', onWheel, { passive: true });
      window.addEventListener('scroll', onScroll, { passive: true });
      window.addEventListener('blur', onBlurOrHide);
      document.addEventListener('visibilitychange', onBlurOrHide);

      return () => {
        window.removeEventListener('touchstart', onTouchStart);
        window.removeEventListener('touchmove', onTouchMove);
        window.removeEventListener('touchend', onTouchEnd);
        window.removeEventListener('touchcancel', onTouchEnd);
        window.removeEventListener('wheel', onWheel);
        window.removeEventListener('scroll', onScroll);
        window.removeEventListener('blur', onBlurOrHide);
        document.removeEventListener('visibilitychange', onBlurOrHide);
        document.documentElement.classList.remove('clyde-js-rubberband');
        cancelSpring();
        clearWheelTimer();
        clearLayerReleaseTimer();
        releaseCompositorLayer();
      };
    };

    const tryAttach = (attemptsLeft: number) => {
      if (disposed) return;
      const el = targetRef.current;
      if (el) {
        cleanupListeners = attach(el);
        return;
      }
      if (attemptsLeft > 0) {
        attachRafId = window.requestAnimationFrame(() => tryAttach(attemptsLeft - 1));
      }
    };

    tryAttach(8);

    return () => {
      disposed = true;
      if (attachRafId !== null) {
        window.cancelAnimationFrame(attachRafId);
        attachRafId = null;
      }
      if (cleanupListeners) {
        cleanupListeners();
        cleanupListeners = null;
      }
    };
  }, [targetRef, activeKey]);
}
