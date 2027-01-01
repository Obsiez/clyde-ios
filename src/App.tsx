import React, { useState, useEffect, useMemo, useCallback, useRef } from 'react';
import { Wifi, WifiOff } from 'lucide-react';
import { flushSync } from 'react-dom';
import {
  onAuthStateChanged,
  signInWithPopup,
  signInAnonymously,
  signOut,
  updateProfile,
  User,
} from 'firebase/auth';
import { auth, googleProvider } from './firebase';
import { useLedger } from './hooks/useLedger';
import Dashboard from './components/Dashboard';
import CustomerManager from './components/CustomerManager';
import RemindersManager from './components/RemindersManager';
import SettingsManager from './components/SettingsManager';
import GoalsManager from './components/GoalsManager';
import QuickEntryModal from './components/QuickEntryModal';
import VoiceLogModal from './components/VoiceLogModal';
import AccentColorPickerModal from './components/AccentColorPickerModal';
import BiometricLockScreen from './components/BiometricLockScreen';
import CalculatorKeypad from './components/CalculatorKeypad';
import ManageTagsModal from './components/ManageTagsModal';
import PaymentStashModal from './components/PaymentStashModal';
import QrScannerModal from './components/QrScannerModal';
import { PaymentStashViewerModal, StandalonePaymentStashPage } from './components/PaymentStashPublicView';
import { ClydeMark, ClydeWordmark } from './components/ClydeLogo';
import { SolarThemeProvider, SolarIcon, DynamicSolarComponent, useSolarIconTheme } from './components/SolarIcon';
import {
  ParsedQrRouteTarget,
  parsePaymentStashFromUrl,
  preloadPaymentLogos,
  syncOwnerMetadataToPaymentStash,
} from './lib/paymentStash';
import { preloadOperatorLogos } from './lib/phoneUtils';
import { warmupNativeSolarCatalog, prefetchNativeSolarIcons } from './lib/solarIconLoader';
import { EXPENSE_TAGS, PAYMENT_TAGS } from './lib/tagSystem';
import ModalPortal from './components/ModalPortal';
import LoadingSpinner from './components/LoadingSpinner';
import { NativeDatePicker } from './components/NativePickers';
import {
  isBiometricEnabled,
  setBiometricEnabledState,
  isBiometricSessionUnlocked,
  setBiometricSessionUnlocked,
  getCachedBiometricUserHint,
  setCachedBiometricUserHint,
} from './lib/biometrics';
import {
  syncIconRootCssVariables,
  emitIconThemeChange,
  getSavedThemePalette,
  applyThemePalette,
  isWatermarkEnabled,
} from './lib/accentTheme';
import {
  Home2Icon,
  UsersGroupRoundedIcon,
  TargetIcon,
  SettingsMinimalisticIcon,
  BellIcon,
  BellRingIcon,
  Sun2Icon,
  MoonIcon,
  Palette2Icon,
  GlobalIcon,
  SoundwaveIcon,
  ArrowLeftIcon,
  ArrowRightUpIcon,
  AltArrowLeftIcon,
  CalendarIcon,
  ClipboardListIcon,
  DangerTriangleIcon,
  Logout2Icon,
} from '@solar-icons/react/dynamic';
import { AppShellSkeleton, DashboardSkeleton  } from './components/AppSkeletonLoader';
import { ViewTransition, usePrefersReducedMotion  } from './components/MotionPrimitives';
import { TagIcon  } from './lib/tagSystem';
import { CurrencyCode, getCurrencyInformalName, useCurrency, useNumberFormat } from './lib/currency';
import { formatAppDate, formatAppTime, useDateTimeFormat } from './lib/dateTimeFormat';
import { useIosRubberBand } from './lib/iosRubberBand';
import { showNotification  } from './lib/notifications';
import { motion, AnimatePresence, MotionConfig  } from 'motion/react';
import { Toaster, toast  } from 'sonner';
import { triggerHaptic  } from './lib/haptics';
import { playSound } from './lib/sounds';
import { setAppRoutePopHandler, useBackLayer } from './lib/backNavigation';
import { translations, Language, formatNumber  } from './lib/translations';

const parseFirestoreDate = (dateVal: any): Date => {
  if (!dateVal) return new Date();
  if (dateVal instanceof Date) return dateVal;
  if (typeof dateVal.toDate === 'function') return dateVal.toDate();
  if (dateVal.seconds !== undefined) return new Date(dateVal.seconds * 1000);
  const parsed = new Date(dateVal);
  return isNaN(parsed.getTime()) ? new Date() : parsed;
};

const getLocalDateString = (date: Date): string => {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
};

function getLoginSpeechesEn(currencyCode: CurrencyCode): string[] {
  const unit = getCurrencyInformalName(currencyCode, 'en');
  return [
    'Quiet precision for every credit, client, and settlement.',
    `Track every due and payment without losing a single ${unit}.`,
    'Built to balance daily accounts with calm architectural clarity.',
    'Keep every client relationship clear, fair, and effortlessly organized.',
    'Log sales offline anywhere, and sync seamlessly the moment you reconnect.',
    'Turn scattered paper ledgers into verifiable statements in seconds.',
    'Know who owes what today with instant, unmistakable focus.',
    'Designed for disciplined cashflow, gentle reminders, and faster collections.',
    'Organize installments and savings reserves alongside every active ledger.',
    'Share itemized PNG receipts and card statements with zero friction.',
    'Your business memory—accurate, private, and ready whenever a client settles.',
    'Every number recorded cleanly, every settlement closed with confidence.',
  ];
}

function getLoginSpeechesBn(currencyCode: CurrencyCode): string[] {
  const unit = getCurrencyInformalName(currencyCode, 'bn');
  return [
    'পরিচ্ছন্ন, সহজ ও নির্ভুল ব্যবসার খতিয়ান।',
    'প্রতিটি বাকি ও আদায়ের হিসাব রাখুন একদম নির্ভুলভাবে।',
    'কাগজের খাতার ঝামেলা ছেড়ে পান গোছানো ডিজিটাল হিসাব।',
    'ইন্টারনেট ছাড়াই লেনদেন লিখুন, সংযোগ পেলেই নিরাপদে ক্লাউডে সিঙ্ক।',
    'প্রতিটি গ্রাহকের পাওনা ও পরিশোধের স্পষ্ট চিত্র এক নজরে।',
    'সময়মতো তাগাদা আর কিস্তির রিমাইন্ডারে আদায় হোক আরও সহজ।',
    'কয়েক সেকেন্ডেই তৈরি করুন পরিচ্ছন্ন রসিদ ও মাসিক স্টেটমেন্ট।',
    'ব্যবসায়িক সম্পর্ক থাকুক স্বচ্ছ, বিশ্বস্ত ও হিসাবি ছন্দে।',
    'বকেয়ার পাশাপাশি রিজার্ভ ও সঞ্চয়ের পরিকল্পনাও সাজিয়ে রাখুন।',
    'প্রতিদিনের নগদ প্রবাহ বুঝে নিন শান্ত ও সুশৃঙ্খল উপস্থাপনায়।',
    'আপনার ব্যবসার প্রতিটি হিসাব থাকুক ব্যক্তিগত ও সম্পূর্ণ সুরক্ষিত।',
    `প্রতিটি ${unit} সঠিক খাতায়, প্রতিটি নিষ্পত্তি নিশ্চিন্ত আস্থায়।`,
  ];
}

function LoginHeroSpeech({
  lang,
  reducedMotion,
}: {
  lang: Language;
  reducedMotion: boolean;
}) {
  const { code: currencyCode } = useCurrency();
  const speeches = useMemo(
    () => (lang === 'bn' ? getLoginSpeechesBn(currencyCode) : getLoginSpeechesEn(currencyCode)),
    [lang, currencyCode]
  );
  const [speechIndex, setSpeechIndex] = useState(0);
  const [visibleWords, setVisibleWords] = useState(1);
  const [isLeaving, setIsLeaving] = useState(false);

  const currentSpeech = speeches[speechIndex % speeches.length];
  const words = useMemo(() => currentSpeech.trim().split(/\s+/), [currentSpeech]);

  useEffect(() => {
    setSpeechIndex(0);
    setVisibleWords(reducedMotion ? speeches[0].split(/\s+/).length : 1);
    setIsLeaving(false);
  }, [lang, reducedMotion, speeches]);

  useEffect(() => {
    if (reducedMotion) {
      setVisibleWords(words.length);
      setIsLeaving(false);
      return;
    }

    setVisibleWords(1);
    setIsLeaving(false);

    let wordCount = 1;
    let wordTimer: number | null = null;
    let holdTimer: number | null = null;
    let switchTimer: number | null = null;

    const stepNextWord = () => {
      if (wordCount < words.length) {
        wordCount += 1;
        setVisibleWords(wordCount);
        wordTimer = window.setTimeout(stepNextWord, 105);
      } else {
        holdTimer = window.setTimeout(() => {
          setIsLeaving(true);
          switchTimer = window.setTimeout(() => {
            setSpeechIndex((prev) => (prev + 1) % speeches.length);
          }, 420);
        }, 3400);
      }
    };

    wordTimer = window.setTimeout(stepNextWord, 105);

    return () => {
      if (wordTimer !== null) window.clearTimeout(wordTimer);
      if (holdTimer !== null) window.clearTimeout(holdTimer);
      if (switchTimer !== null) window.clearTimeout(switchTimer);
    };
  }, [speechIndex, words, speeches.length, reducedMotion]);

  const isTyping = !reducedMotion && !isLeaving && visibleWords < words.length;
  const renderedWords = reducedMotion ? words : words.slice(0, visibleWords);

  return (
    <h1
      className="text-[27px] sm:text-4xl lg:text-[44px] font-display font-light tracking-[-0.03em] text-slate-950 dark:text-white leading-[1.18] md:leading-[1.14] max-w-lg text-left"
      aria-live="polite"
    >
      <span
        key={`${lang}-${speechIndex}`}
        className={`inline transition-all duration-300 ease-out ${
          isLeaving ? 'opacity-0 -translate-y-1.5 blur-[3px]' : 'opacity-100 translate-y-0 blur-0'
        }`}
      >
        {renderedWords.map((word, idx) => (
          <React.Fragment key={`${speechIndex}-${idx}`}>
            {idx > 0 && ' '}
            <span className={reducedMotion ? 'inline' : 'clyde-speech-word'}>
              {word}
            </span>
          </React.Fragment>
        ))}
      </span>
    </h1>
  );
}

// Time formatting is driven globally by src/lib/dateTimeFormat.ts

type AppTab = 'home' | 'customers' | 'analytics' | 'reminders' | 'settings' | 'daily_transactions' | 'goals';

const DOCK_TABS: readonly AppTab[] = ['home', 'customers', 'goals', 'settings'] as const;

const MobileBottomDock = React.memo(({
  syncedTab,
  syncedCustomerId,
  onNavigate,
  onOpenQuickEntry,
  labels,
  reducedMotion,
}: {
  syncedTab: AppTab;
  syncedCustomerId: string | null;
  onNavigate: (tab: AppTab, customerId?: string | null) => void;
  onOpenQuickEntry: () => void;
  labels: {
    dashboard: string;
    clients: string;
    goals: string;
    settings: string;
    recordEntry: string;
  };
  reducedMotion: boolean;
}) => {
  const dockRef = React.useRef<HTMLDivElement>(null);
  const navElRef = React.useRef<HTMLElement>(null);
  const trackRef = React.useRef<HTMLDivElement>(null);
  const pillRef = React.useRef<HTMLDivElement>(null);
  const labelBubbleRef = React.useRef<HTMLDivElement>(null);
  const trackLeftRef = React.useRef<number | null>(null);
  const dragRafRef = React.useRef<number | null>(null);
  const [dockWidth, setDockWidth] = useState<number>(() => {
    if (typeof window === 'undefined') return 360;
    return Math.min(420, Math.max(260, window.innerWidth - 32));
  });

  useEffect(() => {
    const el = dockRef.current;
    if (!el) return;
    const measure = () => {
      const viewportCap = typeof window !== 'undefined' ? Math.max(260, window.innerWidth - 32) : 420;
      const w = Math.min(el.clientWidth || viewportCap, viewportCap, 420);
      if (w > 0) {
        setDockWidth((prev) => (Math.abs(prev - w) > 0.5 ? w : prev));
      }
      if (trackRef.current) {
        trackLeftRef.current = trackRef.current.getBoundingClientRect().left;
      }
    };
    measure();
    if (typeof ResizeObserver !== 'undefined') {
      const ro = new ResizeObserver(measure);
      ro.observe(el);
      window.addEventListener('resize', measure, { passive: true });
      return () => {
        ro.disconnect();
        window.removeEventListener('resize', measure);
      };
    }
    window.addEventListener('resize', measure, { passive: true });
    return () => window.removeEventListener('resize', measure);
  }, []);

  const [navState, setNavState] = useState<{
    tab: AppTab;
    customerId: string | null;
    transitionMode: 'none' | 'hide-fab' | 'show-fab';
  }>(() => ({
    tab: syncedTab,
    customerId: syncedCustomerId,
    transitionMode: 'none',
  }));

  const [hoveredDragTab, setHoveredDragTab] = useState<AppTab | null>(null);
  const [gestureLabelTab, setGestureLabelTab] = useState<AppTab | null>(null);

  const gestureRef = React.useRef<{
    pointerId: number;
    startX: number;
    startY: number;
    startTime: number;
    startTab: AppTab;
    isSliding: boolean;
    holdExpired: boolean;
    hoveredIdx: number;
    labelTimer: number | null;
    holdTimer: number | null;
  } | null>(null);

  const computeTransitionMode = useCallback(
    (
      prevTab: AppTab,
      prevCid: string | null,
      nextTab: AppTab,
      nextCid: string | null
    ): 'none' | 'hide-fab' | 'show-fab' => {
      const wasShowingFab = prevTab === 'home' || (prevTab === 'customers' && !prevCid);
      const willShowFab = nextTab === 'home' || (nextTab === 'customers' && !nextCid);
      return wasShowingFab && !willShowFab
        ? 'hide-fab'
        : !wasShowingFab && willShowFab
        ? 'show-fab'
        : 'none';
    },
    []
  );

  useEffect(() => {
    const handleNavIntent = (e: Event) => {
      const detail = (e as CustomEvent<{ tab: AppTab; customerId: string | null }>).detail;
      if (!detail) return;
      setNavState((prev) => {
        if (prev.tab === detail.tab && prev.customerId === detail.customerId) return prev;
        const mode = computeTransitionMode(prev.tab, prev.customerId, detail.tab, detail.customerId);
        return {
          tab: detail.tab,
          customerId: detail.customerId,
          transitionMode: mode,
        };
      });
    };

    window.addEventListener('clyde-nav-intent', handleNavIntent);
    return () => {
      window.removeEventListener('clyde-nav-intent', handleNavIntent);
    };
  }, [computeTransitionMode]);

  useEffect(() => {
    setNavState((prev) => {
      if (prev.tab === syncedTab && prev.customerId === syncedCustomerId) return prev;
      const mode = computeTransitionMode(prev.tab, prev.customerId, syncedTab, syncedCustomerId);
      return {
        tab: syncedTab,
        customerId: syncedCustomerId,
        transitionMode: mode,
      };
    });
  }, [syncedTab, syncedCustomerId, computeTransitionMode]);

  useEffect(() => {
    const navEl = navElRef.current;
    const handleTouchMove = (e: TouchEvent) => {
      if (gestureRef.current && e.cancelable) {
        e.preventDefault();
      }
    };
    if (navEl) {
      navEl.addEventListener('touchmove', handleTouchMove, { passive: false });
    }
    return () => {
      if (navEl) {
        navEl.removeEventListener('touchmove', handleTouchMove);
      }
      if (typeof document !== 'undefined') {
        delete document.documentElement.dataset.controlSliding;
      }
      if (gestureRef.current?.labelTimer) {
        window.clearTimeout(gestureRef.current.labelTimer);
      }
      if (gestureRef.current?.holdTimer) {
        window.clearTimeout(gestureRef.current.holdTimer);
      }
      if (dragRafRef.current !== null) {
        window.cancelAnimationFrame(dragRafRef.current);
      }
    };
  }, []);

  const activeTab = navState.tab;
  const activeCid = navState.customerId;
  const showQuickEntryFab =
    activeTab === 'home' || (activeTab === 'customers' && !activeCid);

  const activeNavIndex =
    activeTab === 'customers'
      ? 1
      : activeTab === 'goals'
      ? 2
      : activeTab === 'settings'
      ? 3
      : 0;

  // Pixel geometry for dock pill transitions (pure compositor transform — zero CSS width/layout transitions)
  const shrunkDockWidth = Math.max(200, dockWidth - 70);
  const fullTrackWidth = Math.max(184, dockWidth - 10);
  const shrunkTrackWidth = Math.max(184, shrunkDockWidth - 10);
  const fullColWidth = fullTrackWidth / 4;
  const shrunkColWidth = shrunkTrackWidth / 4;
  const activeTrackWidth = showQuickEntryFab ? shrunkTrackWidth : fullTrackWidth;
  const activeColWidth = showQuickEntryFab ? shrunkColWidth : fullColWidth;
  const activeDockWidth = showQuickEntryFab ? shrunkDockWidth : dockWidth;
  const capsuleShrinkOffset = Math.max(0, dockWidth - activeDockWidth);
  const restingPillCenterX = (activeNavIndex + 0.5) * activeColWidth;
  const highlightedTab = hoveredDragTab ?? activeTab;

  // Choreography (pure transform + opacity only for locked 60fps mobile compositor):
  // - Expanding (hide-fab): + button drops & hides first (0..110ms), THEN navbar expands cleanly (125ms delay)
  // - Shrinking (show-fab): navbar shrinks immediately without right-side overshoot, + button rises cleanly (90ms delay)
  const isExpanding = navState.transitionMode === 'hide-fab';
  const isShrinking = navState.transitionMode === 'show-fab';
  const shouldAnimateMorph = !reducedMotion && (isExpanding || isShrinking);
  const navDelayMs = isExpanding ? 125 : 0;
  const navDurationMs = isExpanding ? 260 : 250;
  const capsuleMorphEasing = 'cubic-bezier(0.22, 1, 0.36, 1)';
  const indicatorMorphEasing = 'cubic-bezier(0.32, 1.32, 0.64, 1)';

  const getIndexFromClientX = (clientX: number) => {
    const track = trackRef.current;
    if (!track) return { idx: activeNavIndex, pillCenterX: restingPillCenterX, relX: restingPillCenterX };
    let trackLeft = trackLeftRef.current;
    if (trackLeft === null) {
      trackLeft = track.getBoundingClientRect().left;
      trackLeftRef.current = trackLeft;
    }
    const colW = activeTrackWidth / 4;
    const relX = clientX - trackLeft;
    const idx = Math.max(0, Math.min(3, Math.floor(relX / colW)));
    const clampedCenterX = Math.max(colW / 2, Math.min(activeTrackWidth - colW / 2, relX));
    return { idx, pillCenterX: clampedCenterX, relX };
  };

  const lastGestureLabelTabRef = React.useRef<AppTab>(activeTab);
  if (gestureLabelTab) {
    lastGestureLabelTabRef.current = gestureLabelTab;
  }

  const clearGesture = () => {
    if (gestureRef.current?.labelTimer) {
      window.clearTimeout(gestureRef.current.labelTimer);
    }
    if (gestureRef.current?.holdTimer) {
      window.clearTimeout(gestureRef.current.holdTimer);
    }
    if (dragRafRef.current !== null) {
      window.cancelAnimationFrame(dragRafRef.current);
      dragRafRef.current = null;
    }
    if (labelBubbleRef.current) {
      labelBubbleRef.current.style.transition = '';
    }
    gestureRef.current = null;
    if (typeof document !== 'undefined') {
      delete document.documentElement.dataset.controlSliding;
    }
    setHoveredDragTab(null);
    setGestureLabelTab(null);
  };

  const getTabLabelText = (tab: AppTab) => {
    switch (tab) {
      case 'customers':
        return labels.clients;
      case 'goals':
        return labels.goals;
      case 'settings':
        return labels.settings;
      default:
        return labels.dashboard;
    }
  };

  const getClampedLabelCenterX = (rawCenterX: number) => {
    const edgePad = 42;
    const maxW = Math.max(edgePad * 2 + 10, activeTrackWidth);
    return Math.max(edgePad, Math.min(maxW - edgePad, rawCenterX));
  };

  const handleNavPointerDown = (e: React.PointerEvent<HTMLElement>) => {
    if (e.button !== 0 && e.pointerType === 'mouse') return;
    if (trackRef.current) {
      trackLeftRef.current = trackRef.current.getBoundingClientRect().left;
    }
    const { idx, relX } = getIndexFromClientX(e.clientX);
    if (showQuickEntryFab && relX > shrunkTrackWidth + 5) return;
    const startTab = DOCK_TABS[idx];

    if (gestureRef.current?.labelTimer) {
      window.clearTimeout(gestureRef.current.labelTimer);
    }
    if (gestureRef.current?.holdTimer) {
      window.clearTimeout(gestureRef.current.holdTimer);
    }

    const labelTimer = window.setTimeout(() => {
      if (gestureRef.current) {
        triggerHaptic('tick');
        setGestureLabelTab(DOCK_TABS[gestureRef.current.hoveredIdx]);
      }
    }, 170);

    const holdTimer = window.setTimeout(() => {
      if (gestureRef.current && !gestureRef.current.isSliding) {
        gestureRef.current.holdExpired = true;
      }
    }, 420);

    gestureRef.current = {
      pointerId: e.pointerId,
      startX: e.clientX,
      startY: e.clientY,
      startTime: performance.now(),
      startTab,
      isSliding: false,
      holdExpired: false,
      hoveredIdx: idx,
      labelTimer,
      holdTimer,
    };

    if (typeof document !== 'undefined') {
      document.documentElement.dataset.controlSliding = 'true';
    }

    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {}
  };

  const handleNavPointerMove = (e: React.PointerEvent<HTMLElement>) => {
    const g = gestureRef.current;
    if (!g || g.pointerId !== e.pointerId) return;

    const dx = e.clientX - g.startX;
    const dy = e.clientY - g.startY;

    if (!g.isSliding) {
      if (Math.abs(dx) > 10 && Math.abs(dx) >= Math.abs(dy) * 0.75) {
        g.isSliding = true;
        g.holdExpired = false;
        if (g.labelTimer) {
          window.clearTimeout(g.labelTimer);
          g.labelTimer = null;
        }
        if (g.holdTimer) {
          window.clearTimeout(g.holdTimer);
          g.holdTimer = null;
        }
        playSound('swipe');
        const nextTab = DOCK_TABS[g.hoveredIdx];
        setHoveredDragTab(nextTab);
        setGestureLabelTab(nextTab);
      } else {
        return;
      }
    }

    const { idx, pillCenterX } = getIndexFromClientX(e.clientX);
    if (idx !== g.hoveredIdx) {
      g.hoveredIdx = idx;
      triggerHaptic('single');
      playSound('swipe');
      const nextTab = DOCK_TABS[idx];
      setHoveredDragTab(nextTab);
      setGestureLabelTab(nextTab);
    }

    // Mutate pill & floating label transforms directly on next rAF for zero-re-render 60/120fps finger scrub
    const nextTranslateX = pillCenterX - fullColWidth / 2;
    const nextLabelCenterX = getClampedLabelCenterX(pillCenterX);
    if (dragRafRef.current !== null) {
      window.cancelAnimationFrame(dragRafRef.current);
    }
    dragRafRef.current = window.requestAnimationFrame(() => {
      dragRafRef.current = null;
      const pillEl = pillRef.current;
      if (pillEl && gestureRef.current?.isSliding) {
        pillEl.style.transition = 'none';
        pillEl.style.transform = `translate3d(${nextTranslateX.toFixed(2)}px, 0, 0) scale(1.015)`;
      }
      const labelEl = labelBubbleRef.current;
      if (labelEl && gestureRef.current?.isSliding) {
        labelEl.style.transition = 'opacity 140ms ease-out';
        labelEl.style.transform = `translate3d(${nextLabelCenterX.toFixed(2)}px, 0, 0) translateX(-50%) scale(1)`;
      }
    });
  };

  const handleNavPointerUp = (e: React.PointerEvent<HTMLElement>) => {
    const g = gestureRef.current;
    if (!g || g.pointerId !== e.pointerId) return;

    try {
      if (e.currentTarget.hasPointerCapture(e.pointerId)) {
        e.currentTarget.releasePointerCapture(e.pointerId);
      }
    } catch {}

    const { isSliding, holdExpired, startX, startY, startTime, startTab } = g;
    const { idx } = getIndexFromClientX(e.clientX);
    clearGesture();

    if (isSliding) {
      const targetTab = DOCK_TABS[idx];
      onNavigate(targetTab);
      return;
    }

    const dist = Math.hypot(e.clientX - startX, e.clientY - startY);
    const elapsed = performance.now() - startTime;
    if (!holdExpired && elapsed < 420 && dist <= 18) {
      onNavigate(startTab);
    }
  };

  const handleNavPointerCancel = (e: React.PointerEvent<HTMLElement>) => {
    const g = gestureRef.current;
    if (!g || g.pointerId !== e.pointerId) return;
    try {
      if (e.currentTarget.hasPointerCapture(e.pointerId)) {
        e.currentTarget.releasePointerCapture(e.pointerId);
      }
    } catch {}
    clearGesture();
  };

  const handleKeyboardClick = (e: React.MouseEvent<HTMLButtonElement>, targetTab: AppTab) => {
    if (e.detail === 0) {
      onNavigate(targetTab);
    }
  };

  const pillTranslateX = restingPillCenterX - fullColWidth / 2;
  const pillSideInset = Math.max(0, (fullColWidth - activeColWidth) / 2);
  const pillRadius = Math.min(25, activeColWidth / 2);
  const pillScale = hoveredDragTab ? 1.015 : 1;

  const pillTransition =
    reducedMotion || hoveredDragTab
      ? 'none'
      : shouldAnimateMorph
      ? `transform ${navDurationMs}ms ${indicatorMorphEasing} ${navDelayMs}ms, clip-path ${navDurationMs}ms ${capsuleMorphEasing} ${navDelayMs}ms`
      : 'transform 300ms cubic-bezier(0.32, 1.32, 0.64, 1)';

  const capsuleTransformTransition = reducedMotion
    ? 'none'
    : `transform ${navDurationMs}ms ${capsuleMorphEasing} ${navDelayMs}ms`;

  const tabButtonTransition = reducedMotion
    ? 'none'
    : `transform ${navDurationMs}ms ${capsuleMorphEasing} ${navDelayMs}ms`;

  const fabTransition = reducedMotion
    ? 'none'
    : showQuickEntryFab
    ? 'transform 300ms cubic-bezier(0.34, 1.48, 0.64, 1) 80ms, opacity 160ms ease-out 80ms'
    : 'transform 135ms cubic-bezier(0.4, 0, 0.88, 0.55) 0ms, opacity 105ms ease-out 0ms';

  const { style: activeIconStyle } = useSolarIconTheme();
  const isMonoPairStyle = activeIconStyle === 'linear' || activeIconStyle === 'bold';
  const dockActiveWeight = isMonoPairStyle ? 'Bold' : 'BoldDuotone';
  const dockInactiveWeight = isMonoPairStyle ? 'Linear' : 'LineDuotone';

  return (
    <div
      className="fixed bottom-4 inset-x-4 z-40 md:hidden flex justify-center pointer-events-none"
      style={{ transform: 'translate3d(0, 0, 0)', isolation: 'isolate', contain: 'layout style' }}
    >
      <div ref={dockRef} className="relative w-full max-w-[440px] h-[60px] flex items-center">
        {/* Hold/Scrub Gesture Floating Label Above Targeted Nav Icon */}
        {(() => {
          const isVisible = Boolean(gestureLabelTab);
          const displayLabelTab = gestureLabelTab ?? lastGestureLabelTabRef.current;
          const activeLabelIdx = DOCK_TABS.indexOf(displayLabelTab);
          const restingLabelX = getClampedLabelCenterX(((activeLabelIdx >= 0 ? activeLabelIdx : activeNavIndex) + 0.5) * activeColWidth);
          const labelText = getTabLabelText(displayLabelTab);
          return (
            <div
              ref={labelBubbleRef}
              aria-hidden={!isVisible}
              className={`pointer-events-none absolute left-[5px] bottom-[74px] z-30 rounded-full px-3.5 py-1.5 text-[11.5px] font-medium whitespace-nowrap tracking-tight bg-slate-950/92 text-white dark:bg-white/95 dark:text-slate-950 border border-white/10 dark:border-slate-950/10 shadow-[0_10px_24px_-6px_rgba(15,23,42,0.34)] dark:shadow-[0_12px_28px_-6px_rgba(0,0,0,0.58)] ${
                isVisible ? 'opacity-100' : 'opacity-0'
              }`}
              style={{
                transformOrigin: 'center bottom',
                transform: isVisible
                  ? `translate3d(${restingLabelX.toFixed(2)}px, 0px, 0) translateX(-50%) scale(1)`
                  : `translate3d(${restingLabelX.toFixed(2)}px, 12px, 0) translateX(-50%) scale(0.84)`,
                transition: reducedMotion
                  ? 'none'
                  : isVisible
                  ? 'opacity 150ms ease-out, transform 210ms cubic-bezier(0.22, 1, 0.36, 1)'
                  : 'opacity 240ms cubic-bezier(0.4, 0, 0.2, 1), transform 280ms cubic-bezier(0.4, 0, 0.2, 1)',
                backfaceVisibility: 'hidden',
                WebkitBackfaceVisibility: 'hidden',
              }}
            >
              {labelText}
            </div>
          );
        })()}

        {/* Composited Outer Elevation Shadow (centered under capsule so circular ends never clip or bleed into the FAB gap) */}
        <div
          aria-hidden="true"
          className="glass-chrome-bottom-shadow pointer-events-none absolute top-0 h-[60px] rounded-full"
          style={{
            left: '4px',
            width: `${Math.max(120, dockWidth - 8)}px`,
            transformOrigin: 'left center',
            transform: `translate3d(0, 0, 0) scaleX(${(Math.max(120, activeDockWidth - 8) / Math.max(120, dockWidth - 8)).toFixed(4)})`,
            willChange: 'transform',
            backfaceVisibility: 'hidden',
            WebkitBackfaceVisibility: 'hidden',
            transition: capsuleTransformTransition,
          }}
        />

        {/* Pure Compositor Morphing Glass Capsule Backdrop */}
        <div
          aria-hidden="true"
          className="glass-chrome-bottom pointer-events-none absolute left-0 top-0 h-[60px] rounded-full"
          style={{
            width: `${dockWidth}px`,
            boxShadow: 'none',
            clipPath: `inset(0px ${capsuleShrinkOffset.toFixed(2)}px 0px 0px round 30px)`,
            WebkitClipPath: `inset(0px ${capsuleShrinkOffset.toFixed(2)}px 0px 0px round 30px)`,
            transform: 'translate3d(0, 0, 0)',
            willChange: 'clip-path, transform',
            backfaceVisibility: 'hidden',
            WebkitBackfaceVisibility: 'hidden',
            transition: reducedMotion
              ? 'none'
              : `clip-path ${navDurationMs}ms ${capsuleMorphEasing} ${navDelayMs}ms`,
          }}
        />

        {/* Zero-Stretch 3-Part Capsule Directional Inner Specular Rim (matches card & FAB Liquid Glass borders seamlessly) */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute left-0 top-0 h-[60px] z-[2]"
          style={{ width: `${dockWidth}px` }}
        >
          {/* Left True 30px Semicircle */}
          <div className="absolute -left-[2px] -top-[2px] -bottom-[2px] w-[32px] overflow-hidden">
            <div className="dock-rim-cap-left dock-rim-bevel-left absolute left-[2px] top-[2px] w-[60px] h-[60px] rounded-full" />
          </div>

          {/* Center Straight Top & Bottom Specular Rails (matched seamlessly at both cap seams) */}
          <div
            className="dock-rim-center absolute top-0 bottom-0"
            style={{
              left: '30px',
              width: `${Math.max(1, dockWidth - 60)}px`,
              transformOrigin: 'left center',
              transform: `translate3d(0, 0, 0) scaleX(${(Math.max(1, activeDockWidth - 60) / Math.max(1, dockWidth - 60)).toFixed(4)})`,
              willChange: 'transform',
              backfaceVisibility: 'hidden',
              WebkitBackfaceVisibility: 'hidden',
              transition: capsuleTransformTransition,
            }}
          />

          {/* Right True 30px Semicircle (translates cleanly with zero scaling) */}
          <div
            className="absolute -right-[2px] -top-[2px] -bottom-[2px] w-[32px] overflow-hidden"
            style={{
              transform: `translate3d(-${capsuleShrinkOffset.toFixed(2)}px, 0, 0)`,
              willChange: 'transform',
              backfaceVisibility: 'hidden',
              WebkitBackfaceVisibility: 'hidden',
              transition: capsuleTransformTransition,
            }}
          >
            <div className="dock-rim-cap-right dock-rim-bevel-right absolute right-[2px] top-[2px] w-[60px] h-[60px] rounded-full" />
          </div>
        </div>

        {/* Constant-size Interactive Overlay Track */}
        <nav
          ref={navElRef}
          onPointerDown={handleNavPointerDown}
          onPointerMove={handleNavPointerMove}
          onPointerUp={handleNavPointerUp}
          onPointerCancel={handleNavPointerCancel}
          className="relative z-10 w-full h-[60px] p-[5px] flex items-center touch-none overscroll-none select-none pointer-events-auto"
        >
          <div ref={trackRef} className="relative w-full h-full">
            {/* Clean Monotone GPU Sliding Active Pill (no top light bar or clipped ring under clip-path) */}
            <div
              ref={pillRef}
              aria-hidden="true"
              className="pointer-events-none absolute inset-y-0 left-0 z-0 dock-active-pill"
              style={{
                width: `${fullColWidth}px`,
                transformOrigin: 'center center',
                transform: `translate3d(${pillTranslateX.toFixed(2)}px, 0, 0) scale(${pillScale})`,
                clipPath: `inset(0px ${pillSideInset.toFixed(2)}px 0px ${pillSideInset.toFixed(2)}px round ${pillRadius.toFixed(1)}px)`,
                WebkitClipPath: `inset(0px ${pillSideInset.toFixed(2)}px 0px ${pillSideInset.toFixed(2)}px round ${pillRadius.toFixed(1)}px)`,
                willChange: 'transform',
                backfaceVisibility: 'hidden',
                WebkitBackfaceVisibility: 'hidden',
                transition: pillTransition,
              }}
            />

            {(() => {
              const isHomeActive = highlightedTab === 'home' || highlightedTab === 'daily_transactions';
              const isCustomersActive = highlightedTab === 'customers';
              const isGoalsActive = highlightedTab === 'goals';
              const isSettingsActive = highlightedTab === 'settings';
              const iconSpringStyle = (isActive: boolean): React.CSSProperties => ({
                transform: isActive
                  ? 'translate3d(0, 0, 0) scale(1.08)'
                  : 'translate3d(0, 0, 0) scale(1)',
                willChange: 'transform',
                backfaceVisibility: 'hidden',
                WebkitBackfaceVisibility: 'hidden',
                transition: reducedMotion
                  ? 'none'
                  : 'transform 280ms cubic-bezier(0.32, 1.36, 0.64, 1)',
              });

              const tabItems: Array<{
                id?: string;
                tab: AppTab;
                isActive: boolean;
                label: string;
                Icon: DynamicSolarComponent;
              }> = [
                { tab: 'home', isActive: isHomeActive, label: labels.dashboard, Icon: Home2Icon },
                { id: 'nav_customers_tab', tab: 'customers', isActive: isCustomersActive, label: labels.clients, Icon: UsersGroupRoundedIcon },
                { id: 'nav_goals_tab', tab: 'goals', isActive: isGoalsActive, label: labels.goals, Icon: TargetIcon },
                { id: 'nav_settings_tab', tab: 'settings', isActive: isSettingsActive, label: labels.settings, Icon: SettingsMinimalisticIcon },
              ];

              return tabItems.map(({ id, tab, isActive, label, Icon }, idx) => {
                const tabTranslateX = (idx + 0.5) * activeColWidth - shrunkColWidth / 2;
                const isNoOpTap =
                  tab === navState.tab &&
                  !(tab === 'customers' && navState.customerId !== null);
                return (
                  <button
                    key={tab}
                    id={id}
                    type="button"
                    aria-label={label}
                    title={label}
                    data-sound-noop={isNoOpTap ? 'true' : undefined}
                    onClick={(e) => handleKeyboardClick(e, tab)}
                    className={`absolute inset-y-0 left-0 z-10 rounded-full cursor-pointer transition-colors duration-150 will-change-transform ${
                      isActive
                        ? 'text-zinc-900 dark:text-zinc-100'
                        : 'text-zinc-600 dark:text-zinc-400'
                    }`}
                    style={{
                      width: `${shrunkColWidth}px`,
                      transform: `translate3d(${tabTranslateX.toFixed(2)}px, 0, 0)`,
                      backfaceVisibility: 'hidden',
                      WebkitBackfaceVisibility: 'hidden',
                      transition: tabButtonTransition,
                    }}
                  >
                    <span className="relative w-full h-full flex items-center justify-center clyde-solar-themed">
                      <span
                        className="dock-icon-morph-wrap relative inline-flex items-center justify-center w-[22px] h-[22px]"
                        style={iconSpringStyle(isActive)}
                      >
                        <SolarIcon
                          icon={Icon}
                          weight={dockInactiveWeight}
                          size={20}
                          strokeWidth={1.55}
                          className="dock-icon-layer"
                          style={{
                            opacity: isActive ? 0 : 0.62,
                            transition: reducedMotion
                              ? 'none'
                              : 'opacity 220ms cubic-bezier(0.22, 1, 0.36, 1)',
                          }}
                        />
                        <SolarIcon
                          icon={Icon}
                          weight={dockActiveWeight}
                          size={20}
                          strokeWidth={1.55}
                          className="dock-icon-layer absolute inset-0 m-auto"
                          style={{
                            opacity: isActive ? 0.86 : 0,
                            transition: reducedMotion
                              ? 'none'
                              : 'opacity 220ms cubic-bezier(0.22, 1, 0.36, 1)',
                          }}
                        />
                      </span>
                    </span>
                  </button>
                );
              });
            })()}
          </div>
        </nav>

        <button
          type="button"
          onClick={showQuickEntryFab ? onOpenQuickEntry : undefined}
          aria-hidden={!showQuickEntryFab}
          aria-label={labels.recordEntry}
          tabIndex={showQuickEntryFab ? 0 : -1}
          className={`glass-fab-btn absolute right-0 bottom-0 z-20 touch-manipulation w-[60px] h-[60px] rounded-full shrink-0 ${
            showQuickEntryFab ? 'pointer-events-auto cursor-pointer' : 'pointer-events-none'
          }`}
          style={{
            transform: showQuickEntryFab
              ? 'translate3d(0, 0, 0) scale(1)'
              : 'translate3d(0, 80px, 0) scale(0.74)',
            opacity: showQuickEntryFab ? 1 : 0,
            willChange: 'transform, opacity',
            backfaceVisibility: 'hidden',
            WebkitBackfaceVisibility: 'hidden',
            transition: fabTransition,
          }}
          title={labels.recordEntry}
          id="fab_entry_btn"
        >
          <span className="w-full h-full rounded-full flex items-center justify-center transition-transform duration-150 ease-[cubic-bezier(0.22,1,0.36,1)] active:scale-[0.86] hover:scale-[1.03]">
            <SoundwaveIcon weight="Linear" size={24} strokeWidth={1.75} />
          </span>
        </button>
      </div>
    </div>
  );
});

function AppToaster({ theme, bottomOffset = 24, mobileBottomOffset = 84 }: { theme: 'light' | 'dark'; bottomOffset?: number; mobileBottomOffset?: number }) {
  return (
    <ModalPortal lockScroll={false}>
      <Toaster
        theme={theme}
        position="bottom-center"
        offset={{ bottom: bottomOffset }}
        mobileOffset={{ bottom: mobileBottomOffset, left: 16, right: 16 }}
        duration={2500}
        visibleToasts={2}
        gap={8}
        toastOptions={{
          className: 'sonner-custom-toast',
          style: {
            backgroundColor: theme === 'dark' ? 'rgba(var(--theme-bg-surface-rgb, 22, 21, 20), 0.94)' : 'rgba(var(--theme-light-surface-rgb, 255, 255, 255), 0.94)',
            backdropFilter: 'blur(11px) saturate(140%)',
            WebkitBackdropFilter: 'blur(11px) saturate(140%)',
            color: theme === 'dark' ? '#FAFAF9' : '#0D0D0C',
            border: theme === 'dark' ? '1px solid rgba(var(--accent-rgb, 123, 113, 101), 0.28)' : '1px solid rgba(var(--accent-rgb, 123, 113, 101), 0.24)',
            boxShadow: theme === 'dark' ? '0 20px 38px -12px rgba(0, 0, 0, 0.78)' : '0 16px 32px -12px rgba(0, 0, 0, 0.14)'
          }
        }}
      />
    </ModalPortal>
  );
}

export default function App() {
  const reducedMotion = usePrefersReducedMotion();
  return (
    <SolarThemeProvider>
      <MotionConfig reducedMotion={reducedMotion ? 'always' : 'user'}>
        <AppContent reducedMotion={reducedMotion} />
      </MotionConfig>
    </SolarThemeProvider>
  );
}

function AppContent({ reducedMotion }: { reducedMotion: boolean }) {
  const { style: activeIconStyle } = useSolarIconTheme();
  const sidebarInactiveWeight = activeIconStyle === 'linear' || activeIconStyle === 'bold' ? 'Linear' : 'LineDuotone';
  const [user, setUser] = useState<User | null>(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [currentTab, setCurrentTab] = useState<AppTab>('home');
  const [selectedCustomerIdForDetail, setSelectedCustomerIdForDetail] = useState<string | null>(null);
  const currentTabRef = React.useRef<AppTab>(currentTab);
  currentTabRef.current = currentTab;
  const selectedCustomerIdRef = React.useRef<string | null>(selectedCustomerIdForDetail);
  selectedCustomerIdRef.current = selectedCustomerIdForDetail;
  const navRafRef = React.useRef<number | null>(null);
  const navTimerRef = React.useRef<number | null>(null);
  const [isQuickEntryOpen, setIsQuickEntryOpen] = useState(false);
  const [isVoiceLogOpen, setIsVoiceLogOpen] = useState(false);
  const [voiceLogPreviewStage, setVoiceLogPreviewStage] = useState<'listening' | 'review' | 'unsupported' | null>(null);
  const [deferredPrompt, setDeferredPrompt] = useState<any>(() =>
    typeof window !== 'undefined' ? (window as any).__deferredInstallPrompt || null : null
  );
  const [googleLoading, setGoogleLoading] = useState(false);
  const [swipeGesturesEnabled, setSwipeGesturesEnabled] = useState(() => localStorage.getItem('swipe_gestures_enabled') !== 'false');
  const [showDashboardReminders, setShowDashboardReminders] = useState(() => localStorage.getItem('show_dashboard_reminders') !== 'false');
  const [showTagChart, setShowTagChart] = useState(() => localStorage.getItem('show_tag_chart') !== 'false');
  const [watermarkEnabled, setWatermarkEnabled] = useState<boolean>(() => isWatermarkEnabled());
  const [highlightedTxId, setHighlightedTxId] = useState<string | null>(null);
  const [isAccentModalOpen, setIsAccentModalOpen] = useState(false);
  const [isManageTagsOpen, setIsManageTagsOpen] = useState(false);
  const [biometricUnlocked, setBiometricUnlocked] = useState<boolean>(() => isBiometricSessionUnlocked());
  const [showBiometricPreview, setShowBiometricPreview] = useState(false);
  const [pendingStashTarget, setPendingStashTarget] = useState<ParsedQrRouteTarget | null>(() =>
    typeof window !== 'undefined' ? parsePaymentStashFromUrl(window.location.search) : null
  );
  const [bypassPublicStashForAuth, setBypassPublicStashForAuth] = useState(false);
  const [isPaymentStashOpen, setIsPaymentStashOpen] = useState(false);
  const [isQrScannerOpen, setIsQrScannerOpen] = useState(false);
  const [viewedStashTarget, setViewedStashTarget] = useState<ParsedQrRouteTarget | null>(null);

  const handleToggleDashboardReminders = useCallback((val: boolean) => {
    setShowDashboardReminders(val);
    try {
      localStorage.setItem('show_dashboard_reminders', val ? 'true' : 'false');
    } catch {}
  }, []);

  const handleToggleTagChart = useCallback((val: boolean) => {
    setShowTagChart(val);
    try {
      localStorage.setItem('show_tag_chart', val ? 'true' : 'false');
    } catch {}
  }, []);

  const handleSwipeGesturesToggle = useCallback((val: boolean) => {
    setSwipeGesturesEnabled(val);
    try {
      localStorage.setItem('swipe_gestures_enabled', val ? 'true' : 'false');
    } catch {}
  }, []);

  const handleLockBiometricSession = useCallback(() => {
    const activeUid = user?.uid || auth.currentUser?.uid || 'local-guest-session';
    setBiometricEnabledState(true, activeUid);
    setBiometricSessionUnlocked(false);
    setBiometricUnlocked(false);
  }, [user]);

  const handleInstallComplete = useCallback(() => {
    if (typeof window !== 'undefined') {
      (window as any).__deferredInstallPrompt = null;
    }
    setDeferredPrompt(null);
  }, []);

  useEffect(() => {
    syncIconRootCssVariables();
    applyThemePalette(getSavedThemePalette());
    const handleWatermarkChange = (e: Event) => {
      const enabled = (e as CustomEvent<{ enabled?: boolean }>).detail?.enabled;
      if (enabled !== undefined) {
        setWatermarkEnabled(enabled);
      } else {
        setWatermarkEnabled(isWatermarkEnabled());
      }
    };
    const handleWatermarkStorage = (e: StorageEvent) => {
      if (e.key === 'clyde_watermark_enabled' || !e.key) {
        setWatermarkEnabled(isWatermarkEnabled());
      }
    };
    window.addEventListener('clyde-watermark-changed', handleWatermarkChange);
    window.addEventListener('storage', handleWatermarkStorage);
    return () => {
      window.removeEventListener('clyde-watermark-changed', handleWatermarkChange);
      window.removeEventListener('storage', handleWatermarkStorage);
    };
  }, []);
  useNumberFormat();
  useDateTimeFormat();

  // Reset scroll height to top on tab or selected customer changes
  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'instant' });
  }, [currentTab, selectedCustomerIdForDetail]);

 useEffect(() => {
   if ((window as any).__deferredInstallPrompt) {
     setDeferredPrompt((window as any).__deferredInstallPrompt);
   }
   const handleBeforeInstallPrompt = (e: any) => {
     e.preventDefault();
     (window as any).__deferredInstallPrompt = e;
     setDeferredPrompt(e);
   };
   const handleEarlyPromptReady = () => {
     if ((window as any).__deferredInstallPrompt) {
       setDeferredPrompt((window as any).__deferredInstallPrompt);
     }
   };
   const handleAppInstalled = () => {
     (window as any).__deferredInstallPrompt = null;
     setDeferredPrompt(null);
   };
   window.addEventListener('beforeinstallprompt', handleBeforeInstallPrompt);
   window.addEventListener('clyde-install-prompt-ready', handleEarlyPromptReady);
   window.addEventListener('appinstalled', handleAppInstalled);
   window.addEventListener('clyde-app-installed', handleAppInstalled);
   return () => {
     window.removeEventListener('beforeinstallprompt', handleBeforeInstallPrompt);
     window.removeEventListener('clyde-install-prompt-ready', handleEarlyPromptReady);
     window.removeEventListener('appinstalled', handleAppInstalled);
     window.removeEventListener('clyde-app-installed', handleAppInstalled);
   };
 }, []);

  const [isNavScrolled, setIsNavScrolled] = useState(false);
  const mainContentRef = useRef<HTMLElement>(null);
  useIosRubberBand(mainContentRef, !authLoading && user ? user.uid : null);

  useEffect(() => {
    let rubberUnderNav = false;
    const syncNavState = () => {
      const scrolled = window.scrollY > 4 || rubberUnderNav;
      setIsNavScrolled((prev) => (prev === scrolled ? prev : scrolled));
    };
    const onRubberBandOffset = (e: Event) => {
      const detail = (e as CustomEvent<{ underNav?: boolean }>).detail;
      const next = Boolean(detail?.underNav);
      if (next !== rubberUnderNav) {
        rubberUnderNav = next;
        syncNavState();
      }
    };
    syncNavState();
    window.addEventListener('scroll', syncNavState, { passive: true });
    window.addEventListener('clyde-rubberband-offset', onRubberBandOffset);
    return () => {
      window.removeEventListener('scroll', syncNavState);
      window.removeEventListener('clyde-rubberband-offset', onRubberBandOffset);
    };
  }, []);

  const reducedMotionRef = React.useRef<boolean>(reducedMotion);
  reducedMotionRef.current = reducedMotion;

  useEffect(() => {
    return () => {
      if (navRafRef.current !== null) {
        window.cancelAnimationFrame(navRafRef.current);
      }
      if (navTimerRef.current !== null) {
        window.clearTimeout(navTimerRef.current);
      }
    };
  }, []);

  // History API / Breadcrumbs for Android Back Button support
  const navigateTo = useCallback((tab: AppTab, customerId: string | null = null, replace = false) => {
    triggerHaptic('single');

    const isMobileDockVisible = typeof window !== 'undefined' && window.innerWidth < 768;

    window.dispatchEvent(
      new CustomEvent('clyde-nav-intent', {
        detail: { tab, customerId },
      })
    );
    if (navRafRef.current !== null) {
      window.cancelAnimationFrame(navRafRef.current);
      navRafRef.current = null;
    }
    if (navTimerRef.current !== null) {
      window.clearTimeout(navTimerRef.current);
      navTimerRef.current = null;
    }

    const commitTabChange = () => {
      React.startTransition(() => {
        setCurrentTab(tab);
        setSelectedCustomerIdForDetail(customerId);
      });
      try {
        const state = { tab, customerId };
        const url = `?tab=${tab}${customerId ? `&c=${customerId}` : ''}`;
        if (replace) {
          window.history.replaceState(state, '', url);
        } else {
          window.history.pushState(state, '', url);
        }
      } catch {}
    };

    // Paint frame 0 of the dock animation first, then immediately mount the next tab cleanly
    if (isMobileDockVisible && !reducedMotionRef.current && !replace) {
      navRafRef.current = window.requestAnimationFrame(() => {
        navRafRef.current = null;
        navTimerRef.current = window.setTimeout(() => {
          navTimerRef.current = null;
          commitTabChange();
        }, 0);
      });
      return;
    }

    commitTabChange();
  }, []);

  const handleOpenReminders = useCallback(() => {
    navigateTo('reminders');
  }, [navigateTo]);

  const openQuickEntry = useCallback(() => {
    triggerHaptic('single');
    setIsQuickEntryOpen(true);
  }, []);

  const closeQuickEntry = useCallback(() => {
    triggerHaptic('tick');
    setIsQuickEntryOpen(false);
  }, []);

  const openVoiceLog = useCallback(() => {
    triggerHaptic('single');
    setVoiceLogPreviewStage(null);
    setIsVoiceLogOpen(true);
  }, []);

  const openVoiceLogPreview = useCallback((stage: 'listening' | 'review' | 'unsupported') => {
    triggerHaptic('single');
    setVoiceLogPreviewStage(stage);
    setIsVoiceLogOpen(true);
  }, []);

  const closeVoiceLog = useCallback(() => {
    triggerHaptic('tick');
    setIsVoiceLogOpen(false);
    setVoiceLogPreviewStage(null);
  }, []);

  const openAccentModal = useCallback(() => {
    triggerHaptic('single');
    setIsAccentModalOpen(true);
  }, []);

  const closeAccentModal = useCallback(() => {
    triggerHaptic('tick');
    setIsAccentModalOpen(false);
  }, []);

  const openPaymentDetails = useCallback(() => {
    triggerHaptic('single');
    preloadPaymentLogos();
    preloadOperatorLogos();
    setIsPaymentStashOpen(true);
  }, []);

  const closePaymentDetails = useCallback(() => {
    triggerHaptic('tick');
    setIsPaymentStashOpen(false);
  }, []);

  const openQrScanner = useCallback(() => {
    triggerHaptic('single');
    setIsQrScannerOpen(true);
  }, []);

  const closeQrScanner = useCallback(() => {
    triggerHaptic('tick');
    setIsQrScannerOpen(false);
  }, []);

  const openPaymentViewer = useCallback((target: ParsedQrRouteTarget) => {
    triggerHaptic('single');
    setViewedStashTarget(target);
  }, []);

  const closePaymentViewer = useCallback(() => {
    triggerHaptic('tick');
    setViewedStashTarget(null);
    if (pendingStashTarget) {
      setPendingStashTarget(null);
      try {
        window.history.replaceState(
          { tab: currentTabRef.current, customerId: selectedCustomerIdRef.current },
          '',
          `?tab=${currentTabRef.current}${selectedCustomerIdRef.current ? `&c=${selectedCustomerIdRef.current}` : ''}`
        );
      } catch {}
    }
  }, [pendingStashTarget]);

  useEffect(() => {
    const idleTimer = window.setTimeout(() => {
      preloadPaymentLogos();
      preloadOperatorLogos();
    }, 350);
    return () => window.clearTimeout(idleTimer);
  }, []);

  useEffect(() => {
    const initialStash = parsePaymentStashFromUrl(window.location.search);
    // Force open dashboard on fresh load unless arriving via a payment stash QR deep link
    setCurrentTab('home');
    setSelectedCustomerIdForDetail(null);
    setIsQuickEntryOpen(false);

    if (!initialStash) {
      window.history.replaceState({ tab: 'home', customerId: null }, '', window.location.pathname + '?tab=home');
    } else {
      setPendingStashTarget(initialStash);
    }

    // Installed PWA link-capturing launchQueue handler
    const winAny = window as any;
    if (winAny?.launchQueue?.setConsumer) {
      try {
        winAny.launchQueue.setConsumer((launchParams: any) => {
          if (launchParams?.targetURL) {
            const target = parsePaymentStashFromUrl(launchParams.targetURL);
            if (target) {
              setBypassPublicStashForAuth(false);
              setPendingStashTarget(target);
              setViewedStashTarget(target);
            }
          }
        });
      } catch {}
    }

    setAppRoutePopHandler((state) => {
      if (state && state.tab) {
        const nextTab = state.tab as AppTab;
        const nextCid = state.customerId !== undefined ? state.customerId : null;
        if (nextTab !== currentTabRef.current || nextCid !== selectedCustomerIdRef.current) {
          triggerHaptic('tick');
          playSound('swipe');
          window.dispatchEvent(new CustomEvent('clyde-nav-intent', { detail: { tab: nextTab, customerId: nextCid } }));
          React.startTransition(() => {
            setCurrentTab(nextTab);
            setSelectedCustomerIdForDetail(nextCid);
          });
        }
      }
    });
    return () => {
      setAppRoutePopHandler(null);
    };
  }, []);

  // Cleanup any old senior mode remnants on mount + listen for open-daily-transactions
  useEffect(() => {
    document.documentElement.classList.remove('senior-mode');
    localStorage.removeItem('senior_mode');

    const handleOpenDailyTxs = () => {
      navigateTo('daily_transactions');
    };
    window.addEventListener('open-daily-transactions', handleOpenDailyTxs);
    return () => {
      window.removeEventListener('open-daily-transactions', handleOpenDailyTxs);
    };
  }, []);
 // Multilingual State ('bn' is Bangla, 'en' is English)
 const [lang, setLang] = useState<Language>(() => {
 return (localStorage.getItem('lang') as Language) || 'en';
 });

  const handleLangChange = useCallback((newLang: Language) => {
    setLang(newLang);
    localStorage.setItem('lang', newLang);
    if (typeof document !== 'undefined') {
      document.documentElement.lang = newLang;
    }
  }, []);

  useEffect(() => {
    if (typeof document !== 'undefined') {
      document.documentElement.lang = lang;
    }
  }, [lang]);

 const t = translations[lang];

 const dockLabels = useMemo(() => ({
   dashboard: t.dashboard,
   clients: t.clients,
   goals: t.goals,
   settings: t.settings,
   recordEntry: lang === 'bn' ? 'ভয়েস লগ' : 'Voice Log',
 }), [t.dashboard, t.clients, t.goals, t.settings, lang]);



 // State for Theme
 const [theme, setTheme] = useState<'light' | 'dark'>(() => {
 return (localStorage.getItem('theme') as 'light' | 'dark') || 'dark';
 });

 // Apply theme class to document element dynamically and sync mobile status bar background
 useEffect(() => {
   const root = document.documentElement;
   const wantDark = theme === 'dark';
   if (root.classList.contains('dark') !== wantDark) {
     if (wantDark) {
       root.classList.add('dark');
     } else {
       root.classList.remove('dark');
     }
     syncIconRootCssVariables(wantDark);
     emitIconThemeChange(wantDark);
   }

   const syncStatusBarColor = () => {
     const computed = getComputedStyle(root);
     const canvas = wantDark
       ? computed.getPropertyValue('--theme-bg-canvas').trim() || '#0D0D0E'
       : computed.getPropertyValue('--theme-light-canvas').trim() || '#F4F5F6';
     let meta = document.getElementById('clyde-theme-color') as HTMLMetaElement | null;
     if (!meta) {
       meta = document.querySelector('meta[name="theme-color"]') as HTMLMetaElement | null;
     }
     if (meta) {
       meta.setAttribute('content', canvas);
     }
     root.style.backgroundColor = canvas;
     if (document.body) {
       document.body.style.backgroundColor = canvas;
     }
   };

   syncStatusBarColor();
   const raf = window.requestAnimationFrame(syncStatusBarColor);
   window.addEventListener('clyde-icon-theme-changed', syncStatusBarColor);

   try {
     localStorage.setItem('theme', theme);
   } catch {}

   return () => {
     window.cancelAnimationFrame(raf);
     window.removeEventListener('clyde-icon-theme-changed', syncStatusBarColor);
   };
 }, [theme]);

 const [authError, setAuthError] = useState<string | null>(null);

  const [customDisplayName, setCustomDisplayName] = useState<string>('');

  // Sync Auth State
  useEffect(() => {
    const isGuest = localStorage.getItem('local_guest_session') === 'true';
    if (isGuest) {
      const savedGuestName = localStorage.getItem('custom_display_name_local-guest-session') || 'Guest Owner';
      setCustomDisplayName(savedGuestName);
      setCachedBiometricUserHint({
        uid: 'local-guest-session',
        email: 'guest@clyde.app',
        displayName: savedGuestName,
      });
      setUser({
        uid: 'local-guest-session',
        email: 'guest@clyde.app',
        displayName: savedGuestName
      } as any);
      setAuthLoading(false);
    }

    const unsubscribe = onAuthStateChanged(auth, (currentUser) => {
      if (currentUser) {
        const savedOverride = localStorage.getItem(`custom_display_name_${currentUser.uid}`);
        const resolvedName = currentUser.displayName || savedOverride || '';
        setCustomDisplayName(resolvedName);
        setCachedBiometricUserHint({
          uid: currentUser.uid,
          email: currentUser.email || null,
          displayName: resolvedName || null,
        });
        setUser(currentUser);
        localStorage.removeItem('local_guest_session');
      } else {
        if (localStorage.getItem('local_guest_session') !== 'true') {
          setCustomDisplayName('');
          setCachedBiometricUserHint(null);
          setUser(null);
        }
      }
      setAuthLoading(false);
    });
    return () => unsubscribe();
  }, []);

  const resolvedUserName = useMemo(() => {
    if (!user) return '';
    return (
      customDisplayName.trim() ||
      user.displayName ||
      localStorage.getItem(`custom_display_name_${user.uid}`) ||
      user.email?.split('@')[0] ||
      ''
    );
  }, [user, customDisplayName]);

  useEffect(() => {
    if (!user?.uid || user.uid === 'local-guest-session') return;
    const photo = user.photoURL || user.providerData?.find((p) => p?.photoURL)?.photoURL || null;
    if (photo && typeof window !== 'undefined' && typeof Image !== 'undefined') {
      const img = new Image();
      img.referrerPolicy = 'no-referrer';
      img.decoding = 'sync';
      img.src = photo;
      if (typeof img.decode === 'function') {
        img.decode().catch(() => {});
      }
      (window as any).__clydeOwnerAvatarImg = img;
    }
    const name = resolvedUserName || user.email?.split('@')[0] || 'CLYDE Owner';
    syncOwnerMetadataToPaymentStash(user.uid, name, photo);
  }, [user?.uid, user?.photoURL, resolvedUserName]);

  const greetingMessage = useMemo(() => {
    const hour = new Date().getHours();
    if (hour >= 5 && hour < 12) return lang === 'bn' ? 'শুভ সকাল' : 'Good Morning';
    if (hour >= 12 && hour < 17) return lang === 'bn' ? 'শুভ দুপুর' : 'Good Afternoon';
    if (hour >= 17 && hour < 21) return lang === 'bn' ? 'শুভ সন্ধ্যা' : 'Good Evening';
    return lang === 'bn' ? 'শুভ রাত্রি' : 'Good Night';
  }, [lang]);

  const handleUpdateDisplayName = useCallback(async (newName: string) => {
    const trimmed = newName.trim();
    if (!trimmed || !user) return;
    localStorage.setItem(`custom_display_name_${user.uid}`, trimmed);
    setCustomDisplayName(trimmed);
    setCachedBiometricUserHint({
      uid: user.uid,
      email: user.email || null,
      displayName: trimmed,
    });
    if (user.uid !== 'local-guest-session' && auth.currentUser) {
      await updateProfile(auth.currentUser, { displayName: trimmed });
    } else {
      setUser((prev) => (prev ? ({ ...prev, displayName: trimmed } as User) : prev));
    }
  }, [user]);

  const [selectedDailyDate, setSelectedDailyDate] = useState<Date>(new Date());
  const { symbol: currencySymbol } = useCurrency();

 // Hook for full database state & synced offline storage
  const {
    customers,
    customerTransactions,
    allCustomerTransactions,
    dailyTransactions,
    todayTransactions,
    tagIntelligenceTransactions,
    reminders,
    settings,
    loading: ledgerLoading,
    isOfflineFallback,
    updateTheme,
    updateSettings,
    createCustomer,
    updateCustomerDetails,
    addTransaction,
    editTransaction,
    deleteTransaction,
    addReminder,
    toggleReminder,
    deleteReminder,
    deleteCustomer,
    trashCustomers,
    restoreCustomer,
    permanentlyDeleteCustomer,
    emptyTrash,
    importLedgerData,
    factoryResetAllData,
    hasMoreCustomerTxs,
    customerTxLimit,
    loadMoreCustomerTransactions,
    resetCustomerTxLimit,
    monthlySummaries,
    sixMonthChartData,
    activeCustomerTxCount,
    exportBackup,
    rebuildMonthlySummaries,
    goals,
    goalsSynced,
    createGoal,
    addGoalContribution,
    deleteGoal,
    updateGoalStatus,
    updateGoalTitle,
    updateGoalNotes,
    editGoalContribution,
    deleteGoalContribution,
    archivedStatements,
    updateStatementAutoMerge,
    archiveCustomerExcessStatements,
    exportArchivedStatements,
    tagConfig,
    saveTagConfig
  } = useLedger(user?.uid, selectedDailyDate, selectedCustomerIdForDetail);

  // Pre-warm active popup visual assets (native icons, QR encoder, logos) so first open is instant
  useEffect(() => {
    if (!user || ledgerLoading) return;
    const warmPopups = () => {
      warmupNativeSolarCatalog(48);
      const defaultTagIcons = [
        ...EXPENSE_TAGS.map((tag) => tag.iconName),
        ...PAYMENT_TAGS.map((tag) => tag.iconName),
      ];
      void prefetchNativeSolarIcons(defaultTagIcons, 12);
      void import('qrcode');
    };
    if (typeof window !== 'undefined' && 'requestIdleCallback' in window && typeof (window as any).requestIdleCallback === 'function') {
      const id = (window as any).requestIdleCallback(warmPopups, { timeout: 1200 });
      return () => (window as any).cancelIdleCallback?.(id);
    }
    const timer = window.setTimeout(warmPopups, 300);
    return () => window.clearTimeout(timer);
  }, [user, ledgerLoading]);

// End-of-Day Cash Summary Notification
  useEffect(() => {
    if (!user || !dailyTransactions || dailyTransactions.length === 0) return;

    if ('Notification' in window && window.Notification && window.Notification.permission === 'default') {
      window.Notification.requestPermission();
    }

    const checkAndNotify = () => {
      try {
        if (localStorage.getItem('daily_recap_enabled') === 'false') return;
      } catch {}
      const now = new Date();
      if (now.getHours() >= 20) { // 8 PM or later
        const todayStr = now.toDateString();
        const lastNotifiedDate = localStorage.getItem('last_cash_summary_date');
        
        if (lastNotifiedDate !== todayStr && 'Notification' in window && window.Notification && window.Notification.permission === 'granted') {
          let todaysCash = 0;
          dailyTransactions.forEach(tx => {
            const txDate = new Date(tx.date);
            if (txDate.toDateString() === todayStr && tx.type === 'payment') {
              todaysCash += tx.amount;
            }
          });
          
          if (todaysCash > 0) {
            showNotification(lang === 'bn' ? 'আজকের নগদ আদায়' : 'Daily Cash Summary', {
              body: lang === 'bn' 
                ? `আজকের মোট নগদ আদায়: ${currencySymbol}${formatNumber(todaysCash, 'bn')}` 
                : `Total cash collected today: ${currencySymbol}${formatNumber(todaysCash, 'en')}`,
              icon: '/icon-192.png'
            });
            localStorage.setItem('last_cash_summary_date', todayStr);
          }
        }
      }
    };

    checkAndNotify();
    const interval = setInterval(checkAndNotify, 60000);
    return () => clearInterval(interval);
  }, [user, dailyTransactions, lang]);

  // Automated Reminders & Monthly EMI 7-Day Advance Notification Scheduler
  useEffect(() => {
    if (!user || !reminders || reminders.length === 0) return;

    if ('Notification' in window && window.Notification && window.Notification.permission === 'default') {
      window.Notification.requestPermission();
    }

    const checkRemindersAndAlert = () => {
      const now = new Date();
      const todayDateStr = getLocalDateString(now);
      const nowTime = now.getTime();

      reminders.forEach((rem) => {
        if (!rem.active) return;

        // 1. Monthly EMI Reminder (7 days prior daily alert)
        if (rem.type === 'emi') {
          const dueDay = rem.emiDayOfMonth || new Date(rem.dueDate).getDate() || 1;
          const currentYear = now.getFullYear();
          const currentMonth = now.getMonth();
          
          let targetDate = new Date(currentYear, currentMonth, dueDay);
          if (now.getDate() > dueDay) {
            targetDate = new Date(currentYear, currentMonth + 1, dueDay);
          }
          
          const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
          const startOfTarget = new Date(targetDate.getFullYear(), targetDate.getMonth(), targetDate.getDate()).getTime();
          const diffDays = Math.round((startOfTarget - startOfToday) / (1000 * 60 * 60 * 24));

          // Send reminders frequently (every 2.5 hours) if within 7 days (7, 6, 5, 4, 3, 2, 1, 0 days remaining)
          if (diffDays >= 0 && diffDays <= 7) {
            const lastNotifiedKey = `last_notified_emi_${rem.id}`;
            const lastNotifiedTime = parseInt(localStorage.getItem(lastNotifiedKey) || '0');
            const hoursPassed = (nowTime - lastNotifiedTime) / (1000 * 60 * 60);

            if (hoursPassed >= 2.5) {
              const amountStr = rem.installmentAmount ? ` (${currencySymbol}${formatNumber(rem.installmentAmount, lang)})` : '';
              let bodyText = '';
              if (diffDays === 0) {
                bodyText = lang === 'bn' 
                  ? `আজ ${rem.customerName}-এর মাসিক কিস্তি${amountStr} পরিশোধের শেষ দিন!` 
                  : `Today is the due date for ${rem.customerName} monthly installment${amountStr}!`;
              } else if (diffDays === 1) {
                bodyText = lang === 'bn'
                  ? `আগামীকাল ${rem.customerName}-এর কিস্তি${amountStr} দেওয়ার সময় এসেছে।`
                  : `Tomorrow is the due date for ${rem.customerName} installment${amountStr}.`;
              } else {
                bodyText = lang === 'bn'
                  ? `আর মাত্র ${formatNumber(diffDays, 'bn')} দিন বাকি: ${rem.customerName}-এর মাসিক কিস্তি${amountStr} পরিশোধ করার প্রস্তুতি রাখুন।`
                  : `${diffDays} days remaining: Remember to prepare ${rem.customerName} monthly installment${amountStr}.`;
              }

              showNotification(lang === 'bn' ? 'CLYDE - কিস্তি রিমাইন্ডার' : 'CLYDE - EMI Reminder', {
                body: bodyText,
                icon: '/icon-192.png',
                badge: '/icon-192.png',
                tag: `emi-${rem.id}`
              });

              triggerHaptic([300, 150, 300]);
              localStorage.setItem(lastNotifiedKey, String(nowTime));
            }
          }
        } else {
          // 2. Standard Customer Follow-up Reminder
          const remDueDate = new Date(rem.dueDate).getTime();
          if (remDueDate <= nowTime) {
            const lastNotifiedKey = `last_notified_rem_${rem.id}`;
            const lastNotifiedTime = parseInt(localStorage.getItem(lastNotifiedKey) || '0');
            const hoursPassed = (nowTime - lastNotifiedTime) / (1000 * 60 * 60);

            if (hoursPassed >= 2.5) {
              showNotification(lang === 'bn' ? 'CLYDE - বকেয়া তাগাদা' : 'CLYDE - Reminder', {
                body: lang === 'bn'
                  ? `${rem.customerName}: ${rem.notes || 'বকেয়া আদায়ের ফলো-আপ করার সময় হয়েছে।'}`
                  : `${rem.customerName}: ${rem.notes || 'Time to follow up on pending dues.'}`,
                icon: '/icon-192.png',
                badge: '/icon-192.png',
                tag: `rem-${rem.id}`
              });

              triggerHaptic([200, 100, 200]);
              localStorage.setItem(lastNotifiedKey, String(nowTime));
            }
          }
        }
      });
    };

    checkRemindersAndAlert();
    const interval = setInterval(checkRemindersAndAlert, 60000);
    return () => clearInterval(interval);
  }, [user, reminders, lang]);



 // Virtual Custom Dialogue Popups to bypass sandboxed iframe alert()/confirm() blocks
 const [appDialog, setAppDialog] = useState<{
 isOpen: boolean;
 type: 'alert' | 'confirm';
 title: string;
 message: string;
 onConfirm: () => void;
 onCancel?: () => void;
 } | null>(null);

  useEffect(() => {
    if (!appDialog?.isOpen) return;
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (appDialog.onCancel) appDialog.onCancel();
        setAppDialog(null);
      }
    };
    window.addEventListener('keydown', handleEsc);
    return () => window.removeEventListener('keydown', handleEsc);
  }, [appDialog]);

  useBackLayer(
    Boolean(appDialog?.isOpen),
    () => {
      appDialog?.onCancel?.();
      setAppDialog(null);
    },
    'app-dialog'
  );

  const triggerAlert = useCallback((title: string, message: string) => {
    toast.error(title, { description: message });
  }, []);

  const triggerConfirm = useCallback((title: string, message: string, onConfirmCallback: () => void) => {
    setAppDialog({
      isOpen: true,
      type: 'confirm',
      title,
      message,
      onConfirm: () => {
        onConfirmCallback();
        setAppDialog(null);
      },
      onCancel: () => {
        setAppDialog(null);
      }
    });
  }, []);

  const activeViewTransitionRef = React.useRef<any>(null);
  const themeSwitchTimerRef = React.useRef<number | null>(null);

  const handleThemeChange = useCallback(async (newTheme: 'light' | 'dark', origin?: { x: number; y: number }) => {
    if (typeof document === 'undefined') {
      setTheme(newTheme);
      return;
    }

    const root = document.documentElement;
    const currentIsDark = root.classList.contains('dark');
    const nextIsDark = newTheme === 'dark';
    if (currentIsDark === nextIsDark) return;

    if (activeViewTransitionRef.current && typeof activeViewTransitionRef.current.skipTransition === 'function') {
      try {
        activeViewTransitionRef.current.skipTransition();
      } catch {}
    }
    if (themeSwitchTimerRef.current !== null) {
      window.clearTimeout(themeSwitchTimerRef.current);
      themeSwitchTimerRef.current = null;
    }

    const isMobileViewport = Boolean(
      window.matchMedia?.('(max-width: 767px), (pointer: coarse)')?.matches
    );

    const clearTransitionState = () => {
      root.classList.remove('theme-switching');
      root.removeAttribute('data-theme-transition');
      root.removeAttribute('data-mobile-vt');
      root.style.removeProperty('--theme-clip-x');
      root.style.removeProperty('--theme-clip-y');
      root.style.removeProperty('--theme-clip-r');
      root.style.removeProperty('--theme-vt-duration');
      root.style.removeProperty('--theme-vt-easing');
    };

    const systemReduced = window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches;
    const startViewTransition = (document as any).startViewTransition?.bind(document);

    if (typeof startViewTransition === 'function' && !reducedMotionRef.current && !systemReduced) {
      const cx = origin ? Math.round(origin.x) : Math.round(window.innerWidth / 2);
      const cy = origin ? Math.round(origin.y) : Math.round(window.innerHeight / 2);
      const maxRadius = Math.ceil(
        Math.hypot(Math.max(cx, window.innerWidth - cx), Math.max(cy, window.innerHeight - cy))
      ) + 12;

      const durationMs = isMobileViewport ? 380 : 460;
      const easing = nextIsDark
        ? (isMobileViewport ? 'cubic-bezier(0.28, 0.34, 0.24, 1)' : 'cubic-bezier(0.38, 0.38, 0.30, 1)')
        : (isMobileViewport ? 'cubic-bezier(0.76, 0, 0.72, 0.66)' : 'cubic-bezier(0.70, 0, 0.62, 0.62)');

      // Set CSS custom properties & attributes BEFORE calling startViewTransition
      root.style.setProperty('--theme-clip-x', `${cx}px`);
      root.style.setProperty('--theme-clip-y', `${cy}px`);
      root.style.setProperty('--theme-clip-r', `${maxRadius}px`);
      root.style.setProperty('--theme-vt-duration', `${durationMs}ms`);
      root.style.setProperty('--theme-vt-easing', easing);
      root.setAttribute('data-theme-transition', nextIsDark ? 'expand' : 'collapse');
      if (isMobileViewport) {
        root.setAttribute('data-mobile-vt', 'true');
      }
      root.classList.add('theme-switching');

      try {
        const vt = startViewTransition(() => {
          flushSync(() => {
            root.classList.toggle('dark', nextIsDark);
            syncIconRootCssVariables(nextIsDark);
            emitIconThemeChange(nextIsDark);
            setTheme(newTheme);
          });
          try {
            localStorage.setItem('theme', newTheme);
          } catch {}
        });

        activeViewTransitionRef.current = vt;

        // Safety watchdog in case a WebView stalls vt.finished resolution
        themeSwitchTimerRef.current = window.setTimeout(() => {
          if (activeViewTransitionRef.current === vt) {
            activeViewTransitionRef.current = null;
            clearTransitionState();
          }
          themeSwitchTimerRef.current = null;
        }, durationMs + 360);

        vt.finished.finally(() => {
          if (activeViewTransitionRef.current === vt) {
            activeViewTransitionRef.current = null;
            clearTransitionState();
          }
          if (themeSwitchTimerRef.current !== null) {
            window.clearTimeout(themeSwitchTimerRef.current);
            themeSwitchTimerRef.current = null;
          }
        });
        return;
      } catch {
        clearTransitionState();
      }
    }

    root.classList.add('theme-switching');
    flushSync(() => {
      root.classList.toggle('dark', nextIsDark);
      syncIconRootCssVariables(nextIsDark);
      emitIconThemeChange(nextIsDark);
      setTheme(newTheme);
    });
    try {
      localStorage.setItem('theme', newTheme);
    } catch {}
    themeSwitchTimerRef.current = window.setTimeout(() => {
      root.classList.remove('theme-switching');
      themeSwitchTimerRef.current = null;
    }, 60);
  }, []);

 // Handle Log In Mechanisms
  const handleGoogleSignIn = async () => {
    setGoogleLoading(true);
    setAuthError(null);
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (err: any) {
      const errCode = err?.code || '';

      // If user closed or cancelled the popup window, do not trigger a disruptive error alert
      if (errCode === 'auth/popup-closed-by-user' || errCode === 'auth/cancelled-popup-request') {
        setGoogleLoading(false);
        return;
      }

      let userFriendlyMessage = lang === 'bn'
        ? 'এই মুহূর্তে গুগল দিয়ে লগইন করা যাচ্ছে না। অনুগ্রহ করে কিছুক্ষণ পর আবার চেষ্টা করুন অথবা গেস্ট মোড ব্যবহার করুন।'
        : 'Google sign-in is unavailable right now. Please try again later or continue as Guest.';

      if (errCode === 'auth/popup-blocked') {
        userFriendlyMessage = lang === 'bn'
          ? 'আপনার ব্রাউজার লগইন পপআপ উইন্ডোটি ব্লক করেছে। অনুগ্রহ করে এই সাইটের জন্য পপআপ অনুমতি দিয়ে আবার চেষ্টা করুন।'
          : 'Your browser blocked the sign-in window. Please allow popups for this site and try again.';
      } else if (errCode === 'auth/network-request-failed') {
        userFriendlyMessage = lang === 'bn'
          ? 'ইন্টারনেট সংযোগে সমস্যা হয়েছে। অনুগ্রহ করে আপনার সংযোগ যাচাই করে আবার চেষ্টা করুন।'
          : 'Unable to connect right now. Please check your internet connection and try again.';
      } else if (errCode === 'auth/too-many-requests') {
        userFriendlyMessage = lang === 'bn'
          ? 'অনেকবার চেষ্টা করার কারণে সাময়িকভাবে লগইন স্থগিত আছে। কিছুক্ষণ পর আবার চেষ্টা করুন।'
          : 'Too many sign-in attempts. Please wait a moment and try again.';
      }

      setAuthError(userFriendlyMessage);

      triggerAlert(
        lang === 'bn' ? 'লগইন সম্পন্ন হয়নি' : 'Sign-In Unavailable',
        userFriendlyMessage
      );
    } finally {
      setGoogleLoading(false);
    }
  };

 const handleGuestSignIn = () => {
 localStorage.setItem('local_guest_session', 'true');
 const savedGuestName = localStorage.getItem('custom_display_name_local-guest-session') || 'Guest Owner';
 setCustomDisplayName(savedGuestName);
 setCachedBiometricUserHint({
   uid: 'local-guest-session',
   email: 'guest@clyde.app',
   displayName: savedGuestName,
 });
 setUser({
 uid: 'local-guest-session',
 email: 'guest@clyde.app',
 displayName: savedGuestName
 } as any);
 };

 const handleSignOut = async () => {
  triggerHaptic('double');
 triggerConfirm(
 lang === 'bn' ? 'লগ আউট নিশ্চিতকরণ' : 'Confirm Sign Out',
 t.signOutConfirm,
 async () => {
 try {
 localStorage.removeItem('local_guest_session');
 setCachedBiometricUserHint(null);
 setBiometricSessionUnlocked(false);
 setBiometricUnlocked(false);
 setUser(null);
 await signOut(auth);
 navigateTo('home', null, true);
 } catch (err) {
 console.error(err);
 }
 }
 );
 };

  // Nav helpers
  const navigateToCustomer = useCallback((id: string, replace = false) => {
    setIsQuickEntryOpen(false);
    navigateTo('customers', id, replace);
  }, [navigateTo]);

  const handleSelectCustomerId = useCallback((id: string | null) => {
    navigateTo('customers', id);
  }, [navigateTo]);

  const handleViewDailyTxs = useCallback(() => {
    navigateTo('daily_transactions');
  }, [navigateTo]);

  const activeRemindersCount = useMemo(
    () => reminders.reduce((count, r) => (r.active ? count + 1 : count), 0),
    [reminders]
  );

  const dailyTotals = useMemo(() => {
    let dues = 0;
    let got = 0;
    for (const tx of dailyTransactions) {
      if (tx.type === 'due') dues += tx.amount;
      else if (tx.type === 'payment') got += tx.amount;
    }
    return { dues, got, count: dailyTransactions.length };
  }, [dailyTransactions]);

  const cachedBioHint = getCachedBiometricUserHint();
  const shouldShowEarlyBiometric =
    authLoading &&
    !user &&
    !biometricUnlocked &&
    (cachedBioHint ? isBiometricEnabled(cachedBioHint.uid) : isBiometricEnabled());
  const biometricLockTarget = user
    ? {
        uid: user.uid,
        email: user.email || 'CLYDE Member',
        displayName: resolvedUserName || undefined,
      }
    : shouldShowEarlyBiometric
    ? {
        uid: cachedBioHint?.uid || '',
        email: cachedBioHint?.email || 'CLYDE Member',
        displayName: cachedBioHint?.displayName || undefined,
      }
    : null;

  // --- 0.5 SHOW BIOMETRIC LOCK IMMEDIATELY BEFORE SKELETON LOADING ---
  const biometricLockedNow = Boolean(
    biometricLockTarget &&
      (shouldShowEarlyBiometric || isBiometricEnabled(biometricLockTarget.uid)) &&
      !biometricUnlocked
  );

  // Disable browser pull-to-refresh and rubber-band overscroll on login panel & lock screen
  useEffect(() => {
    const shouldLock = !user || biometricLockedNow;
    if (!shouldLock) {
      delete document.documentElement.dataset.lockOverscroll;
      return;
    }
    document.documentElement.dataset.lockOverscroll = 'true';
    const preventPullRefresh = (e: TouchEvent) => {
      const target = e.target instanceof Element ? e.target : null;
      if (target && target.closest('.overflow-y-auto, [data-allow-scroll="true"]')) return;
      if (e.cancelable) e.preventDefault();
    };
    window.addEventListener('touchmove', preventPullRefresh, { passive: false });
    return () => {
      delete document.documentElement.dataset.lockOverscroll;
      window.removeEventListener('touchmove', preventPullRefresh);
    };
  }, [user, biometricLockedNow]);

  // Redirect into scanned/deep-linked user payment stash only after auth & biometric check pass
  useEffect(() => {
    if (user && !authLoading && !biometricLockedNow && pendingStashTarget) {
      setViewedStashTarget(pendingStashTarget);
    }
  }, [user, authLoading, biometricLockedNow, pendingStashTarget]);

  // Smarter offline / back-online toast notices with cooldown limiter
  const wasOfflineRef = useRef(typeof navigator !== 'undefined' ? !navigator.onLine : false);
  const offlineToastShownForSessionRef = useRef(false);
  const lastOfflineToastAtRef = useRef(0);

  useEffect(() => {
    const OFFLINE_TOAST_COOLDOWN_MS = 15000;

    const showOfflineNotice = () => {
      const now = Date.now();
      if (offlineToastShownForSessionRef.current) return;
      if (now - lastOfflineToastAtRef.current < OFFLINE_TOAST_COOLDOWN_MS) return;
      lastOfflineToastAtRef.current = now;
      offlineToastShownForSessionRef.current = true;
      toast(lang === 'bn' ? 'আপনি এখন অফলাইনে আছেন।' : 'You are currently offline.', {
        id: 'clyde-network-status',
        icon: <WifiOff className="w-4 h-4 shrink-0" />,
      });
    };

    const handleOffline = () => {
      wasOfflineRef.current = true;
      if (!authLoading && !biometricLockedNow) {
        showOfflineNotice();
      }
    };

    const handleOnline = () => {
      const hadDroppedOffline = wasOfflineRef.current;
      wasOfflineRef.current = false;
      offlineToastShownForSessionRef.current = false;
      if (hadDroppedOffline && !authLoading && !biometricLockedNow) {
        toast(lang === 'bn' ? 'আপনার সংযোগ পুনরায় স্থাপিত হয়েছে।' : 'Your connection has been restored.', {
          id: 'clyde-network-status',
          icon: <Wifi className="w-4 h-4 shrink-0" />,
        });
      }
    };

    window.addEventListener('offline', handleOffline);
    window.addEventListener('online', handleOnline);
    return () => {
      window.removeEventListener('offline', handleOffline);
      window.removeEventListener('online', handleOnline);
    };
  }, [lang, authLoading, biometricLockedNow]);

  // One-shot calm offline notice after login/biometric unlock if already offline
  useEffect(() => {
    if (!user || authLoading || biometricLockedNow) return;
    if (typeof navigator !== 'undefined' && navigator.onLine === false) {
      const now = Date.now();
      if (!offlineToastShownForSessionRef.current && now - lastOfflineToastAtRef.current >= 15000) {
        wasOfflineRef.current = true;
        offlineToastShownForSessionRef.current = true;
        lastOfflineToastAtRef.current = now;
        toast(lang === 'bn' ? 'আপনি এখন অফলাইনে আছেন।' : 'You are currently offline.', {
          id: 'clyde-network-status',
          icon: <WifiOff className="w-4 h-4 shrink-0" />,
        });
      }
    }
  }, [user, authLoading, biometricLockedNow, lang]);

  if (biometricLockedNow && biometricLockTarget) {
    return (
      <>
        <AppToaster theme={theme} bottomOffset={24} mobileBottomOffset={76} />
        <BiometricLockScreen
          userId={biometricLockTarget.uid}
          userEmail={biometricLockTarget.email}
          userName={biometricLockTarget.displayName}
          theme={theme}
          onThemeChange={handleThemeChange}
          lang={lang}
          onLangChange={handleLangChange}
          onUnlocked={() => setBiometricUnlocked(true)}
          onSignOut={async () => {
            try {
              localStorage.removeItem('local_guest_session');
              setCachedBiometricUserHint(null);
              setBiometricSessionUnlocked(false);
              setBiometricUnlocked(false);
              setUser(null);
              setAuthLoading(false);
              await signOut(auth);
              navigateTo('home', null, true);
            } catch (err) {
              console.error(err);
            }
          }}
        />
      </>
    );
  }

  if (authLoading) {
    return (
      <>
        <AppToaster theme={theme} />
        <AppShellSkeleton />
      </>
    );
  }

  // --- 1. STANDALONE READ-ONLY PAYMENT STASH WEBSITE (FROM EXTERNAL QR / LINK) ---
  if (!user && pendingStashTarget && !bypassPublicStashForAuth) {
    return (
      <>
        <AppToaster theme={theme} />
        <StandalonePaymentStashPage
          ownerUid={pendingStashTarget.ownerUid}
          inlineFallback={pendingStashTarget.inlineProfile}
          lang={lang}
          onLangChange={handleLangChange}
          theme={theme}
          onThemeChange={(nextTheme, origin) => handleThemeChange(nextTheme, origin)}
          onContinueToApp={() => {
            setBypassPublicStashForAuth(true);
            setPendingStashTarget(null);
            try {
              window.history.replaceState({ tab: 'home', customerId: null, quickEntry: false }, '', window.location.pathname + '?tab=home');
            } catch {}
          }}
        />
      </>
    );
  }

  // --- 1. SIGN IN LANDING SCREEN (CLYDE ARCHITECTURAL MONOCHROME STAGE) ---
  if (!user) {
    return (
      <div
        key="auth-view"
        id="auth_view"
        className="shell-fade-enter relative min-h-[100dvh] app-canvas-bg text-slate-900 dark:text-slate-100 flex flex-col justify-between px-0 pt-5 pb-0 md:px-8 md:py-8 no-select transition-colors overflow-hidden overscroll-none"
      >
        <div aria-hidden="true" className="app-ambient-backdrop">
          <div className="app-ambient-grid" />
          <div className="app-ambient-noise" />
        </div>

        {/* Architectural Geometrical Canvas Lines */}
        <svg
          aria-hidden="true"
          viewBox="0 0 1200 900"
          fill="none"
          preserveAspectRatio="xMidYMid slice"
          className="pointer-events-none absolute inset-0 w-full h-full opacity-[0.05] dark:opacity-[0.06]"
        >
          <circle cx="900" cy="240" r="320" stroke="currentColor" strokeWidth="0.75" />
          <circle cx="900" cy="240" r="460" stroke="currentColor" strokeWidth="0.6" strokeDasharray="5 7" />
          <circle cx="240" cy="720" r="280" stroke="currentColor" strokeWidth="0.6" />
          <line x1="900" y1="0" x2="900" y2="900" stroke="currentColor" strokeWidth="0.5" />
          <path d="M120 820 L980 60" stroke="currentColor" strokeWidth="0.55" />
        </svg>

        {watermarkEnabled && (
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -right-12 -bottom-14 sm:-right-10 sm:-bottom-16 z-0 opacity-[0.028] dark:opacity-[0.038] text-slate-950 dark:text-white select-none"
          >
            <ClydeMark size={320} label="" className="w-[240px] h-[360px] sm:w-[320px] sm:h-[482px]" />
          </div>
        )}

        <AppToaster theme={theme} />

        {/* Minimal Top Utility Bar — Wordmark Left, Compact Pill Controls Right */}
        <header className="relative z-10 w-full max-w-6xl mx-auto px-5 md:px-0 flex items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-3 text-slate-950 dark:text-white">
            <ClydeWordmark height={17} />
          </div>

          <div className="flex items-center justify-end gap-2">
            <button
              type="button"
              onClick={(e) => {
                triggerHaptic('single');
                const iconEl = e.currentTarget.querySelector('svg');
                const rect = (iconEl ?? e.currentTarget).getBoundingClientRect();
                handleThemeChange(theme === 'dark' ? 'light' : 'dark', {
                  x: rect.left + rect.width / 2,
                  y: rect.top + rect.height / 2,
                });
              }}
              className="touch-press surface-glass-interactive w-9 h-9 sm:w-auto sm:px-3.5 sm:py-2 border rounded-full text-slate-800 dark:text-slate-200 cursor-pointer flex items-center justify-center gap-2 text-xs font-normal"
              title="Toggle theme"
              aria-label="Toggle theme"
            >
              <SolarIcon icon={theme === 'dark' ? Sun2Icon : MoonIcon} size={15} />
              <span className="hidden sm:inline">{theme === 'dark' ? (lang === 'bn' ? 'লাইট' : 'Light') : (lang === 'bn' ? 'ডার্ক' : 'Dark')}</span>
            </button>

            <button
              type="button"
              onClick={() => {
                triggerHaptic('single');
                handleLangChange(lang === 'bn' ? 'en' : 'bn');
              }}
              className="touch-press surface-glass-interactive px-3 py-2 border rounded-full font-normal text-xs text-slate-800 dark:text-slate-200 flex items-center gap-1.5 cursor-pointer"
            >
              <SolarIcon icon={GlobalIcon} size={14} />
              <span>{lang === 'bn' ? 'EN' : 'বাংলা'}</span>
            </button>
          </div>
        </header>

        {/* Main Center Stage: Fixed-Height Left-Aligned Speech Centered Vertically + Open Bottom Auth on Mobile, Split on Desktop */}
        <main className="relative z-10 flex-1 w-full md:max-w-6xl mx-auto flex flex-col md:justify-center md:py-12">
          <div className="flex-1 flex flex-col justify-end md:flex-none md:grid md:grid-cols-12 md:gap-14 lg:gap-16 md:items-center">
            {/* Editorial Narrative Column (Dead-Center on Mobile ignoring top/bottom chrome, Split on Desktop) */}
            <div className="fixed inset-0 z-0 px-6 flex flex-col items-start justify-center pointer-events-none md:static md:inset-auto md:z-auto md:p-0 md:pointer-events-auto md:col-span-7 md:items-stretch md:justify-start space-y-4 md:space-y-9">
              <div className="w-full flex flex-col items-start space-y-2 md:space-y-3">
                <p className={lang === 'bn' ? 'text-xs font-medium text-slate-500 dark:text-slate-400 text-left' : 'micro-mono-label text-slate-500 dark:text-slate-400 text-left'}>
                  {lang === 'bn' ? 'আন্তর্জাতিক ফ্রিল্যান্সার ও এসএমইদের জন্য' : 'FOR FREELANCERS & GLOBAL SMES'}
                </p>
                {/* Fixed-height top-aligned speech slot keeps eyebrow close and prevents any vertical shift on mobile & desktop */}
                <div className="w-full h-[148px] sm:h-[180px] md:h-[176px] lg:h-[212px] flex items-start justify-start overflow-hidden">
                  <LoginHeroSpeech lang={lang} reducedMotion={reducedMotion} />
                </div>
                <p className="hidden md:block text-sm sm:text-[15px] text-slate-600 dark:text-slate-400 font-light leading-relaxed max-w-md">
                  {t.ledgerForTablet}
                </p>
              </div>

              {/* Minimal Hairline Capabilities Index (Desktop Only) */}
              <div className="hidden md:block divide-y divide-slate-900/[0.07] dark:divide-white/[0.07] border-y border-slate-900/[0.07] dark:border-white/[0.07] max-w-lg">
                <div className="flex items-start gap-4 py-4">
                  <div className="w-8 h-8 rounded-full border border-slate-900/[0.08] dark:border-white/[0.09] bg-slate-900/[0.03] dark:bg-white/[0.04] flex items-center justify-center shrink-0 mt-0.5 text-slate-900 dark:text-white">
                    <SolarIcon icon={ArrowRightUpIcon} size={16} allowAccentPrimary />
                  </div>
                  <div>
                    <h4 className="text-sm font-medium text-slate-950 dark:text-white">{t.trackAndDeduct}</h4>
                    <p className="text-xs font-light text-slate-500 dark:text-slate-400 mt-0.5 leading-relaxed">{t.trackDesc}</p>
                  </div>
                </div>

                <div className="flex items-start gap-4 py-4">
                  <div className="w-8 h-8 rounded-full border border-slate-900/[0.08] dark:border-white/[0.09] bg-slate-900/[0.03] dark:bg-white/[0.04] flex items-center justify-center shrink-0 mt-0.5 text-slate-900 dark:text-white">
                    <SolarIcon icon={GlobalIcon} size={16} allowAccentPrimary />
                  </div>
                  <div>
                    <h4 className="text-sm font-medium text-slate-950 dark:text-white">{t.cloudSync}</h4>
                    <p className="text-xs font-light text-slate-500 dark:text-slate-400 mt-0.5 leading-relaxed">{t.cloudDesc}</p>
                  </div>
                </div>

                <div className="flex items-start gap-4 py-4">
                  <div className="w-8 h-8 rounded-full border border-slate-900/[0.08] dark:border-white/[0.09] bg-slate-900/[0.03] dark:bg-white/[0.04] flex items-center justify-center shrink-0 mt-0.5 text-slate-900 dark:text-white">
                    <SolarIcon icon={BellRingIcon} size={16} allowAccentPrimary />
                  </div>
                  <div>
                    <h4 className="text-sm font-medium text-slate-950 dark:text-white">{t.simpleAlerts}</h4>
                    <p className="text-xs font-light text-slate-500 dark:text-slate-400 mt-0.5 leading-relaxed">{t.alertsDesc}</p>
                  </div>
                </div>
              </div>
            </div>

            {/* Auth Section — Open Canvas Anchored at Bottom on Mobile (No Card) */}
            <div className="w-full md:col-span-5 relative shrink-0 px-6 pt-4 pb-[max(2rem,env(safe-area-inset-bottom))] md:p-0 md:pl-4 space-y-4 md:space-y-6">
              <div>
                <h2 className="text-2xl font-display font-light tracking-tight text-slate-950 dark:text-white leading-tight text-left">
                  {lang === 'bn' ? 'অ্যাকাউন্টে প্রবেশ করুন' : 'Sign in to CLYDE'}
                </h2>
              </div>

              {/* Action Buttons */}
              <div className="space-y-3">
                <button
                  onClick={handleGoogleSignIn}
                  disabled={googleLoading}
                  className="touch-press w-full py-3.5 rounded-full sig-btn-surface border font-medium flex items-center justify-center gap-2.5 transition-all cursor-pointer text-sm disabled:opacity-75 disabled:cursor-not-allowed select-none"
                  id="google_signin_btn"
                >
                  {googleLoading ? (
                    <LoadingSpinner size="sm" />
                  ) : (
                    <svg className="h-4 w-4 shrink-0 fill-current" viewBox="0 0 24 24">
                      <path d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" />
                      <path d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" />
                      <path d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l2.85-2.22.81-.63z" />
                      <path d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.52 6.16-4.52z" />
                    </svg>
                  )}
                  {googleLoading ? (lang === 'bn' ? 'লগইন হচ্ছে...' : 'Signing in...') : t.googleSignIn}
                </button>

                <button
                  onClick={handleGuestSignIn}
                  className="touch-press w-full py-3.5 surface-subcard border rounded-full text-slate-900 dark:text-white font-medium flex items-center justify-center gap-2 transition-colors cursor-pointer text-sm select-none"
                  id="guest_signin_btn"
                >
                  {t.guestSignIn}
                </button>
              </div>

              {authError && (
                <div className="bg-amber-500/10 dark:bg-amber-500/10 border border-amber-500/25 px-3.5 py-2.5 rounded-2xl text-xs text-amber-800 dark:text-amber-300 font-normal flex items-start gap-2">
                  <SolarIcon icon={DangerTriangleIcon} size={14} className="shrink-0 mt-0.5" />
                  <span className="leading-relaxed">{authError}</span>
                </div>
              )}
            </div>
          </div>
        </main>
      </div>
    );
  }

  // --- 2. MAIN APP CONTAINER (LOGGED IN & TRANSLATED) ---
  const userPhoto = user?.photoURL || user?.providerData?.find((p) => p?.photoURL)?.photoURL || null;
  const userInitial = (resolvedUserName || user.email?.split('@')[0] || 'C').charAt(0).toUpperCase();

  return (
    <div
      key={`app-shell-${user.uid}`}
      className="shell-fade-enter relative min-h-[100dvh] overflow-x-clip app-canvas-bg text-slate-900 dark:text-slate-100 flex flex-col md:flex-row no-select transition-colors"
    >
      {/* Ambient Atmosphere Backdrop (Fixed to viewport to avoid bottom cutoff on short views) */}
      <div aria-hidden="true" className="app-ambient-backdrop">
        <div className="app-ambient-grid" />
        <div className="app-ambient-noise" />
      </div>

      {/* Architectural Geometrical Canvas Lines fixed to viewport */}
      <div aria-hidden="true" className="pointer-events-none fixed inset-0 overflow-hidden z-0">
        <svg
          viewBox="0 0 1200 900"
          fill="none"
          preserveAspectRatio="xMidYMid slice"
          className="pointer-events-none w-full h-full opacity-[0.05] dark:opacity-[0.06]"
        >
          <circle cx="900" cy="240" r="320" stroke="currentColor" strokeWidth="0.75" />
          <circle cx="900" cy="240" r="460" stroke="currentColor" strokeWidth="0.6" strokeDasharray="5 7" />
          <circle cx="240" cy="720" r="280" stroke="currentColor" strokeWidth="0.6" />
          <line x1="900" y1="0" x2="900" y2="900" stroke="currentColor" strokeWidth="0.5" />
          <path d="M120 820 L980 60" stroke="currentColor" strokeWidth="0.55" />
        </svg>
      </div>

      {/* Single Oversized Corner ClydeMark Architectural Watermark */}
      {watermarkEnabled && (
        <div
          aria-hidden="true"
          className="pointer-events-none fixed -right-12 -bottom-14 sm:-right-10 sm:-bottom-16 z-0 opacity-[0.028] dark:opacity-[0.038] text-slate-950 dark:text-white select-none"
        >
          <ClydeMark size={320} label="" className="w-[240px] h-[360px] sm:w-[320px] sm:h-[482px]" />
        </div>
      )}

      <AppToaster theme={theme} bottomOffset={24} mobileBottomOffset={88} />

      {/* DESKTOP & TABLET: Original Floating Glass Sidebar */}
      <aside className="hidden md:flex flex-col w-60 lg:w-64 shrink-0 sticky top-3 md:m-3 md:mr-0 h-[calc(100vh-1.5rem)] rounded-3xl exec-sidebar z-20 justify-between p-4 lg:p-5 overflow-hidden select-none">
        <div aria-hidden="true" className="exec-sidebar-glass" />

        <div className="relative z-10 flex flex-col gap-6 min-h-0 flex-1">
          {/* Brand Wordmark (text logo enlarged, icon mark removed) */}
          <div className="px-2 pt-1 shrink-0">
            <button
              type="button"
              onClick={() => { triggerHaptic('single'); navigateTo('home'); }}
              className="flex items-center text-slate-950 dark:text-white cursor-pointer group active:scale-[0.98] transition-transform"
              title={lang === 'bn' ? 'হোমে ফিরে যান' : 'Go to Home'}
              aria-label={lang === 'bn' ? 'হোমে ফিরে যান' : 'Go to Home'}
            >
              <ClydeWordmark height={22} />
            </button>
          </div>

          {/* Preserve exact vertical position of navigation links */}
          <div aria-hidden="true" className="h-11 shrink-0" />

          {/* Navigation Links */}
          <nav className="flex-1 min-h-0 flex flex-col gap-1.5 overflow-y-auto hide-scrollbar">
            {[
              {
                id: 'sidebar_nav_home',
                active: currentTab === 'home' || currentTab === 'daily_transactions',
                onClick: () => navigateTo('home'),
                noop: currentTab === 'home',
                label: t.dashboard,
                icon: Home2Icon,
                badge: 0,
              },
              {
                id: 'sidebar_nav_customers',
                active: currentTab === 'customers',
                onClick: () => navigateTo('customers'),
                noop: currentTab === 'customers' && !selectedCustomerIdForDetail,
                label: t.clients,
                icon: UsersGroupRoundedIcon,
                badge: 0,
              },
              {
                id: 'sidebar_nav_goals',
                active: currentTab === 'goals',
                onClick: () => navigateTo('goals'),
                noop: currentTab === 'goals',
                label: t.goals,
                icon: TargetIcon,
                badge: 0,
              },
              {
                id: 'sidebar_nav_reminders',
                active: currentTab === 'reminders',
                onClick: () => { triggerHaptic('single'); navigateTo('reminders'); },
                noop: currentTab === 'reminders',
                label: t.reminders,
                icon: activeRemindersCount > 0 ? BellRingIcon : BellIcon,
                badge: activeRemindersCount,
              },
              {
                id: 'sidebar_nav_settings',
                active: currentTab === 'settings',
                onClick: () => navigateTo('settings'),
                noop: currentTab === 'settings',
                label: t.settings,
                icon: SettingsMinimalisticIcon,
                badge: 0,
              },
            ].map((item) => (
              <button
                key={item.id}
                id={item.id}
                type="button"
                onClick={item.onClick}
                data-sound-noop={item.noop ? 'true' : undefined}
                className={`w-full h-10 px-3 flex items-center justify-between gap-2.5 rounded-2xl text-sm cursor-pointer transition-colors shrink-0 ${
                  item.active
                    ? 'bg-slate-900/[0.07] dark:bg-white/[0.11] text-slate-950 dark:text-white font-medium'
                    : 'text-slate-600 hover:text-slate-950 hover:bg-slate-900/[0.04] dark:text-slate-400 dark:hover:text-white dark:hover:bg-white/[0.06] font-normal'
                }`}
              >
                <span className="flex items-center gap-3 min-w-0">
                  <SolarIcon
                    icon={item.icon}
                    weight={item.active ? 'Bold' : sidebarInactiveWeight}
                    size={19}
                    strokeWidth={1.5}
                    className="shrink-0"
                  />
                  <span className="truncate">{item.label}</span>
                </span>
                {item.badge > 0 && (
                  <span className="px-1.5 py-0.5 rounded-full text-[11px] font-mono tabular-nums bg-amber-500/15 text-amber-700 dark:text-amber-300 shrink-0">
                    {formatNumber(item.badge, lang)}
                  </span>
                )}
              </button>
            ))}
          </nav>
        </div>

        {/* Bottom Utility Row + User Profile */}
        <div className="relative z-10 flex flex-col gap-3 pt-3 shrink-0">
          <div className="flex items-center justify-between gap-1 px-1">
            <button
              type="button"
              onClick={(e) => {
                triggerHaptic('single');
                const iconEl = e.currentTarget.querySelector('svg');
                const rect = (iconEl ?? e.currentTarget).getBoundingClientRect();
                handleThemeChange(theme === 'dark' ? 'light' : 'dark', {
                  x: rect.left + rect.width / 2,
                  y: rect.top + rect.height / 2,
                });
              }}
              className="flex-1 h-9 rounded-xl flex items-center justify-center text-slate-600 hover:text-slate-950 hover:bg-slate-900/[0.05] dark:text-slate-400 dark:hover:text-white dark:hover:bg-white/[0.07] cursor-pointer transition-colors"
              title={theme === 'dark' ? 'Light Mode' : 'Dark Mode'}
              aria-label={theme === 'dark' ? 'Light Mode' : 'Dark Mode'}
            >
              <SolarIcon icon={theme === 'dark' ? Sun2Icon : MoonIcon} size={17} />
            </button>
            <button
              type="button"
              onClick={openAccentModal}
              className="flex-1 h-9 rounded-xl flex items-center justify-center text-slate-600 hover:text-slate-950 hover:bg-slate-900/[0.05] dark:text-slate-400 dark:hover:text-white dark:hover:bg-white/[0.07] cursor-pointer transition-colors"
              title={lang === 'bn' ? 'থিম ও কালার' : 'Theme & Palette'}
              aria-label={lang === 'bn' ? 'থিম ও কালার' : 'Theme & Palette'}
            >
              <SolarIcon icon={Palette2Icon} size={17} />
            </button>
            <button
              type="button"
              onClick={() => {
                triggerHaptic('single');
                handleLangChange(lang === 'bn' ? 'en' : 'bn');
              }}
              className="flex-1 h-9 rounded-xl flex items-center justify-center text-[11px] font-medium text-slate-600 hover:text-slate-950 hover:bg-slate-900/[0.05] dark:text-slate-400 dark:hover:text-white dark:hover:bg-white/[0.07] cursor-pointer transition-colors"
              title="Toggle language"
              aria-label="Toggle language"
            >
              {lang === 'bn' ? 'EN' : 'বাং'}
            </button>
          </div>

          {user && (
            <div className="flex items-center justify-between gap-2 pt-3 border-t border-slate-900/[0.06] dark:border-white/[0.06]">
              <div className="flex items-center gap-2.5 min-w-0">
                {userPhoto ? (
                  <img
                    src={userPhoto}
                    alt={resolvedUserName || 'User'}
                    className="w-8 h-8 rounded-full object-cover shrink-0 border border-slate-900/[0.08] dark:border-white/[0.1]"
                    referrerPolicy="no-referrer"
                  />
                ) : (
                  <div className="w-8 h-8 rounded-full bg-slate-900/[0.08] dark:bg-white/[0.12] text-slate-800 dark:text-white flex items-center justify-center text-xs font-semibold shrink-0">
                    {userInitial}
                  </div>
                )}
                <div className="min-w-0">
                  <p className="text-xs font-medium text-slate-900 dark:text-white truncate">
                    {resolvedUserName || user.email?.split('@')[0] || 'CLYDE User'}
                  </p>
                  {user.email && (
                    <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                      {user.email}
                    </p>
                  )}
                </div>
              </div>
              <button
                type="button"
                onClick={handleSignOut}
                className="w-8 h-8 rounded-full flex items-center justify-center text-slate-500 hover:text-rose-600 hover:bg-rose-500/[0.08] dark:text-slate-400 dark:hover:text-rose-400 cursor-pointer shrink-0 transition-colors"
                title={t.signOutBtn}
                aria-label={t.signOutBtn}
              >
                <SolarIcon icon={Logout2Icon} size={16} />
              </button>
            </div>
          )}
        </div>
      </aside>

      {/* Main Content Column */}
      <div className="flex-1 flex flex-col min-w-0 pb-24 md:pb-6">
        {/* Subtle Top Progressive Blur (Appears only after scrolling down past point 0) */}
        <div
          aria-hidden="true"
          className={`md:hidden top-navbar-progressive-blur transition-opacity duration-300 ${
            isNavScrolled ? 'opacity-100' : 'opacity-0'
          }`}
        />

        {/* Minimal Transparent Mobile Top Navbar — Wordmark Left, Theme Toggle + Joint Palette/Reminders Pill Right */}
        <header className="md:hidden sticky top-0 z-30 px-4 pt-[max(0.625rem,env(safe-area-inset-top))] pb-1.5 pointer-events-none">
          <div className="pointer-events-auto relative max-w-7xl mx-auto py-1 flex items-center justify-between gap-2">
            {/* Left: Standalone Wordmark */}
            <button
              type="button"
              onClick={() => { triggerHaptic('single'); navigateTo('home'); }}
              className="touch-press flex items-center justify-start px-0.5 py-1 text-slate-950 dark:text-white cursor-pointer select-none focus:outline-none shrink-0"
              title={lang === 'bn' ? 'হোমে ফিরে যান' : 'Go to Home'}
            >
              <ClydeWordmark height={15} />
            </button>

            {/* Right: Standalone Theme Toggle + Joint Palette/Reminders Pill (exact login panel glass/border) */}
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={(e) => {
                  triggerHaptic('single');
                  const iconEl = e.currentTarget.querySelector('svg');
                  const rect = (iconEl ?? e.currentTarget).getBoundingClientRect();
                  handleThemeChange(theme === 'dark' ? 'light' : 'dark', {
                    x: rect.left + rect.width / 2,
                    y: rect.top + rect.height / 2,
                  });
                }}
                className="touch-press surface-glass-interactive w-9 h-9 border rounded-full text-slate-800 dark:text-slate-200 cursor-pointer flex items-center justify-center shrink-0"
                title="Toggle theme"
                aria-label="Toggle theme"
              >
                <SolarIcon icon={theme === 'dark' ? Sun2Icon : MoonIcon} size={15} />
              </button>

              <div className="surface-glass-interactive border rounded-full p-0.5 flex items-center gap-0.5 shrink-0">
                <button
                  type="button"
                  onClick={openAccentModal}
                  className="touch-press w-8 h-8 rounded-full flex items-center justify-center text-slate-800 dark:text-slate-200 hover:bg-black/[0.05] dark:hover:bg-white/[0.08] transition-colors cursor-pointer"
                  title={lang === 'bn' ? 'থিম ও কালার' : 'Theme & Palette'}
                  aria-label={lang === 'bn' ? 'থিম ও কালার' : 'Theme & Palette'}
                  id="header_accent_palette_btn"
                >
                  <SolarIcon icon={Palette2Icon} size={15} />
                </button>

                <button
                  type="button"
                  onClick={() => { triggerHaptic('single'); navigateTo('reminders'); }}
                  className={`touch-press relative w-8 h-8 rounded-full flex items-center justify-center transition-colors cursor-pointer hover:bg-black/[0.05] dark:hover:bg-white/[0.08] ${
                    currentTab === 'reminders'
                      ? 'text-slate-950 dark:text-white'
                      : 'text-slate-800 dark:text-slate-200'
                  }`}
                  title={t.reminders}
                  aria-label={t.reminders}
                  id="header_reminders_btn"
                >
                  <SolarIcon
                    icon={activeRemindersCount > 0 ? BellRingIcon : BellIcon}
                    weight={currentTab === 'reminders' ? 'Bold' : undefined}
                    size={15}
                  />
                </button>
              </div>
            </div>
          </div>
        </header>

        {/* Main Core Content Stage */}
        <main ref={mainContentRef} className="relative flex-1 max-w-7xl w-full mx-auto mt-1 sm:mt-4 pt-2 sm:pt-6 px-4 pb-12 sm:px-6">
 
 {/* Loading skeleton for ledger initialization */}
 {ledgerLoading && (
   <DashboardSkeleton />
 )}

 {/* Dynamic Route/Component loading */}
 {!ledgerLoading && (
 <ViewTransition viewKey={`${currentTab}-${user.uid}`}>
 <div className="space-y-6">
 {currentTab === 'home' && (
 <Dashboard 
  customers={customers}
  transactions={todayTransactions}
  tagTransactions={tagIntelligenceTransactions}
  transactionsCount={settings?.transactionsCount || 0}
  monthlySummaries={monthlySummaries}
  sixMonthChartData={sixMonthChartData}
  onOpenQuickEntry={openQuickEntry}
  onSelectCustomer={navigateToCustomer}
  lang={lang}
  onViewDailyTxs={handleViewDailyTxs}
  userName={resolvedUserName}
  greetingMessage={greetingMessage}
  reminders={reminders}
  showDashboardReminders={showDashboardReminders}
  onOpenReminders={handleOpenReminders}
  onOpenManageTags={() => setIsManageTagsOpen(true)}
  onPreviewBiometric={() => setShowBiometricPreview(true)}
  onPreviewVoiceLog={openVoiceLogPreview}
  showTagChart={showTagChart}
  />
 )}

 {currentTab !== 'home' && currentTab !== 'daily_transactions' && (
   <>
     {currentTab === 'customers' && (
     <CustomerManager 
     customers={customers}
     transactions={customerTransactions}
     allTransactions={allCustomerTransactions}
     createCustomer={createCustomer}
     addTransaction={addTransaction}
     editTransaction={editTransaction}
     deleteTransaction={deleteTransaction}
     updateCustomerDetails={updateCustomerDetails}
     deleteCustomer={deleteCustomer}
     selectedCustomerId={selectedCustomerIdForDetail}
     setSelectedCustomerId={handleSelectCustomerId} hasMoreTxs={hasMoreCustomerTxs} loadMoreTransactions={loadMoreCustomerTransactions} customerTxLimit={customerTxLimit} resetCustomerTxLimit={resetCustomerTxLimit}
     activeCustomerTxCount={activeCustomerTxCount}
     lang={lang}
     triggerConfirm={triggerConfirm}
     swipeGesturesEnabled={swipeGesturesEnabled}
     highlightedTxId={highlightedTxId}
     setHighlightedTxId={setHighlightedTxId}
     archivedStatements={archivedStatements}
     archiveCustomerExcessStatements={archiveCustomerExcessStatements}
     exportArchivedStatements={exportArchivedStatements}
     />
     )}

     {currentTab === 'reminders' && (
     <RemindersManager 
     reminders={reminders}
     customers={customers}
     goals={goals}
     addReminder={addReminder}
     toggleReminder={toggleReminder}
     deleteReminder={deleteReminder}
     dailyReminderTime={settings?.dailyReminderTime || '09:00'}
    updateSettings={updateSettings}
     lang={lang}
     />
     )}

     {currentTab === 'goals' && (
      <GoalsManager 
      goals={goals}
      goalsSynced={goalsSynced}
      customers={customers}
      createGoal={createGoal}
      addGoalContribution={addGoalContribution}
      deleteGoal={deleteGoal}
      updateGoalStatus={updateGoalStatus}
      updateGoalTitle={updateGoalTitle}
      updateGoalNotes={updateGoalNotes}
      editGoalContribution={editGoalContribution}
      deleteGoalContribution={deleteGoalContribution}
      reminders={reminders}
      addReminder={addReminder}
      deleteReminder={deleteReminder}
      lang={lang}
      />
      )}

      {currentTab === 'settings' && (
      <SettingsManager 
              theme={theme}
              settings={settings}
              updateTheme={handleThemeChange}
              customers={customers}
              exportBackup={exportBackup}
              rebuildMonthlySummaries={rebuildMonthlySummaries}
              onSignOut={handleSignOut}
              lang={lang}
              onLangChange={handleLangChange}
              deferredPrompt={deferredPrompt}
              onInstallComplete={handleInstallComplete}
              trashCustomers={trashCustomers}
              restoreCustomer={restoreCustomer}
              permanentlyDeleteCustomer={permanentlyDeleteCustomer}
              emptyTrash={emptyTrash}
              swipeGesturesEnabled={swipeGesturesEnabled}
              onSwipeGesturesToggle={handleSwipeGesturesToggle}
              showDashboardReminders={showDashboardReminders}
              onToggleDashboardReminders={handleToggleDashboardReminders}
              importLedgerData={importLedgerData}
              onFactoryReset={factoryResetAllData}
              onRedirectHome={() => setCurrentTab('home')}
              userId={user?.uid}
              userEmail={user?.email || 'CLYDE Member'}
              userName={resolvedUserName}
              onUpdateDisplayName={handleUpdateDisplayName}
              userPhotoURL={user?.photoURL || user?.providerData?.find((p) => p?.photoURL)?.photoURL || null}
              archivedStatements={archivedStatements}
              updateStatementAutoMerge={updateStatementAutoMerge}
              onUpdateStatementAutoMerge={updateStatementAutoMerge}
              exportArchivedStatements={exportArchivedStatements}
              onExportArchivedStatements={exportArchivedStatements}
              onLockBiometricSession={handleLockBiometricSession}
              showTagChart={showTagChart}
              onToggleTagChart={handleToggleTagChart}
              tagConfig={tagConfig}
              saveTagConfig={saveTagConfig}
              onOpenPaymentStash={openPaymentDetails}
            />
      )}
   </>
 )}

      {currentTab === 'daily_transactions' && (
        <div className="space-y-6 no-select animate-reveal pb-24">
          {/* Open Editorial Date Header */}
          <div className="flex items-center justify-between gap-3 pt-1">
            <div className="flex items-center gap-3 min-w-0">
              <button
                onClick={() => navigateTo('home')}
                className="touch-press w-10 h-10 surface-glass-interactive border rounded-full flex items-center justify-center cursor-pointer shrink-0 text-slate-900 dark:text-white"
              >
                <SolarIcon icon={ArrowLeftIcon} size={17} />
              </button>
              <div className="min-w-0">
                <span className={lang === 'bn' ? 'text-[11px] font-medium text-slate-500 dark:text-slate-400 block' : 'micro-mono-label block'}>
                  {lang === 'bn' ? 'দৈনিক খাতা' : 'Daily Journal'}
                </span>
                <p className="text-xl sm:text-2xl font-display font-light text-slate-950 dark:text-white tracking-tight truncate">
                  {formatAppDate(selectedDailyDate, lang)}
                </p>
              </div>
            </div>

            <div className="relative shrink-0">
              <NativeDatePicker
                value={getLocalDateString(selectedDailyDate)}
                maxDate={getLocalDateString(new Date())}
                onChange={(val) => {
                  if (val) {
                    const todayStr = getLocalDateString(new Date());
                    if (val > todayStr) return;
                    const [year, month, day] = val.split('-').map(Number);
                    setSelectedDailyDate(new Date(year, month - 1, day));
                  }
                }}
                lang={lang}
                iconOnly
                title={lang === 'bn' ? 'আর্কাইভ তারিখ নির্বাচন' : 'Select Archive Date'}
              />
            </div>
          </div>

          {/* Open Hairline Telemetry Totals */}
          <div className="pt-2 pb-4 border-b border-slate-900/[0.08] dark:border-white/[0.08] grid grid-cols-3 gap-4">
            <div className="space-y-1">
              <div className={lang === 'bn' ? 'text-[11px] font-medium text-slate-500 dark:text-slate-400' : 'micro-mono-label'}>
                {lang === 'bn' ? 'মোট বকেয়া' : 'Total Dues'}
              </div>
              <div className="text-lg sm:text-xl font-display font-normal text-ledger-red tabular-nums">
                +{currencySymbol} {formatNumber(dailyTotals.dues, lang)}
              </div>
            </div>
            <div className="space-y-1">
              <div className={lang === 'bn' ? 'text-[11px] font-medium text-slate-500 dark:text-slate-400' : 'micro-mono-label'}>
                {lang === 'bn' ? 'মোট আদায়' : 'Total Got'}
              </div>
              <div className="text-lg sm:text-xl font-display font-normal text-ledger-green tabular-nums">
                -{currencySymbol} {formatNumber(dailyTotals.got, lang)}
              </div>
            </div>
            <div className="space-y-1">
              <div className={lang === 'bn' ? 'text-[11px] font-medium text-slate-500 dark:text-slate-400' : 'micro-mono-label'}>
                {lang === 'bn' ? 'মোট হিসাব' : 'Entries'}
              </div>
              <div className="text-lg sm:text-xl font-display font-normal text-slate-950 dark:text-white tabular-nums">
                {formatNumber(dailyTotals.count, lang)}
              </div>
            </div>
          </div>

          {selectedDailyDate.toDateString() !== new Date().toDateString() && (
            <div className="flex justify-center shrink-0">
              <button
                onClick={() => setSelectedDailyDate(new Date())}
                className="touch-press surface-glass-interactive py-2 px-4 text-slate-950 dark:text-white border text-xs font-medium rounded-full cursor-pointer flex items-center justify-center gap-1.5"
              >
                <SolarIcon icon={CalendarIcon} size={14} />
                <span>{lang === 'bn' ? 'আজকের দিনে ফিরে যান' : 'Back to Today'}</span>
              </button>
            </div>
          )}

          {/* Hairline Journal Entries */}
          <div className="surface-glass border rounded-[26px] overflow-hidden">
            <div className="divide-y divide-slate-900/[0.06] dark:divide-white/[0.06]">
              {dailyTransactions.length === 0 ? (
                <div className="py-16 text-center text-slate-500 dark:text-slate-400">
                  <div className="flex flex-col items-center gap-3">
                    <SolarIcon icon={ClipboardListIcon} size={32} className="opacity-40" />
                    <p className="font-medium text-sm">
                      {selectedDailyDate.toDateString() === new Date().toDateString()
                        ? (lang === 'bn' ? 'আজ কোন লেনদেন হয়নি' : 'No transactions recorded today')
                        : (lang === 'bn' ? 'এই তারিখে কোন লেনদেন নেই' : 'No transactions recorded for this date')}
                    </p>
                  </div>
                </div>
              ) : (
                dailyTransactions.map(tx => (
                  <div
                    key={tx.id}
                    onClick={() => navigateTo('customers', tx.customerId)}
                    className="px-4 py-3.5 sm:px-5 sm:py-4 hover:bg-slate-900/[0.025] dark:hover:bg-white/[0.03] transition-colors cursor-pointer flex items-center justify-between gap-4"
                  >
                    <div className="flex items-center gap-3.5 min-w-0 flex-1">
                      <div className={`w-9 h-9 rounded-full shrink-0 flex items-center justify-center ${
                        tx.type === 'due'
                          ? 'bg-ledger-red-subtle text-ledger-red'
                          : 'bg-ledger-green-subtle text-ledger-green'
                      }`}>
                        <TagIcon tag={tx.tag} customIcon={tx.customIcon} type={tx.type} className="w-4 h-4 stroke-[1.25]" />
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="text-sm sm:text-base font-medium text-slate-950 dark:text-white truncate">
                          {tx.customerName}
                        </div>
                        <div className="text-xs text-slate-500 dark:text-slate-400 truncate mt-0.5" title={tx.description}>
                          {tx.description || (tx.type === 'due' ? t.dueTrigger : t.paymentTrigger)}
                        </div>
                      </div>
                    </div>

                    <div className="text-right shrink-0">
                      <div className={`font-medium text-base sm:text-lg tabular-nums font-mono ${
                        tx.type === 'due' ? 'text-ledger-red' : 'text-ledger-green'
                      }`}>
                        {tx.type === 'due' ? '+' : '-'} {currencySymbol}{formatNumber(tx.amount, lang)}
                      </div>
                      <div className="text-[11px] text-slate-400 dark:text-slate-500 mt-0.5 font-mono tabular-nums flex items-center justify-end gap-1.5">
                        {tx.isEdited && (
                          <span className="font-sans">
                            {lang === 'bn' ? 'সম্পাদিত ·' : 'Edited ·'}
                          </span>
                        )}
                        <span>{formatAppTime(parseFirestoreDate(tx.date), lang)}</span>
                      </div>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  </ViewTransition>
  )}
  </main>
  </div>

  {/* MOBILE DYNAMIC-ISLAND FLOATING DOCK + DETACHED VOICE LOG ORB */}
  <MobileBottomDock
    syncedTab={currentTab}
    syncedCustomerId={selectedCustomerIdForDetail}
    onNavigate={navigateTo}
    onOpenQuickEntry={openVoiceLog}
    labels={dockLabels}
    reducedMotion={reducedMotion}
  />

  {/* VOICE LOG CAPTURE & VERIFICATION POPUP (Web Speech API, zero storage) */}
  <VoiceLogModal
    isOpen={isVoiceLogOpen}
    onClose={closeVoiceLog}
    onOpenManual={openQuickEntry}
    customers={customers}
    transactions={allCustomerTransactions.length > 0 ? allCustomerTransactions : todayTransactions}
    goals={goals}
    addTransaction={addTransaction}
    createCustomer={createCustomer}
    onOpenCustomer={navigateToCustomer}
    lang={lang}
    preselectedCustomerId={selectedCustomerIdForDetail || undefined}
    previewStage={voiceLogPreviewStage}
  />

  {/* RENDER MASTER QUICK_ADD FORM MODAL (kept prepared for zero first-open delay) */}
  <QuickEntryModal 
    isOpen={isQuickEntryOpen}
    onClose={closeQuickEntry}
    customers={customers}
    createCustomer={createCustomer}
    addTransaction={addTransaction}
    preselectedCustomerId={selectedCustomerIdForDetail || undefined}
    lang={lang}
    transactions={allCustomerTransactions.length > 0 ? allCustomerTransactions : todayTransactions}
    onViewCustomer={navigateToCustomer}
    highlightedTxId={highlightedTxId}
    setHighlightedTxId={setHighlightedTxId}
  />

  {/* CUSTOM ACCENT COLOR PICKER MODAL (kept prepared for instant open) */}
  <AccentColorPickerModal
    isOpen={isAccentModalOpen}
    onClose={closeAccentModal}
    lang={lang}
  />

  {/* DASHBOARD MANAGE TAGS MODAL (kept prepared for instant open) */}
  <ManageTagsModal
    isOpen={isManageTagsOpen}
    onClose={() => setIsManageTagsOpen(false)}
    lang={lang}
    tagConfig={tagConfig}
    onSaveTagConfig={saveTagConfig}
  />

  {/* OWNER PAYMENT DETAILS MODAL (kept prepared so QR matrix & profile are hot on Settings) */}
  <PaymentStashModal
    isOpen={isPaymentStashOpen}
    onClose={closePaymentDetails}
    ownerUid={user.uid}
    ownerName={resolvedUserName || user.email?.split('@')[0] || 'CLYDE Owner'}
    ownerPhotoUrl={user?.photoURL || user?.providerData?.find((p) => p?.photoURL)?.photoURL || null}
    lang={lang}
    onOpenScanner={openQrScanner}
    onOpenTarget={(target) => openPaymentViewer(target)}
  />

  {/* QR SCANNER MODAL */}
  <QrScannerModal
    isOpen={isQrScannerOpen}
    onClose={closeQrScanner}
    lang={lang}
    onScanned={(target) => {
      setIsQrScannerOpen(false);
      window.setTimeout(() => {
        openPaymentViewer(target);
      }, 30);
    }}
  />

  {/* VIEW PAYMENT DETAILS MODAL */}
  <PaymentStashViewerModal
    isOpen={Boolean(viewedStashTarget)}
    ownerUid={viewedStashTarget?.ownerUid || ''}
    inlineFallback={viewedStashTarget?.inlineProfile || null}
    lang={lang}
    onClose={closePaymentViewer}
    onScanAnother={() => {
      setViewedStashTarget(null);
      window.setTimeout(() => {
        openQrScanner();
      }, 30);
    }}
  />

  {/* MOBILE / TABLET CALCULATOR NUMERIC KEYPAD (7-8-9 Top Row) */}
  <CalculatorKeypad lang={lang} />

  {/* BASE DIALOG & CONFIRMATION MODALS */}
  {appDialog && appDialog.isOpen && (
    <ModalPortal>
      <div className="fixed inset-0 z-[110] flex items-end sm:items-center justify-center p-3 sm:p-4 overflow-hidden no-select">
        {/* Backdrop */}
        <div
          onClick={() => {
            if (appDialog.onCancel) appDialog.onCancel();
            setAppDialog(null);
          }}
          className="animate-backdrop-blur absolute inset-0 bg-slate-950/60 dark:bg-black/75"
        />

        {/* Modal Dialog Body */}
        <div
          onClick={e => e.stopPropagation()}
          className="animate-slide-up glass-modal border rounded-[2rem] sm:rounded-3xl p-6 pb-[max(1.5rem,env(safe-area-inset-bottom))] sm:pb-6 w-full sm:max-w-sm relative z-10 text-center space-y-5 max-h-[80dvh] overflow-y-auto hide-scrollbar shadow-2xl"
        >
          <div className="sm:hidden flex justify-center -mt-1 pb-1.5">
            <div className="w-10 h-1 bg-slate-400/40 dark:bg-white/20 rounded-full" />
          </div>
          <div className="space-y-2">
            <h3 className="font-display text-xl font-medium text-slate-950 dark:text-white tracking-tight">
              {appDialog.title}
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
              {appDialog.message}
            </p>
          </div>

          <div className="flex items-center gap-2.5">
            {appDialog.type === 'confirm' && (
              <button
                type="button"
                onClick={() => {
                  if (appDialog.onCancel) appDialog.onCancel();
                  setAppDialog(null);
                }}
                className="touch-press flex-1 py-3 surface-subcard text-slate-900 dark:text-white font-medium rounded-full text-xs transition-colors cursor-pointer border"
              >
                {lang === 'bn' ? 'বাতিল' : 'Cancel'}
              </button>
            )}
            <button
              type="button"
              onClick={appDialog.onConfirm}
              className="touch-press flex-1 py-3 sig-btn-surface border font-medium rounded-full text-xs transition-colors cursor-pointer"
            >
              {lang === 'bn' ? 'ঠিক আছে' : 'OK'}
            </button>
          </div>
        </div>
      </div>
    </ModalPortal>
  )}

  {showBiometricPreview && (
    <ModalPortal lockScroll={true}>
      <div className="fixed inset-0 z-[200] overflow-hidden">
        <BiometricLockScreen
          userId={user?.uid || 'preview-user'}
          userEmail={user?.email || 'preview@clyde.app'}
          userName={resolvedUserName || 'Clyde User'}
          theme={theme}
          onThemeChange={handleThemeChange}
          lang={lang}
          onLangChange={handleLangChange}
          onUnlocked={() => setShowBiometricPreview(false)}
          onSignOut={() => setShowBiometricPreview(false)}
        />
      </div>
    </ModalPortal>
  )}

  </div>
  );
}
