import React, { useEffect, useMemo, useState } from 'react';
import {
  CloseCircleIcon,
  RestartCircleIcon,
  ArrowRightIcon,
  TrashBinTrashIcon,
  CheckCircleIcon,
} from '@solar-icons/react/dynamic';
import { toast } from 'sonner';
import type { Customer, SavingGoal, Transaction } from '../types';
import type { Language } from '../lib/translations';
import { useCurrency } from '../lib/currency';
import {
  computeGoalEstimate,
  type SmartMultiEntryItem,
  type VoiceIntentResult,
} from '../lib/voiceSmartEngine';
import { getDefaultEntryDescription } from '../lib/voiceLogParser';
import { SolarIcon } from './SolarIcon';
import ModalPortal from './ModalPortal';
import SlidableSegmentedControl from './SlidableSegmentedControl';
import { NativeCustomerPicker } from './NativePickers';
import { triggerHaptic } from '../lib/haptics';
import { useBackLayer } from '../lib/backNavigation';

type SmartIntent = Exclude<VoiceIntentResult, { kind: 'single_entry' }>;

interface VoiceSmartResultModalProps {
  isOpen: boolean;
  intent: SmartIntent | null;
  customers: Customer[];
  goals: SavingGoal[];
  lang: Language;
  onClose: () => void;
  onSpeakAgain: () => void;
  addTransaction: (
    customerId: string,
    type: Transaction['type'],
    amount: number,
    description: string,
    date?: Date,
    fallbackCustomer?: Customer,
    tag?: string,
    customIcon?: string
  ) => Promise<void>;
  createCustomer?: (
    name: string,
    phone: string,
    options?: { accountType?: 'standard' | 'credit_card'; billingDay?: number; photoUrl?: string | null }
  ) => Promise<string | null | undefined>;
  onOpenCustomer?: (customerId: string) => void;
}

function fmtMoney(n: number, symbol: string): string {
  const abs = Math.abs(Math.round(n * 100) / 100);
  const str = abs.toLocaleString(undefined, {
    minimumFractionDigits: Number.isInteger(abs) ? 0 : 2,
    maximumFractionDigits: 2,
  });
  return `${n < 0 ? '-' : ''}${symbol}${str}`;
}

export default function VoiceSmartResultModal({
  isOpen,
  intent,
  customers,
  goals,
  lang,
  onClose,
  onSpeakAgain,
  addTransaction,
  createCustomer,
  onOpenCustomer,
}: VoiceSmartResultModalProps) {
  const { symbol: currencySymbol } = useCurrency();
  const [isSaving, setIsSaving] = useState(false);

  // Create Account editable state
  const [acctName, setAcctName] = useState('');
  const [acctType, setAcctType] = useState<'standard' | 'credit_card'>('standard');
  const [acctPhone, setAcctPhone] = useState('');
  const [acctBillingDay, setAcctBillingDay] = useState('1');
  const [acctOpeningAmt, setAcctOpeningAmt] = useState('');

  // Multi-Entry editable state (up to 3 rows)
  const [multiRows, setMultiRows] = useState<SmartMultiEntryItem[]>([]);

  // Split / Overflow editable state
  const [primaryId, setPrimaryId] = useState('');
  const [secondaryId, setSecondaryId] = useState('');
  const [splitTotalStr, setSplitTotalStr] = useState('');
  const [splitNote, setSplitNote] = useState('');

  // Goal Estimation interactive state
  const [selectedGoalId, setSelectedGoalId] = useState('');
  const [customMonthlyRate, setCustomMonthlyRate] = useState<number | null>(null);

  useBackLayer(isOpen, () => {
    triggerHaptic('tick');
    onClose();
  });

  const activeCustomers = useMemo(
    () => customers.filter((c) => !c.isDeleted),
    [customers]
  );

  useEffect(() => {
    if (!isOpen || !intent) return;
    setIsSaving(false);

    if (intent.kind === 'create_account') {
      setAcctName(intent.name);
      setAcctType(intent.accountType);
      setAcctPhone(intent.phone);
      setAcctBillingDay(String(intent.billingDay || 1));
      setAcctOpeningAmt(intent.openingAmount ? String(intent.openingAmount) : '');
    } else if (intent.kind === 'multi_entry') {
      setMultiRows(intent.entries.map((e) => ({ ...e })));
    } else if (intent.kind === 'split_overflow') {
      setPrimaryId(intent.primaryCustomerId || '');
      setSecondaryId(intent.secondaryCustomerId || '');
      setSplitTotalStr(intent.totalAmount > 0 ? String(intent.totalAmount) : '');
      setSplitNote(intent.description || '');
    } else if (intent.kind === 'goal_estimation') {
      setSelectedGoalId(intent.selectedGoal?.goalId || intent.allActiveGoals[0]?.id || '');
      setCustomMonthlyRate(intent.spokenMonthlyRate);
    }
  }, [isOpen, intent]);

  // Derived Split / Overflow calculation
  const primaryCustomer = useMemo(
    () => activeCustomers.find((c) => c.id === primaryId) || null,
    [activeCustomers, primaryId]
  );
  const secondaryCustomer = useMemo(
    () => activeCustomers.find((c) => c.id === secondaryId) || null,
    [activeCustomers, secondaryId]
  );
  const splitCalc = useMemo(() => {
    const total = parseFloat(splitTotalStr.replace(/,/g, '').trim()) || 0;
    const due = Math.max(0, Number(primaryCustomer?.outstandingDue) || 0);
    const primaryAmt = total > 0 ? (due > 0 ? Math.min(total, due) : 0) : 0;
    const overflowAmt = total > 0 ? Math.max(0, Math.round((total - primaryAmt) * 100) / 100) : 0;
    return { total, due, primaryAmt: Math.round(primaryAmt * 100) / 100, overflowAmt };
  }, [splitTotalStr, primaryCustomer]);

  // Derived Goal Estimate
  const activeGoalList = useMemo(() => {
    if (intent?.kind === 'goal_estimation' && intent.allActiveGoals.length > 0) {
      return intent.allActiveGoals;
    }
    return goals.filter((g) => g.status === 'active');
  }, [intent, goals]);

  const currentGoalSnapshot = useMemo(() => {
    const g = activeGoalList.find((item) => item.id === selectedGoalId) || activeGoalList[0];
    if (!g) return null;
    return computeGoalEstimate(g, customMonthlyRate);
  }, [activeGoalList, selectedGoalId, customMonthlyRate]);

  if (!isOpen || !intent) return null;

  const fieldLabelClass =
    lang === 'bn'
      ? 'text-[11px] font-medium tracking-normal text-slate-500 dark:text-slate-400'
      : 'micro-mono-label text-slate-500 dark:text-slate-400';

  const headerTitle = (() => {
    switch (intent.kind) {
      case 'create_account':
        return lang === 'bn' ? 'নতুন অ্যাকাউন্ট তৈরি' : 'Create Account';
      case 'multi_entry':
        return lang === 'bn' ? `একাধিক এন্ট্রি (${multiRows.length})` : `Batch Entries (${multiRows.length})`;
      case 'split_overflow':
        return lang === 'bn' ? 'ভাগ করে পরিশোধ' : 'Split Payment';
      case 'customer_question':
        return lang === 'bn' ? 'ভয়েস উত্তর' : 'Quick Answer';
      case 'goal_estimation':
        return lang === 'bn' ? 'লক্ষ্যের সময় হিসাব' : 'Goal Timeline';
    }
  })();

  const handleSaveNewAccount = async () => {
    const trimmedName = acctName.trim();
    if (!trimmedName) {
      toast.error(lang === 'bn' ? 'অ্যাকাউন্টের নাম লিখুন' : 'Please enter an account name');
      return;
    }
    if (!createCustomer) {
      toast.error(lang === 'bn' ? 'অ্যাকাউন্ট তৈরি করা যায়নি' : 'Account creation unavailable');
      return;
    }
    setIsSaving(true);
    try {
      const billingDayNum = Math.min(31, Math.max(1, parseInt(acctBillingDay, 10) || 1));
      const newId = await createCustomer(trimmedName, acctPhone.trim(), {
        accountType: acctType,
        ...(acctType === 'credit_card' ? { billingDay: billingDayNum } : {}),
      });
      const openAmt = parseFloat(acctOpeningAmt.replace(/,/g, '').trim()) || 0;
      if (newId && openAmt > 0) {
        await addTransaction(
          newId,
          'due',
          openAmt,
          lang === 'bn' ? 'প্রারম্ভিক বাকি' : 'Opening balance',
          new Date()
        );
      }
      toast.success(lang === 'bn' ? 'অ্যাকাউন্ট তৈরি হয়েছে' : 'Account created');
      onClose();
    } catch {
      toast.error(lang === 'bn' ? 'সংরক্ষণ করা যায়নি' : 'Could not create account');
      setIsSaving(false);
    }
  };

  const handleSaveMultiEntries = async () => {
    const valid = multiRows.filter((r) => r.customerId && (Number(r.amount) || 0) > 0);
    if (valid.length === 0) {
      toast.error(lang === 'bn' ? 'অন্তত একটি সঠিক এন্ট্রি নির্বাচন করুন' : 'Select at least one valid entry');
      return;
    }
    setIsSaving(true);
    try {
      let savedCount = 0;
      for (const row of valid) {
        const cust = activeCustomers.find((c) => c.id === row.customerId);
        if (!cust) continue;
        const desc = row.description.trim() || getDefaultEntryDescription(row.type, lang);
        await addTransaction(
          cust.id,
          row.type,
          Number(row.amount),
          desc,
          row.date,
          cust,
          row.tagId || undefined
        );
        savedCount += 1;
      }
      toast.success(
        lang === 'bn'
          ? `${savedCount}টি এন্ট্রি সংরক্ষিত হয়েছে`
          : `${savedCount} entries saved`
      );
      onClose();
    } catch {
      toast.error(lang === 'bn' ? 'সব এন্ট্রি সংরক্ষণ করা যায়নি' : 'Failed to save entries');
      setIsSaving(false);
    }
  };

  const handleSaveSplit = async () => {
    if (!primaryCustomer) {
      toast.error(lang === 'bn' ? 'প্রথম অ্যাকাউন্ট নির্বাচন করুন' : 'Select the primary account');
      return;
    }
    if (splitCalc.total <= 0) {
      toast.error(lang === 'bn' ? 'সঠিক পরিমাণ লিখুন' : 'Enter a valid amount');
      return;
    }
    if (splitCalc.overflowAmt > 0 && !secondaryCustomer) {
      toast.error(lang === 'bn' ? 'অবশিষ্ট টাকার জন্য দ্বিতীয় অ্যাকাউন্ট নির্বাচন করুন' : 'Select an account for the leftover amount');
      return;
    }
    if (primaryCustomer && secondaryCustomer && primaryCustomer.id === secondaryCustomer.id) {
      toast.error(lang === 'bn' ? 'দুটি আলাদা অ্যাকাউন্ট নির্বাচন করুন' : 'Please choose two different accounts');
      return;
    }

    setIsSaving(true);
    const txDate = intent.kind === 'split_overflow' ? intent.date : new Date();
    const cleanNote = splitNote.trim();
    try {
      if (splitCalc.primaryAmt > 0) {
        await addTransaction(
          primaryCustomer.id,
          'payment',
          splitCalc.primaryAmt,
          cleanNote || (lang === 'bn' ? 'বাকি পরিশোধ' : 'Due cleared'),
          txDate,
          primaryCustomer
        );
      }
      if (splitCalc.overflowAmt > 0 && secondaryCustomer) {
        await addTransaction(
          secondaryCustomer.id,
          'payment',
          splitCalc.overflowAmt,
          cleanNote ||
            (lang === 'bn'
              ? `${primaryCustomer.name} থেকে অবশিষ্ট জমা`
              : `Overflow from ${primaryCustomer.name}`),
          txDate,
          secondaryCustomer
        );
      }
      toast.success(lang === 'bn' ? 'ভাগ করে পরিশোধ সংরক্ষিত হয়েছে' : 'Split payment recorded');
      onClose();
    } catch {
      toast.error(lang === 'bn' ? 'সংরক্ষণ করা যায়নি' : 'Failed to save split payment');
      setIsSaving(false);
    }
  };

  return (
    <ModalPortal lockScroll>
      <div
        className="fixed inset-0 z-[125] flex items-end sm:items-center justify-center p-3 sm:p-4"
        onClick={(e) => {
          if (e.target === e.currentTarget) {
            triggerHaptic('tick');
            onClose();
          }
        }}
      >
        <div
          onClick={() => {
            triggerHaptic('tick');
            onClose();
          }}
          className="absolute inset-0 bg-slate-950/35 dark:bg-black/48 animate-backdrop-blur"
        />

        <div
          onClick={(e) => e.stopPropagation()}
          className="animate-slide-up relative z-10 glass-modal w-full sm:max-w-[460px] max-h-[80dvh] flex flex-col overflow-hidden rounded-[2rem] sm:rounded-3xl border shadow-2xl"
        >
          {/* Mobile drag handle */}
          <div className="flex justify-center pt-3 pb-1 sm:hidden shrink-0">
            <div className="w-10 h-1 rounded-full bg-slate-900/15 dark:bg-white/20 mx-auto" />
          </div>

          {/* Header */}
          <div className="px-5 sm:px-6 pt-3.5 sm:pt-5 pb-3.5 border-b border-slate-900/[0.06] dark:border-white/[0.06] flex items-center justify-between gap-3 shrink-0">
            <h3 className="font-display text-lg font-medium text-slate-950 dark:text-white tracking-tight truncate leading-tight">
              {headerTitle}
            </h3>
            <div className="flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                onClick={() => {
                  triggerHaptic('single');
                  onSpeakAgain();
                }}
                className="touch-press w-8 h-8 rounded-full surface-subcard border flex items-center justify-center text-slate-600 dark:text-slate-300 hover:bg-slate-900/[0.06] dark:hover:bg-white/[0.1] transition-colors cursor-pointer shrink-0"
                title={lang === 'bn' ? 'আবার বলুন' : 'Speak again'}
                aria-label={lang === 'bn' ? 'আবার বলুন' : 'Speak again'}
              >
                <SolarIcon icon={RestartCircleIcon} weight="Bold" className="w-4 h-4" />
              </button>
              <button
                type="button"
                aria-label="Close"
                onClick={() => {
                  triggerHaptic('tick');
                  onClose();
                }}
                className="touch-press w-8 h-8 rounded-full surface-subcard border flex items-center justify-center text-slate-600 dark:text-slate-300 hover:bg-slate-900/[0.06] dark:hover:bg-white/[0.1] transition-colors cursor-pointer shrink-0"
              >
                <SolarIcon icon={CloseCircleIcon} weight="Bold" className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Body */}
          <div className="flex-1 min-h-0 overflow-y-auto hide-scrollbar px-5 sm:px-6 py-4 space-y-4">
            {/* Ephemeral transcript */}
            {intent.rawTranscript && (
              <div className="px-3.5 py-2.5 rounded-2xl bg-slate-900/[0.035] dark:bg-white/[0.05] text-[12px] text-slate-600 dark:text-slate-300 leading-snug">
                “{intent.rawTranscript}”
              </div>
            )}

            {/* 1. CREATE ACCOUNT */}
            {intent.kind === 'create_account' && (
              <div className="space-y-3.5">
                <div className="space-y-1.5">
                  <span className={`${fieldLabelClass} block px-0.5`}>
                    {lang === 'bn' ? 'অ্যাকাউন্টের ধরন' : 'Account Type'}
                  </span>
                  <SlidableSegmentedControl<'standard' | 'credit_card'>
                    value={acctType}
                    onChange={setAcctType}
                    compact
                    buttonClassName="py-2 px-2.5 text-[12px] leading-snug"
                    options={[
                      { value: 'standard', label: lang === 'bn' ? 'ক্লায়েন্ট' : 'Client' },
                      { value: 'credit_card', label: lang === 'bn' ? 'কার্ড' : 'Credit Card' },
                    ]}
                  />
                </div>

                <div className="space-y-1.5">
                  <span className={`${fieldLabelClass} block px-0.5`}>
                    {lang === 'bn' ? 'নাম' : 'Account Name'}
                  </span>
                  <div className="h-[46px] rounded-2xl bg-slate-900/[0.045] dark:bg-white/[0.06] flex items-center">
                    <input
                      type="text"
                      data-borderless="true"
                      value={acctName}
                      onChange={(e) => setAcctName(e.target.value)}
                      placeholder={lang === 'bn' ? 'নাম লিখুন' : 'Enter name'}
                      className="w-full h-full px-3.5 rounded-2xl text-sm font-medium text-slate-950 dark:text-white placeholder:text-slate-400"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-2.5">
                  <div className="space-y-1.5">
                    <span className={`${fieldLabelClass} block px-0.5`}>
                      {lang === 'bn' ? 'ফোন (ঐচ্ছিক)' : 'Phone (Optional)'}
                    </span>
                    <div className="h-[46px] rounded-2xl bg-slate-900/[0.045] dark:bg-white/[0.06] flex items-center">
                      <input
                        type="tel"
                        data-borderless="true"
                        value={acctPhone}
                        onChange={(e) => setAcctPhone(e.target.value)}
                        placeholder="01XXXXXXXXX"
                        className="w-full h-full px-3.5 rounded-2xl text-sm font-medium text-slate-950 dark:text-white placeholder:text-slate-400 tabular-nums"
                      />
                    </div>
                  </div>
                  {acctType === 'credit_card' ? (
                    <div className="space-y-1.5">
                      <span className={`${fieldLabelClass} block px-0.5`}>
                        {lang === 'bn' ? 'বিলিং দিন (১–৩১)' : 'Billing Day'}
                      </span>
                      <div className="h-[46px] rounded-2xl bg-slate-900/[0.045] dark:bg-white/[0.06] flex items-center">
                        <input
                          type="number"
                          min={1}
                          max={31}
                          data-borderless="true"
                          value={acctBillingDay}
                          onChange={(e) => setAcctBillingDay(e.target.value)}
                          className="w-full h-full px-3.5 rounded-2xl text-sm font-medium text-slate-950 dark:text-white tabular-nums"
                        />
                      </div>
                    </div>
                  ) : (
                    <div className="space-y-1.5">
                      <span className={`${fieldLabelClass} block px-0.5`}>
                        {lang === 'bn' ? 'প্রারম্ভিক বাকি' : 'Opening Due'}
                      </span>
                      <div className="relative h-[46px] rounded-2xl bg-slate-900/[0.045] dark:bg-white/[0.06] flex items-center">
                        <span className="absolute left-3.5 text-sm text-slate-400 pointer-events-none">{currencySymbol}</span>
                        <input
                          type="text"
                          inputMode="decimal"
                          data-borderless="true"
                          value={acctOpeningAmt}
                          onChange={(e) => setAcctOpeningAmt(e.target.value.replace(/[^0-9.]/g, ''))}
                          placeholder="0"
                          className="w-full h-full pl-8 pr-3 rounded-2xl text-sm font-medium text-slate-950 dark:text-white tabular-nums placeholder:text-slate-400"
                        />
                      </div>
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* 2. MULTI-ENTRY (UP TO 3) */}
            {intent.kind === 'multi_entry' && (
              <div className="space-y-3">
                {multiRows.map((row, idx) => {
                  const isPay = row.type === 'payment';
                  return (
                    <div
                      key={row.id}
                      className="p-3.5 rounded-2xl bg-slate-900/[0.035] dark:bg-white/[0.05] space-y-2.5"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className={`${fieldLabelClass}`}>
                          {lang === 'bn' ? `এন্ট্রি ${idx + 1}` : `Entry ${idx + 1}`}
                        </span>
                        {multiRows.length > 1 && (
                          <button
                            type="button"
                            onClick={() =>
                              setMultiRows((prev) => prev.filter((item) => item.id !== row.id))
                            }
                            className="text-slate-400 hover:text-rose-500 transition-colors cursor-pointer p-0.5"
                            aria-label="Remove entry"
                          >
                            <SolarIcon icon={TrashBinTrashIcon} size={14} />
                          </button>
                        )}
                      </div>

                      <NativeCustomerPicker
                        customers={activeCustomers}
                        value={row.customerId || ''}
                        onChange={(id) => {
                          const c = activeCustomers.find((x) => x.id === id);
                          setMultiRows((prev) =>
                            prev.map((item) =>
                              item.id === row.id
                                ? { ...item, customerId: id, customerName: c?.name || '' }
                                : item
                            )
                          );
                        }}
                        lang={lang}
                        title={lang === 'bn' ? 'অ্যাকাউন্ট নির্বাচন' : 'Select Account'}
                        placeholder={lang === 'bn' ? 'অ্যাকাউন্ট নির্বাচন…' : 'Select account…'}
                        triggerClassName="w-full h-[42px] px-3 rounded-xl bg-white/70 dark:bg-white/[0.06] border-0 text-sm font-medium outline-none flex items-center justify-between gap-2 cursor-pointer text-left"
                      />

                      <div className="grid grid-cols-2 gap-2">
                        <SlidableSegmentedControl<'due' | 'payment'>
                          value={row.type}
                          onChange={(nextType) =>
                            setMultiRows((prev) =>
                              prev.map((item) =>
                                item.id === row.id ? { ...item, type: nextType } : item
                              )
                            )
                          }
                          compact
                          buttonClassName="py-2 px-2 text-[12px] leading-snug"
                          activeTextClassName={
                            isPay
                              ? 'text-emerald-600 dark:text-emerald-400'
                              : 'text-rose-600 dark:text-rose-400'
                          }
                          options={[
                            { value: 'due', label: lang === 'bn' ? 'বাকি' : 'Charge' },
                            { value: 'payment', label: lang === 'bn' ? 'জমা' : 'Payment' },
                          ]}
                        />
                        <div className="relative h-[38px] rounded-xl bg-white/70 dark:bg-white/[0.06] flex items-center">
                          <span
                            className={`absolute left-3 text-sm font-medium pointer-events-none ${
                              isPay ? 'text-emerald-600 dark:text-emerald-400' : 'text-slate-400'
                            }`}
                          >
                            {currencySymbol}
                          </span>
                          <input
                            type="text"
                            inputMode="decimal"
                            data-borderless="true"
                            value={row.amount ?? ''}
                            onChange={(e) => {
                              const cleaned = e.target.value.replace(/[^0-9.]/g, '');
                              setMultiRows((prev) =>
                                prev.map((item) =>
                                  item.id === row.id
                                    ? { ...item, amount: cleaned ? parseFloat(cleaned) : null }
                                    : item
                                )
                              );
                            }}
                            className={`w-full h-full pl-7 pr-2.5 rounded-xl text-sm font-medium tabular-nums ${
                              isPay
                                ? 'text-emerald-600 dark:text-emerald-400'
                                : 'text-slate-950 dark:text-white'
                            }`}
                          />
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}

            {/* 3. SPLIT / OVERFLOW PAYMENT */}
            {intent.kind === 'split_overflow' && (
              <div className="space-y-3.5">
                <div className="space-y-1.5">
                  <span className={`${fieldLabelClass} block px-0.5`}>
                    {lang === 'bn' ? 'মোট প্রাপ্ত পরিমাণ' : 'Total Received'}
                  </span>
                  <div className="relative h-[46px] rounded-2xl bg-slate-900/[0.045] dark:bg-white/[0.06] flex items-center">
                    <span className="absolute left-3.5 text-base font-medium text-emerald-600 dark:text-emerald-400 pointer-events-none">
                      {currencySymbol}
                    </span>
                    <input
                      type="text"
                      inputMode="decimal"
                      data-borderless="true"
                      value={splitTotalStr}
                      onChange={(e) => setSplitTotalStr(e.target.value.replace(/[^0-9.]/g, ''))}
                      className="font-display tabular-nums w-full h-full pl-8 pr-3 rounded-2xl text-[19px] font-medium text-emerald-600 dark:text-emerald-400"
                    />
                  </div>
                </div>

                <div className="space-y-1.5">
                  <span className={`${fieldLabelClass} block px-0.5`}>
                    {lang === 'bn' ? '১. আগে বাকি পরিশোধ' : '1. Clear Due First'}
                  </span>
                  <NativeCustomerPicker
                    customers={activeCustomers}
                    value={primaryId}
                    onChange={setPrimaryId}
                    lang={lang}
                    title={lang === 'bn' ? 'প্রথম অ্যাকাউন্ট' : 'Primary Account'}
                    placeholder={lang === 'bn' ? 'অ্যাকাউন্ট নির্বাচন…' : 'Select account…'}
                    triggerClassName="w-full h-[46px] px-3.5 rounded-2xl bg-slate-900/[0.045] dark:bg-white/[0.06] border-0 text-sm font-medium outline-none flex items-center justify-between gap-2 cursor-pointer text-left"
                  />
                </div>

                <div className="space-y-1.5">
                  <span className={`${fieldLabelClass} block px-0.5`}>
                    {lang === 'bn' ? '২. অবশিষ্ট টাকা জমা হবে' : '2. Leftover Goes To'}
                  </span>
                  <NativeCustomerPicker
                    customers={activeCustomers}
                    value={secondaryId}
                    onChange={setSecondaryId}
                    lang={lang}
                    title={lang === 'bn' ? 'দ্বিতীয় অ্যাকাউন্ট' : 'Secondary Account'}
                    placeholder={lang === 'bn' ? 'অ্যাকাউন্ট নির্বাচন…' : 'Select account…'}
                    triggerClassName="w-full h-[46px] px-3.5 rounded-2xl bg-slate-900/[0.045] dark:bg-white/[0.06] border-0 text-sm font-medium outline-none flex items-center justify-between gap-2 cursor-pointer text-left"
                  />
                </div>

                {/* Live visual split summary */}
                <div className="p-3.5 rounded-2xl bg-slate-900/[0.035] dark:bg-white/[0.05] space-y-2">
                  <div className="flex items-center justify-between text-xs">
                    <span className="text-slate-500 dark:text-slate-400 truncate pr-2">
                      {primaryCustomer?.name || (lang === 'bn' ? 'প্রথম অ্যাকাউন্ট' : 'Primary')}
                      {primaryCustomer ? ` (${lang === 'bn' ? 'বাকি' : 'due'}: ${fmtMoney(splitCalc.due, currencySymbol)})` : ''}
                    </span>
                    <span className="font-medium tabular-nums text-emerald-600 dark:text-emerald-400 shrink-0">
                      {fmtMoney(splitCalc.primaryAmt, currencySymbol)}
                    </span>
                  </div>
                  <div className="flex items-center justify-center text-slate-300 dark:text-slate-600">
                    <SolarIcon icon={ArrowRightIcon} size={14} />
                  </div>
                  <div className="flex items-center justify-between text-xs">
                    <span className="text-slate-500 dark:text-slate-400 truncate pr-2">
                      {secondaryCustomer?.name || (lang === 'bn' ? 'দ্বিতীয় অ্যাকাউন্ট' : 'Secondary')}
                      {` (${lang === 'bn' ? 'অবশিষ্ট' : 'leftover'})`}
                    </span>
                    <span className="font-medium tabular-nums text-emerald-600 dark:text-emerald-400 shrink-0">
                      {fmtMoney(splitCalc.overflowAmt, currencySymbol)}
                    </span>
                  </div>
                </div>

                <div className="h-[44px] rounded-2xl bg-slate-900/[0.045] dark:bg-white/[0.06] flex items-center">
                  <input
                    type="text"
                    data-borderless="true"
                    value={splitNote}
                    onChange={(e) => setSplitNote(e.target.value)}
                    placeholder={lang === 'bn' ? 'ঐচ্ছিক নোট' : 'Optional note'}
                    className="w-full h-full px-3.5 rounded-2xl text-sm font-medium text-slate-950 dark:text-white placeholder:text-slate-400"
                  />
                </div>
              </div>
            )}

            {/* 4. CUSTOMER / LEDGER Q&A */}
            {intent.kind === 'customer_question' && (
              <div className="space-y-4">
                <div className="p-5 rounded-3xl bg-slate-900/[0.035] dark:bg-white/[0.05] text-center space-y-1.5">
                  <p className={fieldLabelClass}>{intent.title}</p>
                  <p
                    className={`font-display text-3xl font-semibold tabular-nums tracking-tight ${
                      intent.heroTone === 'positive'
                        ? 'text-emerald-600 dark:text-emerald-400'
                        : intent.heroTone === 'negative'
                          ? 'text-rose-600 dark:text-rose-400'
                          : 'text-slate-950 dark:text-white'
                    }`}
                  >
                    {intent.heroValue}
                  </p>
                  <p className="text-xs text-slate-500 dark:text-slate-400">{intent.subtitle}</p>
                </div>

                {intent.rows.length > 0 && (
                  <div className="rounded-2xl bg-slate-900/[0.03] dark:bg-white/[0.04] divide-y divide-slate-900/[0.06] dark:divide-white/[0.06]">
                    {intent.rows.map((r, i) => (
                      <div key={i} className="px-4 py-3 flex items-center justify-between gap-3 text-xs">
                        <span className="text-slate-600 dark:text-slate-300 truncate">{r.label}</span>
                        <span
                          className={`font-medium tabular-nums shrink-0 ${
                            r.tone === 'positive'
                              ? 'text-emerald-600 dark:text-emerald-400'
                              : r.tone === 'negative'
                                ? 'text-rose-600 dark:text-rose-400'
                                : 'text-slate-950 dark:text-white'
                          }`}
                        >
                          {r.value}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}

            {/* 5. GOAL / RESERVE ESTIMATION */}
            {intent.kind === 'goal_estimation' && (
              <div className="space-y-4">
                {activeGoalList.length > 1 && (
                  <div className="flex gap-1.5 overflow-x-auto hide-scrollbar pb-0.5">
                    {activeGoalList.map((g) => {
                      const active = g.id === currentGoalSnapshot?.goalId;
                      return (
                        <button
                          key={g.id}
                          type="button"
                          onClick={() => {
                            triggerHaptic('tick');
                            setSelectedGoalId(g.id);
                            setCustomMonthlyRate(null);
                          }}
                          className={`shrink-0 px-3 py-1.5 rounded-full text-xs font-medium transition-colors cursor-pointer ${
                            active
                              ? 'sig-btn-surface'
                              : 'bg-slate-900/[0.05] dark:bg-white/[0.06] text-slate-600 dark:text-slate-300'
                          }`}
                        >
                          {g.title}
                        </button>
                      );
                    })}
                  </div>
                )}

                {currentGoalSnapshot ? (
                  <>
                    <div className="p-5 rounded-3xl bg-slate-900/[0.035] dark:bg-white/[0.05] text-center space-y-2">
                      <p className={fieldLabelClass}>{currentGoalSnapshot.goalTitle}</p>
                      <p className="font-display text-3xl font-semibold tabular-nums text-slate-950 dark:text-white">
                        {currentGoalSnapshot.monthsRemaining === 0
                          ? (lang === 'bn' ? 'সম্পন্ন!' : 'Complete!')
                          : currentGoalSnapshot.monthsRemaining !== null
                            ? (lang === 'bn'
                                ? `${currentGoalSnapshot.monthsRemaining} মাস`
                                : `${currentGoalSnapshot.monthsRemaining} ${currentGoalSnapshot.monthsRemaining === 1 ? 'month' : 'months'}`)
                            : '—'}
                      </p>
                      {currentGoalSnapshot.projectedDate && currentGoalSnapshot.remainingAmount > 0 && (
                        <p className="text-xs text-emerald-600 dark:text-emerald-400 font-medium flex items-center justify-center gap-1">
                          <SolarIcon icon={CheckCircleIcon} size={13} />
                          <span>
                            {lang === 'bn' ? 'সম্ভাব্য সমাপ্তি: ' : 'Estimated finish: '}
                            {currentGoalSnapshot.projectedDate.toLocaleDateString(
                              lang === 'bn' ? 'bn-BD' : 'en-US',
                              { month: 'short', year: 'numeric' }
                            )}
                          </span>
                        </p>
                      )}
                      <div className="w-full h-2 rounded-full bg-slate-900/[0.08] dark:bg-white/[0.1] overflow-hidden mt-2">
                        <div
                          className="h-full rounded-full bg-emerald-500 transition-all duration-300"
                          style={{ width: `${currentGoalSnapshot.progressPct}%` }}
                        />
                      </div>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400">{intent.note}</p>
                    </div>

                    <div className="rounded-2xl bg-slate-900/[0.03] dark:bg-white/[0.04] divide-y divide-slate-900/[0.06] dark:divide-white/[0.06]">
                      <div className="px-4 py-2.5 flex justify-between text-xs">
                        <span className="text-slate-500 dark:text-slate-400">{lang === 'bn' ? 'সঞ্চিত' : 'Saved'}</span>
                        <span className="font-medium tabular-nums text-emerald-600 dark:text-emerald-400">
                          {fmtMoney(currentGoalSnapshot.savedAmount, currencySymbol)} ({currentGoalSnapshot.progressPct}%)
                        </span>
                      </div>
                      <div className="px-4 py-2.5 flex justify-between text-xs">
                        <span className="text-slate-500 dark:text-slate-400">{lang === 'bn' ? 'বাকি লক্ষ্য' : 'Remaining'}</span>
                        <span className="font-medium tabular-nums text-slate-950 dark:text-white">
                          {fmtMoney(currentGoalSnapshot.remainingAmount, currencySymbol)}
                        </span>
                      </div>
                      <div className="px-4 py-2.5 flex justify-between text-xs">
                        <span className="text-slate-500 dark:text-slate-400">{lang === 'bn' ? 'মাসিক হার' : 'Monthly pace'}</span>
                        <span className="font-medium tabular-nums text-slate-950 dark:text-white">
                          {currentGoalSnapshot.monthlyPace > 0
                            ? `${fmtMoney(currentGoalSnapshot.monthlyPace, currencySymbol)}/mo`
                            : '—'}
                        </span>
                      </div>
                    </div>

                    {/* Interactive what-if monthly pace presets */}
                    {currentGoalSnapshot.remainingAmount > 0 && (
                      <div className="space-y-1.5">
                        <span className={`${fieldLabelClass} block px-0.5`}>
                          {lang === 'bn' ? 'মাসিক হার বদলে দেখুন' : 'Try a monthly pace'}
                        </span>
                        <div className="flex flex-wrap gap-1.5">
                          {[2000, 5000, 10000, 20000].map((preset) => (
                            <button
                              key={preset}
                              type="button"
                              onClick={() => {
                                triggerHaptic('tick');
                                setCustomMonthlyRate(preset);
                              }}
                              className={`px-3 py-1.5 rounded-full text-xs font-medium tabular-nums transition-colors cursor-pointer ${
                                customMonthlyRate === preset
                                  ? 'sig-btn-surface'
                                  : 'bg-slate-900/[0.05] dark:bg-white/[0.06] text-slate-700 dark:text-slate-300'
                              }`}
                            >
                              {currencySymbol}{preset.toLocaleString()}
                            </button>
                          ))}
                        </div>
                      </div>
                    )}
                  </>
                ) : (
                  <p className="text-sm text-center text-slate-500 dark:text-slate-400 py-8">
                    {intent.note}
                  </p>
                )}
              </div>
            )}
          </div>

          {/* Footer Action */}
          <div className="px-5 sm:px-6 pt-3 pb-[max(1rem,env(safe-area-inset-bottom))] sm:pb-5 border-t border-slate-900/[0.06] dark:border-white/[0.06] shrink-0">
            {intent.kind === 'create_account' && (
              <button
                type="button"
                disabled={isSaving || !acctName.trim()}
                onClick={handleSaveNewAccount}
                className="touch-press w-full py-3 rounded-full sig-btn-surface text-xs font-medium cursor-pointer disabled:opacity-45"
              >
                {isSaving
                  ? (lang === 'bn' ? 'তৈরি হচ্ছে…' : 'Creating…')
                  : (lang === 'bn' ? 'অ্যাকাউন্ট তৈরি করুন' : 'Create Account')}
              </button>
            )}
            {intent.kind === 'multi_entry' && (
              <button
                type="button"
                disabled={isSaving || multiRows.every((r) => !r.customerId || !(Number(r.amount) > 0))}
                onClick={handleSaveMultiEntries}
                className="touch-press w-full py-3 rounded-full sig-btn-surface text-xs font-medium cursor-pointer disabled:opacity-45"
              >
                {isSaving
                  ? (lang === 'bn' ? 'সংরক্ষণ হচ্ছে…' : 'Saving…')
                  : (lang === 'bn' ? `সবগুলো সংরক্ষণ করুন (${multiRows.length})` : `Save All Entries (${multiRows.length})`)}
              </button>
            )}
            {intent.kind === 'split_overflow' && (
              <button
                type="button"
                disabled={isSaving || !primaryCustomer || splitCalc.total <= 0 || (splitCalc.overflowAmt > 0 && !secondaryCustomer)}
                onClick={handleSaveSplit}
                className="touch-press w-full py-3 rounded-full sig-btn-surface text-xs font-medium cursor-pointer disabled:opacity-45"
              >
                {isSaving
                  ? (lang === 'bn' ? 'সংরক্ষণ হচ্ছে…' : 'Saving…')
                  : (lang === 'bn' ? 'ভাগ করে পরিশোধ নিশ্চিত করুন' : 'Confirm Split Payment')}
              </button>
            )}
            {intent.kind === 'customer_question' && (
              <div className="flex gap-2.5">
                {intent.customerId && onOpenCustomer && (
                  <button
                    type="button"
                    onClick={() => {
                      triggerHaptic('single');
                      onOpenCustomer(intent.customerId!);
                      onClose();
                    }}
                    className="touch-press flex-1 py-3 rounded-full sig-btn-surface text-xs font-medium cursor-pointer"
                  >
                    {lang === 'bn' ? 'লেজার খুলুন' : 'Open Ledger'}
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => {
                    triggerHaptic('tick');
                    onClose();
                  }}
                  className={`touch-press ${intent.customerId && onOpenCustomer ? 'px-6 surface-subcard border text-slate-900 dark:text-white' : 'w-full sig-btn-surface'} py-3 rounded-full text-xs font-medium cursor-pointer`}
                >
                  {lang === 'bn' ? 'ঠিক আছে' : 'Done'}
                </button>
              </div>
            )}
            {intent.kind === 'goal_estimation' && (
              <button
                type="button"
                onClick={() => {
                  triggerHaptic('tick');
                  onClose();
                }}
                className="touch-press w-full py-3 rounded-full sig-btn-surface text-xs font-medium cursor-pointer"
              >
                {lang === 'bn' ? 'ঠিক আছে' : 'Done'}
              </button>
            )}
          </div>
        </div>
      </div>
    </ModalPortal>
  );
}
