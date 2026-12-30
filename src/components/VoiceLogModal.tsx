import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  CloseCircleIcon,
  SoundwaveIcon,
  RestartIcon,
  UserIcon,
  CardIcon,
  CalendarIcon,
  KeyboardIcon,
  MagnifierIcon,
  CheckCircleIcon,
  AltArrowDownIcon,
} from '@solar-icons/react/dynamic';
import { motion, AnimatePresence } from 'motion/react';
import { toast } from 'sonner';
import type { Customer, Transaction } from '../types';

type TransactionType = Transaction['type'];
import type { Language } from '../lib/translations';
import { useCurrency } from '../lib/currency';
import { formatAppDate } from '../lib/dateTimeFormat';
import { useTagConfig, TagPickerBar, getTagDefaultDescription } from '../lib/tagSystem';
import { parseVoiceTranscript, type VoiceAccountFilter } from '../lib/voiceLogParser';
import { SolarIcon } from './SolarIcon';
import ModalPortal from './ModalPortal';
import SlideToConfirmBar from './SlideToConfirmBar';
import { triggerHaptic } from '../lib/haptics';
import { useBackLayer } from '../lib/backNavigation';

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
}

type VoiceStage = 'listening' | 'review' | 'unsupported' | 'error';

function toLocalDateInputValue(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function fromLocalDateInputValue(val: string): Date {
  const now = new Date();
  const parts = val.split('-').map((p) => parseInt(p, 10));
  if (parts.length !== 3 || parts.some((n) => isNaN(n))) return now;
  return new Date(parts[0], parts[1] - 1, parts[2], now.getHours(), now.getMinutes(), now.getSeconds());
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
}: VoiceLogModalProps) {
  const { symbol: currencySymbol } = useCurrency();
  const tagConfig = useTagConfig();

  const [stage, setStage] = useState<VoiceStage>('listening');
  const [speechLang, setSpeechLang] = useState<'en-US' | 'bn-BD'>(lang === 'bn' ? 'bn-BD' : 'en-US');
  const [liveTranscript, setLiveTranscript] = useState('');
  const [errorText, setErrorText] = useState('');

  // Editable verification fields (all wiped immediately on close/cancel/confirm)
  const [accountType, setAccountType] = useState<VoiceAccountFilter>('customer');
  const [txType, setTxType] = useState<TransactionType>('due');
  const [selectedCustomerId, setSelectedCustomerId] = useState<string>('');
  const [matchScore, setMatchScore] = useState<number>(0);
  const [customerDropdownOpen, setCustomerDropdownOpen] = useState(false);
  const [customerSearch, setCustomerSearch] = useState('');
  const [amountInput, setAmountInput] = useState('');
  const [description, setDescription] = useState('');
  const [selectedTag, setSelectedTag] = useState<string | null>(null);
  const [selectedCustomIcon, setSelectedCustomIcon] = useState<string | null>(null);
  const [dateStr, setDateStr] = useState(() => toLocalDateInputValue(new Date()));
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

  const clearAllVoiceData = useCallback(() => {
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
    setLiveTranscript('');
    setErrorText('');
    setAccountType('customer');
    setTxType('due');
    setSelectedCustomerId('');
    setMatchScore(0);
    setCustomerDropdownOpen(false);
    setCustomerSearch('');
    setAmountInput('');
    setDescription('');
    setSelectedTag(null);
    setSelectedCustomIcon(null);
    setDateStr(toLocalDateInputValue(new Date()));
    setIsSaving(false);
  }, []);

  const handleCloseClean = useCallback(() => {
    clearAllVoiceData();
    onClose();
  }, [clearAllVoiceData, onClose]);

  useBackLayer(isOpen, () => {
    if (customerDropdownOpen) {
      setCustomerDropdownOpen(false);
    } else {
      handleCloseClean();
    }
  });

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
      // Immediately clear raw audio transcript buffer once parsed into editable form fields
      transcriptBufferRef.current = '';
      setLiveTranscript(text);
      setAccountType(parsed.accountType);
      setTxType(parsed.type);

      if (parsed.customerId) {
        setSelectedCustomerId(parsed.customerId);
        setMatchScore(parsed.matchScore);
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

          // Automatically advance to verification after a calm 1.6s pause once user finishes speaking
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

  useEffect(() => {
    if (!isOpen) {
      clearAllVoiceData();
      return;
    }
    const defaultSpeechLang: 'en-US' | 'bn-BD' = lang === 'bn' ? 'bn-BD' : 'en-US';
    setSpeechLang(defaultSpeechLang);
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
  }, [isOpen, lang, startListening, clearAllVoiceData]);

  const selectedCustomer = useMemo(
    () => activeCustomers.find((c) => c.id === selectedCustomerId) || null,
    [activeCustomers, selectedCustomerId]
  );

  const filteredCustomers = useMemo(() => {
    const q = customerSearch.trim().toLowerCase();
    const byType = activeCustomers.filter((c) =>
      accountType === 'credit_card' ? c.accountType === 'credit_card' : c.accountType !== 'credit_card'
    );
    const list = byType.length > 0 ? byType : activeCustomers;
    if (!q) return list;
    return activeCustomers.filter((c) => (c.name || '').toLowerCase().includes(q));
  }, [activeCustomers, accountType, customerSearch]);

  const parsedAmountNum = useMemo(() => {
    const n = parseFloat(amountInput.replace(/,/g, '').trim());
    return Number.isFinite(n) && n > 0 ? n : 0;
  }, [amountInput]);

  const canConfirm = Boolean(selectedCustomer && parsedAmountNum > 0 && !isSaving);

  const handleConfirmSave = async () => {
    if (!selectedCustomer) {
      toast.error(lang === 'bn' ? 'একজন গ্রাহক নির্বাচন করুন' : 'Please select a customer');
      return;
    }
    if (parsedAmountNum <= 0) {
      toast.error(lang === 'bn' ? 'সঠিক পরিমাণ লিখুন' : 'Please enter a valid amount');
      return;
    }

    setIsSaving(true);
    try {
      const finalDesc =
        description.trim() ||
        (selectedTag ? getTagDefaultDescription(selectedTag, lang, txType) : '');
      const txDate = fromLocalDateInputValue(dateStr);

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

  const formattedDisplayDate = formatAppDate(fromLocalDateInputValue(dateStr), lang, { includeYear: true });

  return (
    <ModalPortal lockScroll>
      <div
        className="fixed inset-0 z-[120] flex items-end sm:items-center justify-center p-0 sm:p-4 bg-black/45 backdrop-blur-[6px]"
        onClick={(e) => {
          if (e.target === e.currentTarget) {
            triggerHaptic('tick');
            handleCloseClean();
          }
        }}
      >
        <motion.div
          initial={{ opacity: 0, y: 28, scale: 0.97 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={{ opacity: 0, y: 24, scale: 0.97 }}
          transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
          className="w-full sm:max-w-[460px] max-h-[92dvh] flex flex-col overflow-hidden rounded-t-[28px] sm:rounded-[28px] bg-white/95 dark:bg-[#141416]/95 backdrop-blur-2xl border border-slate-900/[0.08] dark:border-white/[0.1] shadow-[0_24px_70px_-18px_rgba(0,0,0,0.45)]"
        >
          {/* Header */}
          <div className="flex items-center justify-between gap-3 px-5 pt-4 pb-3 border-b border-slate-900/[0.06] dark:border-white/[0.07] shrink-0">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="w-8 h-8 rounded-full surface-glass-interactive border flex items-center justify-center text-slate-900 dark:text-white shrink-0">
                <SolarIcon icon={SoundwaveIcon} size={16} />
              </div>
              <div className="min-w-0">
                <h2 className="font-display text-sm font-medium text-slate-950 dark:text-white truncate">
                  {stage === 'review'
                    ? (lang === 'bn' ? 'ভয়েস লগ যাচাই করুন' : 'Confirm Voice Log')
                    : (lang === 'bn' ? 'ভয়েস লগ' : 'Voice Log')}
                </h2>
                <p className="text-[10.5px] text-slate-500 dark:text-slate-400 truncate">
                  {lang === 'bn'
                    ? 'কোনো ভয়েস রেকর্ড সংরক্ষণ করা হয় না'
                    : 'Not recorded or stored · deleted on close'}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-1.5 shrink-0">
              {stage === 'listening' && (
                <button
                  type="button"
                  onClick={() => {
                    const next = speechLang === 'en-US' ? 'bn-BD' : 'en-US';
                    triggerHaptic('single');
                    setSpeechLang(next);
                    startListening(next);
                  }}
                  className="touch-press px-2.5 py-1 rounded-full surface-glass-interactive border text-[11px] font-medium text-slate-700 dark:text-slate-200 cursor-pointer"
                  title={lang === 'bn' ? 'ভয়েস ভাষা পরিবর্তন' : 'Switch voice language'}
                >
                  {speechLang === 'en-US' ? 'EN' : 'বাংলা'}
                </button>
              )}
              {stage === 'review' && (
                <button
                  type="button"
                  onClick={() => {
                    triggerHaptic('single');
                    startListening(speechLang);
                  }}
                  className="touch-press w-8 h-8 rounded-full surface-glass-interactive border flex items-center justify-center text-slate-700 dark:text-slate-200 cursor-pointer"
                  title={lang === 'bn' ? 'আবার বলুন' : 'Speak again'}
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
                className="touch-press w-8 h-8 rounded-full bg-slate-100/90 hover:bg-slate-200 dark:bg-white/[0.07] dark:hover:bg-white/[0.12] flex items-center justify-center text-slate-600 dark:text-slate-300 cursor-pointer"
              >
                <SolarIcon icon={CloseCircleIcon} weight="Bold" size={16} />
              </button>
            </div>
          </div>

          {/* Body */}
          <div className="flex-1 overflow-y-auto hide-scrollbar px-5 py-4 space-y-4">
            <AnimatePresence mode="wait">
              {stage === 'listening' && (
                <motion.div
                  key="listening"
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -6 }}
                  className="py-6 flex flex-col items-center text-center gap-5"
                >
                  {/* Minimal Pulsing Soundwave */}
                  <div className="relative flex items-center justify-center w-24 h-24">
                    <span className="absolute inset-0 rounded-full bg-slate-900/[0.05] dark:bg-white/[0.07] animate-ping" style={{ animationDuration: '2s' }} />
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

                  <div className="flex items-center gap-2.5 w-full pt-2">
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
                </motion.div>
              )}

              {(stage === 'error' || stage === 'unsupported') && (
                <motion.div
                  key="error"
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -6 }}
                  className="py-6 flex flex-col items-center text-center gap-4"
                >
                  <div className="w-16 h-16 rounded-full bg-slate-100 dark:bg-white/[0.06] flex items-center justify-center text-slate-500 dark:text-slate-300">
                    <SolarIcon icon={SoundwaveIcon} size={28} />
                  </div>
                  <div className="space-y-1 max-w-xs">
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
                  <div className="flex items-center gap-2.5 w-full pt-1">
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
                      className="touch-press flex-1 py-3 rounded-full surface-glass-interactive border text-xs font-medium text-slate-900 dark:text-white cursor-pointer"
                    >
                      {lang === 'bn' ? 'ম্যানুয়াল এন্ট্রি' : 'Manual Entry'}
                    </button>
                  </div>
                </motion.div>
              )}

              {stage === 'review' && (
                <motion.div
                  key="review"
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -6 }}
                  className="space-y-3.5"
                >
                  {/* Heard phrase preview (ephemeral) */}
                  {liveTranscript && (
                    <div className="px-3.5 py-2 rounded-2xl bg-slate-100/80 dark:bg-white/[0.05] text-[11.5px] text-slate-600 dark:text-slate-300 leading-snug">
                      “{liveTranscript}”
                    </div>
                  )}

                  {/* Row 1: Account Type + Amount Type */}
                  <div className="grid grid-cols-2 gap-2.5">
                    <div className="space-y-1">
                      <span className="text-[10.5px] font-medium text-slate-500 dark:text-slate-400 px-0.5 block">
                        {lang === 'bn' ? 'অ্যাকাউন্ট টাইপ' : 'Account Type'}
                      </span>
                      <div className="grid grid-cols-2 p-1 rounded-2xl bg-slate-100/90 dark:bg-white/[0.06] gap-1">
                        <button
                          type="button"
                          onClick={() => {
                            triggerHaptic('tick');
                            setAccountType('customer');
                          }}
                          className={`py-1.5 rounded-xl text-[11px] font-medium flex items-center justify-center gap-1 cursor-pointer transition-all ${
                            accountType === 'customer'
                              ? 'bg-white dark:bg-white/[0.14] text-slate-950 dark:text-white shadow-xs'
                              : 'text-slate-500 dark:text-slate-400'
                          }`}
                        >
                          <SolarIcon icon={UserIcon} size={12} />
                          <span>{lang === 'bn' ? 'গ্রাহক' : 'Ledger'}</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            triggerHaptic('tick');
                            setAccountType('credit_card');
                          }}
                          className={`py-1.5 rounded-xl text-[11px] font-medium flex items-center justify-center gap-1 cursor-pointer transition-all ${
                            accountType === 'credit_card'
                              ? 'bg-white dark:bg-white/[0.14] text-slate-950 dark:text-white shadow-xs'
                              : 'text-slate-500 dark:text-slate-400'
                          }`}
                        >
                          <SolarIcon icon={CardIcon} size={12} />
                          <span>{lang === 'bn' ? 'কার্ড' : 'Card'}</span>
                        </button>
                      </div>
                    </div>

                    <div className="space-y-1">
                      <span className="text-[10.5px] font-medium text-slate-500 dark:text-slate-400 px-0.5 block">
                        {lang === 'bn' ? 'লেনদেনের ধরন' : 'Amount Type'}
                      </span>
                      <div className="grid grid-cols-2 p-1 rounded-2xl bg-slate-100/90 dark:bg-white/[0.06] gap-1">
                        <button
                          type="button"
                          onClick={() => {
                            triggerHaptic('tick');
                            setTxType('due');
                          }}
                          className={`py-1.5 rounded-xl text-[11px] font-medium cursor-pointer transition-all ${
                            txType === 'due'
                              ? 'btn-modern-red'
                              : 'text-slate-500 dark:text-slate-400'
                          }`}
                        >
                          {lang === 'bn' ? 'বাকি / খরচ' : 'Charge'}
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            triggerHaptic('tick');
                            setTxType('payment');
                          }}
                          className={`py-1.5 rounded-xl text-[11px] font-medium cursor-pointer transition-all ${
                            txType === 'payment'
                              ? 'btn-modern-green'
                              : 'text-slate-500 dark:text-slate-400'
                          }`}
                        >
                          {lang === 'bn' ? 'জমা / পেমেন্ট' : 'Payment'}
                        </button>
                      </div>
                    </div>
                  </div>

                  {/* Row 2: Customer Picker */}
                  <div className="space-y-1 relative">
                    <div className="flex items-center justify-between px-0.5">
                      <span className="text-[10.5px] font-medium text-slate-500 dark:text-slate-400">
                        {lang === 'bn' ? 'গ্রাহকের নাম' : 'Customer Name'}
                      </span>
                      {selectedCustomer && matchScore >= 0.62 && (
                        <span className="text-[10px] text-emerald-600 dark:text-emerald-400 flex items-center gap-0.5">
                          <SolarIcon icon={CheckCircleIcon} size={11} />
                          <span>{lang === 'bn' ? 'মিল পাওয়া গেছে' : 'Matched'}</span>
                        </span>
                      )}
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        triggerHaptic('tick');
                        setCustomerDropdownOpen((v) => !v);
                      }}
                      className="w-full px-3.5 py-2.5 rounded-2xl bg-slate-50 dark:bg-white/[0.05] border border-slate-200/80 dark:border-white/[0.09] flex items-center justify-between gap-2 text-left cursor-pointer"
                    >
                      <span className={`text-sm font-medium truncate ${selectedCustomer ? 'text-slate-950 dark:text-white' : 'text-slate-400'}`}>
                        {selectedCustomer
                          ? selectedCustomer.name
                          : (lang === 'bn' ? 'গ্রাহক নির্বাচন করুন…' : 'Select customer…')}
                      </span>
                      <SolarIcon icon={AltArrowDownIcon} size={15} className="text-slate-400 shrink-0" />
                    </button>

                    {customerDropdownOpen && (
                      <div className="mt-1.5 rounded-2xl border border-slate-200 dark:border-white/[0.1] bg-white dark:bg-[#1B1B1F] shadow-xl overflow-hidden">
                        <div className="flex items-center gap-2 px-3 py-2 border-b border-slate-100 dark:border-white/[0.07]">
                          <SolarIcon icon={MagnifierIcon} size={14} className="text-slate-400 shrink-0" />
                          <input
                            type="text"
                            value={customerSearch}
                            onChange={(e) => setCustomerSearch(e.target.value)}
                            placeholder={lang === 'bn' ? 'নাম খুঁজুন…' : 'Search customer…'}
                            className="w-full bg-transparent text-xs text-slate-900 dark:text-white focus:outline-none"
                          />
                        </div>
                        <div className="max-h-40 overflow-y-auto divide-y divide-slate-100/80 dark:divide-white/[0.05]">
                          {filteredCustomers.length === 0 ? (
                            <p className="px-3 py-3 text-xs text-slate-400 text-center">
                              {lang === 'bn' ? 'কোনো গ্রাহক পাওয়া যায়নি' : 'No matching customers'}
                            </p>
                          ) : (
                            filteredCustomers.map((c) => (
                              <button
                                key={c.id}
                                type="button"
                                onClick={() => {
                                  triggerHaptic('tick');
                                  setSelectedCustomerId(c.id);
                                  setAccountType(c.accountType === 'credit_card' ? 'credit_card' : 'customer');
                                  setMatchScore(1);
                                  setCustomerDropdownOpen(false);
                                  setCustomerSearch('');
                                }}
                                className={`w-full px-3.5 py-2.5 text-left flex items-center justify-between gap-2 text-xs cursor-pointer transition-colors ${
                                  c.id === selectedCustomerId
                                    ? 'bg-slate-900/[0.06] dark:bg-white/[0.1] text-slate-950 dark:text-white font-medium'
                                    : 'text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-white/[0.05]'
                                }`}
                              >
                                <span className="truncate">{c.name}</span>
                                <span className="text-[10px] text-slate-400 shrink-0">
                                  {c.accountType === 'credit_card'
                                    ? (lang === 'bn' ? 'কার্ড' : 'Card')
                                    : (lang === 'bn' ? 'গ্রাহক' : 'Ledger')}
                                </span>
                              </button>
                            ))
                          )}
                        </div>
                      </div>
                    )}
                  </div>

                  {/* Row 3: Amount & Transaction Date */}
                  <div className="grid grid-cols-2 gap-2.5">
                    <div className="space-y-1">
                      <span className="text-[10.5px] font-medium text-slate-500 dark:text-slate-400 px-0.5 block">
                        {lang === 'bn' ? 'পরিমাণ' : 'Amount'}
                      </span>
                      <div className="relative flex items-center">
                        <span className="absolute left-3 text-sm font-medium text-slate-400 pointer-events-none">
                          {currencySymbol}
                        </span>
                        <input
                          type="number"
                          inputMode="decimal"
                          data-amount-input="true"
                          value={amountInput}
                          onChange={(e) => setAmountInput(e.target.value)}
                          placeholder="0"
                          className="font-display tabular-nums w-full pl-8 pr-3 py-2.5 rounded-2xl bg-slate-50 dark:bg-white/[0.05] border border-slate-200/80 dark:border-white/[0.09] text-base font-medium text-slate-950 dark:text-white focus:outline-none focus:border-slate-900 dark:focus:border-white/50"
                        />
                      </div>
                    </div>

                    <div className="space-y-1">
                      <span className="text-[10.5px] font-medium text-slate-500 dark:text-slate-400 px-0.5 block">
                        {lang === 'bn' ? 'তারিখ' : 'Transaction Date'}
                      </span>
                      <label className="relative flex items-center gap-2 px-3 py-2.5 rounded-2xl bg-slate-50 dark:bg-white/[0.05] border border-slate-200/80 dark:border-white/[0.09] cursor-pointer">
                        <SolarIcon icon={CalendarIcon} size={15} className="text-slate-400 shrink-0" />
                        <span className="text-xs font-medium text-slate-900 dark:text-white truncate">
                          {formattedDisplayDate}
                        </span>
                        <input
                          type="date"
                          value={dateStr}
                          onChange={(e) => {
                            if (e.target.value) setDateStr(e.target.value);
                          }}
                          className="absolute inset-0 opacity-0 cursor-pointer"
                        />
                      </label>
                    </div>
                  </div>

                  {/* Row 4: Note / Description */}
                  <div className="space-y-1">
                    <span className="text-[10.5px] font-medium text-slate-500 dark:text-slate-400 px-0.5 block">
                      {lang === 'bn' ? 'বিবরণ' : 'Note / Description'}
                    </span>
                    <input
                      type="text"
                      value={description}
                      onChange={(e) => setDescription(e.target.value)}
                      placeholder={lang === 'bn' ? 'যেমন: কফি, বিল, ইত্যাদি' : 'e.g. Coffee, invoice, grocery'}
                      className="w-full px-3.5 py-2.5 rounded-2xl bg-slate-50 dark:bg-white/[0.05] border border-slate-200/80 dark:border-white/[0.09] text-sm text-slate-950 dark:text-white placeholder:text-slate-400 focus:outline-none focus:border-slate-900 dark:focus:border-white/50"
                    />
                  </div>

                  {/* Row 5: Suggested Tag Picker */}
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
                </motion.div>
              )}
            </AnimatePresence>
          </div>

          {/* Footer */}
          <div className="px-5 pt-3 pb-[max(1rem,env(safe-area-inset-bottom))] sm:pb-4 border-t border-slate-900/[0.06] dark:border-white/[0.07] shrink-0 space-y-2">
            {stage === 'review' ? (
              <>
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
                <div className="flex items-center justify-between px-1">
                  <button
                    type="button"
                    onClick={() => {
                      triggerHaptic('tick');
                      handleCloseClean();
                    }}
                    className="text-xs text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white cursor-pointer py-1"
                  >
                    {lang === 'bn' ? 'বাতিল করুন' : 'Cancel'}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      triggerHaptic('tick');
                      handleCloseClean();
                      onOpenManual();
                    }}
                    className="text-xs text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white cursor-pointer py-1"
                  >
                    {lang === 'bn' ? 'ম্যানুয়ালি লিখুন' : 'Edit in manual form'}
                  </button>
                </div>
              </>
            ) : (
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
            )}
          </div>
        </motion.div>
      </div>
    </ModalPortal>
  );
}
