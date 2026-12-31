import React, { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import {
  CloseCircleIcon,
  SoundwaveIcon,
  RestartIcon,
  UserIcon,
  CardIcon,
  KeyboardIcon,
  CheckCircleIcon,
  ArrowRightUpIcon,
  ArrowLeftDownIcon,
} from '@solar-icons/react/dynamic';
import { motion } from 'motion/react';
import { toast } from 'sonner';
import type { Customer, Transaction } from '../types';
import type { Language } from '../lib/translations';
import { useCurrency } from '../lib/currency';
import { useTagConfig, TagPickerBar, getTagDefaultDescription } from '../lib/tagSystem';
import { parseVoiceTranscript, type VoiceAccountFilter } from '../lib/voiceLogParser';
import { SolarIcon } from './SolarIcon';
import ModalPortal from './ModalPortal';
import SlideToConfirmBar from './SlideToConfirmBar';
import SlidableSegmentedControl from './SlidableSegmentedControl';
import { NativeCustomerPicker, NativeDatePicker } from './NativePickers';
import { getTodayDateStr, buildTransactionDateFromStr } from './TransactionDatePicker';
import { dismissCustomKeypad, useNumpadInputMode } from './CalculatorKeypad';
import { triggerHaptic } from '../lib/haptics';
import { useBackLayer } from '../lib/backNavigation';

type TransactionType = Transaction['type'];

interface VoiceLogModalProps {
  isOpen: boolean;
  onClose: () => void;
  onOpenManual: () => void;
  customers: Customer[];
  transactions: Transaction[];
  addTransaction: (
    customerId: string,
    type: TransactionType,
    amount: number,
    description: string,
    date?: Date,
    fallbackCustomer?: Customer,
    tag?: string,
    customIcon?: string
  ) => Promise<void>;
  lang: Language;
  preselectedCustomerId?: string;
  previewStage?: 'listening' | 'review' | 'unsupported' | null;
}

type VoiceStage = 'listening' | 'review' | 'unsupported' | 'error';

function toLocalDateInputValue(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export default function VoiceLogModal({
  isOpen,
  onClose,
  onOpenManual,
  customers,
  transactions,
  addTransaction,
  lang,
  preselectedCustomerId,
  previewStage = null,
}: VoiceLogModalProps) {
  const { symbol: currencySymbol } = useCurrency();
  const tagConfig = useTagConfig();
  const numpadDecimalMode = useNumpadInputMode('decimal');

  const [stage, setStage] = useState<VoiceStage>('listening');
  const [speechLang, setSpeechLang] = useState<'en-US' | 'bn-BD'>(lang === 'bn' ? 'bn-BD' : 'en-US');
  const [liveTranscript, setLiveTranscript] = useState('');
  const [errorText, setErrorText] = useState('');

  // Editable verification fields (all wiped immediately on close/cancel/confirm)
  const [accountType, setAccountType] = useState<VoiceAccountFilter>('customer');
  const [txType, setTxType] = useState<TransactionType>('due');
  const [selectedCustomerId, setSelectedCustomerId] = useState<string>('');
  const [matchScore, setMatchScore] = useState<number>(0);
  const [amountInput, setAmountInput] = useState('');
  const [description, setDescription] = useState('');
  const [selectedTag, setSelectedTag] = useState<string | null>(null);
  const [selectedCustomIcon, setSelectedCustomIcon] = useState<string | null>(null);
  const [dateStr, setDateStr] = useState(() => getTodayDateStr());
  const [isSaving, setIsSaving] = useState(false);

  const recognitionRef = useRef<any>(null);
  const transcriptBufferRef = useRef('');
  const silenceTimerRef = useRef<number | null>(null);
  const stageRef = useRef<VoiceStage>('listening');
  stageRef.current = stage;

  const activeCustomers = useMemo(
    () => customers.filter((c) => !c.isDeleted),
    [customers]
  );

  // Strict account type filtering for NativeCustomerPicker:
  // Client -> only non-card accounts; Card -> only credit_card accounts.
  const typedCustomers = useMemo(
    () =>
      activeCustomers.filter((c) =>
        accountType === 'credit_card'
          ? c.accountType === 'credit_card'
          : c.accountType !== 'credit_card'
      ),
    [activeCustomers, accountType]
  );

  const clearAllVoiceData = useCallback(() => {
    dismissCustomKeypad();
    if (silenceTimerRef.current !== null) {
      window.clearTimeout(silenceTimerRef.current);
      silenceTimerRef.current = null;
    }
    if (recognitionRef.current) {
      try {
        recognitionRef.current.onresult = null;
        recognitionRef.current.onerror = null;
        recognitionRef.current.onend = null;
        recognitionRef.current.abort();
      } catch {}
      recognitionRef.current = null;
    }
    transcriptBufferRef.current = '';
    setStage('listening');
    setLiveTranscript('');
    setErrorText('');
    setAccountType('customer');
    setTxType('due');
    setSelectedCustomerId('');
    setMatchScore(0);
    setAmountInput('');
    setDescription('');
    setSelectedTag(null);
    setSelectedCustomIcon(null);
    setDateStr(getTodayDateStr());
    setIsSaving(false);
  }, []);

  const handleCloseClean = useCallback(() => {
    clearAllVoiceData();
    onClose();
  }, [clearAllVoiceData, onClose]);

  useBackLayer(isOpen, handleCloseClean);

  const applyPreviewData = useCallback(
    (mode: 'listening' | 'review' | 'unsupported', defaultSpeechLang: 'en-US' | 'bn-BD') => {
      if (mode === 'unsupported') {
        setLiveTranscript('');
        setErrorText('');
        setStage('unsupported');
        return;
      }
      if (mode === 'listening') {
        const sample =
          defaultSpeechLang === 'bn-BD'
            ? 'রহিমকে ৫০০ টাকা বাকি গতকাল কফির জন্য'
            : 'Add 500 to Wahid yesterday for coffee';
        transcriptBufferRef.current = sample;
        setLiveTranscript(sample);
        setErrorText('');
        setStage('listening');
        return;
      }
      const sampleCustomer = activeCustomers.find((c) => c.accountType !== 'credit_card') || activeCustomers[0];
      const sampleName = sampleCustomer?.name || (lang === 'bn' ? 'ওয়াহিদ' : 'Wahid');
      const sample =
        lang === 'bn'
          ? `${sampleName} ৫০০ টাকা বাকি গতকাল কফির জন্য`
          : `Add 500 to ${sampleName} yesterday for coffee`;
      const parsed = parseVoiceTranscript(sample, activeCustomers, tagConfig, transactions);
      const yesterday = new Date();
      yesterday.setDate(yesterday.getDate() - 1);
      transcriptBufferRef.current = '';
      setLiveTranscript(sample);
      const nextAcctType: VoiceAccountFilter =
        sampleCustomer?.accountType === 'credit_card' ? 'credit_card' : parsed.accountType;
      setAccountType(nextAcctType);
      setTxType('due');
      setSelectedCustomerId(parsed.customerId || sampleCustomer?.id || '');
      setMatchScore(parsed.customerId ? parsed.matchScore : sampleCustomer ? 0.92 : 0);
      setAmountInput('500');
      setDescription(parsed.description || (lang === 'bn' ? 'কফি' : 'Coffee'));
      setSelectedTag(parsed.tagId);
      setSelectedCustomIcon(null);
      setDateStr(toLocalDateInputValue(yesterday));
      setStage('review');
    },
    [activeCustomers, tagConfig, transactions, lang]
  );

  const finalizeAndParse = useCallback(
    (finalText: string) => {
      if (silenceTimerRef.current !== null) {
        window.clearTimeout(silenceTimerRef.current);
        silenceTimerRef.current = null;
      }
      if (recognitionRef.current) {
        try {
          recognitionRef.current.onresult = null;
          recognitionRef.current.onerror = null;
          recognitionRef.current.onend = null;
          recognitionRef.current.stop();
        } catch {}
        recognitionRef.current = null;
      }

      const text = finalText.trim();
      if (!text) {
        setStage('error');
        setErrorText(
          lang === 'bn'
            ? 'কোনো কথা শোনা যায়নি। আবার চেষ্টা করুন।'
            : 'No speech detected. Please try again.'
        );
        return;
      }

      const parsed = parseVoiceTranscript(text, activeCustomers, tagConfig, transactions);
      transcriptBufferRef.current = '';
      setLiveTranscript(text);
      setAccountType(parsed.accountType);
      setTxType(parsed.type);

      if (parsed.customerId) {
        setSelectedCustomerId(parsed.customerId);
        setMatchScore(parsed.matchScore);
      } else if (parsed.accountType === 'credit_card') {
        // Explicit "card" spoken without account name: keep Card selected, do NOT pick a non-card preselected customer
        const pre = preselectedCustomerId
          ? activeCustomers.find((c) => c.id === preselectedCustomerId && c.accountType === 'credit_card')
          : undefined;
        setSelectedCustomerId(pre?.id || '');
        setMatchScore(0);
      } else if (preselectedCustomerId && activeCustomers.some((c) => c.id === preselectedCustomerId)) {
        const pre = activeCustomers.find((c) => c.id === preselectedCustomerId);
        setSelectedCustomerId(preselectedCustomerId);
        setAccountType(pre?.accountType === 'credit_card' ? 'credit_card' : 'customer');
        setMatchScore(0);
      } else {
        setSelectedCustomerId('');
        setMatchScore(0);
      }

      setAmountInput(parsed.amount !== null ? String(parsed.amount) : '');
      setDescription(parsed.description || '');
      setSelectedTag(parsed.tagId);
      setSelectedCustomIcon(null);
      setDateStr(toLocalDateInputValue(parsed.date));
      setStage('review');
      triggerHaptic('single');
    },
    [activeCustomers, tagConfig, transactions, preselectedCustomerId, lang]
  );

  const startListening = useCallback(
    (targetLang: 'en-US' | 'bn-BD') => {
      if (recognitionRef.current) {
        try {
          recognitionRef.current.onresult = null;
          recognitionRef.current.onerror = null;
          recognitionRef.current.onend = null;
          recognitionRef.current.abort();
        } catch {}
        recognitionRef.current = null;
      }

      const SpeechRecognitionCtor =
        typeof window !== 'undefined'
          ? (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition
          : null;

      if (!SpeechRecognitionCtor) {
        setStage('unsupported');
        return;
      }

      transcriptBufferRef.current = '';
      setLiveTranscript('');
      setErrorText('');
      setStage('listening');

      try {
        const recognition = new SpeechRecognitionCtor();
        recognition.lang = targetLang;
        recognition.continuous = true;
        recognition.interimResults = true;
        recognition.maxAlternatives = 1;

        recognition.onresult = (event: any) => {
          let finalChunk = '';
          let interimChunk = '';
          for (let i = 0; i < event.results.length; i++) {
            const res = event.results[i];
            const phrase = res?.[0]?.transcript || '';
            if (res.isFinal) finalChunk += `${phrase} `;
            else interimChunk += `${phrase} `;
          }
          const combined = `${finalChunk}${interimChunk}`.trim();
          transcriptBufferRef.current = combined;
          setLiveTranscript(combined);

          if (silenceTimerRef.current !== null) {
            window.clearTimeout(silenceTimerRef.current);
          }
          if (combined.length > 0) {
            silenceTimerRef.current = window.setTimeout(() => {
              if (stageRef.current === 'listening' && transcriptBufferRef.current.trim()) {
                finalizeAndParse(transcriptBufferRef.current);
              }
            }, 1650);
          }
        };

        recognition.onerror = (event: any) => {
          const err = event?.error;
          if (err === 'aborted') return;
          if (err === 'not-allowed' || err === 'service-not-allowed') {
            setStage('error');
            setErrorText(
              lang === 'bn'
                ? 'মাইক্রোফোনের অনুমতি পাওয়া যায়নি। ব্রাউজার সেটিংস থেকে অনুমতি দিন।'
                : 'Microphone permission denied. Please allow microphone access in your browser.'
            );
          } else if (err === 'no-speech') {
            if (!transcriptBufferRef.current.trim()) {
              setStage('error');
              setErrorText(
                lang === 'bn'
                  ? 'কোনো কথা শোনা যায়নি। আবার চেষ্টা করুন।'
                  : 'No speech detected. Please try again.'
              );
            }
          } else {
            setStage('error');
            setErrorText(
              lang === 'bn'
                ? 'ভয়েস শনাক্ত করতে সমস্যা হয়েছে। আবার চেষ্টা করুন।'
                : 'Could not capture voice right now. Please try again.'
            );
          }
        };

        recognition.onend = () => {
          if (stageRef.current === 'listening' && transcriptBufferRef.current.trim()) {
            finalizeAndParse(transcriptBufferRef.current);
          }
        };

        recognitionRef.current = recognition;
        recognition.start();
      } catch {
        setStage('error');
        setErrorText(
          lang === 'bn'
            ? 'ভয়েস রেকর্ডিং শুরু করা যায়নি।'
            : 'Unable to start voice recognition.'
        );
      }
    },
    [finalizeAndParse, lang]
  );

  // Synchronously set the correct initial stage BEFORE first paint so Confirm Voice Log
  // never flashes when opening the live Voice Log button from Home.
  useLayoutEffect(() => {
    if (!isOpen) return;
    const defaultSpeechLang: 'en-US' | 'bn-BD' = lang === 'bn' ? 'bn-BD' : 'en-US';
    setSpeechLang(defaultSpeechLang);
    if (previewStage) {
      applyPreviewData(previewStage, defaultSpeechLang);
    } else {
      transcriptBufferRef.current = '';
      setLiveTranscript('');
      setErrorText('');
      setStage('listening');
    }
  }, [isOpen, previewStage, lang, applyPreviewData]);

  useEffect(() => {
    if (!isOpen) {
      clearAllVoiceData();
      return;
    }
    if (previewStage) return;

    const defaultSpeechLang: 'en-US' | 'bn-BD' = lang === 'bn' ? 'bn-BD' : 'en-US';
    startListening(defaultSpeechLang);
    return () => {
      if (silenceTimerRef.current !== null) {
        window.clearTimeout(silenceTimerRef.current);
      }
      if (recognitionRef.current) {
        try {
          recognitionRef.current.onresult = null;
          recognitionRef.current.onerror = null;
          recognitionRef.current.onend = null;
          recognitionRef.current.abort();
        } catch {}
        recognitionRef.current = null;
      }
    };
  }, [isOpen, lang, previewStage, startListening, clearAllVoiceData]);

  const selectedCustomer = useMemo(
    () => typedCustomers.find((c) => c.id === selectedCustomerId) || null,
    [typedCustomers, selectedCustomerId]
  );

  const parsedAmountNum = useMemo(() => {
    const n = parseFloat(amountInput.replace(/,/g, '').trim());
    return Number.isFinite(n) && n > 0 ? n : 0;
  }, [amountInput]);

  const canConfirm = Boolean(selectedCustomer && parsedAmountNum > 0 && !isSaving);

  const handleAccountTypeChange = useCallback(
    (next: VoiceAccountFilter) => {
      setAccountType(next);
      // Clear selection if current account does not match the newly chosen account type
      if (selectedCustomerId) {
        const current = activeCustomers.find((c) => c.id === selectedCustomerId);
        const matches =
          next === 'credit_card'
            ? current?.accountType === 'credit_card'
            : current?.accountType !== 'credit_card';
        if (!matches) {
          setSelectedCustomerId('');
          setMatchScore(0);
        }
      }
    },
    [selectedCustomerId, activeCustomers]
  );

  const handleConfirmSave = async () => {
    if (!selectedCustomer) {
      toast.error(
        accountType === 'credit_card'
          ? (lang === 'bn' ? 'একটি কার্ড নির্বাচন করুন' : 'Please select a card')
          : (lang === 'bn' ? 'একজন ক্লায়েন্ট নির্বাচন করুন' : 'Please select a client')
      );
      return;
    }
    if (parsedAmountNum <= 0) {
      toast.error(lang === 'bn' ? 'সঠিক পরিমাণ লিখুন' : 'Please enter a valid amount');
      return;
    }

    dismissCustomKeypad();
    setIsSaving(true);
    try {
      const finalDesc =
        description.trim() ||
        (selectedTag ? getTagDefaultDescription(selectedTag, lang, txType) : '');
      const txDate = buildTransactionDateFromStr(dateStr);

      await addTransaction(
        selectedCustomer.id,
        txType,
        parsedAmountNum,
        finalDesc,
        txDate,
        selectedCustomer,
        selectedTag || undefined,
        selectedCustomIcon || undefined
      );

      toast.success(lang === 'bn' ? 'ভয়েস লগ সংরক্ষিত হয়েছে' : 'Voice log saved');
      handleCloseClean();
    } catch (err) {
      console.error(err);
      toast.error(lang === 'bn' ? 'সংরক্ষণ করা যায়নি' : 'Failed to save entry');
      setIsSaving(false);
    }
  };

  if (!isOpen) return null;

  const isReview = stage === 'review';
  const fieldLabelClass =
    lang === 'bn'
      ? 'text-[11px] font-medium tracking-normal text-slate-500 dark:text-slate-400'
      : 'micro-mono-label text-slate-500 dark:text-slate-400';

  return (
    <ModalPortal lockScroll>
      <div
        className="fixed inset-0 z-[120] flex items-end sm:items-center justify-center p-0 sm:p-4"
        onClick={(e) => {
          if (e.target === e.currentTarget) {
            triggerHaptic('tick');
            handleCloseClean();
          }
        }}
      >
        {/* Backdrop */}
        <div
          onClick={() => {
            triggerHaptic('tick');
            handleCloseClean();
          }}
          className="absolute inset-0 bg-slate-950/35 dark:bg-black/48 animate-backdrop-blur"
        />

        {/* Sheet Container — stable layout, no delayed height morphing */}
        <div
          onClick={(e) => e.stopPropagation()}
          className="animate-slide-up relative z-10 glass-modal w-full sm:max-w-[460px] max-h-[90dvh] flex flex-col overflow-hidden rounded-t-[2rem] sm:rounded-3xl border shadow-2xl"
        >
          {/* Mobile Top Drag Handle Pill (matches New Entry / New Ledger popups) */}
          <div className="flex justify-center pt-3 pb-1 sm:hidden shrink-0">
            <div className="w-10 h-1 rounded-full bg-slate-900/15 dark:bg-white/20 mx-auto" />
          </div>

          {/* Clean Header — no left icon, no subtitle, title size matches New Entry / New Ledger */}
          <div className="px-5 sm:px-6 pt-3.5 sm:pt-5 pb-3.5 border-b border-slate-900/[0.06] dark:border-white/[0.06] flex items-center justify-between gap-3 shrink-0">
            <h3 className="font-display text-lg font-medium text-slate-950 dark:text-white tracking-tight truncate leading-tight">
              {isReview
                ? (lang === 'bn' ? 'ভয়েস লগ যাচাই' : 'Confirm Voice Log')
                : (lang === 'bn' ? 'ভয়েস লগ' : 'Voice Log')}
            </h3>

            <div className="flex items-center gap-1.5 shrink-0">
              {stage === 'listening' && (
                <button
                  type="button"
                  onClick={() => {
                    const next = speechLang === 'en-US' ? 'bn-BD' : 'en-US';
                    triggerHaptic('single');
                    setSpeechLang(next);
                    if (previewStage === 'listening') {
                      const sample =
                        next === 'bn-BD'
                          ? 'রহিমকে ৫০০ টাকা বাকি গতকাল কফির জন্য'
                          : 'Add 500 to Wahid yesterday for coffee';
                      transcriptBufferRef.current = sample;
                      setLiveTranscript(sample);
                      return;
                    }
                    startListening(next);
                  }}
                  className="touch-press h-8 px-3 rounded-full surface-subcard border text-[11px] font-medium text-slate-700 dark:text-slate-200 cursor-pointer"
                  title={lang === 'bn' ? 'ভয়েস ভাষা পরিবর্তন' : 'Switch voice language'}
                >
                  {speechLang === 'en-US' ? 'EN' : 'বাংলা'}
                </button>
              )}
              {isReview && (
                <button
                  type="button"
                  onClick={() => {
                    triggerHaptic('single');
                    startListening(speechLang);
                  }}
                  className="touch-press w-8 h-8 rounded-full surface-subcard border flex items-center justify-center text-slate-600 dark:text-slate-300 cursor-pointer"
                  title={lang === 'bn' ? 'আবার বলুন' : 'Speak again'}
                  aria-label={lang === 'bn' ? 'আবার বলুন' : 'Speak again'}
                >
                  <SolarIcon icon={RestartIcon} size={15} />
                </button>
              )}
              <button
                type="button"
                aria-label="Close"
                onClick={() => {
                  triggerHaptic('tick');
                  handleCloseClean();
                }}
                className="touch-press w-8 h-8 rounded-full surface-subcard border flex items-center justify-center text-slate-600 dark:text-slate-300 hover:bg-slate-900/[0.06] dark:hover:bg-white/[0.1] transition-colors cursor-pointer shrink-0"
              >
                <SolarIcon icon={CloseCircleIcon} weight="Bold" className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Body — renders instantly without mode="wait" delay or height bounce */}
          <div className="flex-1 min-h-0 overflow-y-auto hide-scrollbar px-5 sm:px-6 py-4">
            {stage === 'listening' && (
              <div className="min-h-[300px] py-4 flex flex-col items-center justify-center text-center gap-5">
                {/* Minimal Pulsing Soundwave */}
                <div className="relative flex items-center justify-center w-24 h-24 shrink-0">
                  <span
                    className="absolute inset-0 rounded-full bg-slate-900/[0.05] dark:bg-white/[0.07] animate-ping"
                    style={{ animationDuration: '2s' }}
                  />
                  <div className="relative w-20 h-20 rounded-full sig-btn-surface flex items-center justify-center gap-1">
                    {[14, 26, 36, 22, 16].map((h, idx) => (
                      <motion.span
                        key={idx}
                        className="w-[3px] rounded-full bg-current"
                        animate={{ height: [h * 0.45, h, h * 0.5] }}
                        transition={{
                          repeat: Infinity,
                          duration: 0.9 + idx * 0.12,
                          ease: 'easeInOut',
                          delay: idx * 0.08,
                        }}
                      />
                    ))}
                  </div>
                </div>

                <div className="space-y-1.5 max-w-xs">
                  <p className="text-sm font-medium text-slate-900 dark:text-white">
                    {speechLang === 'bn-BD' ? 'শুনছি… এখন বলুন' : 'Listening… speak now'}
                  </p>
                  <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed min-h-[38px]">
                    {liveTranscript
                      ? `“${liveTranscript}”`
                      : speechLang === 'bn-BD'
                        ? 'যেমন: “রহিমকে ৫০০ টাকা বাকি গতকাল কফির জন্য”'
                        : 'Try: “Add 500 to Wahid yesterday for coffee”'}
                  </p>
                </div>

                <div className="flex items-center gap-2.5 w-full pt-1">
                  <button
                    type="button"
                    onClick={() => {
                      triggerHaptic('single');
                      finalizeAndParse(transcriptBufferRef.current || liveTranscript);
                    }}
                    disabled={!liveTranscript.trim()}
                    className="touch-press flex-1 py-3 rounded-full sig-btn-surface text-xs font-medium cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed"
                  >
                    {lang === 'bn' ? 'থামুন ও যাচাই করুন' : 'Stop & Review'}
                  </button>
                </div>

                <button
                  type="button"
                  onClick={() => {
                    triggerHaptic('tick');
                    handleCloseClean();
                    onOpenManual();
                  }}
                  className="touch-press inline-flex items-center gap-1.5 text-xs text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white transition-colors cursor-pointer"
                >
                  <SolarIcon icon={KeyboardIcon} size={14} />
                  <span>{lang === 'bn' ? 'ম্যানুয়ালি এন্ট্রি লিখুন' : 'Enter manually instead'}</span>
                </button>
              </div>
            )}

            {(stage === 'error' || stage === 'unsupported') && (
              <div className="min-h-[300px] py-4 flex flex-col items-center justify-center text-center gap-4">
                <div className="w-16 h-16 rounded-full bg-slate-900/[0.05] dark:bg-white/[0.06] flex items-center justify-center text-slate-500 dark:text-slate-300 shrink-0">
                  <SolarIcon icon={SoundwaveIcon} size={28} />
                </div>
                <div className="space-y-1.5 max-w-xs">
                  <p className="text-sm font-medium text-slate-900 dark:text-white">
                    {stage === 'unsupported'
                      ? (lang === 'bn' ? 'এই ব্রাউজারে ভয়েস লগ সমর্থিত নয়' : 'Voice Log not supported here')
                      : (lang === 'bn' ? 'আবার চেষ্টা করুন' : 'Try speaking again')}
                  </p>
                  <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
                    {stage === 'unsupported'
                      ? (lang === 'bn'
                          ? 'ভয়েস লগ ব্যবহার করতে Chrome, Edge বা Safari ব্যবহার করুন, অথবা নিচ থেকে ম্যানুয়ালি লিখুন।'
                          : 'Use Chrome, Edge, or Safari for browser speech recognition, or continue with manual entry below.')
                      : errorText}
                  </p>
                </div>
                <div className="flex items-center gap-2.5 w-full pt-2">
                  {stage === 'error' && (
                    <button
                      type="button"
                      onClick={() => {
                        triggerHaptic('single');
                        startListening(speechLang);
                      }}
                      className="touch-press flex-1 py-3 rounded-full sig-btn-surface text-xs font-medium cursor-pointer"
                    >
                      {lang === 'bn' ? 'আবার বলুন' : 'Try Again'}
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => {
                      triggerHaptic('single');
                      handleCloseClean();
                      onOpenManual();
                    }}
                    className="touch-press flex-1 py-3 rounded-full surface-subcard border text-xs font-medium text-slate-900 dark:text-white cursor-pointer"
                  >
                    {lang === 'bn' ? 'ম্যানুয়াল এন্ট্রি' : 'Manual Entry'}
                  </button>
                </div>
              </div>
            )}

            {isReview && (
              <div className="space-y-4">
                {/* Heard phrase preview (ephemeral) */}
                {liveTranscript && (
                  <div className="px-3.5 py-2.5 rounded-2xl bg-slate-900/[0.035] dark:bg-white/[0.05] text-[12px] text-slate-600 dark:text-slate-300 leading-snug">
                    “{liveTranscript}”
                  </div>
                )}

                {/* Row 1: Slidable Account Type (Client / Card) */}
                <div className="space-y-1.5">
                  <span className={`${fieldLabelClass} block px-0.5`}>
                    {lang === 'bn' ? 'অ্যাকাউন্ট টাইপ' : 'Account Type'}
                  </span>
                  <SlidableSegmentedControl<VoiceAccountFilter>
                    value={accountType}
                    onChange={(next) => handleAccountTypeChange(next)}
                    buttonClassName="py-2 px-3 text-xs"
                    options={[
                      {
                        value: 'customer',
                        icon: UserIcon,
                        iconClassName: 'w-3.5 h-3.5',
                        label: <span>{lang === 'bn' ? 'ক্লায়েন্ট' : 'Client'}</span>,
                      },
                      {
                        value: 'credit_card',
                        icon: CardIcon,
                        iconClassName: 'w-3.5 h-3.5',
                        label: <span>{lang === 'bn' ? 'কার্ড' : 'Card'}</span>,
                      },
                    ]}
                  />
                </div>

                {/* Row 2: Slidable Amount Type (Charge / Payment) — constant height, zero white border flash */}
                <div className="space-y-1.5">
                  <span className={`${fieldLabelClass} block px-0.5`}>
                    {lang === 'bn' ? 'লেনদেনের ধরন' : 'Amount Type'}
                  </span>
                  <SlidableSegmentedControl<TransactionType>
                    value={txType}
                    onChange={(next) => setTxType(next)}
                    buttonClassName="py-2 px-3 text-xs"
                    activeTextClassName={
                      txType === 'due'
                        ? 'text-rose-600 dark:text-rose-400'
                        : 'text-emerald-600 dark:text-emerald-400'
                    }
                    options={[
                      {
                        value: 'due',
                        icon: ArrowRightUpIcon,
                        iconClassName: 'w-3.5 h-3.5',
                        label: <span>{lang === 'bn' ? 'বাকি / খরচ' : 'Charge'}</span>,
                      },
                      {
                        value: 'payment',
                        icon: ArrowLeftDownIcon,
                        iconClassName: 'w-3.5 h-3.5',
                        label: <span>{lang === 'bn' ? 'জমা / পেমেন্ট' : 'Payment'}</span>,
                      },
                    ]}
                  />
                </div>

                {/* Row 3: App-Native Customer Picker (strictly filtered by Client vs Card) */}
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between px-0.5">
                    <span className={fieldLabelClass}>
                      {accountType === 'credit_card'
                        ? (lang === 'bn' ? 'কার্ড অ্যাকাউন্ট' : 'Card Account')
                        : (lang === 'bn' ? 'ক্লায়েন্টের নাম' : 'Client Name')}
                    </span>
                    {selectedCustomer && matchScore >= 0.62 && (
                      <span className="text-[10.5px] text-emerald-600 dark:text-emerald-400 flex items-center gap-0.5">
                        <SolarIcon icon={CheckCircleIcon} size={12} />
                        <span>{lang === 'bn' ? 'মিল পাওয়া গেছে' : 'Matched'}</span>
                      </span>
                    )}
                  </div>
                  <NativeCustomerPicker
                    customers={typedCustomers}
                    value={selectedCustomerId}
                    onChange={(id) => {
                      setSelectedCustomerId(id);
                      setMatchScore(id ? 1 : 0);
                    }}
                    lang={lang}
                    title={
                      accountType === 'credit_card'
                        ? (lang === 'bn' ? 'কার্ড নির্বাচন করুন' : 'Select Card')
                        : (lang === 'bn' ? 'ক্লায়েন্ট নির্বাচন করুন' : 'Select Client')
                    }
                    placeholder={
                      accountType === 'credit_card'
                        ? (typedCustomers.length === 0
                            ? (lang === 'bn' ? 'কোনো কার্ড অ্যাকাউন্ট নেই' : 'No card accounts found')
                            : (lang === 'bn' ? 'কার্ড নির্বাচন করুন…' : 'Select card…'))
                        : (typedCustomers.length === 0
                            ? (lang === 'bn' ? 'কোনো ক্লায়েন্ট নেই' : 'No clients found')
                            : (lang === 'bn' ? 'ক্লায়েন্ট নির্বাচন করুন…' : 'Select client…'))
                    }
                    triggerClassName="w-full h-[46px] px-3.5 rounded-2xl bg-slate-900/[0.03] dark:bg-white/[0.04] border border-slate-900/[0.12] dark:border-white/[0.12] text-sm font-medium outline-none hover:border-slate-900/25 dark:hover:border-white/25 transition-colors flex items-center justify-between gap-2 cursor-pointer text-left touch-press"
                  />
                </div>

                {/* Row 4: Amount & Native Date Picker — identical 46px height & visual styling */}
                <div className="grid grid-cols-2 gap-2.5">
                  <div className="space-y-1.5">
                    <span className={`${fieldLabelClass} block px-0.5`}>
                      {lang === 'bn' ? 'পরিমাণ' : 'Amount'}
                    </span>
                    <div className="relative flex items-center h-[46px]">
                      <span className="absolute left-3.5 text-sm font-medium text-slate-400 pointer-events-none select-none">
                        {currencySymbol}
                      </span>
                      <input
                        type="text"
                        inputMode={numpadDecimalMode}
                        data-numpad="true"
                        data-amount-input="true"
                        value={amountInput}
                        onChange={(e) => {
                          const clean = e.target.value.replace(/[^0-9.]/g, '');
                          const dots = clean.split('.');
                          const sanitized =
                            dots.length > 2 ? `${dots[0]}.${dots.slice(1).join('')}` : clean;
                          setAmountInput(sanitized);
                        }}
                        placeholder="0"
                        className="font-display tabular-nums w-full h-[46px] pl-8 pr-3 rounded-2xl bg-slate-900/[0.03] dark:bg-white/[0.04] border border-slate-900/[0.12] dark:border-white/[0.12] text-sm font-medium text-slate-950 dark:text-white placeholder:text-slate-400 focus:outline-none focus:border-slate-900/35 dark:focus:border-white/35 transition-colors"
                      />
                    </div>
                  </div>

                  <div className="space-y-1.5">
                    <span className={`${fieldLabelClass} block px-0.5`}>
                      {lang === 'bn' ? 'তারিখ' : 'Transaction Date'}
                    </span>
                    <NativeDatePicker
                      value={dateStr}
                      onChange={setDateStr}
                      lang={lang}
                      maxDate={getTodayDateStr()}
                      triggerClassName="w-full h-[46px] px-3.5 rounded-2xl bg-slate-900/[0.03] dark:bg-white/[0.04] border border-slate-900/[0.12] dark:border-white/[0.12] text-sm font-medium text-slate-950 dark:text-white hover:border-slate-900/25 dark:hover:border-white/25 transition-colors flex items-center gap-2 cursor-pointer text-left touch-press"
                    />
                  </div>
                </div>

                {/* Row 5: Note / Description */}
                <div className="space-y-1.5">
                  <span className={`${fieldLabelClass} block px-0.5`}>
                    {lang === 'bn' ? 'বিবরণ' : 'Note / Description'}
                  </span>
                  <input
                    type="text"
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                    placeholder={lang === 'bn' ? 'যেমন: কফি, বিল, ইত্যাদি' : 'e.g. Coffee, invoice, grocery'}
                    className="w-full h-[46px] px-3.5 rounded-2xl bg-slate-900/[0.03] dark:bg-white/[0.04] border border-slate-900/[0.12] dark:border-white/[0.12] text-sm font-medium text-slate-950 dark:text-white placeholder:text-slate-400 focus:outline-none focus:border-slate-900/35 dark:focus:border-white/35 transition-colors"
                  />
                </div>

                {/* Row 6: Suggested Tag Picker */}
                <TagPickerBar
                  type={txType}
                  selectedTag={selectedTag}
                  onSelectTag={(next) => {
                    setSelectedTag(next);
                    if (next) setSelectedCustomIcon(null);
                  }}
                  selectedCustomIcon={selectedCustomIcon}
                  onSelectCustomIcon={(iconId) => {
                    setSelectedCustomIcon(iconId);
                    if (iconId) setSelectedTag(null);
                  }}
                  description={description}
                  transactions={transactions}
                  lang={lang}
                />
              </div>
            )}
          </div>

          {/* Footer — Review keeps Slide to Confirm only (Cancel & Edit in manual form removed) */}
          {isReview ? (
            <div className="px-5 sm:px-6 pt-3 pb-[max(1rem,env(safe-area-inset-bottom))] sm:pb-5 border-t border-slate-900/[0.06] dark:border-white/[0.06] shrink-0">
              <SlideToConfirmBar
                id="voice_log_slide_confirm"
                label={
                  txType === 'due'
                    ? (lang === 'bn' ? 'চার্জ নিশ্চিত করতে স্লাইড করুন' : 'Slide to Confirm Charge')
                    : (lang === 'bn' ? 'পেমেন্ট নিশ্চিত করতে স্লাইড করুন' : 'Slide to Confirm Payment')
                }
                loadingLabel={lang === 'bn' ? 'সংরক্ষণ হচ্ছে…' : 'Saving…'}
                disabled={!canConfirm}
                onConfirm={handleConfirmSave}
              />
            </div>
          ) : (
            <div className="px-5 sm:px-6 pt-2 pb-[max(1rem,env(safe-area-inset-bottom))] sm:pb-4 border-t border-slate-900/[0.06] dark:border-white/[0.06] shrink-0">
              <button
                type="button"
                onClick={() => {
                  triggerHaptic('tick');
                  handleCloseClean();
                }}
                className="w-full py-2.5 rounded-full text-xs font-medium text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white cursor-pointer transition-colors"
              >
                {lang === 'bn' ? 'বাতিল করুন' : 'Cancel'}
              </button>
            </div>
          )}
        </div>
      </div>
    </ModalPortal>
  );
}
