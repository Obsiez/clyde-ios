import React, { useState, useEffect } from 'react';
import { Customer, UserSettings, ImportProgress, Transaction, UserTagConfig  } from '../types';
import {
  MoonIcon,
  Sun2Icon,
  CloudIcon,
  DownloadMinimalisticIcon,
  UploadMinimalisticIcon,
  Logout2Icon,
  CheckCircleIcon,
  GlobalIcon,
  DangerTriangleIcon,
  CloseCircleIcon,
  RestartIcon,
  TrashBinMinimalisticIcon,
  ContrastIcon,
  ClockCircleIcon,
  RefreshIcon,
  FingerprintIcon,
  ArchiveMinimalisticIcon,
  LockKeyholeMinimalisticIcon,
  DocumentTextIcon,
  MinusIcon,
  AddCircleIcon,
  KeyboardIcon,
  SliderVerticalMinimalisticIcon,
  SmartphoneVibrationIcon,
  VolumeLoudIcon,
  VolumeIcon,
  VolumeSmallIcon,
  VolumeCrossIcon,
  MagnifierIcon,
  PenNewSquareIcon,
  BellIcon,
  PieChart2Icon,
  LayersMinimalisticIcon,
  SpeedometerMiddleIcon,
  RadialBlurIcon,
  SnailIcon,
  AltArrowRightIcon,
  MoneyRollIcon,
  QrCodeIcon,
  TagIcon,
  StarsMinimalisticIcon,
  WalletMoneyIcon,
  TextFormatIcon,
  HashtagIcon,
  CrownStarIcon,
  SortAlphabeticallyIcon,
} from '@solar-icons/react/dynamic';
import {
  CURRENCY_OPTIONS,
  NUMBER_FORMAT_OPTIONS,
  setSavedCurrencyCode,
  setSavedNumberFormat,
  useCurrency,
  useNumberFormat,
} from '../lib/currency';
import {
  DATE_FORMAT_OPTIONS,
  setSavedDateFormat,
  setSavedTimeFormat,
  useDateFormat,
  useTimeFormat,
} from '../lib/dateTimeFormat';
import { isPhoneticSearchEnabled, setPhoneticSearchEnabled  } from '../lib/phonetics';
import {
  THEME_PALETTES,
  getSavedThemePalette,
  getSavedThemeIntensity,
  applyThemePalette,
  BackgroundTextureId,
  getSavedBackgroundTexture,
  getSavedBackgroundTextureIntensity,
  applyBackgroundTexture,
  ICON_STYLE_OPTIONS,
  ICON_COLOR_COMBOS,
  IconStyleId,
  IconColorComboId,
  getSavedIconStyle,
  getSavedIconCombo,
  getSavedIconFillOpacity,
  getSavedIconCustomPrimary,
  getSavedIconCustomSecondary,
  applyIconTheme,
  FONT_PAIRING_OPTIONS,
  FontPairingId,
  getSavedFontPairing,
  applyFontPairing,
  getSavedMonoFontDisabled,
  applyMonoFontDisabled,
  PopupSurfaceId,
  getSavedPopupSurface,
  applyPopupSurface,
  isWatermarkEnabled,
  setWatermarkEnabled,
} from '../lib/accentTheme';
import { isBiometricEnabled, registerBiometricCredential, setBiometricEnabledState, verifyBiometricCredential } from '../lib/biometrics';
import {
  getSoundSettings,
  updateSoundSettings,
  playSound,
  SOUND_PROFILE_OPTIONS,
  CHANNEL_TONE_OPTIONS,
  SoundChannel,
  SoundSettings,
} from '../lib/sounds';
import { useBackLayer } from '../lib/backNavigation';
import NativeColorPicker from './NativeColorPicker';
import { auth  } from '../firebase';
import { toast  } from 'sonner';
import { motion, AnimatePresence } from 'motion/react';
import { translations, formatNumber, Language  } from '../lib/translations';
import { triggerHaptic, isIOSDevice, isHapticsEnabled  } from '../lib/haptics';
import { showNotification  } from '../lib/notifications';
import { isCustomKeypadEnabled, setCustomKeypadEnabledState  } from './CalculatorKeypad';
import ScrollSafeSlider from './ScrollSafeSlider';
import NeumorphicToggle from './NeumorphicToggle';
import SlidableSegmentedControl from './SlidableSegmentedControl';
import { CircularGauge, areTransitionsDisabled, setTransitionsDisabled  } from './MotionPrimitives';
import ModalPortal, { useModalScrollLock } from './ModalPortal';
import { DEFAULT_TAG_CONFIG, EXPENSE_TAGS, PAYMENT_TAGS, TAG_LIMITS, getTagCounts, useTagConfig } from '../lib/tagSystem';
import { warmupNativeSolarCatalog, prefetchNativeSolarIcons } from '../lib/solarIconLoader';
import { preloadPaymentLogos } from '../lib/paymentStash';
import ManageTagsModal from './ManageTagsModal';
import { ClydeMark } from './ClydeLogo';
import { SolarIcon } from './SolarIcon';

const SOUND_CHANNELS_META: Array<{
  id: SoundChannel;
  labelEn: string;
  labelBn: string;
  descEn: string;
  descBn: string;
  previewVariant?: 'default' | 'tick' | 'on';
}> = [
  {
    id: 'click',
    labelEn: 'Click',
    labelBn: 'ক্লিক সাউন্ড',
    descEn: 'Buttons, cards & navigation actions',
    descBn: 'বাটন, কার্ড ও নেভিগেশন ক্লিকে শব্দ',
    previewVariant: 'default',
  },
  {
    id: 'touch',
    labelEn: 'Touch',
    labelBn: 'টাচ ফিডব্যাক',
    descEn: 'Subtle contact tap when fingers press',
    descBn: 'স্ক্রিনে আঙুলের স্পর্শের সাথে মৃদু শব্দ',
    previewVariant: 'default',
  },
  {
    id: 'toggle',
    labelEn: 'Toggle Slide',
    labelBn: 'টগল ও সুইচ স্লাইড',
    descEn: 'Crisp shift tone on switches & radios',
    descBn: 'সুইচ ও টগল পরিবর্তনের সময় সূক্ষ্ম টোন',
    previewVariant: 'on',
  },
  {
    id: 'swipe',
    labelEn: 'Swipe',
    labelBn: 'সোয়াইপ জেসচার',
    descEn: 'Whoosh chime on row swipes & dock scrub',
    descBn: 'কার্ড সোয়াইপ ও ডক স্ক্রাবিংয়ের শব্দ',
    previewVariant: 'default',
  },
  {
    id: 'keypad',
    labelEn: 'Keypad',
    labelBn: 'কীপ্যাড সাউন্ড',
    descEn: 'Acoustic tap on custom numeric keypad',
    descBn: 'কাস্টম নিউমেরিক কীপ্যাডে টাইপ করার শব্দ',
    previewVariant: 'tick',
  },
];

const SoundEffectsSettingsCard = React.memo(function SoundEffectsSettingsCard({
  lang,
  customKeypadOn,
}: {
  lang: Language;
  customKeypadOn: boolean;
}) {
  const [soundState, setSoundState] = useState<SoundSettings>(() => getSoundSettings());
  const [isOpen, setIsOpen] = useState(false);

  const closeModal = React.useCallback(() => {
    setIsOpen(false);
  }, []);

  useBackLayer(isOpen, closeModal, 'settings-sound-effects');

  useEffect(() => {
    const sync = () => setSoundState(getSoundSettings());
    window.addEventListener('clyde-sound-settings-changed', sync);
    window.addEventListener('keypad-sound-changed', sync);
    return () => {
      window.removeEventListener('clyde-sound-settings-changed', sync);
      window.removeEventListener('keypad-sound-changed', sync);
    };
  }, []);

  useEffect(() => {
    if (!isOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        closeModal();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [isOpen, closeModal]);

  const activeChannelsCount = SOUND_CHANNELS_META.filter((ch) => {
    if (ch.id === 'keypad' && !customKeypadOn) return false;
    return soundState.channels[ch.id];
  }).length;
  const anyEnabled = activeChannelsCount > 0;
  const activeProfileMeta =
    SOUND_PROFILE_OPTIONS.find((p) => p.id === soundState.profile) || SOUND_PROFILE_OPTIONS[0];

  const toggleChannel = (ch: SoundChannel, previewVariant: 'default' | 'tick' | 'on' = 'default') => {
    const nextEnabled = !soundState.channels[ch];
    const updated = updateSoundSettings({ channels: { [ch]: nextEnabled } });
    setSoundState(updated);
    triggerHaptic('single');
    if (nextEnabled) {
      playSound(ch, previewVariant, { force: true });
    }
  };

  const volumeIcon =
    soundState.muted || soundState.volume <= 0
      ? VolumeCrossIcon
      : soundState.volume <= 30
      ? VolumeIcon
      : soundState.volume <= 65
      ? VolumeSmallIcon
      : VolumeLoudIcon;

  return (
    <>
      <button
        type="button"
        onClick={() => {
          triggerHaptic('single');
          setIsOpen(true);
        }}
        className="w-full p-5 flex items-center justify-between gap-4 text-left hover:bg-slate-900/[0.025] dark:hover:bg-white/[0.03] transition-colors cursor-pointer touch-press"
      >
        <div className="space-y-0.5 min-w-0 flex-1">
          <h2 className="font-display text-sm font-medium text-slate-950 dark:text-white flex items-center gap-2">
            <SolarIcon icon={volumeIcon} allowAccentPrimary className="w-4 h-4 shrink-0" />
            <span className="truncate">{lang === 'bn' ? 'সাউন্ড ইফেক্টস' : 'Sound Effects'}</span>
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
            {soundState.muted
              ? lang === 'bn'
                ? 'সব সাউন্ড সাময়িকভাবে মিউট করা আছে'
                : 'All sounds are temporarily muted'
              : anyEnabled
              ? lang === 'bn'
                ? `${activeProfileMeta.nameBn} প্রোফাইল সক্রিয়`
                : `${activeProfileMeta.name} profile active`
              : lang === 'bn'
              ? 'ইন্টারফেস সাউন্ড, ভলিউম ও প্রোফাইল সাজান'
              : 'Customize interface audio, volume, and profiles'}
          </p>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <span
            className={`px-2.5 py-1 rounded-full text-[11px] font-mono tabular-nums font-medium ${
              soundState.muted
                ? 'surface-subcard border border-slate-900/[0.08] dark:border-white/[0.08] text-slate-500 dark:text-slate-400'
                : anyEnabled
                ? 'sig-btn-surface border'
                : 'surface-subcard border border-slate-900/[0.08] dark:border-white/[0.08] text-slate-500 dark:text-slate-400'
            }`}
          >
            {soundState.muted
              ? lang === 'bn'
                ? 'মিউট'
                : 'Muted'
              : anyEnabled
              ? `${formatNumber(activeChannelsCount, lang)}/${formatNumber(SOUND_CHANNELS_META.length, lang)}`
              : lang === 'bn'
              ? 'বন্ধ'
              : 'Off'}
          </span>
          <SolarIcon icon={AltArrowRightIcon} className="w-4 h-4 text-slate-400" />
        </div>
      </button>

      {isOpen && (
        <ModalPortal lockScroll={true}>
          <div className="fixed inset-0 z-[135] flex items-end sm:items-center justify-center p-3 sm:p-4 no-select overflow-hidden overscroll-none">
            <div
              onClick={() => {
                triggerHaptic('tick');
                closeModal();
              }}
              className="absolute inset-0 bg-slate-950/32 dark:bg-black/48 animate-backdrop-blur touch-none"
            />

            <div
              onClick={(e) => e.stopPropagation()}
              className="animate-slide-up relative z-10 glass-modal w-full sm:max-w-lg rounded-[2rem] sm:rounded-3xl border shadow-2xl overflow-hidden max-h-[90dvh] flex flex-col"
            >
              <div className="flex justify-center pt-3 pb-1 sm:hidden shrink-0">
                <div className="w-10 h-1 rounded-full bg-slate-900/15 dark:bg-white/20 mx-auto" />
              </div>

              {/* Modal Header */}
              <div className="px-5 sm:px-6 pt-3 sm:pt-5 pb-3.5 border-b border-slate-900/[0.06] dark:border-white/[0.06] flex items-center justify-between gap-3 shrink-0">
                <div className="flex items-center gap-2.5 min-w-0">
                  <button
                    type="button"
                    data-sound="none"
                    onClick={() => {
                      triggerHaptic('single');
                      const nextMuted = !soundState.muted;
                      const updated = updateSoundSettings({ muted: nextMuted });
                      setSoundState(updated);
                    }}
                    aria-pressed={soundState.muted}
                    aria-label={soundState.muted ? (lang === 'bn' ? 'আনমিউট করুন' : 'Unmute all sounds') : (lang === 'bn' ? 'মিউট করুন' : 'Mute all sounds')}
                    title={soundState.muted ? (lang === 'bn' ? 'আনমিউট' : 'Unmute') : (lang === 'bn' ? 'মিউট' : 'Mute')}
                    className={`w-9 h-9 rounded-full border flex items-center justify-center shrink-0 cursor-pointer transition-colors touch-press ${
                      soundState.muted
                        ? 'bg-zinc-900 text-white border-zinc-900 dark:bg-white dark:text-zinc-950 dark:border-white'
                        : 'bg-slate-900/[0.05] hover:bg-slate-900/[0.1] dark:bg-white/[0.08] dark:hover:bg-white/[0.14] border-slate-900/[0.08] dark:border-white/[0.1] text-slate-950 dark:text-white'
                    }`}
                  >
                    <SolarIcon icon={volumeIcon} allowAccentPrimary={!soundState.muted} className="w-4 h-4" />
                  </button>
                  <div className="min-w-0">
                    <h3 className="font-display text-base font-medium text-slate-950 dark:text-white tracking-tight truncate">
                      {lang === 'bn' ? 'সাউন্ড ইফেক্টস' : 'Sound Effects'}
                    </h3>
                  </div>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => {
                      triggerHaptic('tick');
                      closeModal();
                    }}
                    aria-label="Close"
                    className="w-8 h-8 rounded-full bg-slate-900/[0.05] hover:bg-slate-900/[0.1] dark:bg-white/[0.06] dark:hover:bg-white/[0.12] text-slate-700 dark:text-white flex items-center justify-center cursor-pointer transition-colors shrink-0"
                  >
                    <SolarIcon icon={CloseCircleIcon} weight="Bold" className="w-4 h-4" />
                  </button>
                </div>
              </div>

              {/* Scrollable Body */}
              <div className="flex-1 min-h-0 overflow-y-auto hide-scrollbar p-5 sm:p-6 space-y-5">
                {/* Sound Profile Picker */}
                <div className="space-y-2">
                  <span className={`block text-slate-500 dark:text-slate-400 font-medium ${lang === 'bn' ? 'text-[11px] tracking-normal' : 'micro-mono-label'}`}>
                    {lang === 'bn' ? 'সাউন্ড প্রোফাইল' : 'Sound Character'}
                  </span>
                  <div className="grid grid-cols-2 gap-2">
                    {SOUND_PROFILE_OPTIONS.map((prof) => {
                      const selected = soundState.profile === prof.id;
                      return (
                        <button
                          key={prof.id}
                          type="button"
                          data-sound="none"
                          onClick={() => {
                            triggerHaptic('single');
                            const updated = updateSoundSettings({ profile: prof.id });
                            setSoundState(updated);
                            playSound('click', 'default', { force: true });
                          }}
                          className={`px-3 py-2.5 rounded-2xl text-left transition-colors cursor-pointer touch-press ${
                            selected
                              ? 'border border-slate-900/[0.12] dark:border-white/[0.14] bg-slate-950/[0.075] dark:bg-white/[0.11] shadow-xs'
                              : 'border border-slate-900/[0.08] dark:border-white/[0.08] hover:bg-white/70 dark:hover:bg-white/[0.07] bg-white/40 dark:bg-white/[0.03]'
                          }`}
                        >
                          <div className="flex items-center justify-between gap-1">
                            <span className="text-xs font-medium text-slate-950 dark:text-white truncate">
                              {lang === 'bn' ? prof.nameBn : prof.name}
                            </span>
                            {selected && <SolarIcon icon={CheckCircleIcon} className="w-3.5 h-3.5 text-slate-950 dark:text-white shrink-0" />}
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Master Volume */}
                <div className={`space-y-1.5 transition-opacity ${soundState.muted ? 'opacity-45' : ''}`}>
                  <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
                    <span className={`font-medium ${lang === 'bn' ? 'text-[11px] tracking-normal' : 'micro-mono-label'}`}>
                      {lang === 'bn' ? 'মাস্টার ভলিউম' : 'Master Volume'}
                    </span>
                    <span className="font-mono text-[11px] tabular-nums">{formatNumber(soundState.volume, lang)}%</span>
                  </div>
                  <ScrollSafeSlider
                    min={0}
                    max={100}
                    step={5}
                    value={soundState.volume}
                    ariaLabel={lang === 'bn' ? 'মাস্টার ভলিউম' : 'Master Volume'}
                    onChange={(val) => {
                      const updated = updateSoundSettings({ volume: val });
                      setSoundState(updated);
                    }}
                  />
                </div>

                {/* Individual Sound Channels + Per-Channel Tone Definition */}
                <div className={`space-y-2.5 transition-opacity ${soundState.muted ? 'opacity-50' : ''}`}>
                  <span className={`block text-slate-500 dark:text-slate-400 font-medium ${lang === 'bn' ? 'text-[11px] tracking-normal' : 'micro-mono-label'}`}>
                    {lang === 'bn' ? 'ইন্টারেকশন চ্যানেল' : 'Interaction Channels'}
                  </span>
                  {SOUND_CHANNELS_META.map((ch) => {
                    const isKeypadDisabled = ch.id === 'keypad' && !customKeypadOn;
                    const enabled = !isKeypadDisabled && soundState.channels[ch.id];
                    const activeTone = soundState.tones[ch.id] || 'balanced';
                    return (
                      <div
                        key={ch.id}
                        className={`rounded-2xl surface-subcard border px-3.5 py-3 transition-opacity ${
                          isKeypadDisabled ? 'opacity-50' : ''
                        }`}
                      >
                        <div className="flex items-center justify-between gap-3">
                          <div className="min-w-0">
                            <div className="text-xs font-medium text-slate-950 dark:text-white flex items-center gap-2">
                              <span>{lang === 'bn' ? ch.labelBn : ch.labelEn}</span>
                              {isKeypadDisabled && (
                                <span className="text-[10px] font-normal text-slate-400 dark:text-slate-500">
                                  · {lang === 'bn' ? 'কাস্টম কীপ্যাড বন্ধ' : 'Keypad off'}
                                </span>
                              )}
                            </div>
                            <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-snug mt-0.5">
                              {lang === 'bn' ? ch.descBn : ch.descEn}
                            </p>
                          </div>

                          <NeumorphicToggle
                            checked={enabled}
                            disabled={isKeypadDisabled}
                            dataSound="none"
                            onClick={() => toggleChannel(ch.id, ch.previewVariant)}
                          />
                        </div>

                        {enabled && (
                          <div className="mt-2.5 pt-2.5 border-t border-slate-900/[0.06] dark:border-white/[0.06] flex items-center justify-between gap-2 flex-wrap">
                            <span className={`text-slate-400 dark:text-slate-500 ${lang === 'bn' ? 'text-[10.5px]' : 'micro-mono-label'}`}>
                              {lang === 'bn' ? 'টোন নির্ধারণ' : 'Tone Pitch'}
                            </span>
                            <SlidableSegmentedControl
                              value={activeTone}
                              onChange={(nextTone) => {
                                triggerHaptic('tick');
                                const updated = updateSoundSettings({ tones: { [ch.id]: nextTone } });
                                setSoundState(updated);
                                playSound(ch.id, ch.previewVariant || 'default', { force: true });
                              }}
                              inline
                              compact
                              variant="neutral"
                              playSounds={false}
                              className="bg-slate-900/[0.04] dark:bg-white/[0.04] border-slate-900/[0.06] dark:border-white/[0.07]"
                              buttonClassName="px-2.5 py-1 text-[10.5px]"
                              options={CHANNEL_TONE_OPTIONS.map((tone) => ({
                                value: tone.id,
                                label: lang === 'bn' ? tone.nameBn : tone.name,
                              }))}
                            />
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Modal Footer */}
              <div className="px-5 sm:px-6 pt-3 pb-[max(1rem,env(safe-area-inset-bottom))] sm:pb-5 border-t border-slate-900/[0.06] dark:border-white/[0.06] shrink-0">
                <button
                  type="button"
                  onClick={() => {
                    triggerHaptic('single');
                    closeModal();
                  }}
                  className="w-full py-3 rounded-full sig-btn-surface border text-xs font-medium flex items-center justify-center gap-1.5 cursor-pointer touch-press transition-colors"
                >
                  <SolarIcon icon={CheckCircleIcon} weight="Bold" className="w-4 h-4" />
                  <span>{lang === 'bn' ? 'সম্পন্ন' : 'Done'}</span>
                </button>
              </div>
            </div>
          </div>
        </ModalPortal>
      )}
    </>
  );
});

interface SettingsManagerProps {
  theme: 'light' | 'dark';
  trashCustomers: Customer[];
  restoreCustomer: (customerId: string) => Promise<void>;
  permanentlyDeleteCustomer: (customerId: string) => Promise<void>;
  emptyTrash: () => Promise<void>;
  swipeGesturesEnabled: boolean;
  onSwipeGesturesToggle: (val: boolean) => void;
  settings: UserSettings | null;
  updateTheme: (theme: 'light' | 'dark', origin?: { x: number; y: number }) => Promise<void>;
  customers: Customer[];
  exportBackup: () => Promise<any>;
  rebuildMonthlySummaries?: () => Promise<void>;
  onSignOut: () => void;
  lang: Language;
  onLangChange: (lang: Language) => void;
  deferredPrompt: any;
  onInstallComplete: () => void;
  importLedgerData: (backupData: any, choice: 'merge' | 'clear' | 'skip', onProgress?: (progress: ImportProgress) => void) => Promise<void>;
  onFactoryReset?: () => Promise<void>;
  onRedirectHome?: () => void;
  userId?: string;
  userEmail?: string;
  userName?: string;
  userPhotoURL?: string | null;
  archivedStatements?: Transaction[];
  updateStatementAutoMerge?: (enabled: boolean, keepCount: number, onProgress?: (p: any) => void) => Promise<number>;
  onUpdateStatementAutoMerge?: (enabled: boolean, keepCount: number, onProgress?: (p: any) => void) => Promise<number>;
  exportArchivedStatements?: () => Promise<any[]>;
  onExportArchivedStatements?: () => Promise<any[]>;
  onLockBiometricSession?: () => void;
  onUpdateDisplayName?: (newName: string) => Promise<void> | void;
  showDashboardReminders?: boolean;
  onToggleDashboardReminders?: (val: boolean) => void;
  showTagChart?: boolean;
  onToggleTagChart?: (val: boolean) => void;
  tagConfig?: UserTagConfig;
  saveTagConfig?: (nextConfig: UserTagConfig) => Promise<void>;
  onOpenPaymentStash?: () => void;
}

const SettingsManager = React.memo(function SettingsManager({
  theme,
  trashCustomers,
  restoreCustomer,
  permanentlyDeleteCustomer,
  emptyTrash,
  swipeGesturesEnabled,
  onSwipeGesturesToggle,
  settings,
  updateTheme,
  customers,
  exportBackup,
  onSignOut,
  lang,
  onLangChange,
  deferredPrompt,
  onInstallComplete,
  importLedgerData,
  onFactoryReset,
  onRedirectHome,
  userId,
  userEmail,
  userName,
  userPhotoURL,
  archivedStatements = [],
  updateStatementAutoMerge,
  onUpdateStatementAutoMerge,
  exportArchivedStatements,
  onExportArchivedStatements,
  onLockBiometricSession,
  onUpdateDisplayName,
  showDashboardReminders = true,
  onToggleDashboardReminders,
  showTagChart = true,
  onToggleTagChart,
  tagConfig,
  saveTagConfig,
  onOpenPaymentStash
}: SettingsManagerProps) {
  const resolvedUpdateAutoMerge = updateStatementAutoMerge || onUpdateStatementAutoMerge;
  const resolvedExportArchived = exportArchivedStatements || onExportArchivedStatements;
  const t = translations[lang];
  const { code: currencyCode, symbol: currencySymbol } = useCurrency();
  const numberFormat = useNumberFormat();
  const timeFormat = useTimeFormat();
  const dateFormat = useDateFormat();
  const storeTagConfig = useTagConfig();
  const effectiveTagConfig = tagConfig || storeTagConfig || DEFAULT_TAG_CONFIG;
  const [showManageTagsModal, setShowManageTagsModal] = useState(false);
  const [legalModal, setLegalModal] = useState<'privacy' | 'terms' | null>(null);
  const deferredReady = true;
  const [exporting, setExporting] = useState(false);

  // Pre-warm Settings popups (Payment Details QR/logos + Manage Tags icons) so first open is instant
  useEffect(() => {
    const warm = () => {
      preloadPaymentLogos();
      void import('qrcode');
      warmupNativeSolarCatalog(48);
      const tagIcons = [
        ...EXPENSE_TAGS.map((t) => t.iconName),
        ...PAYMENT_TAGS.map((t) => t.iconName),
      ];
      void prefetchNativeSolarIcons(tagIcons, 12);
    };
    const timer = window.setTimeout(warm, 80);
    return () => window.clearTimeout(timer);
  }, []);
  const [profileImgError, setProfileImgError] = useState(false);
  const resolvedPhotoURL =
    userPhotoURL ||
    auth.currentUser?.photoURL ||
    auth.currentUser?.providerData?.find((p) => p?.photoURL)?.photoURL ||
    null;

  useEffect(() => {
    setProfileImgError(false);
  }, [resolvedPhotoURL]);

  const effectiveDisplayName =
    (userName || auth.currentUser?.displayName || '').trim() ||
    (userId === 'local-guest-session'
      ? (lang === 'bn' ? 'গেস্ট অ্যাকাউন্ট' : 'Guest')
      : (lang === 'bn' ? 'ব্যবহারকারী' : 'User'));

  const resolvedAccountEmail =
    userEmail || settings?.email || (userId === 'local-guest-session' ? 'guest@clyde.app' : '');

  const [showEditNameModal, setShowEditNameModal] = useState(false);
  const [editNameInput, setEditNameInput] = useState('');
  const [savingDisplayName, setSavingDisplayName] = useState(false);

  const openEditNameModal = () => {
    triggerHaptic('single');
    setEditNameInput(effectiveDisplayName);
    setShowEditNameModal(true);
  };

  const handleSaveDisplayName = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = editNameInput.trim();
    if (!trimmed) {
      toast.error(lang === 'bn' ? 'দয়া করে একটি বৈধ নাম লিখুন' : 'Please enter a valid name');
      return;
    }
    if (savingDisplayName) return;
    setSavingDisplayName(true);
    try {
      await onUpdateDisplayName?.(trimmed);
      triggerHaptic('double');
      setShowEditNameModal(false);
    } catch {
      toast.error(
        lang === 'bn'
          ? 'নাম আপডেট করতে সমস্যা হয়েছে'
          : 'Failed to update account name'
      );
    } finally {
      setSavingDisplayName(false);
    }
  };

  const [hapticsOn, setHapticsOn] = useState(() => isHapticsEnabled());
  const [customKeypadOn, setCustomKeypadOn] = useState(() => isCustomKeypadEnabled());
  const [searchBanglaInEnglish, setSearchBanglaInEnglish] = useState(() => isPhoneticSearchEnabled());
  const [confirmAction, setConfirmAction] = useState<any>(null);
  const [biometricOn, setBiometricOn] = useState(() => isBiometricEnabled(settings?.uid));
  const [biometricBusy, setBiometricBusy] = useState(false);
  const [factoryResetModal, setFactoryResetModal] = useState<{
    open: boolean;
    confirmText: string;
    stage: 'confirm' | 'final_confirm' | 'biometric' | 'resetting';
  }>({
    open: false,
    confirmText: '',
    stage: 'confirm',
  });
  useBackLayer(
    factoryResetModal.open && (factoryResetModal.stage === 'confirm' || factoryResetModal.stage === 'final_confirm'),
    () => {
      if (factoryResetModal.stage === 'final_confirm') {
        setFactoryResetModal((prev) => ({ ...prev, stage: 'confirm' }));
      } else {
        setFactoryResetModal({ open: false, confirmText: '', stage: 'confirm' });
      }
    },
    'settings-factory-reset'
  );

  useEffect(() => {
    const handleToggle = (e: any) => {
      if (e.detail?.enabled !== undefined) {
        setSearchBanglaInEnglish(e.detail.enabled);
      }
    };
    const handleStorage = (e: StorageEvent) => {
      if (e.key === 'search_bangla_in_english' || !e.key) {
        setSearchBanglaInEnglish(isPhoneticSearchEnabled());
      }
    };
    window.addEventListener('phonetic-search-toggle', handleToggle);
    window.addEventListener('storage', handleStorage);
    return () => {
      window.removeEventListener('phonetic-search-toggle', handleToggle);
      window.removeEventListener('storage', handleStorage);
    };
  }, []);

  const toggleSearchBanglaInEnglish = () => {
    triggerHaptic('single');
    const nextVal = !searchBanglaInEnglish;
    setSearchBanglaInEnglish(nextVal);
    setPhoneticSearchEnabled(nextVal);
  };

  // Auto-Merge Ledger Statements state
  const snapToMultipleOfFive = (raw: number | string | undefined, fallback = 15) => {
    const num = typeof raw === 'number' ? raw : parseInt(String(raw || ''), 10);
    const base = !isNaN(num) && num > 0 ? num : fallback;
    return Math.max(5, Math.min(500, Math.round(base / 5) * 5));
  };
  const [showAutoMergeWarning, setShowAutoMergeWarning] = useState(false);
  const [keepCountInput, setKeepCountInput] = useState<string>(() =>
    String(snapToMultipleOfFive(settings?.statementKeepCount, 15))
  );
  const [archivingBusy, setArchivingBusy] = useState(false);
  const [archiveProgress, setArchiveProgress] = useState<{
    percent: number;
    current: number;
    total: number;
    customerName?: string;
    archivedSoFar: number;
    message: string;
  } | null>(null);
  const [archiveElapsedSeconds, setArchiveElapsedSeconds] = useState(0);
  const [exportingArchive, setExportingArchive] = useState(false);

  useEffect(() => {
    const nextBio = isBiometricEnabled(settings?.uid);
    setBiometricOn((prev) => (prev === nextBio ? prev : nextBio));
    if (settings?.statementKeepCount) {
      const nextKeep = String(snapToMultipleOfFive(settings.statementKeepCount, 15));
      setKeepCountInput((prev) => (prev === nextKeep ? prev : nextKeep));
    }
  }, [settings?.uid, settings?.statementKeepCount]);

  useEffect(() => {
    let timer: any;
    if (archivingBusy) {
      setArchiveElapsedSeconds(0);
      timer = setInterval(() => {
        setArchiveElapsedSeconds(s => s + 1);
      }, 1000);
    } else {
      setArchiveElapsedSeconds(0);
    }
    return () => clearInterval(timer);
  }, [archivingBusy]);

  const openConfirmAction = (action: any) => {
    setConfirmAction(action);
  };

  const closeConfirmAction = () => {
    setConfirmAction(null);
  };

  useBackLayer(Boolean(confirmAction), closeConfirmAction, 'settings-confirm-action');
  useBackLayer(Boolean(legalModal), () => setLegalModal(null), 'settings-legal-modal');
  useBackLayer(showEditNameModal, () => {
    if (!savingDisplayName) setShowEditNameModal(false);
  }, 'settings-edit-name');
  useBackLayer(showAutoMergeWarning, () => {
    if (!archivingBusy) setShowAutoMergeWarning(false);
  }, 'settings-automerge');

  const [hapticIntensity, setHapticIntensity] = useState(() => 
    parseInt(localStorage.getItem('haptic_intensity') || '3')
  );

  const [importState, setImportState] = useState<{
    showModal: boolean;
    backupData: any;
    choice: 'merge' | 'clear' | 'skip';
    confirmText: string;
    loading: boolean;
  }>({
    showModal: false,
    backupData: null,
    choice: 'merge',
    confirmText: '',
    loading: false
  });

  useBackLayer(importState.showModal, () => {
    if (!importState.loading) {
      setImportState(prev => ({ ...prev, showModal: false }));
    }
  }, 'settings-import-modal');

  const [importProgress, setImportProgress] = useState<ImportProgress | null>(null);
  const [elapsedSeconds, setElapsedSeconds] = useState(0);
  const [currentThemePalette, setCurrentThemePalette] = useState(getSavedThemePalette);
  const [surfaceIntensity, setSurfaceIntensity] = useState<number>(getSavedThemeIntensity);
  const [bgTexture, setBgTexture] = useState<BackgroundTextureId>(getSavedBackgroundTexture);
  const [bgTextureIntensity, setBgTextureIntensity] = useState<number>(getSavedBackgroundTextureIntensity);
  const [iconStyle, setIconStyle] = useState<IconStyleId>(getSavedIconStyle);
  const [iconCombo, setIconCombo] = useState<IconColorComboId>(getSavedIconCombo);
  const [iconFillOpacity, setIconFillOpacity] = useState<number>(getSavedIconFillOpacity);
  const [iconCustomPrimary, setIconCustomPrimary] = useState<string>(getSavedIconCustomPrimary);
  const [iconCustomSecondary, setIconCustomSecondary] = useState<string>(getSavedIconCustomSecondary);
  const [fontPairing, setFontPairing] = useState<FontPairingId>(getSavedFontPairing);
  const [monoFontDisabled, setMonoFontDisabled] = useState<boolean>(getSavedMonoFontDisabled);
  const [popupSurface, setPopupSurface] = useState<PopupSurfaceId>(getSavedPopupSurface);
  const [transitionsOff, setTransitionsOff] = useState<boolean>(() => areTransitionsDisabled());
  const [watermarkOn, setWatermarkOn] = useState<boolean>(() => isWatermarkEnabled());

  useEffect(() => {
    const darkNow = theme === 'dark';
    setIconCombo(getSavedIconCombo(darkNow));
  }, [theme]);

  useEffect(() => {
    const themeHandler = (e: any) => {
      if (e.detail?.paletteId) setCurrentThemePalette(e.detail.paletteId);
      if (e.detail?.intensity !== undefined) setSurfaceIntensity(e.detail.intensity);
    };
    const bgTexHandler = (e: any) => {
      if (e.detail?.texture) setBgTexture(e.detail.texture);
      if (e.detail?.intensity !== undefined) setBgTextureIntensity(e.detail.intensity);
    };
    const iconHandler = (e: any) => {
      if (e.detail?.style) setIconStyle(e.detail.style);
      if (e.detail?.combo) setIconCombo(e.detail.combo);
      if (e.detail?.fillOpacity !== undefined) setIconFillOpacity(e.detail.fillOpacity);
      if (e.detail?.customPrimary) setIconCustomPrimary(e.detail.customPrimary);
      if (e.detail?.customSecondary) setIconCustomSecondary(e.detail.customSecondary);
    };
    const fontHandler = (e: any) => {
      if (e.detail?.pairing) setFontPairing(e.detail.pairing);
    };
    const monoHandler = (e: any) => {
      if (typeof e.detail?.disabled === 'boolean') setMonoFontDisabled(e.detail.disabled);
    };
    const popupSurfaceHandler = (e: any) => {
      if (e.detail?.surface === 'transparent' || e.detail?.surface === 'opaque') {
        setPopupSurface(e.detail.surface);
      }
    };
    const transitionsHandler = (e: any) => {
      if (e.detail?.disabled !== undefined) setTransitionsOff(Boolean(e.detail.disabled));
    };
    const watermarkHandler = (e: any) => {
      if (e.detail?.enabled !== undefined) setWatermarkOn(Boolean(e.detail.enabled));
    };
    window.addEventListener('theme-palette-changed', themeHandler);
    window.addEventListener('background-texture-changed', bgTexHandler);
    window.addEventListener('clyde-icon-theme-changed', iconHandler);
    window.addEventListener('font-pairing-changed', fontHandler);
    window.addEventListener('mono-font-changed', monoHandler);
    window.addEventListener('popup-surface-changed', popupSurfaceHandler);
    window.addEventListener('transitions-toggle-changed', transitionsHandler);
    window.addEventListener('clyde-watermark-changed', watermarkHandler);
    return () => {
      window.removeEventListener('theme-palette-changed', themeHandler);
      window.removeEventListener('background-texture-changed', bgTexHandler);
      window.removeEventListener('clyde-icon-theme-changed', iconHandler);
      window.removeEventListener('font-pairing-changed', fontHandler);
      window.removeEventListener('mono-font-changed', monoHandler);
      window.removeEventListener('popup-surface-changed', popupSurfaceHandler);
      window.removeEventListener('transitions-toggle-changed', transitionsHandler);
      window.removeEventListener('clyde-watermark-changed', watermarkHandler);
    };
  }, []);

  useEffect(() => {
    let timer: any;
    if (importState.loading) {
      setElapsedSeconds(0);
      timer = setInterval(() => {
        setElapsedSeconds(s => s + 1);
      }, 1000);
    } else {
      setElapsedSeconds(0);
    }
    return () => clearInterval(timer);
  }, [importState.loading]);

  const fileInputRef = React.useRef<HTMLInputElement>(null);

  const handleImportClick = () => {
    triggerHaptic('single');
    fileInputRef.current?.click();
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (event) => {
      try {
        const json = JSON.parse(event.target?.result as string);
        if (!json || !Array.isArray(json.customers) || !Array.isArray(json.ledgerTransactions)) {
          toast.error(lang === 'bn' ? 'অকার্যকর ব্যাকআপ ফাইল!' : 'Invalid backup file structure!');
          return;
        }
        setImportState({
          showModal: true,
          backupData: json,
          choice: 'merge',
          confirmText: '',
          loading: false
        });
        triggerHaptic('single');
      } catch (err) {
        toast.error(lang === 'bn' ? 'ফাইলটি পড়তে সমস্যা হয়েছে!' : 'Failed to parse JSON file!');
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  // Scroll lock when modal is active
  useModalScrollLock(Boolean(confirmAction || importState.showModal || showAutoMergeWarning || showEditNameModal));

  useEffect(() => {
    if (!confirmAction && !importState.showModal && !showAutoMergeWarning && !showEditNameModal) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      if (showEditNameModal && !savingDisplayName) {
        setShowEditNameModal(false);
      } else if (confirmAction) {
        closeConfirmAction();
      } else if (importState.showModal && !importState.loading) {
        setImportState(prev => ({ ...prev, showModal: false }));
      } else if (showAutoMergeWarning && !archivingBusy) {
        setShowAutoMergeWarning(false);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [confirmAction, importState.showModal, importState.loading, showAutoMergeWarning, archivingBusy, showEditNameModal, savingDisplayName]);

  const handleToggleBiometric = async () => {
    if (biometricBusy) return;
    triggerHaptic('single');
    const uid = userId || auth.currentUser?.uid || settings?.uid || 'local-guest-session';
    const uName = userName || auth.currentUser?.displayName || settings?.email || 'CLYDE Owner';

    if (biometricOn) {
      setBiometricEnabledState(false, uid);
      setBiometricOn(false);
      return;
    }

    setBiometricBusy(true);
    try {
      const res = await registerBiometricCredential(uid, uName);
      if (res.success) {
        setBiometricOn(true);
        triggerHaptic('double');
        toast.success(
          lang === 'bn'
            ? 'বায়োমেট্রিক লগইন সফলভাবে চালু হয়েছে!'
            : 'Biometric authentication enabled!'
        );
      } else {
        toast.error(
          lang === 'bn'
            ? 'বায়োমেট্রিক নিবন্ধন বাতিল করা হয়েছে'
            : 'Biometric registration was cancelled'
        );
      }
    } finally {
      setBiometricBusy(false);
    }
  };

  const handleDownloadArchivedRecords = async (format: 'json' | 'csv') => {
    if (!resolvedExportArchived) return;
    setExportingArchive(true);
    triggerHaptic('single');
    try {
      const records = await resolvedExportArchived();
      if (!records || records.length === 0) {
        toast.error(
          lang === 'bn'
            ? 'আর্কাইভে কোনো পুরনো লেনদেন নেই'
            : 'No archived transactions found to download'
        );
        return;
      }

      const dateStamp = new Date().toISOString().slice(0, 10);
      if (format === 'json') {
        const payload = {
          archiveExportTimestamp: new Date().toISOString(),
          readOnlyNotice: 'Archived statement records from CLYDE (disconnected from live ledger)',
          totalArchivedRecords: records.length,
          records
        };
        const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `CLYDE_Archived_Statements_${dateStamp}.json`;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        URL.revokeObjectURL(url);
      } else {
        const headers = ['Date', 'Customer Name', 'Type', 'Amount (BDT)', 'Description'];
        const rows = records.map((r: any) => [
          new Date(r.date).toISOString(),
          `"${String(r.customerName || '').replace(/"/g, '""')}"`,
          r.type,
          r.amount,
          `"${String(r.description || '').replace(/"/g, '""')}"`
        ]);
        const csvContent = [headers.join(','), ...rows.map(r => r.join(','))].join('\n');
        const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `CLYDE_Archived_Statements_${dateStamp}.csv`;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        URL.revokeObjectURL(url);
      }

      triggerHaptic('double');
      toast.success(
        lang === 'bn'
          ? 'আর্কাইভকৃত লেনদেন সফলভাবে ডাউনলোড হয়েছে'
          : 'Archived transaction records downloaded'
      );
    } catch (err) {
      console.warn('Archive export failed:', err);
      toast.error(lang === 'bn' ? 'ডাউনলোড ব্যর্থ হয়েছে' : 'Failed to download archive');
    } finally {
      setExportingArchive(false);
    }
  };

  const [isDismissed, setIsDismissed] = useState(() => localStorage.getItem('install_card_dismissed') === 'true');
  const [isInstallingApp, setIsInstallingApp] = useState(false);
  const [isAppInstalledNow, setIsAppInstalledNow] = useState(false);
  const isStandalone = isAppInstalledNow || (typeof window !== 'undefined' && (
    window.matchMedia('(display-mode: standalone)').matches ||
    window.matchMedia('(display-mode: minimal-ui)').matches ||
    (window.navigator as any).standalone === true
  ));

  useEffect(() => {
    const onInstalled = () => {
      setIsAppInstalledNow(true);
      onInstallComplete();
    };
    window.addEventListener('appinstalled', onInstalled);
    window.addEventListener('clyde-app-installed', onInstalled);
    return () => {
      window.removeEventListener('appinstalled', onInstalled);
      window.removeEventListener('clyde-app-installed', onInstalled);
    };
  }, [onInstallComplete]);

  const handleInstallAppClick = async () => {
    triggerHaptic('single');
    const promptEvent = deferredPrompt || (typeof window !== 'undefined' ? (window as any).__deferredInstallPrompt : null);
    if (promptEvent && typeof promptEvent.prompt === 'function') {
      setIsInstallingApp(true);
      try {
        await promptEvent.prompt();
        const choice = await promptEvent.userChoice;
        onInstallComplete();
        if (choice?.outcome === 'accepted') {
          setIsAppInstalledNow(true);
          triggerHaptic('double');
          toast.success(
            lang === 'bn'
              ? 'অ্যাপ ইনস্টল শুরু হয়েছে! কিছুক্ষণের মধ্যে হোম স্ক্রিনে অ্যাপ তৈরি হবে।'
              : 'App installation started! CLYDE will appear on your home screen.'
          );
        }
      } catch (err) {
        console.warn('PWA install prompt error:', err);
        onInstallComplete();
        toast.info(
          lang === 'bn'
            ? 'ব্রাউজার মেনু (⋮) থেকে "Install app" বা "Add to Home screen" নির্বাচন করুন।'
            : 'Open your browser menu (⋮) and tap "Install app" or "Add to Home screen".'
        );
      } finally {
        setIsInstallingApp(false);
      }
      return;
    }

    const ua = typeof navigator !== 'undefined' ? navigator.userAgent : '';
    const isIos = /iPhone|iPad|iPod/i.test(ua);
    toast.info(
      isIos
        ? (lang === 'bn'
            ? 'Safari-তে নিচের Share বোতামে ট্যাপ করে "Add to Home Screen" নির্বাচন করুন।'
            : 'In Safari, tap Share and choose "Add to Home Screen".')
        : (lang === 'bn'
            ? 'Chrome মেনু (⋮) খুলে "Install app" বা "Add to Home screen" চাপুন।'
            : 'Open your browser menu (⋮) and tap "Install app" or "Add to Home screen".')
    );
  };

  const toggleHaptics = () => {
    const newVal = !hapticsOn;
    setHapticsOn(newVal);
    localStorage.setItem('haptics', String(newVal));
    if (newVal) triggerHaptic('single');
  };

  const changeHapticIntensity = (val: number) => {
    setHapticIntensity(val);
    localStorage.setItem('haptic_intensity', String(val));
    triggerHaptic('single');
  };

  const handleBackupExport = async () => {
    setExporting(true);
    try {
      const backupData = await exportBackup();
      const blob = new Blob([JSON.stringify(backupData, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      const fileName = `CLYDE_Backup_${new Date().toISOString().slice(0, 10)}.json`;
      a.href = url;
      a.download = fileName;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
      triggerHaptic('double');
      showNotification(lang === 'bn' ? 'ডাউনলোড সম্পন্ন হয়েছে' : 'Download Complete', {
        body: lang === 'bn' ? `${fileName} ব্যাকআপ ফাইল সফলভাবে ডাউনলোড হয়েছে` : `${fileName} backup downloaded successfully.`,
        icon: '/icon-192.png'
      });
      toast.success(lang === 'bn' ? 'ব্যাকআপ সফলভাবে ডাউনলোড করা হয়েছে' : 'Backup downloaded successfully');
    } catch (e) {
      console.warn("Backup export failed:", e);
      toast.error(lang === 'bn' ? 'ব্যাকআপ তৈরি ব্যর্থ হয়েছে' : 'Backup export failed');
    } finally {
      setExporting(false);
    }
  };

  const activeTheme = theme;

  const sectionEyebrow = lang === 'bn'
    ? 'text-[11px] font-medium tracking-normal text-slate-500 dark:text-slate-400 px-1'
    : 'micro-mono-label text-slate-500 dark:text-slate-400 font-medium px-1';

  const isDuotoneActive = iconStyle === 'line-duotone' || iconStyle === 'bold-duotone';

  return (
    <div className="space-y-7 no-select">
      {/* Open Editorial Header */}
      <div className="px-1 pt-1 flex items-end justify-between gap-4">
        <div>
          <span className={lang === 'bn' ? 'text-[11px] font-medium text-slate-500 dark:text-slate-400 block mb-1' : 'micro-mono-label text-slate-500 dark:text-slate-400 block mb-1'}>
            {lang === 'bn' ? 'ওয়ার্কস্পেস ও স্টুডিও' : 'Workspace & Studio'}
          </span>
          <h1 className="font-display text-2xl sm:text-3xl font-light tracking-tight text-slate-950 dark:text-white leading-tight">
            {lang === 'bn' ? 'সেটিংস ও পছন্দসমূহ' : 'Settings'}
          </h1>
        </div>
        <div className="text-right shrink-0">
          <span className="font-mono text-[11px] font-medium text-slate-500 dark:text-slate-400 tabular-nums">
            {formatNumber(customers.length, lang)} · {formatNumber(settings?.transactionsCount || 0, lang)}
          </span>
        </div>
      </div>

      {/* SECTION 0: ACCOUNT PROFILE & LOG OUT */}
      <div>
        <div className="space-y-2.5">
          <div className="surface-owner-card geo-card-pattern relative overflow-hidden border rounded-[28px] p-5 sm:p-6 flex items-center gap-4">
            <ClydeMark
              size={112}
              className="pointer-events-none select-none absolute -right-5 -bottom-7 text-slate-950/[0.045] dark:text-white/[0.045]"
            />

            {resolvedPhotoURL && !profileImgError ? (
              <img
                src={resolvedPhotoURL}
                alt={effectiveDisplayName}
                loading="eager"
                decoding="sync"
                referrerPolicy="no-referrer"
                onError={() => setProfileImgError(true)}
                className="relative z-10 w-14 h-14 sm:w-16 sm:h-16 rounded-full object-cover border border-slate-900/10 dark:border-white/15 shrink-0 shadow-xs"
              />
            ) : (
              <div className="relative z-10 w-14 h-14 sm:w-16 sm:h-16 rounded-full sig-btn-surface border font-display font-normal text-lg sm:text-xl flex items-center justify-center shrink-0 shadow-xs">
                {effectiveDisplayName.charAt(0).toUpperCase()}
              </div>
            )}

            <div className="relative z-10 min-w-0 flex-1">
              <div
                className={
                  lang === 'bn'
                    ? 'text-[11px] font-medium tracking-normal text-slate-500 dark:text-slate-400 leading-tight'
                    : 'micro-mono-label text-slate-500 dark:text-slate-400 font-medium leading-tight'
                }
              >
                {lang === 'bn' ? 'অ্যাকাউন্ট মালিক' : 'Owner Account'}
              </div>

              <div className="mt-1 flex items-center gap-1.5 min-w-0">
                <h2 className="font-display text-lg sm:text-xl font-normal text-slate-950 dark:text-white tracking-tight truncate leading-snug">
                  {effectiveDisplayName}
                </h2>
                <button
                  type="button"
                  onClick={openEditNameModal}
                  aria-label={lang === 'bn' ? 'নাম পরিবর্তন করুন' : 'Edit account name'}
                  title={lang === 'bn' ? 'নাম পরিবর্তন করুন' : 'Edit account name'}
                  className="w-7 h-7 rounded-full flex items-center justify-center shrink-0 hover:bg-slate-900/[0.06] dark:hover:bg-white/[0.08] transition-colors cursor-pointer touch-press"
                  style={{ color: 'var(--accent-color)' }}
                >
                  <SolarIcon icon={PenNewSquareIcon} className="w-4 h-4" />
                </button>
              </div>

              {resolvedAccountEmail && (
                <div className="mt-0.5 text-xs font-mono text-slate-500 dark:text-slate-400 truncate">
                  {resolvedAccountEmail}
                </div>
              )}
            </div>

            {onOpenPaymentStash && (
              <button
                type="button"
                onClick={() => {
                  triggerHaptic('single');
                  onOpenPaymentStash();
                }}
                aria-label={lang === 'bn' ? 'পেমেন্ট তথ্য' : 'Payment Details'}
                title={lang === 'bn' ? 'পেমেন্ট তথ্য' : 'Payment Details'}
                className="relative z-10 w-10 h-10 rounded-full flex items-center justify-center shrink-0 hover:bg-slate-900/[0.05] dark:hover:bg-white/[0.08] text-slate-800 dark:text-slate-100 cursor-pointer touch-press transition-colors"
              >
                <SolarIcon icon={QrCodeIcon} allowAccentPrimary className="w-5 h-5" />
              </button>
            )}
          </div>

          <button
            type="button"
            onClick={() => {
              triggerHaptic('double');
              onSignOut();
            }}
            className="surface-glass border rounded-[20px] w-full py-2.5 px-5 flex items-center justify-center gap-2 cursor-pointer touch-press hover:bg-rose-500/[0.05] dark:hover:bg-rose-500/[0.08] transition-colors"
          >
            <span className="font-display text-sm font-medium text-ledger-red tracking-tight">
              {lang === 'bn' ? 'লগআউট' : 'Log out'}
            </span>
            <SolarIcon icon={Logout2Icon} className="w-4 h-4 text-ledger-red" />
          </button>
        </div>
      </div>

      {/* SECTION 1: APPEARANCE & THEME */}
      <div className="space-y-2.5">
        <div className={sectionEyebrow}>
          {lang === 'bn' ? 'অ্যাপিয়ারেন্স ও থিম' : 'Appearance & Theme'}
        </div>

        <div>
          <div className="surface-settings-card geo-card-pattern geo-pattern-grid border rounded-[28px] divide-y divide-slate-900/[0.06] dark:divide-white/[0.06] overflow-hidden">
            {/* Display Language & Font Pairing (Compact Minimal Rows) */}
            <div className="p-4 sm:p-5 space-y-3.5 rounded-t-[28px]">
              <div className="flex items-center justify-between gap-3">
                <h2 className="font-display text-sm font-medium text-slate-950 dark:text-white flex items-center gap-2 shrink-0">
                  <SolarIcon icon={GlobalIcon} allowAccentPrimary className="w-4 h-4" />
                  <span>{t.displayLang}</span>
                </h2>

                <SlidableSegmentedControl
                  value={lang}
                  onChange={(nextLang) => onLangChange(nextLang)}
                  inline
                  variant="neutral"
                  className="bg-slate-900/[0.04] dark:bg-white/[0.04] border-slate-900/[0.06] dark:border-white/[0.07]"
                  buttonClassName="px-3.5 py-1.5 text-xs"
                  options={[
                    { value: 'en', label: t.english },
                    { value: 'bn', label: t.bangla },
                  ]}
                />
              </div>

              {/* Font Pairing (Compact Cards with TextFormatIcon, active in both English & Bangla) */}
              <div className="pt-3 border-t border-slate-900/[0.06] dark:border-white/[0.06] space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <h2 className="font-display text-sm font-medium text-slate-950 dark:text-white flex items-center gap-2">
                    <SolarIcon icon={TextFormatIcon} allowAccentPrimary className="w-4 h-4" />
                    <span>{lang === 'bn' ? 'ফন্ট পেয়ারিং' : 'Font Pairing'}</span>
                  </h2>
                  <span className="font-mono text-[10px] text-slate-500 dark:text-slate-400">
                    {lang === 'bn'
                      ? (fontPairing === 'studio' ? 'Anek · Siyam Rupali' : 'Hind Siliguri · Lohit')
                      : (fontPairing === 'studio' ? 'Bricolage · Manrope' : 'Outfit · Inter')}
                  </span>
                </div>

                <div className="grid grid-cols-2 gap-2">
                  {FONT_PAIRING_OPTIONS.map((fp) => {
                    const isSelected = fontPairing === fp.id;
                    return (
                      <button
                        key={fp.id}
                        type="button"
                        onClick={() => {
                          triggerHaptic('single');
                          setFontPairing(fp.id);
                          applyFontPairing(fp.id);
                        }}
                        className={`px-3 py-2.5 rounded-2xl text-left transition-all cursor-pointer touch-press ${
                          isSelected
                            ? 'border border-slate-900/[0.12] dark:border-white/[0.14] bg-slate-950/[0.075] dark:bg-white/[0.11] shadow-xs'
                            : 'border border-slate-900/[0.08] dark:border-white/[0.08] hover:bg-white/70 dark:hover:bg-white/[0.07] bg-white/40 dark:bg-white/[0.03]'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-1.5">
                          <span className="text-xs font-medium text-slate-950 dark:text-white truncate">
                            {lang === 'bn' ? fp.nameBn : fp.name}
                          </span>
                          {isSelected && <SolarIcon icon={CheckCircleIcon} className="w-3.5 h-3.5 text-slate-950 dark:text-white shrink-0" />}
                        </div>
                        <span className="text-[10px] font-light text-slate-500 dark:text-slate-400 block truncate mt-0.5">
                          {lang === 'bn' ? fp.sampleBn : fp.sampleEn}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>

            {/* 1. Number Formatting (SA default + US, UK, Europe) */}
            <div className="p-4 sm:p-5 space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <h2 className="font-display text-sm font-medium text-slate-950 dark:text-white flex items-center gap-2">
                  <SolarIcon icon={HashtagIcon} allowAccentPrimary className="w-4 h-4" />
                  <span>{lang === 'bn' ? 'সংখ্যা বিন্যাস' : 'Number Formatting'}</span>
                </h2>
                <span className="font-mono text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
                  {NUMBER_FORMAT_OPTIONS.find((n) => n.id === numberFormat)?.sample || '1,25,000'}
                </span>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                {NUMBER_FORMAT_OPTIONS.map((opt) => {
                  const isSelected = numberFormat === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => {
                        triggerHaptic('single');
                        setSavedNumberFormat(opt.id);
                      }}
                      className={`py-2 px-2.5 rounded-2xl text-center transition-all cursor-pointer touch-press ${
                        isSelected
                          ? 'bg-slate-950/[0.075] dark:bg-white/[0.12] text-slate-950 dark:text-white border border-slate-900/[0.12] dark:border-white/[0.14] shadow-xs'
                          : 'bg-white/45 dark:bg-white/[0.04] hover:bg-white/75 dark:hover:bg-white/[0.08] text-slate-900 dark:text-white border border-slate-900/[0.08] dark:border-white/[0.08]'
                      }`}
                    >
                      <span className="text-xs font-medium block truncate">
                        {lang === 'bn' ? opt.labelBn : opt.label}
                      </span>
                      <span className="font-mono text-[10px] opacity-65 block mt-0.5 tabular-nums">
                        {opt.sample}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* 2. Currency (Compact Symbols Only + MoneyRollIcon) */}
            <div className="p-4 sm:p-5 space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <h2 className="font-display text-sm font-medium text-slate-950 dark:text-white flex items-center gap-2 shrink-0">
                  <SolarIcon icon={MoneyRollIcon} allowAccentPrimary className="w-[17px] h-[17px] shrink-0" />
                  <span>{lang === 'bn' ? 'মুদ্রা' : 'Currency'}</span>
                </h2>
              </div>

              <SlidableSegmentedControl
                value={currencyCode}
                onChange={(nextCode) => setSavedCurrencyCode(nextCode)}
                variant="neutral"
                className="rounded-full bg-slate-900/[0.04] dark:bg-white/[0.04] border-slate-900/[0.06] dark:border-white/[0.06]"
                thumbClassName="rounded-full bg-slate-950/[0.08] dark:bg-white/[0.13] border border-slate-900/[0.12] dark:border-white/[0.14]"
                buttonClassName="h-8 rounded-full text-[11px] sm:text-xs font-display px-0.5"
                options={CURRENCY_OPTIONS.map((cur) => ({
                  value: cur.code,
                  title: `${cur.code} · ${lang === 'bn' ? cur.nameBn : cur.nameEn}`,
                  ariaLabel: cur.code,
                  label: <span className="truncate">{cur.symbol}</span>,
                }))}
              />
            </div>

            {/* 3. Visibility Mode & 4. Surface Atmosphere */}
            <div className="p-4 sm:p-5 space-y-3.5">
              <div className="flex items-center justify-between gap-3">
                <h2 className="font-display text-sm font-medium text-slate-950 dark:text-white flex items-center gap-2 shrink-0">
                  <SolarIcon icon={ContrastIcon} allowAccentPrimary className="w-4 h-4" />
                  <span>{t.themeMode}</span>
                </h2>

                <SlidableSegmentedControl
                  value={activeTheme}
                  onChange={(nextTheme, meta) => updateTheme(nextTheme, meta.origin)}
                  inline
                  variant="neutral"
                  className="bg-slate-900/[0.04] dark:bg-white/[0.04] border-slate-900/[0.06] dark:border-white/[0.07]"
                  buttonClassName="py-1.5 px-3 text-xs"
                  inactiveTextClassName="text-slate-700 dark:text-slate-300 hover:text-slate-950 dark:hover:text-white"
                  options={[
                    {
                      value: 'light',
                      icon: Sun2Icon,
                      iconClassName: 'w-3.5 h-3.5',
                      label: <span>{lang === 'bn' ? 'লাইট' : 'Light'}</span>,
                    },
                    {
                      value: 'dark',
                      icon: MoonIcon,
                      iconClassName: 'w-3.5 h-3.5',
                      label: <span>{lang === 'bn' ? 'ডার্ক' : 'Dark'}</span>,
                    },
                  ]}
                />
              </div>

              {/* Surface Atmosphere Palettes + Shade Slider */}
              <div className="pt-3 border-t border-slate-900/[0.06] dark:border-white/[0.06] space-y-2.5">
                <span className={`block text-slate-500 dark:text-slate-400 font-medium ${lang === 'bn' ? 'text-[11px] tracking-normal' : 'micro-mono-label'}`}>
                  {lang === 'bn' ? 'সার্ফেস অ্যাটমোস্ফিয়ার' : 'Surface Atmosphere'}
                </span>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                  {THEME_PALETTES.map((palette) => {
                    const isSelected = currentThemePalette === palette.id;
                    return (
                      <button
                        key={palette.id}
                        type="button"
                        onClick={() => {
                          triggerHaptic('single');
                          setCurrentThemePalette(palette.id);
                          applyThemePalette(palette.id, surfaceIntensity);
                        }}
                        className={`px-3 py-2.5 rounded-2xl flex items-center justify-between gap-2 text-left transition-all cursor-pointer touch-press ${
                          isSelected
                            ? 'border border-slate-900/[0.12] dark:border-white/[0.14] bg-slate-950/[0.075] dark:bg-white/[0.11] shadow-xs'
                            : 'border border-slate-900/[0.08] dark:border-white/[0.08] hover:bg-white/70 dark:hover:bg-white/[0.07] bg-white/40 dark:bg-white/[0.03]'
                        }`}
                      >
                        <div className="min-w-0">
                          <span className="text-xs font-medium truncate block text-slate-900 dark:text-white">
                            {lang === 'bn' ? palette.nameBn : palette.name}
                          </span>
                          <div className="flex items-center -space-x-1 mt-1.5">
                            {palette.previewSwatches.map((hex, idx) => (
                              <span
                                key={idx}
                                className="w-3.5 h-3.5 rounded-full border border-white/60 dark:border-black/40"
                                style={{ backgroundColor: hex }}
                              />
                            ))}
                          </div>
                        </div>
                        {isSelected && <SolarIcon icon={CheckCircleIcon} className="w-3.5 h-3.5 text-slate-950 dark:text-white shrink-0" />}
                      </button>
                    );
                  })}
                </div>

                {/* Shade Slider (0-100) */}
                <div className="pt-1 space-y-1.5">
                  <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
                    <span className={`font-medium ${lang === 'bn' ? 'text-[11px] tracking-normal' : 'micro-mono-label'}`}>
                      {lang === 'bn' ? 'শেড' : 'Shade'}
                    </span>
                    <span className="font-mono text-[11px] tabular-nums">{formatNumber(surfaceIntensity, lang)}%</span>
                  </div>
                  <ScrollSafeSlider
                    min={0}
                    max={100}
                    step={1}
                    value={surfaceIntensity}
                    ariaLabel={lang === 'bn' ? 'শেড' : 'Shade'}
                    onChange={(val) => {
                      triggerHaptic('tick');
                      setSurfaceIntensity(val);
                      if (typeof document !== 'undefined') {
                        document.documentElement.classList.add('shade-dragging');
                        const w = window as any;
                        if (w.__clydeShadeRaf) cancelAnimationFrame(w.__clydeShadeRaf);
                        w.__clydeShadeRaf = requestAnimationFrame(() => {
                          applyThemePalette(currentThemePalette, val);
                        });
                        if (w.__clydeShadeSettleTimer) clearTimeout(w.__clydeShadeSettleTimer);
                        w.__clydeShadeSettleTimer = setTimeout(() => {
                          document.documentElement.classList.remove('shade-dragging');
                        }, 140);
                      } else {
                        applyThemePalette(currentThemePalette, val);
                      }
                    }}
                  />
                </div>
              </div>
            </div>

            {/* 5. Icon Style & Fill */}
            <div className="p-4 sm:p-5 space-y-3.5">
              <div className="space-y-0.5">
                <h2 className="font-display text-sm font-medium text-slate-950 dark:text-white flex items-center gap-2">
                  <SolarIcon icon={StarsMinimalisticIcon} allowAccentPrimary className="w-4 h-4" />
                  <span>{lang === 'bn' ? 'আইকন স্টাইল ও ফিল' : 'Icon Style & Fill'}</span>
                </h2>
                <p className="text-xs font-light text-slate-500 dark:text-slate-400">
                  {lang === 'bn'
                    ? 'সারা অ্যাপজুড়ে আইকনের ফিল স্টাইল, রঙের জোড়া ও ডুওটোন স্বচ্ছতা নির্ধারণ করুন'
                    : 'Customize global icon stroke weight, dual-tone color combo, and fill opacity'}
                </p>
              </div>

              {/* Icon Style Grid */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                {ICON_STYLE_OPTIONS.map((st) => {
                  const isSelected = iconStyle === st.id;
                  return (
                    <button
                      key={st.id}
                      type="button"
                      onClick={() => {
                        triggerHaptic('single');
                        setIconStyle(st.id);
                        applyIconTheme({ style: st.id });
                      }}
                      className={`p-3 rounded-2xl flex items-center gap-2.5 text-left transition-all cursor-pointer touch-press ${
                        isSelected
                          ? 'border border-slate-900/[0.12] dark:border-white/[0.14] bg-slate-950/[0.075] dark:bg-white/[0.11] shadow-xs'
                          : 'border border-slate-900/[0.08] dark:border-white/[0.08] hover:bg-white/70 dark:hover:bg-white/[0.07] bg-white/40 dark:bg-white/[0.03]'
                      }`}
                    >
                      <div className="w-8 h-8 rounded-xl bg-slate-900/[0.05] dark:bg-white/[0.07] flex items-center justify-center shrink-0 text-slate-900 dark:text-white">
                        <SolarIcon icon={WalletMoneyIcon} weight={st.weight} allowAccentPrimary className="w-4 h-4" />
                      </div>
                      <div className="min-w-0">
                        <span className="text-xs font-medium block truncate text-slate-900 dark:text-white">
                          {lang === 'bn' ? st.nameBn : st.name}
                        </span>
                        <span className="text-[10px] font-light text-slate-500 dark:text-slate-400 block truncate">
                          {lang === 'bn' ? st.descBn : st.desc}
                        </span>
                      </div>
                    </button>
                  );
                })}
              </div>

              {/* Icon Color Combos (hidden while using theme presets; retained in codebase) */}
              {false && (
                <div className="space-y-2 pt-1">
                  <span className={`block text-slate-500 dark:text-slate-400 font-medium ${lang === 'bn' ? 'text-[11px] tracking-normal' : 'micro-mono-label'}`}>
                    {lang === 'bn' ? 'কালার পেয়ারিং' : 'Icon Color Combos'}
                  </span>
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                    {ICON_COLOR_COMBOS.map((cb) => {
                      const isSelected = iconCombo === cb.id;
                      const dotSecondary =
                        cb.id === 'custom'
                          ? iconCustomSecondary
                          : cb.secondaryHex;
                      const dotPrimary =
                        cb.id === 'custom'
                          ? iconCustomPrimary
                          : activeTheme === 'dark'
                          ? cb.primaryDark
                          : cb.primaryLight;
                      return (
                        <button
                          key={cb.id}
                          type="button"
                          onClick={() => {
                            triggerHaptic('single');
                            setIconCombo(cb.id);
                            applyIconTheme({ combo: cb.id });
                          }}
                          className={`px-3 py-2.5 rounded-2xl text-left transition-all cursor-pointer touch-press ${
                            isSelected
                              ? 'border border-slate-900/[0.12] dark:border-white/[0.14] bg-slate-950/[0.075] dark:bg-white/[0.11] shadow-xs'
                              : 'border border-slate-900/[0.08] dark:border-white/[0.08] hover:bg-white/70 dark:hover:bg-white/[0.07] bg-white/40 dark:bg-white/[0.03]'
                          }`}
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-xs font-medium block truncate text-slate-900 dark:text-white">
                              {lang === 'bn' ? cb.nameBn : cb.name}
                            </span>
                            <span className="flex items-center -space-x-1 shrink-0">
                              <span
                                className="w-3 h-3 rounded-full border border-white/60 dark:border-black/40"
                                style={{ backgroundColor: dotPrimary }}
                              />
                              <span
                                className="w-3 h-3 rounded-full border border-white/60 dark:border-black/40"
                                style={{ backgroundColor: dotSecondary }}
                              />
                            </span>
                          </div>
                          <span className="text-[10px] font-light text-slate-500 dark:text-slate-400 block truncate mt-0.5">
                            {lang === 'bn' ? cb.descBn : cb.desc}
                          </span>
                        </button>
                      );
                    })}
                  </div>

                  {iconCombo === 'custom' && (
                    <div className="grid grid-cols-2 gap-2.5 pt-1">
                      <NativeColorPicker
                        value={iconCustomPrimary}
                        onChange={(hex) => {
                          setIconCustomPrimary(hex);
                          applyIconTheme({ combo: 'custom', customPrimary: hex });
                        }}
                        lang={lang}
                        label={lang === 'bn' ? 'প্রাইমারি টোন' : 'Primary Ink'}
                        subtitle={lang === 'bn' ? 'আইকন স্ট্রোক ও প্রধান রেখার রঙ' : 'Primary icon stroke color'}
                      />

                      <NativeColorPicker
                        value={iconCustomSecondary}
                        onChange={(hex) => {
                          setIconCustomSecondary(hex);
                          applyIconTheme({ combo: 'custom', customSecondary: hex });
                        }}
                        lang={lang}
                        label={lang === 'bn' ? 'সেকেন্ডারি ফিল' : 'Secondary Fill'}
                        subtitle={lang === 'bn' ? 'ডুওটোন ভেতরের ফিলের রঙ' : 'Duotone interior fill color'}
                      />
                    </div>
                  )}
                </div>
              )}

              {/* Duotone Fill Opacity Slider (0-100, step 1 — unified with Theme modal) */}
              {isDuotoneActive && (
                <div className="pt-1 space-y-1.5">
                  <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
                    <span className={`font-medium ${lang === 'bn' ? 'text-[11px] tracking-normal' : 'micro-mono-label'}`}>
                      {lang === 'bn' ? 'ডুওটোন ফিল স্বচ্ছতা' : 'Duotone Fill Opacity'}
                    </span>
                    <span className="font-mono text-[11px] tabular-nums">{formatNumber(iconFillOpacity, lang)}%</span>
                  </div>
                  <ScrollSafeSlider
                    min={0}
                    max={100}
                    step={1}
                    value={iconFillOpacity}
                    ariaLabel={lang === 'bn' ? 'ডুওটোন ফিল স্বচ্ছতা' : 'Duotone Fill Opacity'}
                    onChange={(val) => {
                      triggerHaptic('tick');
                      setIconFillOpacity(val);
                      applyIconTheme({ fillOpacity: val });
                    }}
                  />
                </div>
              )}
            </div>

            {/* 6. Grain Texture */}
            <div className="p-4 sm:p-5 space-y-3.5">
              <div className="flex items-center justify-between gap-4">
                <div className="space-y-0.5">
                  <h2 className="font-display text-sm font-medium text-slate-950 dark:text-white flex items-center gap-2">
                    <SolarIcon icon={LayersMinimalisticIcon} allowAccentPrimary className="w-4 h-4" />
                    <span>{lang === 'bn' ? 'গ্রেন টেক্সচার' : 'Grain Texture'}</span>
                  </h2>
                  <p className="text-xs font-light text-slate-500 dark:text-slate-400">
                    {lang === 'bn'
                      ? 'ক্যানভাসে সূক্ষ্ম ফিল্ম-গ্রেন ফিনিশ চালু বা বন্ধ করুন'
                      : 'Subtle film-grain surface finish and depth intensity'}
                  </p>
                </div>
                <NeumorphicToggle
                  checked={bgTexture !== 'none'}
                  ariaLabel={lang === 'bn' ? 'গ্রেন টেক্সচার টগল' : 'Toggle Grain Texture'}
                  onClick={() => {
                    triggerHaptic('single');
                    const nextTex: BackgroundTextureId = bgTexture === 'none' ? 'grain' : 'none';
                    setBgTexture(nextTex);
                    applyBackgroundTexture(nextTex, bgTextureIntensity);
                  }}
                />
              </div>

              {bgTexture !== 'none' && (
                <div className="pt-1 space-y-1.5">
                  <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
                    <span className={`font-medium ${lang === 'bn' ? 'text-[11px] tracking-normal' : 'micro-mono-label'}`}>
                      {lang === 'bn' ? 'তীব্রতা' : 'Intensity'}
                    </span>
                    <span className="font-mono text-[11px] tabular-nums">{formatNumber(bgTextureIntensity, lang)}%</span>
                  </div>
                  <ScrollSafeSlider
                    min={0}
                    max={100}
                    step={1}
                    value={bgTextureIntensity}
                    ariaLabel={lang === 'bn' ? 'তীব্রতা' : 'Intensity'}
                    onChange={(val) => {
                      triggerHaptic('tick');
                      setBgTextureIntensity(val);
                      applyBackgroundTexture(bgTexture, val);
                    }}
                  />
                </div>
              )}
            </div>

            {/* Popup Surface Mode (Transparent / Opaque) */}
            <div className="p-4 sm:p-5 flex items-center justify-between gap-4">
              <div className="space-y-0.5 min-w-0">
                <h2 className="font-display text-sm font-medium text-slate-950 dark:text-white flex items-center gap-2">
                  <SolarIcon icon={RadialBlurIcon} allowAccentPrimary className="w-4 h-4 shrink-0" />
                  <span>{lang === 'bn' ? 'পপআপ ব্যাকগ্রাউন্ড' : 'Popup Surface'}</span>
                </h2>
                <p className="text-xs font-light text-slate-500 dark:text-slate-400">
                  {lang === 'bn'
                    ? 'স্বচ্ছ (ব্লারসহ) অথবা অপেক্ষাকৃত গাঢ় পপআপ ব্যাকগ্রাউন্ড বেছে নিন'
                    : 'Choose translucent blur or a calmer opaque backdrop for popups'}
                </p>
              </div>
              <SlidableSegmentedControl
                value={popupSurface}
                onChange={(mode) => {
                  setPopupSurface(mode);
                  applyPopupSurface(mode);
                }}
                inline
                variant="neutral"
                className="bg-slate-900/[0.04] dark:bg-white/[0.04] border-slate-900/[0.06] dark:border-white/[0.07] shrink-0"
                buttonClassName="py-1.5 px-3 text-xs"
                inactiveTextClassName="text-slate-700 dark:text-slate-300 hover:text-slate-950 dark:hover:text-white"
                options={[
                  { value: 'transparent', label: lang === 'bn' ? 'স্বচ্ছ' : 'Transparent' },
                  { value: 'opaque', label: lang === 'bn' ? 'ওপেক' : 'Opaque' },
                ]}
              />
            </div>

            {/* CLYDE Corner Watermark Toggle */}
            <div className="p-5 flex items-center justify-between gap-4">
              <div>
                <h2 className="font-display text-sm font-medium text-slate-950 dark:text-white flex items-center gap-2">
                  <SolarIcon icon={CrownStarIcon} size={16} allowAccentPrimary className="shrink-0 opacity-85" />
                  <span>{lang === 'bn' ? 'ক্লাইড জলছাপ' : 'CLYDE Watermark'}</span>
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  {lang === 'bn'
                    ? 'লগইন ও মূল ক্যানভাসের কোণায় সূক্ষ্ম ক্লাইড চিহ্ন দেখান'
                    : 'Show subtle CLYDE corner mark on canvas & login screen'}
                </p>
              </div>
              <NeumorphicToggle
                checked={watermarkOn}
                onClick={() => {
                  triggerHaptic('single');
                  const next = !watermarkOn;
                  setWatermarkOn(next);
                  setWatermarkEnabled(next);
                }}
              />
            </div>

          </div>
        </div>
      </div>

      {deferredReady ? (
        <div className="space-y-8">
      {/* SECTION 1.5: TIME & DATE */}
      <div className="space-y-2.5 settings-cv-block">
        <div className={sectionEyebrow}>
          {lang === 'bn' ? 'সময় ও তারিখ' : 'Time & Date'}
        </div>

        <div className="surface-settings-card geo-card-pattern geo-pattern-orbits border rounded-[28px] overflow-hidden">
          <div className="p-4 sm:p-5 space-y-3.5">
            <div className="flex items-center justify-between gap-3">
              <div className="min-w-0">
                <h2 className="font-display text-sm font-medium text-slate-950 dark:text-white flex items-center gap-2">
                  <SolarIcon icon={ClockCircleIcon} allowAccentPrimary className="w-4 h-4 shrink-0" />
                  <span>{lang === 'bn' ? 'সময় ও তারিখ বিন্যাস' : 'Time & Date Format'}</span>
                </h2>
                <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5 leading-relaxed">
                  {lang === 'bn'
                    ? 'আপনার পুরো ওয়ার্কস্পেসের জন্য পছন্দের ঘড়ি ও তারিখের ধরন নির্ধারণ করুন।'
                    : 'Set your preferred clock and calendar format across your workspace.'}
                </p>
              </div>

              <SlidableSegmentedControl<'12h' | '24h'>
                value={timeFormat}
                onChange={(nextFmt) => setSavedTimeFormat(nextFmt)}
                inline
                variant="neutral"
                className="bg-slate-900/[0.04] dark:bg-white/[0.04] border-slate-900/[0.06] dark:border-white/[0.07] shrink-0"
                buttonClassName="px-3 py-1.5 text-xs"
                options={[
                  { value: '12h', label: lang === 'bn' ? '১২ ঘণ্টা' : '12h' },
                  { value: '24h', label: lang === 'bn' ? '২৪ ঘণ্টা' : '24h' },
                ]}
              />
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
              {DATE_FORMAT_OPTIONS.map((opt) => {
                const isSelected = dateFormat === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => {
                      triggerHaptic('single');
                      setSavedDateFormat(opt.id);
                    }}
                    className={`py-2 px-2.5 rounded-2xl text-center transition-all cursor-pointer touch-press ${
                      isSelected
                        ? 'bg-slate-950/[0.075] dark:bg-white/[0.12] text-slate-950 dark:text-white border border-slate-900/[0.12] dark:border-white/[0.14] shadow-xs'
                        : 'bg-white/45 dark:bg-white/[0.04] hover:bg-white/75 dark:hover:bg-white/[0.08] text-slate-900 dark:text-white border border-slate-900/[0.08] dark:border-white/[0.08]'
                    }`}
                  >
                    <span className="text-[11px] font-medium block truncate">
                      {lang === 'bn' ? opt.labelBn : opt.label}
                    </span>
                    <span className="font-mono text-[10px] opacity-65 block mt-0.5 tabular-nums">
                      {opt.sample}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </div>

      {/* SECTION 2: INTERACTION, KEYPAD & SECURITY */}
      <div className="space-y-2.5 settings-cv-block">
        <div className={sectionEyebrow}>
          {lang === 'bn' ? 'ইন্টার‍্যাকশন ও নিরাপত্তা' : 'Interaction & Security'}
        </div>

        <div>
          <div className="surface-settings-card geo-card-pattern geo-pattern-orbits border rounded-[28px] divide-y divide-slate-900/[0.06] dark:divide-white/[0.06] overflow-hidden">
            {/* Enable Monospace Font Toggle (off by default, hidden in Bangla mode) */}
            {lang !== 'bn' && (
              <div className="p-5 flex items-center justify-between gap-4">
                <div>
                  <h2 className="font-display text-sm font-medium text-slate-950 dark:text-white flex items-center gap-2">
                    <SolarIcon icon={SortAlphabeticallyIcon} allowAccentPrimary className="w-4 h-4" />
                    <span>Monospace Font</span>
                  </h2>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                    Use monospace styling for figures and technical labels
                  </p>
                </div>
                <NeumorphicToggle
                  checked={!monoFontDisabled}
                  onClick={() => {
                    const nextDisabled = !monoFontDisabled;
                    setMonoFontDisabled(nextDisabled);
                    applyMonoFontDisabled(nextDisabled);
                  }}
                />
              </div>
            )}

            {/* Dashboard Upcoming Reminders Toggle */}
            <div className="p-5 flex items-center justify-between gap-4">
              <div>
                <h2 className="font-display text-sm font-medium text-slate-950 dark:text-white flex items-center gap-2">
                  <SolarIcon icon={BellIcon} allowAccentPrimary className="w-4 h-4" />
                  <span>{lang === 'bn' ? 'ড্যাশবোর্ডে আসন্ন রিমাইন্ডার' : 'Dashboard Upcoming Reminders'}</span>
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  {lang === 'bn'
                    ? 'হোম স্ক্রিনের গ্রিটিং অংশে আসন্ন রিমাইন্ডার দেখান'
                    : 'Show upcoming reminders inside the dashboard greet section'}
                </p>
              </div>
              <NeumorphicToggle
                checked={showDashboardReminders}
                onClick={() => {
                  triggerHaptic('single');
                  onToggleDashboardReminders?.(!showDashboardReminders);
                }}
              />
            </div>

            {/* Dashboard Tag Intelligence Chart Toggle */}
            <div className="flex items-center justify-between p-5 gap-4">
              <div>
                <h2 className="font-display text-sm font-medium text-slate-950 dark:text-white flex items-center gap-2">
                  <SolarIcon icon={PieChart2Icon} allowAccentPrimary className="w-4 h-4" />
                  <span>{lang === 'bn' ? 'ড্যাশবোর্ডে ট্যাগ বিশ্লেষণ চার্ট' : 'Dashboard Tag Intelligence'}</span>
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  {lang === 'bn'
                    ? 'হোম স্ক্রিনে ট্যাগভিত্তিক হিসাব প্রবাহ ও পাই চার্ট দেখান'
                    : 'Show tag distribution donut and breakdown on the dashboard'}
                </p>
              </div>
              <NeumorphicToggle
                checked={showTagChart}
                onClick={() => {
                  triggerHaptic('single');
                  onToggleTagChart?.(!showTagChart);
                }}
              />
            </div>

            {/* Manage Tags */}
            <button
              type="button"
              onClick={() => {
                triggerHaptic('single');
                setShowManageTagsModal(true);
              }}
              className="w-full flex items-center justify-between p-5 gap-4 text-left hover:bg-slate-900/[0.02] dark:hover:bg-white/[0.02] transition-colors cursor-pointer touch-press"
            >
              <div className="min-w-0">
                <h2 className="font-display text-sm font-medium text-slate-950 dark:text-white flex items-center gap-2">
                  <SolarIcon icon={TagIcon} allowAccentPrimary className="w-4 h-4" />
                  <span>{lang === 'bn' ? 'ট্যাগ ব্যবস্থাপনা' : 'Manage Tags'}</span>
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 leading-relaxed">
                  {lang === 'bn'
                    ? 'লেনদেনের ক্যাটাগরি, আইকন ও নাম সাজান'
                    : 'Customize categories, icons, and labels for entries'}
                </p>
              </div>
              <div className="flex items-center gap-1.5 shrink-0 text-xs font-medium text-slate-600 dark:text-slate-300">
                <span>{lang === 'bn' ? 'সাজান' : 'Customize'}</span>
                <SolarIcon icon={AltArrowRightIcon} className="w-4 h-4" />
              </div>
            </button>

            {/* Haptic Feedback */}
            <div className="p-5 space-y-3.5">
              <div className="flex items-center justify-between gap-4">
                <div>
                  <h2 className="font-display text-sm font-medium text-slate-950 dark:text-white flex items-center gap-2">
                    <SolarIcon icon={SmartphoneVibrationIcon} allowAccentPrimary className="w-4 h-4" />
                    <span>{lang === 'bn' ? 'ভাইব্রেশন' : 'Haptic Feedback'}</span>
                  </h2>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                    {lang === 'bn' ? 'বাটনে চাপ দিলে হালকা ভাইব্রেশন হবে' : 'Vibrate on button press'}
                  </p>
                </div>
                <NeumorphicToggle
                  checked={hapticsOn}
                  onClick={toggleHaptics}
                />
              </div>

              {hapticsOn && !isIOSDevice() && (
                <div className="pt-3 border-t border-slate-900/[0.06] dark:border-white/[0.06] space-y-2">
                  <div className="flex justify-between items-center text-xs font-medium text-slate-900 dark:text-white">
                    <span>{t.hapticIntensity}</span>
                    <span className="text-slate-500 dark:text-slate-400 font-mono text-[11px]">
                      {hapticIntensity === 1 ? t.intensitySoft
                       : hapticIntensity === 2 ? t.intensityMedium
                       : hapticIntensity === 3 ? t.intensityFirm
                       : hapticIntensity === 4 ? t.intensityStrong
                       : t.intensityMax}
                    </span>
                  </div>
                  <ScrollSafeSlider
                    min={1}
                    max={5}
                    step={1}
                    value={hapticIntensity}
                    ariaLabel={t.hapticIntensity}
                    onChange={(val) => changeHapticIntensity(val)}
                  />
                  <div className="flex justify-between text-[10px] font-mono font-medium text-slate-400 dark:text-slate-500 px-1">
                    <span>1</span>
                    <span>2</span>
                    <span>3</span>
                    <span>4</span>
                    <span>5</span>
                  </div>
                </div>
              )}
              {hapticsOn && isIOSDevice() && (
                <div className="pt-2.5 border-t border-slate-900/[0.06] dark:border-white/[0.06] text-[11px] text-slate-500 dark:text-slate-400 font-normal">
                  {lang === 'bn'
                    ? 'আইওএস ডিভাইসে বাটনে চাপ দিলে সিস্টেমের ট্যাপটিক ইঞ্জিন ক্লিক ফিডব্যাক কাজ করবে।'
                    : 'Uses native iOS Taptic Engine click feedback on button taps.'}
                </div>
              )}
            </div>

            {/* Swipe Gestures */}
            <div className="p-5 flex items-center justify-between gap-4">
              <div>
                <h2 className="font-display text-sm font-medium text-slate-950 dark:text-white flex items-center gap-2">
                  <SolarIcon icon={SliderVerticalMinimalisticIcon} allowAccentPrimary className="w-4 h-4" />
                  <span>{lang === 'bn' ? 'স্লাইড জেসচার' : 'Swipe Gestures'}</span>
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  {lang === 'bn' ? 'টেনে রিমাইন্ডার পাঠানো বা ডিলিট করা' : 'Swipe to remind or delete customers'}
                </p>
              </div>
              <NeumorphicToggle
                checked={swipeGesturesEnabled}
                onClick={() => onSwipeGesturesToggle(!swipeGesturesEnabled)}
              />
            </div>

            {/* Disable All Transitions */}
            <div className="p-5 flex items-center justify-between gap-4">
              <div className="space-y-0.5">
                <h2 className="font-display text-sm font-medium text-slate-950 dark:text-white flex items-center gap-2">
                  <SolarIcon icon={SnailIcon} allowAccentPrimary className="w-4 h-4" />
                  <span>{lang === 'bn' ? 'সব ট্রানজিশন বন্ধ করুন' : 'Turn Off All Transitions'}</span>
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
                  {lang === 'bn'
                    ? 'সাধারণ বা ধীরগতির ডিভাইসে দ্রুত ব্যবহারের জন্য ওয়েবসাইটের সব অ্যানিমেশন ও ট্রানজিশন বন্ধ রাখুন'
                    : 'Disable all animations and visual transitions for faster performance on lower-end devices'}
                </p>
              </div>
              <NeumorphicToggle
                checked={transitionsOff}
                onClick={() => {
                  triggerHaptic('single');
                  const next = !transitionsOff;
                  setTransitionsOff(next);
                  setTransitionsDisabled(next);
                }}
              />
            </div>

            {/* Custom Keypad Toggle */}
            <div className="p-5 flex items-center justify-between gap-4">
              <div className="space-y-0.5">
                <h2 className="font-display text-sm font-medium text-slate-950 dark:text-white flex items-center gap-2">
                  <SolarIcon icon={KeyboardIcon} allowAccentPrimary className="w-4 h-4" />
                  <span>{lang === 'bn' ? 'কাস্টম কিবোর্ড' : 'Custom Keypad'}</span>
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
                  {lang === 'bn'
                    ? 'সংখ্যার ঘরে দ্রুত টাইপ করার জন্য কাস্টম কিবোর্ড ব্যবহার করুন'
                    : 'Use custom numeric keypad for number input fields on mobile'}
                </p>
              </div>
              <NeumorphicToggle
                checked={customKeypadOn}
                onClick={() => {
                  triggerHaptic('single');
                  const nextVal = !customKeypadOn;
                  setCustomKeypadOn(nextVal);
                  setCustomKeypadEnabledState(nextVal);
                  if (!nextVal) {
                    updateSoundSettings({ channels: { keypad: false } });
                  }
                }}
              />
            </div>

            {/* Sound Effects & Acoustics (Click, Touch, Toggle Slide, Swipe, Keypad) */}
            <SoundEffectsSettingsCard lang={lang} customKeypadOn={customKeypadOn} />

            {/* Phonetic Bangla Search */}
            <div className="p-5 flex items-center justify-between gap-4">
              <div className="space-y-0.5">
                <h2 className="font-display text-sm font-medium text-slate-950 dark:text-white flex items-center gap-2">
                  <SolarIcon icon={MagnifierIcon} allowAccentPrimary className="w-4 h-4" />
                  <span>{lang === 'bn' ? 'ফোনেটিক বাংলা সার্চ' : 'Phonetic Bangla Search'}</span>
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
                  {lang === 'bn'
                    ? 'ইংরেজি অক্ষরে বাংলা নামের উচ্চারণ লিখে খুঁজুন (যেমন "rahim" লিখলে "রহিম" পাওয়া যাবে)। নিখুঁত ইংরেজি সার্চের জন্য বন্ধ রাখুন।'
                    : 'Find Bengali names when typing in English letters (e.g. typing "rahim" finds "রহিম"). Turn off for exact English matching.'}
                </p>
              </div>
              <NeumorphicToggle
                checked={searchBanglaInEnglish}
                onClick={toggleSearchBanglaInEnglish}
              />
            </div>

            {/* Biometric Lock */}
            <div className="p-5 space-y-3.5">
              <div className="flex items-center justify-between gap-4">
                <div className="space-y-0.5">
                  <h2 className="font-display text-sm font-medium text-slate-950 dark:text-white flex items-center gap-2">
                    <SolarIcon icon={FingerprintIcon} allowAccentPrimary className="w-4 h-4" />
                    <span>{lang === 'bn' ? 'বায়োমেট্রিক অথেনটিকেশন লক' : 'Biometric Authentication'}</span>
                  </h2>
                  <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
                    {lang === 'bn'
                      ? 'চালু থাকলে ওয়েবসাইটে প্রবেশের সময় আলাদা বায়োমেট্রিক লগইন স্ক্রিনে ফিঙ্গারপ্রিন্ট বা ফেস আইডি দিয়ে আনলক করতে হবে।'
                      : 'Require Fingerprint or Face ID verification on a dedicated biometric login screen before accessing the ledger.'}
                  </p>
                </div>

                <NeumorphicToggle
                  checked={biometricOn}
                  tone="emerald"
                  disabled={biometricBusy}
                  onClick={handleToggleBiometric}
                />
              </div>

              {biometricOn && (
                <div className="pt-3 border-t border-slate-900/[0.06] dark:border-white/[0.06] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="flex items-center gap-2 text-xs font-medium text-emerald-600 dark:text-emerald-400">
                    <SolarIcon icon={CheckCircleIcon} className="w-4 h-4 shrink-0" />
                    <span>
                      {lang === 'bn'
                        ? 'বায়োমেট্রিক লক সক্রিয় রয়েছে'
                        : 'Biometric lock is active for your account'}
                    </span>
                  </div>

                  {onLockBiometricSession && (
                    <button
                      type="button"
                      onClick={() => {
                        triggerHaptic('single');
                        onLockBiometricSession();
                      }}
                      className="px-4 py-2 bg-white/60 hover:bg-white/90 dark:bg-white/[0.07] dark:hover:bg-white/[0.12] text-slate-900 dark:text-white border border-slate-900/[0.08] dark:border-white/[0.1] rounded-full text-xs font-medium flex items-center justify-center gap-1.5 cursor-pointer transition-colors touch-press"
                    >
                      <SolarIcon icon={LockKeyholeMinimalisticIcon} className="w-3.5 h-3.5" />
                      <span>{lang === 'bn' ? 'এখনই লক স্ক্রিন দেখুন' : 'Lock Screen Now'}</span>
                    </button>
                  )}
                </div>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* SECTION 3: LEDGER MAINTENANCE & BACKUP */}
      <div className="space-y-2.5 settings-cv-block">
        <div className={sectionEyebrow}>
          {lang === 'bn' ? 'আর্কাইভ ও ব্যাকআপ' : 'Maintenance & Backup'}
        </div>

        <div>
          <div className="surface-settings-card geo-card-pattern geo-pattern-facets border rounded-[28px] divide-y divide-slate-900/[0.06] dark:divide-white/[0.06] overflow-hidden">
            {/* Auto-Merge & Archive */}
            <div className="p-5 space-y-4">
              <div className="flex items-center justify-between gap-4">
                <div className="space-y-0.5">
                  <h2 className="font-display text-sm font-medium text-slate-950 dark:text-white flex items-center gap-2">
                    <SolarIcon icon={ArchiveMinimalisticIcon} allowAccentPrimary className="w-4 h-4" />
                    <span>
                      {lang === 'bn'
                        ? 'অটো-মার্জ ও স্টেটমেন্ট আর্কাইভ'
                        : 'Auto-Merge Ledger Statements'}
                    </span>
                  </h2>
                  <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
                    {lang === 'bn'
                      ? 'গ্রাহকের খতিয়ানে শুধুমাত্র নির্ধারিত সংখ্যক সাম্প্রতিক লেনদেন (যেমন: ১৫টি) রেখে পুরনো লেনদেনগুলো স্বয়ংক্রিয়ভাবে আর্কাইভে সংরক্ষণ করুন।'
                      : 'Keep only a set number of recent entries (e.g. 15) in each customer ledger statement and automatically archive older entries.'}
                  </p>
                </div>

                <NeumorphicToggle
                  checked={Boolean(settings?.autoMergeStatements)}
                  tone="emerald"
                  disabled={archivingBusy}
                  onClick={async () => {
                    triggerHaptic('single');
                    if (settings?.autoMergeStatements) {
                      if (resolvedUpdateAutoMerge) {
                        setArchivingBusy(true);
                        await resolvedUpdateAutoMerge(false, snapToMultipleOfFive(keepCountInput, 15));
                        setArchivingBusy(false);
                      }
                    } else {
                      setShowAutoMergeWarning(true);
                    }
                  }}
                />
              </div>

              {settings?.autoMergeStatements && (
                <div className="pt-3.5 border-t border-slate-900/[0.06] dark:border-white/[0.06] flex flex-col sm:flex-row sm:items-center justify-between gap-3 animate-reveal">
                  <div>
                    <span className="text-xs font-medium text-slate-900 dark:text-white block">
                      {lang === 'bn'
                        ? 'প্রতি গ্রাহকের স্টেটমেন্টে সর্বোচ্চ এন্ট্রি সংখ্যা'
                        : 'Statement Entry Limit per Profile'}
                    </span>
                    <span className="text-[11px] text-slate-500 dark:text-slate-400">
                      {lang === 'bn'
                        ? 'এর চেয়ে পুরনো এন্ট্রিগুলো আর্কাইভে চলে যাবে (ব্যালেন্স অপরিবর্তিত থাকবে)'
                        : 'Older entries beyond this limit are moved to the profile archive'}
                    </span>
                  </div>

                  <div className="flex items-center gap-3 self-start sm:self-auto">
                    <div className="inline-flex items-center gap-1.5 select-none">
                      <button
                        type="button"
                        disabled={archivingBusy}
                        onClick={() => {
                          triggerHaptic('tick');
                          const cur = snapToMultipleOfFive(keepCountInput, 15);
                          setKeepCountInput(String(Math.max(5, cur - 5)));
                        }}
                        className="w-8 h-8 rounded-full bg-white/60 hover:bg-white/90 dark:bg-white/[0.07] dark:hover:bg-white/[0.14] border border-slate-900/[0.08] dark:border-white/[0.08] flex items-center justify-center text-slate-700 dark:text-slate-200 active:scale-90 transition-all cursor-pointer disabled:opacity-40"
                        aria-label="Decrease count"
                      >
                        <SolarIcon icon={MinusIcon} className="w-3.5 h-3.5" />
                      </button>
                      <span className="min-w-[2.25rem] text-center font-mono font-medium text-sm text-slate-950 dark:text-white tabular-nums">
                        {formatNumber(snapToMultipleOfFive(keepCountInput, 15), lang)}
                      </span>
                      <button
                        type="button"
                        disabled={archivingBusy}
                        onClick={() => {
                          triggerHaptic('tick');
                          const cur = snapToMultipleOfFive(keepCountInput, 15);
                          setKeepCountInput(String(Math.min(500, cur + 5)));
                        }}
                        className="w-8 h-8 rounded-full bg-white/60 hover:bg-white/90 dark:bg-white/[0.07] dark:hover:bg-white/[0.14] border border-slate-900/[0.08] dark:border-white/[0.08] flex items-center justify-center text-slate-700 dark:text-slate-200 active:scale-90 transition-all cursor-pointer disabled:opacity-40"
                        aria-label="Increase count"
                      >
                        <SolarIcon icon={AddCircleIcon} className="w-3.5 h-3.5" />
                      </button>
                    </div>

                    <button
                      type="button"
                      disabled={archivingBusy}
                      onClick={async () => {
                        if (!resolvedUpdateAutoMerge) return;
                        const parsed = snapToMultipleOfFive(keepCountInput, 15);
                        setKeepCountInput(String(parsed));
                        setShowAutoMergeWarning(true);
                        setArchivingBusy(true);
                        setArchiveProgress({
                          percent: 5,
                          current: 0,
                          total: customers.length,
                          archivedSoFar: 0,
                          message: lang === 'bn' ? 'প্রোফাইল স্ক্যান করা হচ্ছে...' : 'Scanning customer profiles...'
                        });
                        triggerHaptic('single');
                        try {
                          const count = await resolvedUpdateAutoMerge(true, parsed, (p) => setArchiveProgress(p));
                          setShowAutoMergeWarning(false);
                          toast.success(
                            lang === 'bn'
                              ? `সীমা ${formatNumber(parsed, 'bn')}-এ আপডেট হয়েছে (${formatNumber(count, 'bn')}টি আর্কাইভ হয়েছে)`
                              : `Statement limit set to ${parsed} (${count} older entries archived)`
                          );
                        } finally {
                          setArchivingBusy(false);
                          setArchiveProgress(null);
                        }
                      }}
                      className="px-4 py-2 sig-btn-surface border font-medium text-xs rounded-full cursor-pointer transition-colors shadow-xs"
                    >
                      {archivingBusy ? (lang === 'bn' ? 'আপডেট হচ্ছে...' : 'Applying...') : (lang === 'bn' ? 'প্রয়োগ করুন' : 'Apply')}
                    </button>
                  </div>
                </div>
              )}

              <div className="pt-3.5 border-t border-slate-900/[0.06] dark:border-white/[0.06] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <div className="text-xs font-medium text-slate-900 dark:text-white flex items-center gap-2">
                    <span>{lang === 'bn' ? 'আর্কাইভকৃত পুরনো রেকর্ড' : 'Archived Old Records'}</span>
                    <span className="font-mono text-xs text-slate-500 dark:text-slate-400">
                      · {formatNumber(archivedStatements.length, lang)}
                    </span>
                  </div>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                    {lang === 'bn'
                      ? 'আর্কাইভকৃত লেনদেনগুলো ওয়েবসাইটের লাইভ খাতার সাথে যুক্ত থাকে না বা এডিট করা যায় না, তবে ডাউনলোড করে রাখা যাবে।'
                      : 'Archived records are disconnected from the live ledger and read-only, but can be downloaded anytime.'}
                  </p>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    disabled={exportingArchive || archivedStatements.length === 0}
                    onClick={() => handleDownloadArchivedRecords('csv')}
                    className="px-3.5 py-2 bg-white/55 hover:bg-white/85 dark:bg-white/[0.06] dark:hover:bg-white/[0.12] text-slate-900 dark:text-white border border-slate-900/[0.08] dark:border-white/[0.08] rounded-full text-xs font-medium flex items-center gap-1.5 cursor-pointer transition-colors disabled:opacity-40 disabled:cursor-not-allowed touch-press"
                  >
                    <SolarIcon icon={DocumentTextIcon} className="w-3.5 h-3.5" />
                    <span>CSV</span>
                  </button>
                  <button
                    type="button"
                    disabled={exportingArchive || archivedStatements.length === 0}
                    onClick={() => handleDownloadArchivedRecords('json')}
                    className="px-3.5 py-2 sig-btn-surface border rounded-full text-xs font-medium flex items-center gap-1.5 cursor-pointer transition-colors disabled:opacity-40 disabled:cursor-not-allowed touch-press"
                  >
                    <SolarIcon icon={DownloadMinimalisticIcon} weight="Bold" className="w-3.5 h-3.5" />
                    <span>{lang === 'bn' ? 'আর্কাইভ (.json)' : 'Archive (.json)'}</span>
                  </button>
                </div>
              </div>
            </div>

            {/* Ledger Insight Statistics */}
            <div className="p-5 space-y-3">
              <h3 className={`text-slate-500 dark:text-slate-400 font-medium ${lang === 'bn' ? 'text-[11px] tracking-normal' : 'micro-mono-label'}`}>
                {t.ledgerInsights}
              </h3>
              <div className="grid grid-cols-2 divide-x divide-slate-900/[0.06] dark:divide-white/[0.06] surface-subcard geo-card-pattern rounded-2xl border py-3.5">
                <div className="px-4">
                  <span className={`text-slate-500 dark:text-slate-400 block ${lang === 'bn' ? 'text-[11px] font-medium tracking-normal' : 'micro-mono-label'}`}>{t.totalClients}</span>
                  <span className="font-display text-2xl font-light text-slate-950 dark:text-white mt-0.5 block tabular-nums">
                    {formatNumber(customers.length, lang)}
                  </span>
                </div>
                <div className="px-4">
                  <span className={`text-slate-500 dark:text-slate-400 block ${lang === 'bn' ? 'text-[11px] font-medium tracking-normal' : 'micro-mono-label'}`}>{t.totalTransactions}</span>
                  <span className="font-display text-2xl font-light text-slate-950 dark:text-white mt-0.5 block tabular-nums">
                    {formatNumber(settings?.transactionsCount || 0, lang)}
                  </span>
                </div>
              </div>
            </div>

            {/* Cloud Sync & JSON Backup */}
            <div className="p-5 space-y-4">
              <div className="flex items-start gap-3">
                <div className="w-9 h-9 rounded-full bg-emerald-500/12 text-emerald-600 dark:text-emerald-400 flex items-center justify-center shrink-0 mt-0.5">
                  <SolarIcon icon={CloudIcon} className="w-4 h-4" />
                </div>
                <div>
                  <div className="font-display text-sm font-medium text-slate-950 dark:text-white flex items-center gap-2">
                    <span>{t.databaseSafety}</span>
                    <SolarIcon icon={CheckCircleIcon} className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                  </div>
                  <div className="text-xs font-medium text-emerald-600 dark:text-emerald-400 mt-0.5">{t.connectedCloud}</div>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5 leading-snug">
                    {t.allCalculationsSynced}
                  </p>
                </div>
              </div>

              <div className="pt-3.5 border-t border-slate-900/[0.06] dark:border-white/[0.06] flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
                <div>
                  <div className="text-xs font-medium text-slate-950 dark:text-white">{lang === 'bn' ? 'ব্যাকআপ লিখন ডাউনলোড (.json)' : 'Save Backup (.json)'}</div>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400">{lang === 'bn' ? 'সরাসরি ব্যাকআপ হিসাব ডাউনলোড করে রাখুন।' : 'Download a full ledger copy for safe keeping.'}</p>
                </div>
                <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
                  <button
                    type="button"
                    disabled={exporting}
                    onClick={handleBackupExport}
                    className="px-4 py-2.5 sig-btn-surface border font-medium rounded-full text-xs flex items-center justify-center gap-2 cursor-pointer transition-colors disabled:opacity-60 touch-press"
                  >
                    <SolarIcon icon={DownloadMinimalisticIcon} weight="Bold" className="w-3.5 h-3.5" />
                    {exporting ? (lang === 'bn' ? 'প্রস্তুত হচ্ছে...' : 'Preparing...') : (lang === 'bn' ? 'ব্যাকআপ ফাইল সংরক্ষণ' : 'Download Backup')}
                  </button>

                  <button
                    type="button"
                    onClick={handleImportClick}
                    className="px-4 py-2.5 bg-white/55 hover:bg-white/85 dark:bg-white/[0.06] dark:hover:bg-white/[0.12] font-medium text-slate-900 dark:text-white border border-slate-900/[0.08] dark:border-white/[0.08] rounded-full text-xs flex items-center justify-center gap-2 cursor-pointer transition-colors touch-press"
                  >
                    <SolarIcon icon={UploadMinimalisticIcon} className="w-3.5 h-3.5" />
                    {lang === 'bn' ? 'ব্যাকআপ আপলোড' : 'Upload Backup'}
                  </button>

                  <input
                    type="file"
                    ref={fileInputRef}
                    onChange={handleFileChange}
                    accept=".json"
                    className="hidden"
                  />
                </div>
              </div>

              {/* Reset All Data Segment */}
              <div className="pt-3.5 border-t border-slate-900/[0.06] dark:border-white/[0.06] flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
                <div>
                  <div className="text-xs font-medium text-rose-600 dark:text-rose-400">
                    {lang === 'bn' ? 'সব ডাটা রিসেট' : 'Reset All Data'}
                  </div>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5 leading-snug">
                    {lang === 'bn'
                      ? 'সব গ্রাহক, লেনদেন, রিমাইন্ডার এবং সঞ্চয় স্থায়ীভাবে মুছে ফেলুন।'
                      : 'Permanently delete all customers, transactions, reminders, and reserves.'}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    triggerHaptic('double');
                    setFactoryResetModal({ open: true, confirmText: '', stage: 'confirm' });
                  }}
                  className="px-4 py-2.5 bg-rose-500/[0.08] hover:bg-rose-500/[0.16] text-rose-600 dark:text-rose-400 border border-rose-500/25 font-medium rounded-full text-xs flex items-center justify-center gap-2 cursor-pointer transition-colors shrink-0 touch-press"
                >
                  <SolarIcon icon={TrashBinMinimalisticIcon} className="w-3.5 h-3.5" />
                  <span>{lang === 'bn' ? 'সব ডাটা রিসেট' : 'Reset All Data'}</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* SECTION 4: APP & RECOVERY */}
      <div className="space-y-2.5 settings-cv-block">
        <div className={sectionEyebrow}>
          {lang === 'bn' ? 'অ্যাপ ও রিকভারি' : 'App & Recovery'}
        </div>

        {!isDismissed && !isStandalone && (
          <div>
            <div className="relative surface-settings-card geo-card-pattern geo-pattern-arcs border p-5 rounded-[28px] flex flex-col sm:flex-row sm:items-center justify-between gap-4 overflow-hidden">
              <button
                type="button"
                onClick={() => {
                  triggerHaptic('tick');
                  localStorage.setItem('install_card_dismissed', 'true');
                  setIsDismissed(true);
                }}
                className="absolute top-3.5 right-3.5 w-7 h-7 rounded-full hover:bg-slate-900/10 dark:hover:bg-white/10 flex items-center justify-center cursor-pointer transition-colors sm:hidden text-slate-500"
                title={lang === 'bn' ? 'বন্ধ করুন' : 'Dismiss'}
              >
                <SolarIcon icon={CloseCircleIcon} weight="Bold" className="w-4 h-4" />
              </button>
              <div>
                <div className={`text-slate-500 dark:text-slate-400 ${lang === 'bn' ? 'text-[11px] font-medium tracking-normal' : 'micro-mono-label'}`}>
                  {lang === 'bn' ? 'অ্যাপ ইনস্টল করুন' : 'Install App'}
                </div>
                <div className="font-display text-sm font-medium text-slate-950 dark:text-white mt-0.5">
                  {lang === 'bn' ? 'হোম স্ক্রিনে CLYDE ইনস্টল করুন' : 'Install CLYDE App'}
                </div>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  {deferredPrompt
                    ? (lang === 'bn' ? 'দ্রুত অ্যাক্সেস, অফলাইন সাপোর্ট এবং ফুলস্ক্রিন অ্যাপের জন্য ইনস্টল করুন।' : 'Install as a standalone app with offline support and instant launch.')
                    : (lang === 'bn' ? 'হোম স্ক্রিনে অ্যাপ হিসেবে যোগ করতে ইনস্টল বা ব্রাউজার মেনু ব্যবহার করুন।' : 'Install to your home screen for a native fullscreen app experience.')}
                </p>
              </div>

              <div className="flex items-center gap-2 shrink-0 w-full sm:w-auto">
                <button
                  type="button"
                  onClick={() => {
                    localStorage.setItem('install_card_dismissed', 'true');
                    setIsDismissed(true);
                  }}
                  className="hidden sm:inline-flex px-4 py-2 bg-white/55 hover:bg-white/85 dark:bg-white/[0.06] text-slate-900 dark:text-white border border-slate-900/[0.08] dark:border-white/[0.08] font-medium rounded-full text-xs justify-center items-center cursor-pointer transition-colors"
                >
                  {lang === 'bn' ? 'বন্ধ করুন' : 'Dismiss'}
                </button>
                <button
                  type="button"
                  disabled={isInstallingApp}
                  onClick={handleInstallAppClick}
                  className="flex-1 sm:flex-none px-5 py-2.5 sig-btn-surface border font-medium rounded-full text-xs flex items-center justify-center gap-2 cursor-pointer transition-colors shrink-0 touch-press disabled:opacity-60"
                >
                  <SolarIcon icon={DownloadMinimalisticIcon} weight="Bold" className="w-3.5 h-3.5" />
                  {isInstallingApp
                    ? (lang === 'bn' ? 'ইনস্টল হচ্ছে...' : 'Installing...')
                    : (lang === 'bn' ? 'ইনস্টল' : 'Install')}
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Trash Card */}
        <div>
          <div className="surface-settings-card geo-card-pattern geo-pattern-waves border p-5 rounded-[28px] space-y-4 overflow-hidden">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h2 className="font-display text-sm font-medium text-slate-950 dark:text-white flex items-center gap-2">
                  <SolarIcon icon={TrashBinMinimalisticIcon} allowAccentPrimary className="w-4 h-4" />
                  <span>{lang === 'bn' ? 'অস্থায়ী ট্র্যাশ (মুছে ফেলা গ্রাহক)' : 'Trash (Deleted Customers)'}</span>
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  {lang === 'bn'
                    ? 'ভুলবশত মুছে ফেলা গ্রাহক এখান থেকে উদ্ধার করা যাবে। ১৪ দিন পর স্থায়ীভাবে ডিলিট হবে।'
                    : 'Recover mistakenly deleted customers. Items are permanently deleted after 14 days.'}
                </p>
              </div>

              {trashCustomers.length > 0 && (
                <button
                  type="button"
                  onClick={() => {
                    triggerHaptic('double');
                    openConfirmAction({ type: 'empty_trash' });
                  }}
                  className="px-3.5 py-2 border border-rose-500/40 text-rose-600 dark:text-rose-400 hover:bg-rose-500/10 font-medium rounded-full text-xs transition-colors cursor-pointer flex items-center justify-center gap-1.5 shrink-0 touch-press"
                >
                  <SolarIcon icon={TrashBinMinimalisticIcon} className="w-3.5 h-3.5" />
                  {lang === 'bn' ? 'ট্র্যাশ খালি করুন' : 'Empty Trash'}
                </button>
              )}
            </div>

            {trashCustomers.length > 0 ? (
              <div className="divide-y divide-slate-900/[0.06] dark:divide-white/[0.06] max-h-96 overflow-y-auto pr-1">
                {trashCustomers.map(c => {
                  const deletionTime = c.deletedAt ? new Date(c.deletedAt).getTime() : new Date().getTime();
                  const msPassed = new Date().getTime() - deletionTime;
                  const daysRemaining = Math.max(1, 14 - Math.floor(msPassed / (24 * 60 * 60 * 1000)));

                  return (
                    <div
                      key={c.id}
                      className="py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                    >
                      <div className="min-w-0">
                        <div className="text-sm font-medium text-slate-950 dark:text-white truncate">
                          {c.name}
                        </div>
                        <div className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 flex items-center gap-1.5 flex-wrap">
                          <span className="font-mono">{c.phone || (lang === 'bn' ? '(ফোন নম্বর নেই)' : '(No phone)')}</span>
                          <span>·</span>
                          <span className="text-rose-600 dark:text-rose-400 font-medium">
                            {lang === 'bn'
                              ? `স্থায়ীভাবে মুছতে ${formatNumber(daysRemaining, 'bn')} দিন বাকি`
                              : `${daysRemaining} ${daysRemaining === 1 ? 'day' : 'days'} left`}
                          </span>
                        </div>
                      </div>

                      <div className="flex items-center justify-between sm:justify-end gap-3 shrink-0">
                        <div className="text-left sm:text-right">
                          <div className={`text-slate-500 dark:text-slate-400 ${lang === 'bn' ? 'text-[10px] font-medium tracking-normal' : 'micro-mono-label'}`}>
                            {lang === 'bn' ? 'ব্যালেন্স' : 'Balance'}
                          </div>
                          <div className={`text-sm font-medium font-mono tabular-nums ${
                            c.outstandingDue > 0
                              ? 'text-ledger-red'
                              : c.outstandingDue < 0
                                ? 'text-ledger-green'
                                : 'text-slate-500'
                          }`}>
                            {currencySymbol} {formatNumber(c.outstandingDue || 0, lang)}
                          </div>
                        </div>

                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => {
                              triggerHaptic('single');
                              openConfirmAction({ type: 'restore', customer: c });
                            }}
                            title={lang === 'bn' ? 'পুনরুদ্ধার করুন' : 'Restore'}
                            className="w-9 h-9 bg-white/60 hover:bg-white/90 text-slate-900 dark:bg-white/[0.06] dark:hover:bg-white/[0.12] dark:text-white rounded-full transition-colors cursor-pointer flex items-center justify-center border border-slate-900/[0.08] dark:border-white/[0.08]"
                          >
                            <SolarIcon icon={RestartIcon} className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              triggerHaptic('double');
                              openConfirmAction({ type: 'delete_perm', customer: c });
                            }}
                            title={lang === 'bn' ? 'স্থায়ীভাবে মুছুন' : 'Delete Permanently'}
                            className="w-9 h-9 bg-rose-500/12 hover:bg-rose-500/20 text-rose-600 dark:text-rose-400 rounded-full transition-colors cursor-pointer flex items-center justify-center"
                          >
                            <SolarIcon icon={TrashBinMinimalisticIcon} className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            ) : (
              <div className="py-6 text-center text-slate-500 dark:text-slate-400 text-xs font-normal">
                {lang === 'bn' ? 'ট্র্যাশ খালি আছে' : 'Trash is empty'}
              </div>
            )}
          </div>
        </div>
      </div>

        {/* Minimal inline legal links */}
        <div className="pt-2 pb-4 flex items-center justify-center gap-3 text-[11px] text-slate-400 dark:text-slate-500">
          <button
            type="button"
            onClick={() => {
              triggerHaptic('single');
              setLegalModal('privacy');
            }}
            className="hover:text-slate-800 dark:hover:text-slate-200 transition-colors cursor-pointer underline-offset-4 hover:underline"
          >
            {lang === 'bn' ? 'গোপনীয়তা নীতি' : 'Privacy Policy'}
          </button>
          <span aria-hidden="true" className="opacity-40">·</span>
          <button
            type="button"
            onClick={() => {
              triggerHaptic('single');
              setLegalModal('terms');
            }}
            className="hover:text-slate-800 dark:hover:text-slate-200 transition-colors cursor-pointer underline-offset-4 hover:underline"
          >
            {lang === 'bn' ? 'ব্যবহারের শর্তাবলি' : 'Terms of Use'}
          </button>
        </div>
      </div>
      ) : (
        <div aria-hidden="true" className="min-h-[100dvh]" />
      )}

      {/* Trash Action Confirmation Modal */}
      {confirmAction && (
        <ModalPortal lockScroll={false}>
          <div className="fixed inset-0 z-[110] flex items-end sm:items-center justify-center p-3 sm:p-4 no-select overflow-hidden">
            <div
              className="absolute inset-0 bg-slate-950/30 dark:bg-black/42 animate-backdrop-blur"
              onClick={closeConfirmAction}
            />
            <div
              onClick={(e) => e.stopPropagation()}
              className="animate-slide-up relative z-10 glass-modal w-full sm:max-w-sm rounded-[2rem] sm:rounded-3xl border shadow-2xl p-5 sm:p-6 pb-[max(1.5rem,env(safe-area-inset-bottom))] sm:pb-6 max-h-[90dvh] overflow-y-auto hide-scrollbar"
            >
              <div className="flex justify-center -mt-1 pb-3 sm:hidden">
                <div className="w-10 h-1 bg-slate-400/40 dark:bg-white/20 rounded-full" />
              </div>

            <div className="text-center mb-5">
              <div className="w-12 h-12 bg-white/55 dark:bg-white/[0.07] border border-slate-900/[0.08] dark:border-white/[0.08] rounded-full flex items-center justify-center mx-auto mb-3">
                {confirmAction.type === 'restore' ? (
                  <SolarIcon icon={RestartIcon} size={20} className="text-slate-950 dark:text-white" />
                ) : (
                  <SolarIcon icon={DangerTriangleIcon} size={20} className="text-rose-600 dark:text-rose-400" />
                )}
              </div>

              <h3 className="font-display text-base font-medium text-slate-950 dark:text-white mb-1.5">
                {confirmAction.type === 'empty_trash' && (lang === 'bn' ? 'ট্র্যাশ সম্পূর্ণ খালি করুন' : 'Empty Trash')}
                {confirmAction.type === 'restore' && (lang === 'bn' ? 'গ্রাহক অ্যাকাউন্ট পুনরুদ্ধার' : 'Restore Customer Account')}
                {confirmAction.type === 'delete_perm' && (lang === 'bn' ? 'স্থায়ীভাবে মুছে ফেলুন' : 'Delete Account Permanently')}
              </h3>

              <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed font-light">
                {confirmAction.type === 'empty_trash' && (
                  lang === 'bn'
                    ? 'আপনি কি নিশ্চিত সব ট্র্যাশ স্থায়ীভাবে খালি করতে চান? এই হিসাব আর কখনো ফিরে পাওয়া যাবে না!'
                    : 'Are you sure you want to permanently empty the trash? All customer profiles and entries will be deleted forever.'
                )}
                {confirmAction.type === 'restore' && (
                  lang === 'bn'
                    ? 'আপনি কি নিশ্চিত এই গ্রাহকের সম্পূর্ণ অ্যাকাউন্ট এবং আগের লেনদেনের বিবরণ পুনরুদ্ধার করতে চান?'
                    : 'Are you sure you want to restore this customer account and all their historical transactions?'
                )}
                {confirmAction.type === 'delete_perm' && (
                  lang === 'bn'
                    ? 'আপনি কি নিশ্চিত এই গ্রাহকের অ্যাকাউন্টটি স্থায়ীভাবে মুছে ফেলতে চান? এটি আর পুনরুদ্ধার করা সম্ভব হবে না!'
                    : 'Are you sure you want to permanently delete this customer account? All ledger entries will be lost forever.'
                )}
              </p>

              {confirmAction.customer && (
                <div className="surface-subcard border rounded-2xl p-3.5 text-left space-y-1.5 mt-4 text-xs">
                  <div className="flex justify-between items-baseline">
                    <span className={`font-medium text-slate-500 dark:text-slate-400 ${lang === 'bn' ? 'text-[10px] tracking-normal' : 'micro-mono-label'}`}>{lang === 'bn' ? 'নাম' : 'Name'}</span>
                    <span className="font-medium text-slate-900 dark:text-white truncate max-w-[200px]">{confirmAction.customer.name}</span>
                  </div>
                  {confirmAction.customer.phone && (
                    <div className="flex justify-between items-baseline">
                      <span className={`font-medium text-slate-500 dark:text-slate-400 ${lang === 'bn' ? 'text-[10px] tracking-normal' : 'micro-mono-label'}`}>{lang === 'bn' ? 'মোবাইল' : 'Mobile'}</span>
                      <span className="font-normal text-slate-600 dark:text-slate-300 font-mono">{confirmAction.customer.phone}</span>
                    </div>
                  )}
                  <div className="flex justify-between items-baseline">
                    <span className={`font-medium text-slate-500 dark:text-slate-400 ${lang === 'bn' ? 'text-[10px] tracking-normal' : 'micro-mono-label'}`}>{lang === 'bn' ? 'বর্তমান ব্যালেন্স' : 'Current Balance'}</span>
                    <span className={`font-mono font-medium ${
                      confirmAction.customer.outstandingDue > 0
                        ? 'text-ledger-red'
                        : confirmAction.customer.outstandingDue < 0
                          ? 'text-ledger-green'
                          : 'text-slate-500'
                    }`}>
                      {confirmAction.customer.outstandingDue === 0
                        ? (lang === 'bn' ? 'পরিশোধিত' : 'Settled')
                        : `${currencySymbol} ${formatNumber(confirmAction.customer.outstandingDue, lang)}`}
                    </span>
                  </div>
                </div>
              )}
            </div>

            <div className="flex flex-col gap-2">
              <button
                type="button"
                onClick={async () => {
                  const type = confirmAction.type;
                  const customer = confirmAction.customer;
                  closeConfirmAction();

                  if (type === 'empty_trash' || type === 'delete_perm') {
                    triggerHaptic('double');
                  } else {
                    triggerHaptic('single');
                  }

                  if (type === 'empty_trash') {
                    await emptyTrash();
                    toast.success(lang === 'bn' ? 'ট্র্যাশ সফলভাবে খালি করা হয়েছে' : 'Trash emptied successfully');
                  } else if (type === 'restore' && customer) {
                    await restoreCustomer(customer.id);
                    toast.success(lang === 'bn' ? 'গ্রাহক পুনরুদ্ধার করা হয়েছে' : 'Customer restored successfully');
                  } else if (type === 'delete_perm' && customer) {
                    await permanentlyDeleteCustomer(customer.id);
                    toast.success(lang === 'bn' ? 'গ্রাহক স্থায়ীভাবে ডিলিট হয়েছে' : 'Customer permanently deleted');
                  }
                }}
                className={`w-full py-3 font-medium rounded-full cursor-pointer text-xs transition-all shadow-md active:scale-[0.98] ${
                  confirmAction.type === 'restore'
                    ? 'sig-btn-surface border'
                    : 'btn-modern-red'
                }`}
              >
                {confirmAction.type === 'restore' && (lang === 'bn' ? 'হ্যাঁ, পুনরুদ্ধার করুন' : 'Yes, Restore')}
                {confirmAction.type === 'empty_trash' && (lang === 'bn' ? 'হ্যাঁ, খালি করুন' : 'Yes, Empty Trash')}
                {confirmAction.type === 'delete_perm' && (lang === 'bn' ? 'হ্যাঁ, স্থায়ীভাবে মুছুন' : 'Yes, Delete Permanently')}
              </button>

              <button
                type="button"
                onClick={closeConfirmAction}
                className="w-full py-2.5 bg-white/55 hover:bg-white/85 dark:bg-white/[0.06] dark:hover:bg-white/[0.12] text-slate-800 dark:text-slate-200 font-medium rounded-full border border-slate-900/[0.08] dark:border-white/[0.08] cursor-pointer text-xs transition-colors"
              >
                {lang === 'bn' ? 'বাতিল' : 'Cancel'}
              </button>
            </div>
          </div>
          </div>
        </ModalPortal>
      )}

      {/* JSON Backup Import Modal */}
      {importState.showModal && (
        <ModalPortal lockScroll={false}>
          <div className="fixed inset-0 z-[110] flex items-end sm:items-center justify-center p-3 sm:p-4 no-select overflow-hidden">
            <div
              className="absolute inset-0 bg-slate-950/28 dark:bg-black/40 animate-backdrop-blur"
              onClick={() => !importState.loading && setImportState(prev => ({ ...prev, showModal: false }))}
            />
            <div
              onClick={(e) => e.stopPropagation()}
              className="animate-slide-up relative z-10 glass-modal w-full sm:max-w-md rounded-[2rem] sm:rounded-3xl border shadow-2xl max-h-[90dvh] flex flex-col overflow-hidden"
            >
              <div className="flex justify-center pt-3 pb-1 sm:hidden shrink-0">
                <div className="w-10 h-1 bg-slate-400/40 dark:bg-white/20 rounded-full" />
              </div>

              <div className="flex items-start justify-between border-b border-slate-900/[0.06] dark:border-white/[0.06] px-5 sm:px-6 pt-3 sm:pt-5 pb-3.5 gap-3 shrink-0">
                <div>
                  <h3 className="font-display text-base font-medium text-slate-950 dark:text-white">
                    {lang === 'bn' ? 'ব্যাকআপ ডাটা ইম্পোর্ট করুন' : 'Import Backup Data'}
                  </h3>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400 font-light mt-0.5">
                    {importState.loading
                      ? (lang === 'bn'
                          ? 'ডাটাবেসে ব্যাকআপ সিঙ্ক ও ভেরিফাই করা হচ্ছে'
                          : 'Restoring and verifying backup entries with database')
                      : (lang === 'bn'
                          ? 'ফাইল যাচাই করে রিস্টোর পদ্ধতি নির্বাচন করুন'
                          : 'Review backup file and choose import method')}
                  </p>
                </div>
                {!importState.loading && (
                  <button
                    type="button"
                    onClick={() => {
                      triggerHaptic('tick');
                      setImportState(prev => ({ ...prev, showModal: false }));
                    }}
                    className="w-9 h-9 rounded-full bg-slate-900/[0.05] hover:bg-slate-900/[0.1] dark:bg-white/[0.06] dark:hover:bg-white/[0.12] border border-slate-900/[0.08] dark:border-white/[0.08] flex items-center justify-center text-slate-700 dark:text-slate-200 cursor-pointer transition-colors shrink-0"
                  >
                    <SolarIcon icon={CloseCircleIcon} weight="Bold" size={15} />
                  </button>
                )}
              </div>

              {importState.loading ? (
                <div className="flex-1 min-h-0 overflow-y-auto hide-scrollbar p-5 sm:p-6 pb-[max(1.5rem,env(safe-area-inset-bottom))] sm:pb-6 flex flex-col items-center justify-center space-y-4 text-center">
                <CircularGauge
                  percent={importProgress?.percent || 5}
                  size={74}
                  strokeWidth={5.5}
                  colorClass="text-slate-950 dark:text-white"
                  label={
                    <span className="text-xs font-mono font-medium text-slate-950 dark:text-white tabular-nums">
                      {formatNumber(importProgress?.percent || 5, lang)}%
                    </span>
                  }
                />

                <div className="space-y-1">
                  <h4 className="font-display text-sm font-medium text-slate-950 dark:text-white flex items-center justify-center gap-2">
                    <SolarIcon icon={RefreshIcon} size={14} className="animate-spin" />
                    <span>
                      {importProgress?.stage === 'parsing'
                        ? (lang === 'bn' ? 'ব্যাকআপ ফাইল বিশ্লেষণ করা হচ্ছে...' : 'Parsing backup file...')
                        : importProgress?.stage === 'saving'
                        ? (lang === 'bn' ? 'ক্লাউড সার্ভারে ডাটা সংরক্ষণ হচ্ছে...' : 'Saving data to cloud server...')
                        : importProgress?.stage === 'summaries'
                        ? (lang === 'bn' ? 'মাসিক সারাংশ ও এনালিটিক্স তৈরি হচ্ছে...' : 'Rebuilding monthly analytics...')
                        : importProgress?.stage === 'done'
                        ? (lang === 'bn' ? 'ইম্পোর্ট সফলভাবে সম্পন্ন হয়েছে!' : 'Data imported successfully!')
                        : (lang === 'bn' ? 'ডাটা ইম্পোর্ট হচ্ছে...' : 'Importing data...')}
                    </span>
                  </h4>
                  {importProgress && importProgress.totalBatches && importProgress.totalBatches > 1 && (
                    <p className="text-xs font-mono text-slate-500 dark:text-slate-400">
                      {lang === 'bn'
                        ? `ব্যাচ: ${formatNumber(importProgress.currentBatch || 1, 'bn')} / ${formatNumber(importProgress.totalBatches, 'bn')}`
                        : `Batch: ${importProgress.currentBatch || 1} / ${importProgress.totalBatches}`}
                    </p>
                  )}
                </div>

                <div className="w-full h-[5px] rounded-full bg-slate-900/[0.06] dark:bg-white/[0.08] overflow-hidden">
                  <div
                    className="h-full rounded-full progress-bar-texture bg-emerald-500/85 dark:bg-emerald-400/90 transition-all duration-300 ease-[cubic-bezier(0.22,1,0.36,1)]"
                    style={{ width: `${Math.max(5, importProgress?.percent || 5)}%` }}
                  />
                </div>

                <div className="flex items-center justify-between w-full text-xs text-slate-500 dark:text-slate-400 font-medium px-1 font-mono tabular-nums">
                  <span className="flex items-center gap-1">
                    <SolarIcon icon={ClockCircleIcon} size={14} />
                    <span>
                      {lang === 'bn'
                        ? `অতিবাহিত সময়: ${formatNumber(Math.floor(elapsedSeconds / 60), 'bn')}:${elapsedSeconds % 60 < 10 ? `০${formatNumber(elapsedSeconds % 60, 'bn')}` : formatNumber(elapsedSeconds % 60, 'bn')} সে.`
                        : `Elapsed: ${Math.floor(elapsedSeconds / 60)}:${String(elapsedSeconds % 60).padStart(2, '0')}s`}
                    </span>
                  </span>
                  {importProgress?.totalCount !== undefined && importProgress.totalCount > 0 ? (
                    <span>
                      {formatNumber(importProgress.processedCount ?? 0, lang)} / {formatNumber(importProgress.totalCount, lang)}
                    </span>
                  ) : (
                    <span>{formatNumber(importProgress?.percent || 5, lang)}%</span>
                  )}
                </div>

                <div className="w-full p-3.5 surface-subcard border rounded-2xl text-xs text-slate-600 dark:text-slate-300 text-left">
                  {lang === 'bn'
                    ? 'দয়া করে অপেক্ষা করুন। ব্যাকআপ রিস্টোর চলাকালীন পেজটি রিলোড বা বন্ধ করবেন না।'
                    : 'Please wait. Do not close or refresh this page while restore is in progress.'}
                </div>
              </div>
            ) : (
              <>
                <div className="flex-1 min-h-0 overflow-y-auto hide-scrollbar p-5 sm:p-6 space-y-4">
                  {/* File Meta Info */}
                  <div className="surface-subcard border p-3.5 rounded-2xl space-y-1.5 text-xs text-slate-500 dark:text-slate-400">
                    <div className="flex justify-between">
                      <span>{lang === 'bn' ? 'ব্যাকআপ সময়:' : 'Backup Date:'}</span>
                      <span className="font-medium text-slate-900 dark:text-white">
                        {importState.backupData.backupTimestamp
                          ? new Date(importState.backupData.backupTimestamp).toLocaleString(lang === 'bn' ? 'bn-BD' : 'en-US')
                          : (lang === 'bn' ? 'প্রযোজ্য নয়' : 'N/A')}
                      </span>
                    </div>
                    <div className="flex justify-between">
                      <span>{lang === 'bn' ? 'গ্রাহক ও ক্রেডিট কার্ড হিসাব:' : 'Accounts & Credit Cards:'}</span>
                      <span className="font-medium text-slate-900 dark:text-white font-mono">
                        {formatNumber(importState.backupData.customers?.length || 0, lang)}
                        {Array.isArray(importState.backupData.customers) && importState.backupData.customers.some((c: any) => c.accountType === 'credit_card')
                          ? ` (${formatNumber(importState.backupData.customers.filter((c: any) => c.accountType === 'credit_card').length, lang)} ${lang === 'bn' ? 'কার্ড' : 'cards'})`
                          : ''}
                      </span>
                    </div>
                    <div className="flex justify-between">
                      <span>{lang === 'bn' ? 'লেনদেনের সংখ্যা:' : 'Total Transactions:'}</span>
                      <span className="font-medium text-slate-900 dark:text-white font-mono">
                        {formatNumber(importState.backupData.ledgerTransactions?.length || 0, lang)}
                      </span>
                    </div>
                    {Array.isArray(importState.backupData.goals) && (
                      <div className="flex justify-between">
                        <span>{lang === 'bn' ? 'রিজার্ভ ও উন্মুক্ত সঞ্চয়:' : 'Reserves & Flexible Savings:'}</span>
                        <span className="font-medium text-slate-900 dark:text-white font-mono">
                          {formatNumber(importState.backupData.goals.length, lang)}
                          {importState.backupData.goals.some((g: any) => g.isOpenEnded)
                            ? ` (${formatNumber(importState.backupData.goals.filter((g: any) => g.isOpenEnded).length, lang)} ${lang === 'bn' ? 'উন্মুক্ত' : 'flexible'})`
                            : ''}
                        </span>
                      </div>
                    )}
                  </div>

                  {/* Restore Choices */}
                  <div className="space-y-2">
                    <button
                      type="button"
                      onClick={() => setImportState(prev => ({ ...prev, choice: 'merge' }))}
                      className={`w-full text-left p-3.5 rounded-2xl border-2 transition-colors duration-150 cursor-pointer flex gap-3 ${
                        importState.choice === 'merge'
                          ? 'border-[var(--sig-border)] bg-slate-950/[0.06] dark:bg-white/[0.1]'
                          : 'border-slate-900/[0.08] dark:border-white/[0.08] bg-white/40 dark:bg-white/[0.03] hover:bg-white/70 dark:hover:bg-white/[0.06]'
                      }`}
                    >
                      <div className="shrink-0 mt-0.5">
                        <input
                          type="radio"
                          checked={importState.choice === 'merge'}
                          onChange={() => {}}
                          className="w-4 h-4 accent-slate-950 dark:accent-white cursor-pointer"
                        />
                      </div>
                      <div>
                        <div className="flex items-center gap-2">
                          <span className="text-xs font-medium text-slate-950 dark:text-white">
                            {lang === 'bn' ? '১. মার্জ ও আপডেট' : 'Choice 1: Merge & Update'}
                          </span>
                          <span className="text-[10px] font-medium text-emerald-600 dark:text-emerald-400">
                            · {lang === 'bn' ? 'প্রস্তাবিত' : 'Recommended'}
                          </span>
                        </div>
                        <p className="text-[11px] font-light text-slate-500 dark:text-slate-400 mt-1 leading-normal">
                          {lang === 'bn'
                            ? 'ফাইলটি লাইভ ডাটাবেসের সাথে তুলনা করে অনুপস্থিত এন্ট্রি যোগ করবে এবং কোনো পরিবর্তন থাকলে আপডেট করবে।'
                            : 'Compares file with live database. Adds missing entries and updates existing ones if changed.'}
                        </p>
                      </div>
                    </button>

                    <button
                      type="button"
                      onClick={() => setImportState(prev => ({ ...prev, choice: 'skip' }))}
                      className={`w-full text-left p-3.5 rounded-2xl border-2 transition-colors duration-150 cursor-pointer flex gap-3 ${
                        importState.choice === 'skip'
                          ? 'border-[var(--sig-border)] bg-slate-950/[0.06] dark:bg-white/[0.1]'
                          : 'border-slate-900/[0.08] dark:border-white/[0.08] bg-white/40 dark:bg-white/[0.03] hover:bg-white/70 dark:hover:bg-white/[0.06]'
                      }`}
                    >
                      <div className="shrink-0 mt-0.5">
                        <input
                          type="radio"
                          checked={importState.choice === 'skip'}
                          onChange={() => {}}
                          className="w-4 h-4 accent-slate-950 dark:accent-white cursor-pointer"
                        />
                      </div>
                      <div>
                        <span className="text-xs font-medium text-slate-950 dark:text-white">
                          {lang === 'bn' ? '২. ডুপ্লিকেট এড়িয়ে যান' : 'Choice 2: Skip Duplicates'}
                        </span>
                        <p className="text-[11px] font-light text-slate-500 dark:text-slate-400 mt-1 leading-normal">
                          {lang === 'bn'
                            ? 'শুধুমাত্র নতুন এন্ট্রিগুলো যুক্ত করবে যা বর্তমান ডাটাবেসে নেই।'
                            : 'Only imports entries that do not exist in the current live database.'}
                        </p>
                      </div>
                    </button>

                    <button
                      type="button"
                      onClick={() => setImportState(prev => ({ ...prev, choice: 'clear' }))}
                      className={`w-full text-left p-3.5 rounded-2xl border-2 transition-colors duration-150 cursor-pointer flex gap-3 ${
                        importState.choice === 'clear'
                          ? 'border-rose-600 dark:border-rose-500 bg-rose-500/10'
                          : 'border-slate-900/[0.08] dark:border-white/[0.08] bg-white/40 dark:bg-white/[0.03] hover:border-rose-500/50'
                      }`}
                    >
                      <div className="shrink-0 mt-0.5">
                        <input
                          type="radio"
                          checked={importState.choice === 'clear'}
                          onChange={() => {}}
                          className="w-4 h-4 accent-rose-600 cursor-pointer"
                        />
                      </div>
                      <div>
                        <span className="text-xs font-medium text-rose-600 dark:text-rose-400">
                          {lang === 'bn' ? '৩. মুছুন ও প্রতিস্থাপন করুন (সম্পূর্ণ রিস্টোর)' : 'Choice 3: Clear & Replace (Full Restore)'}
                        </span>
                        <p className="text-[11px] font-light text-rose-600/85 dark:text-rose-400/85 mt-1 leading-normal">
                          {lang === 'bn'
                            ? 'সতর্কতা: বর্তমান ডাটাবেসের সমস্ত তথ্য মুছে ফেলবে এবং ব্যাকআপ ফাইল দিয়ে প্রতিস্থাপন করবে।'
                            : 'WARNING: Completely wipes existing live database and replaces with file.'}
                        </p>
                      </div>
                    </button>

                    <AnimatePresence initial={false}>
                      {importState.choice === 'clear' && (
                        <motion.div
                          key="restore-confirm-box"
                          initial={transitionsOff ? false : { opacity: 0, y: -6 }}
                          animate={{ opacity: 1, y: 0 }}
                          exit={transitionsOff ? { opacity: 0 } : { opacity: 0, y: -6 }}
                          transition={{ duration: 0.14, ease: [0.22, 1, 0.36, 1] }}
                          className="bg-rose-500/10 border border-rose-500/25 p-3.5 rounded-2xl space-y-2 mt-0.5 will-change-transform"
                        >
                          <label className="text-[11px] font-medium text-rose-600 dark:text-rose-400 block leading-tight">
                            {lang === 'bn'
                              ? 'ডাটাবেস সম্পূর্ণ মুছে ফেলার জন্য নিচে "RESTORE" শব্দটি টাইপ করুন:'
                              : 'Type "RESTORE" below to confirm full restore:'}
                          </label>
                          <input
                            type="text"
                            value={importState.confirmText}
                            onChange={(e) => setImportState(prev => ({ ...prev, confirmText: e.target.value }))}
                            placeholder="RESTORE"
                            className="w-full px-3 py-2.5 bg-white/70 dark:bg-white/[0.06] border border-rose-500/40 rounded-full text-xs text-center font-mono font-medium tracking-widest text-rose-600 dark:text-rose-400 outline-none"
                          />
                        </motion.div>
                      )}
                    </AnimatePresence>
                  </div>
                </div>

                <div className="px-5 sm:px-6 pt-3.5 pb-[max(1rem,env(safe-area-inset-bottom))] sm:pb-5 border-t border-slate-900/[0.06] dark:border-white/[0.06] bg-white/40 dark:bg-black/20 backdrop-blur-sm shrink-0 flex flex-col gap-2">
                  <button
                    type="button"
                    onClick={async () => {
                      if (importState.choice === 'clear' && importState.confirmText !== 'RESTORE') {
                        toast.error(lang === 'bn' ? 'নিশ্চিতকরণের জন্য "RESTORE" শব্দটি টাইপ করুন!' : 'Please type "RESTORE" to confirm!');
                        return;
                      }

                      setImportState(prev => ({ ...prev, loading: true }));
                      setImportProgress({
                        stage: 'parsing',
                        percent: 5,
                        message: lang === 'bn' ? 'ব্যাকআপ ফাইল প্রস্তুত করা হচ্ছে...' : 'Preparing backup data...'
                      });
                      triggerHaptic('single');

                      try {
                        await importLedgerData(importState.backupData, importState.choice, (progress) => {
                          setImportProgress(progress);
                        });
                        toast.success(lang === 'bn' ? 'ডাটা সফলভাবে ইম্পোর্ট করা হয়েছে!' : 'Data imported successfully!');
                        triggerHaptic('double');
                        setImportState(prev => ({ ...prev, showModal: false }));
                      } catch (err) {
                        console.error(err);
                        toast.error(lang === 'bn' ? 'ইম্পোর্ট করতে সমস্যা হয়েছে!' : 'Failed to import data!');
                      } finally {
                        setImportState(prev => ({ ...prev, loading: false }));
                        setImportProgress(null);
                      }
                    }}
                    disabled={importState.choice === 'clear' && importState.confirmText !== 'RESTORE'}
                    className={`w-full py-3 text-white font-medium rounded-full text-xs flex items-center justify-center gap-2 cursor-pointer transition-all shadow-md ${
                      importState.choice === 'clear'
                        ? 'btn-modern-red disabled:opacity-40'
                        : 'sig-btn-surface border disabled:opacity-40'
                    }`}
                  >
                    {lang === 'bn' ? 'ইম্পোর্ট শুরু করুন' : 'Confirm Import'}
                  </button>

                  <button
                    type="button"
                    onClick={() => setImportState(prev => ({ ...prev, showModal: false }))}
                    className="w-full py-2.5 bg-white/55 hover:bg-white/85 dark:bg-white/[0.06] dark:hover:bg-white/[0.12] text-slate-800 dark:text-slate-200 font-medium rounded-full border border-slate-900/[0.08] dark:border-white/[0.08] text-xs cursor-pointer transition-colors"
                  >
                    {lang === 'bn' ? 'বাতিল' : 'Cancel'}
                  </button>
                </div>
              </>
            )}
          </div>
          </div>
        </ModalPortal>
      )}

      {/* AUTO-MERGE STATEMENTS ACTIVATION MODAL */}
      {showAutoMergeWarning && (
        <ModalPortal lockScroll={false}>
          <div className="fixed inset-0 z-[110] flex items-end sm:items-center justify-center p-3 sm:p-4 no-select overflow-hidden">
            <div
              className="absolute inset-0 bg-slate-950/30 dark:bg-black/42 animate-backdrop-blur"
              onClick={() => !archivingBusy && setShowAutoMergeWarning(false)}
            />
            <div
              onClick={(e) => e.stopPropagation()}
              className="animate-slide-up relative z-10 glass-modal w-full sm:max-w-md rounded-[2rem] sm:rounded-3xl border shadow-2xl max-h-[90dvh] flex flex-col overflow-hidden"
            >
              <div className="flex justify-center pt-3 pb-1 sm:hidden shrink-0">
                <div className="w-10 h-1 bg-slate-400/40 dark:bg-white/20 rounded-full" />
              </div>

              <div className="flex items-start justify-between border-b border-slate-900/[0.06] dark:border-white/[0.06] px-5 sm:px-6 pt-3 sm:pt-5 pb-3.5 gap-3 shrink-0">
                <div>
                  <h3 className="font-display text-base font-medium text-slate-950 dark:text-white">
                    {lang === 'bn'
                      ? 'অটো-মার্জ স্টেটমেন্ট চালু করুন'
                      : 'Enable Auto-Merge Statements'}
                  </h3>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400 font-light mt-0.5">
                    {lang === 'bn'
                      ? 'চালু করার আগে নিচের নিয়মগুলো দেখে নিন'
                      : 'Review how statement archiving works before activating'}
                  </p>
                </div>
                {!archivingBusy && (
                  <button
                    type="button"
                    onClick={() => {
                      triggerHaptic('tick');
                      setShowAutoMergeWarning(false);
                    }}
                    className="w-9 h-9 rounded-full bg-slate-900/[0.05] hover:bg-slate-900/[0.1] dark:bg-white/[0.06] dark:hover:bg-white/[0.12] border border-slate-900/[0.08] dark:border-white/[0.08] flex items-center justify-center text-slate-700 dark:text-slate-200 cursor-pointer transition-colors shrink-0"
                  >
                    <SolarIcon icon={CloseCircleIcon} weight="Bold" size={15} />
                  </button>
                )}
              </div>

              {archivingBusy ? (
                <div className="flex-1 min-h-0 overflow-y-auto hide-scrollbar p-5 sm:p-6 pb-[max(1.5rem,env(safe-area-inset-bottom))] sm:pb-6 flex flex-col items-center justify-center space-y-4 text-center">
                <CircularGauge
                  percent={archiveProgress?.percent || 8}
                  size={74}
                  strokeWidth={5.5}
                  colorClass="text-slate-950 dark:text-white"
                  label={
                    <span className="text-xs font-mono font-medium text-slate-950 dark:text-white tabular-nums">
                      {archiveProgress?.percent || 8}%
                    </span>
                  }
                />

                <div className="space-y-1">
                  <h4 className="font-display text-sm font-medium text-slate-950 dark:text-white flex items-center justify-center gap-2">
                    <SolarIcon icon={RefreshIcon} size={14} className="animate-spin" />
                    <span>
                      {archiveProgress?.message ||
                        (lang === 'bn'
                          ? 'প্রোফাইল স্টেটমেন্ট আর্কাইভ হচ্ছে...'
                          : 'Archiving older statements across profiles...')}
                    </span>
                  </h4>
                  {archiveProgress && archiveProgress.total > 0 && (
                    <p className="text-xs font-mono text-slate-500 dark:text-slate-400">
                      {lang === 'bn'
                        ? `সর্বশেষ ${formatNumber(Number(keepCountInput) || 15, 'bn')}টি রেখে আর্কাইভ হয়েছে: ${formatNumber(archiveProgress.archivedSoFar, 'bn')}টি`
                        : `Keeping latest ${Number(keepCountInput) || 15} per profile · Archived: ${archiveProgress.archivedSoFar}`}
                    </p>
                  )}
                </div>

                <div className="w-full h-[5px] rounded-full bg-slate-900/[0.06] dark:bg-white/[0.08] overflow-hidden">
                  <div
                    className="h-full rounded-full progress-bar-texture bg-emerald-500/85 dark:bg-emerald-400/90 transition-all duration-300 ease-[cubic-bezier(0.22,1,0.36,1)]"
                    style={{ width: `${Math.max(8, archiveProgress?.percent || 8)}%` }}
                  />
                </div>

                <div className="flex items-center justify-between w-full text-xs text-slate-500 dark:text-slate-400 font-medium px-1 font-mono tabular-nums">
                  <span className="flex items-center gap-1">
                    <SolarIcon icon={ClockCircleIcon} size={14} />
                    <span>
                      {lang === 'bn' ? 'অতিবাহিত সময়:' : 'Elapsed:'}{' '}
                      {Math.floor(archiveElapsedSeconds / 60)}:
                      {String(archiveElapsedSeconds % 60).padStart(2, '0')}s
                    </span>
                  </span>
                  {archiveProgress && archiveProgress.total > 0 && (
                    <span>
                      {archiveProgress.current} / {archiveProgress.total}
                    </span>
                  )}
                </div>

                <div className="w-full p-3.5 surface-subcard border rounded-2xl text-xs text-slate-600 dark:text-slate-300 text-left">
                  {lang === 'bn'
                    ? 'দয়া করে অপেক্ষা করুন। প্রতিটি গ্রাহকের প্রোফাইল পরীক্ষা করে পুরনো লেনদেনগুলো আর্কাইভে সংরক্ষণ করা হচ্ছে।'
                    : 'Please wait while we scan each profile, keep the latest entries, and move older statements to their archive.'}
                </div>
              </div>
            ) : (
              <>
                <div className="flex-1 min-h-0 overflow-y-auto hide-scrollbar p-5 sm:p-6 space-y-3 text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                  <div className="p-4 rounded-2xl surface-subcard border space-y-2 text-slate-700 dark:text-slate-200 font-medium">
                    <p>
                      ·{' '}
                      {lang === 'bn'
                        ? `প্রতিটি গ্রাহকের খতিয়ানে শুধুমাত্র সর্বশেষ ${formatNumber(Number(keepCountInput) || 15, 'bn')}টি লেনদেন সক্রিয় থাকবে (প্রাথমিকভাবে ৫টি দৃশ্যমান থাকবে এবং বাকিগুলো 'আরও দেখুন' বাটনে থাকবে)।`
                        : `Only the latest ${Number(keepCountInput) || 15} transactions per customer will remain in the active ledger statement (5 visible initially, others behind 'Show More').`}
                    </p>
                    <p>
                      ·{' '}
                      {lang === 'bn'
                        ? 'পুরনো লেনদেনগুলো ডিলিট না হয়ে প্রতিটি প্রোফাইলের আর্কাইভে জমা থাকবে। আর্কাইভকৃত রেকর্ডগুলো ডাউনলোড করা যাবে কিন্তু এডিট করা যাবে না।'
                        : 'Older transactions are moved to each profile’s Archive. Archived records can be downloaded anytime but cannot be edited.'}
                    </p>
                    <p>
                      ·{' '}
                      {lang === 'bn'
                        ? 'গ্রাহকের বর্তমান বকেয়া বা ব্যালেন্স অপরিবর্তিত থাকবে এবং কোনো "Initial Balance Adjustment" এন্ট্রি তৈরি হবে না।'
                        : 'Customer balances remain unchanged without adding any "Initial Balance Adjustment" entry.'}
                    </p>
                  </div>

                  <div className="flex items-center justify-between gap-3 p-4 rounded-2xl surface-subcard border">
                    <div>
                      <span className="text-xs font-medium text-slate-900 dark:text-white block">
                        {lang === 'bn' ? 'সক্রিয় এন্ট্রি সীমা' : 'Active Entries to Keep'}
                      </span>
                      <span className="text-[11px] font-light text-slate-500 dark:text-slate-400">
                        {lang === 'bn' ? 'প্রতি প্রোফাইলে সর্বশেষ লেনদেন' : 'Latest entries kept per profile'}
                      </span>
                    </div>

                    <div className="inline-flex items-center gap-2 shrink-0 select-none">
                      <button
                        type="button"
                        onClick={() => {
                          triggerHaptic('tick');
                          const cur = snapToMultipleOfFive(keepCountInput, 15);
                          setKeepCountInput(String(Math.max(5, cur - 5)));
                        }}
                        className="w-8 h-8 rounded-full bg-white/60 hover:bg-white/90 dark:bg-white/[0.07] dark:hover:bg-white/[0.14] border border-slate-900/[0.08] dark:border-white/[0.08] flex items-center justify-center text-slate-700 dark:text-slate-200 active:scale-90 transition-all cursor-pointer"
                        aria-label="Decrease count"
                      >
                        <SolarIcon icon={MinusIcon} size={14} />
                      </button>
                      <span className="min-w-[2.25rem] text-center font-mono font-medium text-base text-slate-950 dark:text-white tabular-nums">
                        {formatNumber(snapToMultipleOfFive(keepCountInput, 15), lang)}
                      </span>
                      <button
                        type="button"
                        onClick={() => {
                          triggerHaptic('tick');
                          const cur = snapToMultipleOfFive(keepCountInput, 15);
                          setKeepCountInput(String(Math.min(500, cur + 5)));
                        }}
                        className="w-8 h-8 rounded-full bg-white/60 hover:bg-white/90 dark:bg-white/[0.07] dark:hover:bg-white/[0.14] border border-slate-900/[0.08] dark:border-white/[0.08] flex items-center justify-center text-slate-700 dark:text-slate-200 active:scale-90 transition-all cursor-pointer"
                        aria-label="Increase count"
                      >
                        <SolarIcon icon={AddCircleIcon} size={14} />
                      </button>
                    </div>
                  </div>
                </div>

                <div className="flex flex-col gap-2 px-5 sm:px-6 pt-3.5 pb-[max(1rem,env(safe-area-inset-bottom))] sm:pb-5 border-t border-slate-900/[0.06] dark:border-white/[0.06] bg-white/40 dark:bg-black/20 backdrop-blur-sm shrink-0">
                  <button
                    type="button"
                    disabled={archivingBusy}
                    onClick={async () => {
                      if (!resolvedUpdateAutoMerge) return;
                      const parsed = snapToMultipleOfFive(keepCountInput, 15);
                      setKeepCountInput(String(parsed));
                      setArchivingBusy(true);
                      setArchiveProgress({
                        percent: 5,
                        current: 0,
                        total: customers.length,
                        archivedSoFar: 0,
                        message: lang === 'bn' ? 'প্রোফাইল স্ক্যান করা হচ্ছে...' : 'Scanning customer profiles...'
                      });
                      triggerHaptic('double');
                      try {
                        const archivedCount = await resolvedUpdateAutoMerge(true, parsed, (p) => {
                          setArchiveProgress(p);
                        });
                        setShowAutoMergeWarning(false);
                        toast.success(
                          lang === 'bn'
                            ? `অটো-মার্জ চালু হয়েছে (${formatNumber(archivedCount, 'bn')}টি পুরনো এন্ট্রি আর্কাইভে স্থানান্তরিত)`
                            : `Auto-Merge enabled (${archivedCount} older entries moved to archive)`
                        );
                      } finally {
                        setArchivingBusy(false);
                        setArchiveProgress(null);
                      }
                    }}
                    className="w-full py-3 btn-modern-green font-medium rounded-full text-xs cursor-pointer touch-press"
                  >
                    {lang === 'bn'
                      ? 'অটো-মার্জ চালু করুন'
                      : 'Enable Auto-Merge'}
                  </button>

                  <button
                    type="button"
                    disabled={archivingBusy}
                    onClick={() => setShowAutoMergeWarning(false)}
                    className="w-full py-2.5 bg-white/55 hover:bg-white/85 dark:bg-white/[0.06] dark:hover:bg-white/[0.12] text-slate-800 dark:text-slate-200 font-medium rounded-full border border-slate-900/[0.08] dark:border-white/[0.08] text-xs cursor-pointer transition-colors"
                  >
                    {lang === 'bn' ? 'বাতিল করুন' : 'Cancel'}
                  </button>
                </div>
              </>
            )}
          </div>
          </div>
        </ModalPortal>
      )}

      {/* Edit Account Name Popup Modal */}
      {showEditNameModal && (
        <ModalPortal lockScroll={false}>
          <div className="fixed inset-0 z-[110] flex items-end sm:items-center justify-center p-3 sm:p-4 no-select overflow-hidden">
            <div
              className="absolute inset-0 bg-slate-950/30 dark:bg-black/42 animate-backdrop-blur"
              onClick={() => !savingDisplayName && setShowEditNameModal(false)}
            />
            <div className="relative z-10 w-full sm:max-w-md glass-modal rounded-[2rem] sm:rounded-3xl overflow-hidden shadow-2xl animate-slide-up">
              <div className="sm:hidden flex justify-center pt-3 pb-1">
                <div className="w-10 h-1 rounded-full bg-slate-900/15 dark:bg-white/20" />
              </div>

              <div className="px-6 pt-4 sm:pt-5 pb-3.5 flex items-center justify-between gap-3 border-b border-slate-900/[0.06] dark:border-white/[0.06]">
                <div className="flex items-center gap-2.5 min-w-0">
                  <div
                    className="w-9 h-9 rounded-full surface-subcard border flex items-center justify-center shrink-0"
                    style={{ color: 'var(--accent-color)' }}
                  >
                    <SolarIcon icon={PenNewSquareIcon} size={16} />
                  </div>
                  <div className="min-w-0">
                    <h3 className="font-display text-base font-medium text-slate-950 dark:text-white truncate">
                      {lang === 'bn' ? 'অ্যাকাউন্টের নাম পরিবর্তন' : 'Edit Account Name'}
                    </h3>
                    {resolvedAccountEmail && (
                      <p className="text-[11px] font-mono text-slate-500 dark:text-slate-400 truncate">
                        {resolvedAccountEmail}
                      </p>
                    )}
                  </div>
                </div>
                <button
                  type="button"
                  disabled={savingDisplayName}
                  onClick={() => {
                    triggerHaptic('tick');
                    setShowEditNameModal(false);
                  }}
                  className="w-8 h-8 rounded-full hover:bg-slate-900/10 dark:hover:bg-white/10 flex items-center justify-center text-slate-500 dark:text-slate-400 cursor-pointer transition-colors shrink-0"
                  aria-label={lang === 'bn' ? 'বন্ধ করুন' : 'Close'}
                >
                  <SolarIcon icon={CloseCircleIcon} weight="Bold" size={15} />
                </button>
              </div>

              <form onSubmit={handleSaveDisplayName} className="p-6 space-y-5 pb-[max(1.5rem,env(safe-area-inset-bottom))] sm:pb-6">
                <div className="space-y-2">
                  <label
                    htmlFor="settings-display-name-input"
                    className={lang === 'bn'
                      ? 'text-xs font-medium text-slate-700 dark:text-slate-200 block'
                      : 'micro-mono-label text-slate-500 dark:text-slate-400 font-medium block'}
                  >
                    {lang === 'bn' ? 'প্রোফাইল নাম' : 'Display Name'}
                  </label>
                  <input
                    id="settings-display-name-input"
                    type="text"
                    autoFocus
                    maxLength={60}
                    value={editNameInput}
                    onChange={(e) => setEditNameInput(e.target.value)}
                    placeholder={lang === 'bn' ? 'আপনার নাম লিখুন...' : 'Enter your name...'}
                    className="w-full px-4 py-3 rounded-2xl surface-subcard border border-slate-900/10 dark:border-white/12 text-sm font-normal text-slate-950 dark:text-white placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-[var(--accent-color)] transition-all select-text"
                  />
                </div>

                <div className="flex items-center gap-2.5 pt-1">
                  <button
                    type="button"
                    disabled={savingDisplayName}
                    onClick={() => {
                      triggerHaptic('tick');
                      setShowEditNameModal(false);
                    }}
                    className="flex-1 py-3 px-4 rounded-full bg-white/55 hover:bg-white/85 dark:bg-white/[0.06] dark:hover:bg-white/[0.12] text-slate-800 dark:text-slate-200 border border-slate-900/[0.08] dark:border-white/[0.08] font-medium text-xs cursor-pointer transition-colors touch-press"
                  >
                    {lang === 'bn' ? 'বাতিল' : 'Cancel'}
                  </button>
                  <button
                    type="submit"
                    disabled={savingDisplayName || !editNameInput.trim()}
                    className="flex-1 py-3 px-4 rounded-full sig-btn-surface border font-medium text-xs cursor-pointer transition-colors shadow-md disabled:opacity-50 disabled:cursor-not-allowed touch-press"
                  >
                    {savingDisplayName
                      ? (lang === 'bn' ? 'সংরক্ষণ হচ্ছে...' : 'Saving...')
                      : (lang === 'bn' ? 'সংরক্ষণ করুন' : 'Save Name')}
                  </button>
                </div>
              </form>
            </div>
          </div>
        </ModalPortal>
      )}

      {/* Reset All Data Verification Modal Flow (Layered Popups) */}
      {factoryResetModal.open && (
        <ModalPortal lockScroll={true}>
          {/* Popup 1: Reset All Data (Type RESET) */}
          <div className="fixed inset-0 z-[130] flex items-end sm:items-center justify-center p-3 sm:p-4 no-select overflow-hidden">
            <div
              className="absolute inset-0 bg-slate-950/35 dark:bg-black/52 animate-backdrop-blur"
              onClick={() => {
                if (factoryResetModal.stage === 'confirm') {
                  triggerHaptic('tick');
                  setFactoryResetModal({ open: false, confirmText: '', stage: 'confirm' });
                }
              }}
            />
            <div
              onClick={(e) => e.stopPropagation()}
              role="alertdialog"
              aria-modal="true"
              aria-label={lang === 'bn' ? 'সব ডাটা রিসেট' : 'Reset All Data'}
              className="relative z-10 w-full sm:max-w-md glass-modal rounded-[2rem] sm:rounded-3xl border overflow-hidden shadow-2xl animate-slide-up"
            >
              <div className="sm:hidden flex justify-center pt-3 pb-1">
                <div className="w-10 h-1 rounded-full bg-slate-900/15 dark:bg-white/20" />
              </div>

              <div className="px-6 pt-4 sm:pt-5 pb-3.5 flex items-center justify-between gap-3 border-b border-slate-900/[0.06] dark:border-white/[0.06]">
                <div className="flex items-center gap-2.5 min-w-0">
                  <div className="w-9 h-9 rounded-full bg-rose-500/12 text-rose-600 dark:text-rose-400 flex items-center justify-center shrink-0">
                    <SolarIcon icon={DangerTriangleIcon} className="w-4.5 h-4.5" />
                  </div>
                  <h3 className="font-display text-base font-medium text-slate-950 dark:text-white leading-snug">
                    {lang === 'bn' ? 'সব ডাটা রিসেট' : 'Reset All Data'}
                  </h3>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    triggerHaptic('tick');
                    setFactoryResetModal({ open: false, confirmText: '', stage: 'confirm' });
                  }}
                  className="w-8 h-8 rounded-full hover:bg-slate-900/10 dark:hover:bg-white/10 flex items-center justify-center text-slate-500 dark:text-slate-400 cursor-pointer transition-colors shrink-0"
                  aria-label={lang === 'bn' ? 'বন্ধ করুন' : 'Close'}
                >
                  <SolarIcon icon={CloseCircleIcon} weight="Bold" size={15} />
                </button>
              </div>

              <div className="p-6 space-y-4 pb-[max(1.5rem,env(safe-area-inset-bottom))] sm:pb-6">
                <div className="bg-rose-500/[0.08] border border-rose-500/20 rounded-2xl p-3.5 text-xs text-rose-700 dark:text-rose-300 leading-relaxed">
                  {lang === 'bn'
                    ? 'সতর্কতা: এটি আপনার সমস্ত গ্রাহক, ট্র্যাশ, লেনদেনের ইতিহাস, আর্কাইভ করা বিবরণী, রিমাইন্ডার, সঞ্চয় এবং কাস্টম ট্যাগ স্থায়ীভাবে মুছে ফেলবে।'
                    : 'Warning: This permanently wipes every customer, trash record, transaction, archived statement, reminder, reserve, and custom tag.'}
                </div>

                <div className="space-y-2">
                  <label
                    htmlFor="factory-reset-confirm-input"
                    className="text-[11px] font-medium text-rose-600 dark:text-rose-400 block leading-tight"
                  >
                    {lang === 'bn'
                      ? 'নিশ্চিত করতে নিচে "RESET" শব্দটি লিখুন:'
                      : 'Type "RESET" below to confirm:'}
                  </label>
                  <input
                    id="factory-reset-confirm-input"
                    type="text"
                    autoComplete="off"
                    value={factoryResetModal.confirmText}
                    onChange={(e) =>
                      setFactoryResetModal((prev) => ({ ...prev, confirmText: e.target.value }))
                    }
                    placeholder="RESET"
                    className="w-full px-3 py-2.5 bg-white/70 dark:bg-white/[0.06] border border-rose-500/40 rounded-full text-xs text-center font-mono font-medium tracking-widest text-rose-600 dark:text-rose-400 outline-none focus:border-rose-500"
                  />
                </div>

                <div className="flex flex-col gap-2 pt-1">
                  <button
                    type="button"
                    disabled={factoryResetModal.confirmText !== 'RESET' || !onFactoryReset}
                    onClick={() => {
                      if (factoryResetModal.confirmText !== 'RESET' || !onFactoryReset) return;
                      triggerHaptic('single');
                      setFactoryResetModal((prev) => ({ ...prev, stage: 'final_confirm' }));
                    }}
                    className="w-full py-3 btn-modern-red font-medium rounded-full text-xs flex items-center justify-center cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed touch-press"
                  >
                    {lang === 'bn' ? 'সব ডাটা রিসেট করুন' : 'Reset All Data'}
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      triggerHaptic('tick');
                      setFactoryResetModal({ open: false, confirmText: '', stage: 'confirm' });
                    }}
                    className="w-full py-2.5 bg-white/55 hover:bg-white/85 dark:bg-white/[0.06] dark:hover:bg-white/[0.12] text-slate-800 dark:text-slate-200 font-medium rounded-full border border-slate-900/[0.08] dark:border-white/[0.08] text-xs cursor-pointer transition-colors"
                  >
                    {lang === 'bn' ? 'বাতিল' : 'Cancel'}
                  </button>
                </div>
              </div>
            </div>
          </div>
        </ModalPortal>
      )}

      {/* Popup 2 (Layered on top of Popup 1): Final Confirmation / Biometric / Loading Spinner */}
      {factoryResetModal.open && factoryResetModal.stage !== 'confirm' && (
        <ModalPortal lockScroll={true}>
          <div className="fixed inset-0 z-[140] flex items-end sm:items-center justify-center p-3 sm:p-4 no-select overflow-hidden">
            <div
              className="absolute inset-0 bg-slate-950/48 dark:bg-black/68 animate-backdrop-blur"
              onClick={() => {
                if (factoryResetModal.stage === 'final_confirm') {
                  triggerHaptic('tick');
                  setFactoryResetModal((prev) => ({ ...prev, stage: 'confirm' }));
                }
              }}
            />
            <div
              onClick={(e) => e.stopPropagation()}
              role="alertdialog"
              aria-modal="true"
              aria-label={
                factoryResetModal.stage === 'final_confirm'
                  ? (lang === 'bn' ? 'ডাটা রিসেট নিশ্চিত করুন' : 'Confirm Reset Data')
                  : (lang === 'bn' ? 'সব ডাটা রিসেট' : 'Reset All Data')
              }
              className="relative z-10 w-full sm:max-w-sm glass-modal rounded-[2rem] sm:rounded-3xl border overflow-hidden shadow-2xl animate-slide-up"
            >
              <div className="sm:hidden flex justify-center pt-3 pb-1">
                <div className="w-10 h-1 rounded-full bg-slate-900/15 dark:bg-white/20" />
              </div>

              {factoryResetModal.stage === 'final_confirm' ? (
                <>
                  <div className="px-6 pt-4 sm:pt-5 pb-3.5 flex items-center justify-between gap-3 border-b border-slate-900/[0.06] dark:border-white/[0.06]">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <div className="w-9 h-9 rounded-full bg-rose-500/12 text-rose-600 dark:text-rose-400 flex items-center justify-center shrink-0">
                        <SolarIcon icon={DangerTriangleIcon} className="w-4.5 h-4.5" />
                      </div>
                      <h3 className="font-display text-base font-medium text-slate-950 dark:text-white truncate">
                        {lang === 'bn' ? 'ডাটা রিসেট নিশ্চিত করুন' : 'Confirm Reset Data'}
                      </h3>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        triggerHaptic('tick');
                        setFactoryResetModal((prev) => ({ ...prev, stage: 'confirm' }));
                      }}
                      className="w-8 h-8 rounded-full hover:bg-slate-900/10 dark:hover:bg-white/10 flex items-center justify-center text-slate-500 dark:text-slate-400 cursor-pointer transition-colors shrink-0"
                      aria-label={lang === 'bn' ? 'বন্ধ করুন' : 'Close'}
                    >
                      <SolarIcon icon={CloseCircleIcon} weight="Bold" size={15} />
                    </button>
                  </div>

                  <div className="p-6 space-y-4 pb-[max(1.5rem,env(safe-area-inset-bottom))] sm:pb-6">
                    <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                      <span className="font-medium text-rose-600 dark:text-rose-400">
                        {lang === 'bn' ? 'এই কাজটি পূর্বাবস্থায় ফেরানো যাবে না।' : 'This action cannot be undone.'}
                      </span>{' '}
                      {lang === 'bn'
                        ? 'আপনি নিশ্চিত করলে আপনার সমস্ত খাতা, গ্রাহক, লেনদেনের ইতিহাস, রিমাইন্ডার এবং সঞ্চয় স্থায়ীভাবে মুছে যাবে।'
                        : 'Confirming now will permanently erase your entire ledger including all customers, transactions, reminders, and reserves.'}
                    </p>

                    {isBiometricEnabled(userId || settings?.uid) && (
                      <div className="flex items-center gap-2 text-[11.5px] text-slate-600 dark:text-slate-300 bg-slate-900/[0.03] dark:bg-white/[0.04] rounded-2xl px-3.5 py-2.5">
                        <SolarIcon icon={FingerprintIcon} className="w-4 h-4 text-rose-500 shrink-0" />
                        <span>
                          {lang === 'bn'
                            ? 'এর পরের ধাপে বায়োমেট্রিক যাচাইকরণ প্রয়োজন হবে।'
                            : 'Biometric verification will open next before resetting.'}
                        </span>
                      </div>
                    )}

                    <div className="flex flex-col gap-2 pt-1">
                      <button
                        type="button"
                        disabled={!onFactoryReset}
                        onClick={async () => {
                          if (!onFactoryReset) return;
                          triggerHaptic('double');
                          const targetUid = userId || settings?.uid;
                          if (isBiometricEnabled(targetUid)) {
                            setFactoryResetModal((prev) => ({ ...prev, stage: 'biometric' }));
                            const bioResult = await verifyBiometricCredential(targetUid);
                            if (!bioResult.success) {
                              toast.error(
                                lang === 'bn'
                                  ? 'বায়োমেট্রিক যাচাই ব্যর্থ বা বাতিল হয়েছে। ডাটা রিসেট বাতিল করা হলো।'
                                  : 'Reset cancelled — biometric verification required.'
                              );
                              setFactoryResetModal({ open: false, confirmText: '', stage: 'confirm' });
                              return;
                            }
                          }

                          setFactoryResetModal((prev) => ({ ...prev, stage: 'resetting' }));
                          try {
                            await onFactoryReset();
                            triggerHaptic('double');
                            toast.success(
                              lang === 'bn'
                                ? 'সব ডাটা সফলভাবে রিসেট করা হয়েছে!'
                                : 'All ledger data has been reset.'
                            );
                            setFactoryResetModal({ open: false, confirmText: '', stage: 'confirm' });
                            onRedirectHome?.();
                          } catch (err) {
                            console.error('Reset all data failed:', err);
                            toast.error(
                              lang === 'bn'
                                ? 'ডাটা রিসেট করতে সমস্যা হয়েছে!'
                                : 'Failed to reset data!'
                            );
                            setFactoryResetModal({ open: false, confirmText: '', stage: 'confirm' });
                          }
                        }}
                        className="w-full py-3 btn-modern-red font-medium rounded-full text-xs flex items-center justify-center cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed touch-press"
                      >
                        {lang === 'bn' ? 'হ্যাঁ, সব ডাটা রিসেট করুন' : 'Reset All Data'}
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          triggerHaptic('tick');
                          setFactoryResetModal((prev) => ({ ...prev, stage: 'confirm' }));
                        }}
                        className="w-full py-2.5 bg-white/55 hover:bg-white/85 dark:bg-white/[0.06] dark:hover:bg-white/[0.12] text-slate-800 dark:text-slate-200 font-medium rounded-full border border-slate-900/[0.08] dark:border-white/[0.08] text-xs cursor-pointer transition-colors"
                      >
                        {lang === 'bn' ? 'বাতিল' : 'Cancel'}
                      </button>
                    </div>
                  </div>
                </>
              ) : factoryResetModal.stage === 'biometric' ? (
                <div className="p-6 text-center space-y-3 pb-[max(1.5rem,env(safe-area-inset-bottom))] sm:pb-6">
                  <div className="w-16 h-16 rounded-full bg-rose-500/10 border border-rose-500/25 mx-auto flex items-center justify-center text-rose-600 dark:text-rose-400 animate-pulse">
                    <SolarIcon icon={FingerprintIcon} className="w-8 h-8" />
                  </div>
                  <div className="text-sm font-medium text-slate-950 dark:text-white">
                    {lang === 'bn' ? 'বায়োমেট্রিক যাচাইকরণ চলছে...' : 'Biometric Verification Required'}
                  </div>
                  <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
                    {lang === 'bn'
                      ? 'সব ডাটা মুছে ফেলা নিশ্চিত করতে ফিঙ্গারপ্রিন্ট বা ফেস আইডি যাচাই করুন।'
                      : 'Confirm with your Fingerprint or Face ID to reset all data.'}
                  </p>
                </div>
              ) : (
                <div className="p-8 text-center space-y-3.5 pb-[max(1.75rem,env(safe-area-inset-bottom))] sm:pb-8">
                  <div className="w-12 h-12 rounded-full border-2 border-rose-500/20 border-t-rose-600 dark:border-rose-400/20 dark:border-t-rose-400 mx-auto animate-spin" />
                  <div className="text-sm font-medium text-slate-950 dark:text-white">
                    {lang === 'bn' ? 'সব ডাটা রিসেট হচ্ছে...' : 'Resetting all data...'}
                  </div>
                </div>
              )}
            </div>
          </div>
        </ModalPortal>
      )}

      {/* Privacy Policy & Terms of Use Modal */}
      {legalModal && (
        <ModalPortal lockScroll={true}>
          <div
            className="fixed inset-0 z-[115] flex items-end sm:items-center justify-center p-3 sm:p-4 no-select overflow-hidden overscroll-none"
            onTouchMove={(e) => {
              if (e.target === e.currentTarget) e.preventDefault();
            }}
          >
            <div
              className="absolute inset-0 bg-slate-950/32 dark:bg-black/48 animate-backdrop-blur"
              onClick={() => setLegalModal(null)}
            />
            <div
              onClick={(e) => e.stopPropagation()}
              className="animate-slide-up relative z-10 glass-modal w-full sm:max-w-lg rounded-[2rem] sm:rounded-3xl border shadow-2xl overflow-hidden flex flex-col max-h-[86dvh]"
            >
              <div className="flex justify-center pt-2.5 pb-1 sm:hidden shrink-0">
                <div className="w-10 h-1 bg-slate-400/40 dark:bg-white/20 rounded-full" />
              </div>

              <div className="px-5 py-4 border-b border-slate-900/[0.06] dark:border-white/[0.06] flex items-center justify-between gap-3 shrink-0">
                <h3 className="font-display text-base font-medium text-slate-950 dark:text-white truncate">
                  {legalModal === 'privacy'
                    ? (lang === 'bn' ? 'গোপনীয়তা নীতি' : 'Privacy Policy')
                    : (lang === 'bn' ? 'ব্যবহারের শর্তাবলি' : 'Terms of Use')}
                </h3>
                <button
                  type="button"
                  onClick={() => {
                    triggerHaptic('tick');
                    setLegalModal(null);
                  }}
                  className="w-8 h-8 rounded-full bg-slate-900/[0.05] hover:bg-slate-900/[0.1] dark:bg-white/[0.06] dark:hover:bg-white/[0.12] text-slate-700 dark:text-white flex items-center justify-center cursor-pointer shrink-0 transition-colors"
                  aria-label="Close"
                >
                  <SolarIcon icon={CloseCircleIcon} weight="Bold" className="w-4 h-4" />
                </button>
              </div>

              <div className="p-5 overflow-y-auto hide-scrollbar space-y-4 text-xs leading-relaxed text-slate-700 dark:text-slate-300 select-text pb-[max(1.5rem,env(safe-area-inset-bottom))] sm:pb-5">
                {legalModal === 'privacy' ? (
                  lang === 'bn' ? (
                    <>
                      <p>
                        CLYDE আপনার ব্যবসায়িক ও ব্যক্তিগত হিসাবের গোপনীয়তাকে সর্বোচ্চ গুরুত্ব দেয়। এই নীতিমালায় সহজভাবে ব্যাখ্যা করা হয়েছে আপনার তথ্য কীভাবে সংরক্ষিত, ব্যবহৃত এবং সুরক্ষিত থাকে।
                      </p>
                      <div className="space-y-1">
                        <h4 className="font-display font-medium text-slate-950 dark:text-white text-[13px]">১. আপনার তথ্যের মালিকানা</h4>
                        <p>আপনার যোগ করা সকল গ্রাহকের নাম, ফোন নম্বর, লেনদেন, নোট, লক্ষ্যমাত্রা এবং পেমেন্ট বিবরণী সম্পূর্ণভাবে আপনার নিজস্ব। আমরা কখনোই আপনার ব্যক্তিগত বা ব্যবসায়িক তথ্য বিক্রি, ভাড়া বা বিজ্ঞাপনদাতাদের সাথে বিনিময় করি না।</p>
                      </div>
                      <div className="space-y-1">
                        <h4 className="font-display font-medium text-slate-950 dark:text-white text-[13px]">২. তথ্য সংরক্ষণ ও সুরক্ষা</h4>
                        <p>আপনার খতিয়ানের তথ্য নিরাপদ ও ব্যক্তিগতভাবে আপনার অ্যাকাউন্টের সাথে সংযুক্ত রাখা হয় যাতে অন্য কোনো ব্যবহারকারী তা দেখতে না পারে। নির্বিঘ্ন ব্যবহারের জন্য কিছু পছন্দ ও ক্যাশ করা তথ্য আপনার নিজস্ব ডিভাইসেও সংরক্ষিত থাকতে পারে।</p>
                      </div>
                      <div className="space-y-1">
                        <h4 className="font-display font-medium text-slate-950 dark:text-white text-[13px]">৩. ডিভাইস অনুমতি, ভয়েস লগ ও নিরাপত্তা</h4>
                        <p>কন্টাক্ট বাছাই, প্রোফাইল ছবি, নোটিফিকেশন, মাইক্রোফোন (ভয়েস লগ), অথবা বায়োমেট্রিক লকের মতো সুবিধা কেবল আপনার স্পষ্ট অনুমতির ভিত্তিতেই কাজ করে। CLYDE কখনোই আপনার ভয়েস লগ বা অডিও রেকর্ড সংগ্রহ, সংরক্ষণ বা সার্ভারে জমা রাখে না—কথার টেক্সট কেবল তাৎক্ষণিকভাবে লেনদেনের ঘর পূরণের জন্য স্থানীয়ভাবে প্রক্রিয়াকরণ করেই সাথে সাথে মুছে ফেলা হয়।</p>
                      </div>
                      <div className="space-y-1">
                        <h4 className="font-display font-medium text-slate-950 dark:text-white text-[13px]">৪. ব্যাকআপ ও মুছে ফেলার অধিকার</h4>
                        <p>আপনি যেকোনো সময় আপনার সম্পূর্ণ হিসাব ব্যাকআপ হিসেবে সংরক্ষণ করতে পারেন। একইভাবে, ট্র্যাশ থেকে স্থায়ীভাবে মুছে ফেলা বা সেটিংসের মাধ্যমে সম্পূর্ণ ডাটা রিসেট করে নিজের তথ্য নিয়ন্ত্রণ করার পূর্ণ অধিকার আপনার রয়েছে।</p>
                      </div>
                      <div className="space-y-1">
                        <h4 className="font-display font-medium text-slate-950 dark:text-white text-[13px]">৫. নীতিমালার পরিবর্তন</h4>
                        <p>সেবার মানোন্নয়নের প্রয়োজনে এই গোপনীয়তা নীতিমালা সময়ে সময়ে হালনাগাদ হতে পারে। যেকোনো গুরুত্বপূর্ণ পরিবর্তন অ্যাপের এই অংশে প্রকাশ করা হবে।</p>
                      </div>
                    </>
                  ) : (
                    <>
                      <p>
                        CLYDE is designed with privacy and discretion at its core. This policy explains in plain terms how your account information and ledger records are handled, stored, and protected.
                      </p>
                      <div className="space-y-1">
                        <h4 className="font-display font-medium text-slate-950 dark:text-white text-[13px]">1. Ownership of Your Data</h4>
                        <p>Every customer profile, transaction entry, note, reminder, savings target, and payment detail you enter belongs exclusively to you. CLYDE never sells, rents, or trades your personal or business records to third parties or advertisers.</p>
                      </div>
                      <div className="space-y-1">
                        <h4 className="font-display font-medium text-slate-950 dark:text-white text-[13px]">2. Storage & Protection</h4>
                        <p>Your records are kept private to your account and separated from other users. To keep your workspace responsive and reliable, preferences and temporary working copies may also be stored directly on your device.</p>
                      </div>
                      <div className="space-y-1">
                        <h4 className="font-display font-medium text-slate-950 dark:text-white text-[13px]">3. Optional Device Features & Voice Log</h4>
                        <p>Features such as contact picking, profile photos, scheduled reminders, microphone access for Voice Log, and biometric verification operate only when you choose to enable or interact with them. Biometric checks are handled directly by your device. CLYDE does not collect, record, or store any voice logs or audio—speech transcripts are processed strictly in real time to populate the confirmation form and are immediately deleted when you confirm, cancel, or close the popup.</p>
                      </div>
                      <div className="space-y-1">
                        <h4 className="font-display font-medium text-slate-950 dark:text-white text-[13px]">4. Export & Deletion Control</h4>
                        <p>You remain in full control of your ledger history. You can download a backup copy of your records at any time, restore deleted customers within the retention window, or permanently clear your workspace data directly from Settings.</p>
                      </div>
                      <div className="space-y-1">
                        <h4 className="font-display font-medium text-slate-950 dark:text-white text-[13px]">5. Policy Updates</h4>
                        <p>We may update this Privacy Policy periodically as features evolve. Any meaningful updates will be reflected directly within this section of the app.</p>
                      </div>
                    </>
                  )
                ) : (
                  lang === 'bn' ? (
                    <>
                      <p>
                        CLYDE ব্যবহারের মাধ্যমে আপনি নিচের সহজ ও স্বচ্ছ শর্তাবলিতে সম্মত হচ্ছেন। এই শর্তাবলি আপনাকে এবং আপনার হিসাবকে সুরক্ষিত ও সুশৃঙ্খল রাখতে প্রণীত।
                      </p>
                      <div className="space-y-1">
                        <h4 className="font-display font-medium text-slate-950 dark:text-white text-[13px]">১. সেবার উদ্দেশ্য</h4>
                        <p>CLYDE একটি আধুনিক ডিজিটাল হিসাবরক্ষণ ও রেকর্ড ব্যবস্থাপনার সহায়ক অ্যাপ। এটি দৈনন্দিন লেনদেন, বকেয়া, পরিশোধ এবং ব্যক্তিগত লক্ষ্যমাত্রা সাজিয়ে রাখতে সাহায্য করে।</p>
                      </div>
                      <div className="space-y-1">
                        <h4 className="font-display font-medium text-slate-950 dark:text-white text-[13px]">২. হিসাব ও তথ্যের নির্ভুলতা</h4>
                        <p>অ্যাপের প্রতিটি হিসাব ও সারাংশ আপনার প্রদত্ত তথ্যের ভিত্তিতে যত্নসহকারে প্রস্তুত করা হয়। ভয়েস লগের মাধ্যমে তৈরি খসড়া এন্ট্রিগুলো সংরক্ষণের আগে আপনার নিজ হাতে যাচাই ও নিশ্চিত করে নেওয়া আবশ্যক; CLYDE কোনো ভয়েস লগ সংরক্ষণ করে না এবং প্রক্রিয়াকরণ শেষেই তা মুছে ফেলে। আনুষ্ঠানিক অডিট, কর দাখিল বা আইনি প্রয়োজনের ক্ষেত্রে গুরুত্বপূর্ণ অঙ্কগুলো নিজ দায়িত্বে যাচাই করে নেওয়ার পরামর্শ দেওয়া হয়।</p>
                      </div>
                      <div className="space-y-1">
                        <h4 className="font-display font-medium text-slate-950 dark:text-white text-[13px]">৩. ব্যবহারকারীর দায়িত্ব ও ব্যাকআপ</h4>
                        <p>আপনার অ্যাকাউন্টের নিরাপত্তা বজায় রাখা এবং গুরুত্বপূর্ণ লেনদেনের নিয়মিত ব্যাকআপ সংরক্ষণ করা আপনার দায়িত্ব। স্থায়ীভাবে মুছে ফেলা বা রিসেট করার আগে ব্যাকআপ কপি রেখে দিলে আপনার তথ্য সর্বদা নিরাপদ থাকবে।</p>
                      </div>
                      <div className="space-y-1">
                        <h4 className="font-display font-medium text-slate-950 dark:text-white text-[13px]">৪. যথাযথ ব্যবহার</h4>
                        <p>আইনসম্মত ব্যক্তিগত বা ব্যবসায়িক হিসাব সংরক্ষণের উদ্দেশ্যেই অ্যাপটি ব্যবহার করা উচিত। কোনো বেআইনি কার্যক্রম, প্রতারণা বা অন্যের ক্ষতিসাধনের উদ্দেশ্যে এই সেবা ব্যবহার করা যাবে না।</p>
                      </div>
                      <div className="space-y-1">
                        <h4 className="font-display font-medium text-slate-950 dark:text-white text-[13px]">৫. হালনাগাদ ও ধারাবাহিক উন্নয়ন</h4>
                        <p>অভিজ্ঞতা আরও উন্নত করতে আমরা নিয়মিত নতুন সুবিধা ও কর্মক্ষমতা উন্নয়ন যুক্ত করি। প্রয়োজন অনুসারে এই শর্তাবলিও হালনাগাদ হতে পারে, এবং পরবর্তী ব্যবহারের মাধ্যমে হালনাগাদ শর্তাবলি প্রযোজ্য হবে।</p>
                      </div>
                    </>
                  ) : (
                    <>
                      <p>
                        By accessing or using CLYDE, you agree to these straightforward Terms of Use. They are written to keep your experience clear, dependable, and fair.
                      </p>
                      <div className="space-y-1">
                        <h4 className="font-display font-medium text-slate-950 dark:text-white text-[13px]">1. Purpose of the Workspace</h4>
                        <p>CLYDE is a digital ledger and record-keeping tool designed to help you organize customer balances, payments, statements, reminders, and personal financial goals with clarity.</p>
                      </div>
                      <div className="space-y-1">
                        <h4 className="font-display font-medium text-slate-950 dark:text-white text-[13px]">2. Record Accuracy & Voice Log Review</h4>
                        <p>CLYDE processes entries and summaries carefully based on the figures you confirm. Draft entries created via Voice Log must be reviewed before you slide to save; voice logs and audio are never collected or stored by CLYDE and are immediately deleted after processing. For formal accounting, tax filing, or legal documentation, please verify generated totals and statements independently.</p>
                      </div>
                      <div className="space-y-1">
                        <h4 className="font-display font-medium text-slate-950 dark:text-white text-[13px]">3. Account Responsibility & Backups</h4>
                        <p>You are responsible for keeping your device and sign-in credentials secure, and for maintaining periodic backup copies of your records—especially before performing permanent deletions or resetting workspace data.</p>
                      </div>
                      <div className="space-y-1">
                        <h4 className="font-display font-medium text-slate-950 dark:text-white text-[13px]">4. Acceptable Use</h4>
                        <p>You agree to use CLYDE solely for lawful personal or business record keeping and not to misuse the service in any way that interferes with normal operation or violates applicable laws.</p>
                      </div>
                      <div className="space-y-1">
                        <h4 className="font-display font-medium text-slate-950 dark:text-white text-[13px]">5. Updates & Availability</h4>
                        <p>We continuously refine CLYDE to improve speed, clarity, and reliability. Features and these Terms of Use may be updated over time, and continuing to use the workspace signifies acceptance of the latest version.</p>
                      </div>
                    </>
                  )
                )}
                <p className="pt-2 text-[11px] text-slate-400 dark:text-slate-500">
                  {lang === 'bn' ? 'সর্বশেষ হালনাগাদ: ডিসেম্বর ২০২৬' : 'Effective Date: December 2026'}
                </p>
              </div>

              <div className="px-5 py-3.5 border-t border-slate-900/[0.06] dark:border-white/[0.06] flex justify-end shrink-0">
                <button
                  type="button"
                  onClick={() => {
                    triggerHaptic('single');
                    setLegalModal(null);
                  }}
                  className="px-5 py-2.5 sig-btn-surface border font-medium text-xs rounded-full cursor-pointer transition-colors touch-press"
                >
                  {lang === 'bn' ? 'বন্ধ করুন' : 'Close'}
                </button>
              </div>
            </div>
          </div>
        </ModalPortal>
      )}

      <ManageTagsModal
        isOpen={showManageTagsModal}
        onClose={() => setShowManageTagsModal(false)}
        lang={lang}
        tagConfig={effectiveTagConfig}
        onSaveTagConfig={saveTagConfig || (async () => {})}
      />
    </div>
  );
});

export default SettingsManager;
