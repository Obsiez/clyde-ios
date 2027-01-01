import type { Customer, SavingGoal, Transaction, UserTagConfig } from '../types';
import type { Language } from './translations';
import {
  parseVoiceTranscript,
  stripConversationalFillers,
  normalizeText,
  toAsciiDigits,
  extractAmount,
  extractDate,
  extractActionType,
  matchCustomer,
  similarity,
  FILLER_TOKENS,
  type ParsedVoiceLog,
} from './voiceLogParser';
import { suggestTagFromDescription } from './tagSystem';

export interface SmartMultiEntryItem {
  id: string;
  customerId: string | null;
  customerName: string;
  accountType: 'customer' | 'credit_card';
  matchScore: number;
  type: 'due' | 'payment';
  amount: number | null;
  description: string;
  tagId: string | null;
  date: Date;
}

export interface SmartStatRow {
  label: string;
  value: string;
  tone?: 'default' | 'positive' | 'negative';
}

export interface GoalEstimateSnapshot {
  goalId: string;
  goalTitle: string;
  savedAmount: number;
  targetAmount: number;
  remainingAmount: number;
  monthlyPace: number;
  paceSource: 'spoken' | 'installment' | 'history' | 'none';
  monthsRemaining: number | null;
  projectedDate: Date | null;
  progressPct: number;
}

export type VoiceIntentResult =
  | {
      kind: 'single_entry';
      rawTranscript: string;
      entry: ParsedVoiceLog;
    }
  | {
      kind: 'create_account';
      rawTranscript: string;
      name: string;
      accountType: 'standard' | 'credit_card';
      phone: string;
      billingDay: number;
      openingAmount: number | null;
      openingType: 'due' | 'payment';
    }
  | {
      kind: 'multi_entry';
      rawTranscript: string;
      entries: SmartMultiEntryItem[];
    }
  | {
      kind: 'split_overflow';
      rawTranscript: string;
      primaryCustomerId: string | null;
      primaryCustomerName: string;
      primaryDue: number;
      secondaryCustomerId: string | null;
      secondaryCustomerName: string;
      totalAmount: number;
      primaryAmount: number;
      overflowAmount: number;
      date: Date;
      description: string;
    }
  | {
      kind: 'customer_question';
      rawTranscript: string;
      title: string;
      heroValue: string;
      heroTone?: 'default' | 'positive' | 'negative';
      subtitle: string;
      rows: SmartStatRow[];
      customerId?: string | null;
    }
  | {
      kind: 'goal_estimation';
      rawTranscript: string;
      selectedGoal: GoalEstimateSnapshot | null;
      allActiveGoals: SavingGoal[];
      spokenMonthlyRate: number | null;
      note: string;
    };

function toDateObj(raw: any): Date | null {
  if (!raw) return null;
  if (raw instanceof Date) return Number.isNaN(raw.getTime()) ? null : raw;
  if (typeof raw?.toDate === 'function') {
    const d = raw.toDate();
    return d instanceof Date && !Number.isNaN(d.getTime()) ? d : null;
  }
  const d = new Date(raw);
  return Number.isNaN(d.getTime()) ? null : d;
}

function fmtMoney(n: number, symbol: string): string {
  const abs = Math.abs(Math.round(n * 100) / 100);
  const formatted = abs.toLocaleString(undefined, {
    minimumFractionDigits: Number.isInteger(abs) ? 0 : 2,
    maximumFractionDigits: 2,
  });
  return `${n < 0 ? '-' : ''}${symbol}${formatted}`;
}

function fmtShortDate(d: Date, lang: Language): string {
  return d.toLocaleDateString(lang === 'bn' ? 'bn-BD' : 'en-US', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
}

// Compute actual monthly savings rate from contribution history or installment config
export function computeGoalEstimate(
  goal: SavingGoal,
  spokenMonthlyRate: number | null = null
): GoalEstimateSnapshot {
  const target = Math.max(0, Number(goal.targetAmount) || 0);
  const saved = Math.max(0, Number(goal.savedAmount) || 0);
  const remaining = Math.max(0, target - saved);
  const progressPct = target > 0 ? Math.min(100, Math.round((saved / target) * 100)) : 0;

  let monthlyPace = 0;
  let paceSource: GoalEstimateSnapshot['paceSource'] = 'none';

  if (spokenMonthlyRate && spokenMonthlyRate > 0) {
    monthlyPace = spokenMonthlyRate;
    paceSource = 'spoken';
  } else {
    // Check recent deposits within last 120 days for realistic observed pace
    const deposits = (goal.contributions || [])
      .filter((c) => (c.type || 'deposit') === 'deposit' && (Number(c.amount) || 0) > 0)
      .map((c) => ({ amount: Number(c.amount) || 0, date: toDateObj(c.date) }))
      .filter((c): c is { amount: number; date: Date } => Boolean(c.date))
      .sort((a, b) => a.date.getTime() - b.date.getTime());

    if (deposits.length >= 2) {
      const firstMs = deposits[0].date.getTime();
      const lastMs = deposits[deposits.length - 1].date.getTime();
      const spanMonths = Math.max(1, (lastMs - firstMs) / (1000 * 60 * 60 * 24 * 30.4375));
      const totalDep = deposits.reduce((s, d) => s + d.amount, 0);
      if (spanMonths >= 0.9 && totalDep > 0) {
        monthlyPace = Math.round((totalDep / spanMonths) * 100) / 100;
        paceSource = 'history';
      }
    }

    if (monthlyPace <= 0 && goal.installmentAmount && goal.installmentAmount > 0) {
      const inst = Number(goal.installmentAmount);
      if (goal.frequency === 'daily') monthlyPace = inst * 30;
      else if (goal.frequency === 'weekly') monthlyPace = inst * 4.33;
      else monthlyPace = inst;
      paceSource = 'installment';
    }

    if (monthlyPace <= 0 && deposits.length === 1) {
      const created = toDateObj(goal.createdAt) || deposits[0].date;
      const ageMonths = Math.max(1, (Date.now() - created.getTime()) / (1000 * 60 * 60 * 24 * 30.4375));
      monthlyPace = Math.round((deposits[0].amount / ageMonths) * 100) / 100;
      paceSource = 'history';
    }
  }

  let monthsRemaining: number | null = null;
  let projectedDate: Date | null = null;
  if (remaining === 0) {
    monthsRemaining = 0;
    projectedDate = new Date();
  } else if (monthlyPace > 0) {
    monthsRemaining = Math.ceil((remaining / monthlyPace) * 10) / 10;
    const proj = new Date();
    proj.setDate(proj.getDate() + Math.round((remaining / monthlyPace) * 30.4375));
    projectedDate = proj;
  }

  return {
    goalId: goal.id,
    goalTitle: goal.title,
    savedAmount: saved,
    targetAmount: target,
    remainingAmount: remaining,
    monthlyPace: Math.round(monthlyPace),
    paceSource,
    monthsRemaining,
    projectedDate,
    progressPct,
  };
}

// ---------- Intent 1: Create New Account ----------
function tryParseCreateAccount(raw: string): VoiceIntentResult | null {
  const norm = normalizeText(raw);
  const createTrigger =
    /\b(?:create|add|open|make|register|new)\s+(?:a\s+|an\s+|new\s+)?(?:client|customer|account|ledger|profile|card|credit\s+card)\b|(?:নতুন\s*(?:ক্লায়েন্ট|ক্লায়েন্ট|কাস্টমার|অ্যাকাউন্ট|কার্ড|ক্রেডিট\s*কার্ড))|(?:অ্যাকাউন্ট\s*(?:খোলো|খুলুন|বানাও|তৈরি|যোগ))|(?:কার্ড\s*(?:যোগ|খোলো|খুলুন|তৈরি))/.test(norm);

  if (!createTrigger) return null;

  // Avoid catching "add 500 to Rahim's account"
  const looksLikeTx = /\b(?:add|charge|pay|paid)\s+\d/.test(norm) && !/\b(?:create|open|register|new\s+(?:client|customer|account|card))\b/.test(norm);
  if (looksLikeTx) return null;

  const isCard = /\b(?:credit\s*)?card\b|ক্রেডিট\s*কার্ড|কার্ড/i.test(raw);

  // Extract phone number if spoken (7-14 digits)
  const ascii = toAsciiDigits(raw);
  const phoneMatch = ascii.match(/(?:\+?\d[\d\s-]{6,13}\d)/);
  const phone = phoneMatch ? phoneMatch[0].replace(/[\s-]/g, '') : '';

  // Extract billing day for credit card (e.g. "billing day 15" / "cycle 5")
  let billingDay = 1;
  const billMatch = ascii.match(/\b(?:billing|cycle|statement|bill)\s*(?:day|date)?\s*(\d{1,2})\b/i);
  if (billMatch) {
    const bd = parseInt(billMatch[1], 10);
    if (bd >= 1 && bd <= 31) billingDay = bd;
  }

  // Extract optional opening balance (ignoring phone & billing day)
  let amtSource = ascii;
  if (phoneMatch) amtSource = amtSource.replace(phoneMatch[0], ' ');
  if (billMatch) amtSource = amtSource.replace(billMatch[0], ' ');
  const { amount: openingAmount } = /\b(?:opening|balance|due|with|starting|শুরু|ব্যালেন্স|বাকি|টাকা)\b/i.test(amtSource)
    ? extractAmount(amtSource, [])
    : { amount: null };

  // Extract account name cleanly
  let nameCandidate = raw;
  const namedMatch = raw.match(/\b(?:named|called|name\s+is|name|for)\s+([A-Za-z\u0980-\u09FF][A-Za-z\u0980-\u09FF\s'.-]{1,36}?)(?=\s+(?:with|phone|number|mobile|billing|cycle|balance|opening|due|starting|and|\d)|$)/i);
  if (namedMatch) {
    nameCandidate = namedMatch[1];
  } else {
    // Strip trigger words, phone, amounts, filler tokens
    let stripped = nameCandidate;
    if (phoneMatch) stripped = stripped.replace(phoneMatch[0], ' ');
    if (billMatch) stripped = stripped.replace(billMatch[0], ' ');
    stripped = stripped
      .replace(/\b(?:create|add|open|make|register|new|a|an|client|customer|account|ledger|profile|credit|card|with|phone|number|mobile|billing|cycle|day|date|opening|balance|starting|due|taka|tk|bdt)\b/gi, ' ')
      .replace(/(?:নতুন|ক্লায়েন্ট|ক্লায়েন্ট|কাস্টমার|অ্যাকাউন্ট|কার্ড|ক্রেডিট|খোলো|খুলুন|বানাও|তৈরি|করো|করুন|যোগ|নামে|নাম|ফোন|নম্বর|মোবাইল|টাকা|ব্যালেন্স|বাকি|শুরু)/gi, ' ')
      .replace(/[0-9০-৯,৳$€£₹.:;!?'"()]+/g, ' ')
      .replace(/\s+/g, ' ')
      .trim();
    nameCandidate = stripped;
  }

  const cleanName = nameCandidate
    .replace(/\s+/g, ' ')
    .trim()
    .split(' ')
    .filter((w) => w.length >= 2 && !FILLER_TOKENS.has(w.toLowerCase()))
    .slice(0, 4)
    .map((w) => (/^[a-z]/.test(w) ? w.charAt(0).toUpperCase() + w.slice(1) : w))
    .join(' ');

  return {
    kind: 'create_account',
    rawTranscript: raw.trim(),
    name: cleanName,
    accountType: isCard ? 'credit_card' : 'standard',
    phone,
    billingDay,
    openingAmount: openingAmount && openingAmount > 0 ? openingAmount : null,
    openingType: 'due',
  };
}

// ---------- Intent 2: Goal / Reserve Estimation ----------
function tryParseGoalEstimation(
  raw: string,
  goals: SavingGoal[],
  lang: Language
): VoiceIntentResult | null {
  const norm = normalizeText(raw);
  const goalTrigger =
    /\b(?:goal|goals|saving|savings|reserve|target|dps|deposit)\b|(?:লক্ষ্য|গোল|সঞ্চয়|সঞ্চয়|রিজার্ভ|টার্গেট|ডিপিএস|জমা\s*লক্ষ্য)/.test(norm);
  const questionTrigger =
    /\b(?:how\s+(?:many|long|much)|when\s+will|months?\s+(?:left|more|to|needed|remaining)|days?\s+(?:left|more)|eta|estimate|estimation|complete|finish|reach|rate|pace)\b|(?:কত\s*(?:মাস|দিন|সময়|সময়|টাকা)|কবে\s*(?:শেষ|পূর্ণ|হবে)|সময়\s*লাগবে|সময়\s*লাগবে|বাকি\s*আছে|হারে|হিসাব)/.test(norm);

  if (!goalTrigger || !questionTrigger) return null;

  const activeGoals = goals.filter((g) => g.status === 'active' && !g.isOpenEnded);
  const fallbackGoals = goals.filter((g) => g.status === 'active');
  const pool = activeGoals.length > 0 ? activeGoals : fallbackGoals;

  // Optional spoken "if I save/pay X per month" override
  let spokenMonthlyRate: number | null = null;
  const ifRateMatch = toAsciiDigits(raw).match(/(?:if|pay|paying|save|saving|deposit|put|দিয়ে|দিয়ে|করে|জমা)\s*(?:i\s*)?(?:pay|save|put|deposit)?\s*(\d[\d,]*(?:\.\d+)?)\s*(?:k|thousand|hajar|হাজার|taka|tk|টাকা)?(?:\s*(?:per|a|every|প্রতি)?\s*(?:month|মাস|মাসে))?/i);
  if (ifRateMatch && /\b(?:if|rate|month|per|every|যদি|প্রতি|মাসে)\b/i.test(raw)) {
    const parsedRate = extractAmount(ifRateMatch[0], []);
    if (parsedRate.amount && parsedRate.amount > 0) {
      spokenMonthlyRate = parsedRate.amount;
    }
  }

  if (pool.length === 0) {
    return {
      kind: 'goal_estimation',
      rawTranscript: raw.trim(),
      selectedGoal: null,
      allActiveGoals: [],
      spokenMonthlyRate,
      note:
        lang === 'bn'
          ? 'আপনার কোনো সক্রিয় সঞ্চয় লক্ষ্য পাওয়া যায়নি। Reserve থেকে একটি লক্ষ্য তৈরি করুন।'
          : 'No active saving goal found yet. Create a goal in Reserve to track timelines.',
    };
  }

  // Match spoken goal title if mentioned
  let bestGoal: SavingGoal = pool[0];
  let bestScore = 0;
  const tokens = norm.split(' ').filter((t) => t.length >= 2 && !FILLER_TOKENS.has(t));
  for (const g of pool) {
    const gNorm = normalizeText(g.title || '');
    if (!gNorm) continue;
    if (norm.includes(gNorm)) {
      bestGoal = g;
      bestScore = 1;
      break;
    }
    const gWords = gNorm.split(' ').filter((w) => w.length >= 2);
    for (const gw of gWords) {
      for (const tw of tokens) {
        const s = similarity(tw, gw);
        if (s > bestScore) {
          bestScore = s;
          bestGoal = g;
        }
      }
    }
  }

  // Prefer a goal that has a targetAmount if title match was weak
  if (bestScore < 0.65 && activeGoals.length > 0) {
    bestGoal = activeGoals[0];
  }

  const estimate = computeGoalEstimate(bestGoal, spokenMonthlyRate);
  let note = '';
  if (estimate.targetAmount <= 0) {
    note =
      lang === 'bn'
        ? 'এই লক্ষ্যটি উন্মুক্ত (টার্গেট নির্ধারিত নয়)।'
        : 'This goal is open-ended with no fixed target amount.';
  } else if (estimate.remainingAmount === 0) {
    note =
      lang === 'bn'
        ? 'অভিনন্দন! এই লক্ষ্য ইতিমধ্যেই সম্পন্ন হয়েছে।'
        : 'This goal is already 100% completed.';
  } else if (estimate.paceSource === 'none') {
    note =
      lang === 'bn'
        ? 'মাসিক জমার হার এখনো পাওয়া যায়নি। নিচ থেকে একটি মাসিক পরিমাণ বেছে সময় দেখুন।'
        : 'No monthly pace recorded yet. Pick a monthly amount below to estimate completion.';
  } else if (estimate.paceSource === 'history') {
    note =
      lang === 'bn'
        ? 'আপনার সাম্প্রতিক জমার গড় হার অনুযায়ী হিসাব করা হয়েছে।'
        : 'Estimated from your actual deposit history.';
  } else if (estimate.paceSource === 'installment') {
    note =
      lang === 'bn'
        ? 'লক্ষ্যের নির্ধারিত কিস্তির হার অনুযায়ী হিসাব করা হয়েছে।'
        : 'Estimated from this goal’s scheduled installment.';
  } else {
    note =
      lang === 'bn'
        ? 'আপনার বলা মাসিক হার অনুযায়ী হিসাব করা হয়েছে।'
        : 'Estimated using the monthly amount you mentioned.';
  }

  return {
    kind: 'goal_estimation',
    rawTranscript: raw.trim(),
    selectedGoal: estimate,
    allActiveGoals: pool,
    spokenMonthlyRate,
    note,
  };
}

// ---------- Intent 3: Divisional / Overflow Settlement ----------
function tryParseSplitOverflow(
  raw: string,
  customers: Customer[]
): VoiceIntentResult | null {
  const norm = normalizeText(raw);
  const splitTrigger =
    /\b(?:clear|settle|pay\s+off)\b.*\b(?:rest|remaining|leftover|extra|overflow|excess|balance|other)\b|\b(?:put|add|move|send|transfer|record|apply)\s+(?:the\s+)?(?:rest|remaining|leftover|extra|excess)\b|(?:বাকিটা|বাকি\s*টাকা|অবশিষ্ট|ক্লিয়ার\s*করে|ক্লিয়ার\s*করে|শোধ\s*করে).*(?:অন্য|এ|তে|কে|জমা|রাখো|দাও|দিন)/.test(norm);

  if (!splitTrigger) return null;

  const { date, matchedPhrases } = extractDate(raw);
  const { amount } = extractAmount(raw, matchedPhrases);
  if (!amount || amount <= 0) return null;

  // Find two distinct mentioned accounts in order of appearance
  const mentions = findDistinctCustomerMentionsInOrder(raw, customers);
  if (mentions.length < 2) {
    // Allow modal to open with Primary selected & Secondary blank so user can finish cleanly
    if (mentions.length === 1) {
      const primary = mentions[0];
      const pDue = Math.max(0, Number(primary.outstandingDue) || 0);
      const primaryAmount = Math.min(amount, pDue > 0 ? pDue : amount);
      const overflowAmount = Math.max(0, Math.round((amount - primaryAmount) * 100) / 100);
      return {
        kind: 'split_overflow',
        rawTranscript: raw.trim(),
        primaryCustomerId: primary.id,
        primaryCustomerName: primary.name,
        primaryDue: pDue,
        secondaryCustomerId: null,
        secondaryCustomerName: '',
        totalAmount: amount,
        primaryAmount: Math.round(primaryAmount * 100) / 100,
        overflowAmount,
        date,
        description: '',
      };
    }
    return null;
  }

  const primary = mentions[0];
  const secondary = mentions[1];
  const pDue = Math.max(0, Number(primary.outstandingDue) || 0);
  const primaryAmount = pDue > 0 ? Math.min(amount, pDue) : 0;
  const overflowAmount = Math.max(0, Math.round((amount - primaryAmount) * 100) / 100);

  return {
    kind: 'split_overflow',
    rawTranscript: raw.trim(),
    primaryCustomerId: primary.id,
    primaryCustomerName: primary.name,
    primaryDue: pDue,
    secondaryCustomerId: secondary.id,
    secondaryCustomerName: secondary.name,
    totalAmount: amount,
    primaryAmount: Math.round(primaryAmount * 100) / 100,
    overflowAmount,
    date,
    description: '',
  };
}

function findDistinctCustomerMentionsInOrder(raw: string, customers: Customer[]): Customer[] {
  const norm = normalizeText(raw);
  const hits: { customer: Customer; pos: number; score: number }[] = [];
  const usedIds = new Set<string>();

  for (const c of customers) {
    const cNorm = normalizeText(c.name || '');
    if (!cNorm || cNorm.length < 2) continue;

    const exactIdx = norm.indexOf(cNorm);
    if (exactIdx !== -1) {
      hits.push({ customer: c, pos: exactIdx, score: 1.0 });
      usedIds.add(c.id);
      continue;
    }

    const firstWord = cNorm.split(' ').find((w) => w.length >= 3);
    if (!firstWord) continue;
    const words = norm.split(' ');
    let charPos = 0;
    for (const w of words) {
      if (w.length >= 3 && !FILLER_TOKENS.has(w)) {
        const s = similarity(w, firstWord);
        if (s >= 0.78 && !usedIds.has(c.id)) {
          hits.push({ customer: c, pos: charPos, score: s });
          usedIds.add(c.id);
          break;
        }
      }
      charPos += w.length + 1;
    }
  }

  hits.sort((a, b) => a.pos - b.pos || b.score - a.score);
  return hits.map((h) => h.customer);
}

// ---------- Intent 4: Basic & Advanced Ledger Q&A ----------
function tryParseQuestion(
  raw: string,
  customers: Customer[],
  transactions: Transaction[],
  lang: Language,
  currencySymbol: string
): VoiceIntentResult | null {
  const norm = normalizeText(raw);
  const hasQuestionCue =
    /\?/.test(raw) ||
    /\b(?:how\s+much|how\s+many|who\s+owes|who\s+has|what\s+is|what's|whats|show\s+me|tell\s+me|check|total\s+receivable|total\s+due|last\s+payment|recent\s+payment|biggest|highest|top\s+debtor|most\s+due|summary|report|this\s+month|collected\s+this)\b/.test(norm) ||
    /(?:কত\s*(?:টাকা|বাকি|পাওনা|জমা|জন|টা|টি)|কে\s*(?:বেশি|সবচেয়ে|সবচেয়ে)|সর্বোচ্চ\s*বাকি|মোট\s*(?:বাকি|পাওনা|প্রাপ্য|আদায়|আদায়|ক্লায়েন্ট|ক্লায়েন্ট)|শেষ\s*(?:পেমেন্ট|জমা|লেনদেন)|কয়জন|কয়জন|হিসাব\s*দেখাও|স্ট্যাটাস|সারসংক্ষেপ)/.test(norm);

  if (!hasQuestionCue) return null;

  // Exclude goal questions (already handled above)
  if (/\b(?:goal|saving|savings|reserve|dps)\b|(?:লক্ষ্য|গোল|সঞ্চয়|সঞ্চয়|রিজার্ভ)/.test(norm)) {
    return null;
  }

  const active = customers.filter((c) => !c.isDeleted);
  const totalDue = active.reduce((s, c) => s + Math.max(0, Number(c.outstandingDue) || 0), 0);
  const debtors = active
    .filter((c) => (Number(c.outstandingDue) || 0) > 0)
    .sort((a, b) => (Number(b.outstandingDue) || 0) - (Number(a.outstandingDue) || 0));

  // A) "Who owes the most?" / Top debtors
  if (/\b(?:who\s+owes|who\s+has|highest|biggest|top\s+debtor|most\s+due|largest)\b|(?:কে\s*(?:সবচেয়ে|সবচেয়ে|বেশি)|সর্বোচ্চ\s*বাকি|কার\s*বাকি\s*বেশি)/.test(norm)) {
    const top = debtors[0];
    if (!top) {
      return {
        kind: 'customer_question',
        rawTranscript: raw.trim(),
        title: lang === 'bn' ? 'সর্বোচ্চ বাকি' : 'Highest Due',
        heroValue: fmtMoney(0, currencySymbol),
        heroTone: 'positive',
        subtitle: lang === 'bn' ? 'কারো কাছে কোনো বাকি নেই।' : 'All accounts are settled right now.',
        rows: [],
      };
    }
    return {
      kind: 'customer_question',
      rawTranscript: raw.trim(),
      title: lang === 'bn' ? 'সর্বোচ্চ বাকি' : 'Highest Due',
      heroValue: fmtMoney(Number(top.outstandingDue) || 0, currencySymbol),
      heroTone: 'negative',
      subtitle: top.name,
      customerId: top.id,
      rows: debtors.slice(0, 3).map((d, idx) => ({
        label: `${idx + 1}. ${d.name}`,
        value: fmtMoney(Number(d.outstandingDue) || 0, currencySymbol),
        tone: 'negative',
      })),
    };
  }

  // B) "How many clients / cards?"
  if (/\b(?:how\s+many)\s+(?:clients?|customers?|accounts?|cards?|credit\s+cards?)\b|(?:কয়জন|কয়জন|কতজন|কতটি)\s*(?:ক্লায়েন্ট|ক্লায়েন্ট|কাস্টমার|অ্যাকাউন্ট|কার্ড)/.test(norm)) {
    const clientCount = active.filter((c) => c.accountType !== 'credit_card').length;
    const cardCount = active.filter((c) => c.accountType === 'credit_card').length;
    const wantsCards = /\bcards?\b|কার্ড/.test(norm);
    return {
      kind: 'customer_question',
      rawTranscript: raw.trim(),
      title: wantsCards
        ? (lang === 'bn' ? 'মোট কার্ড অ্যাকাউন্ট' : 'Total Cards')
        : (lang === 'bn' ? 'মোট অ্যাকাউন্ট' : 'Total Accounts'),
      heroValue: String(wantsCards ? cardCount : clientCount),
      subtitle:
        lang === 'bn'
          ? `${clientCount} জন ক্লায়েন্ট · ${cardCount} টি কার্ড`
          : `${clientCount} clients · ${cardCount} cards`,
      rows: [
        { label: lang === 'bn' ? 'বাকি থাকা অ্যাকাউন্ট' : 'With open balance', value: String(debtors.length) },
        { label: lang === 'bn' ? 'মোট পাওনা' : 'Total receivable', value: fmtMoney(totalDue, currencySymbol), tone: totalDue > 0 ? 'negative' : 'positive' },
      ],
    };
  }

  // C) Specific customer balance / last payment / stats
  const { best, score } = matchCustomer(raw, active);
  if (best && score >= 0.72) {
    const custTxs = transactions
      .filter((t) => t.customerId === best.id)
      .sort((a, b) => (toDateObj(b.date)?.getTime() || 0) - (toDateObj(a.date)?.getTime() || 0));
    const totalCharged = custTxs.filter((t) => t.type === 'due').reduce((s, t) => s + (Number(t.amount) || 0), 0);
    const totalPaid = custTxs.filter((t) => t.type === 'payment').reduce((s, t) => s + (Number(t.amount) || 0), 0);
    const lastPayment = custTxs.find((t) => t.type === 'payment');
    const due = Number(best.outstandingDue) || 0;

    if (/\b(?:last|recent|latest)\s+(?:payment|paid|deposit|transaction|entry)\b|(?:শেষ|সর্বশেষ)\s*(?:পেমেন্ট|জমা|লেনদেন)/.test(norm)) {
      const lpDate = lastPayment ? toDateObj(lastPayment.date) : null;
      return {
        kind: 'customer_question',
        rawTranscript: raw.trim(),
        title: lang === 'bn' ? `${best.name} — শেষ পেমেন্ট` : `${best.name} — Last Payment`,
        heroValue: lastPayment ? fmtMoney(Number(lastPayment.amount) || 0, currencySymbol) : '—',
        heroTone: lastPayment ? 'positive' : 'default',
        subtitle: lastPayment && lpDate
          ? `${fmtShortDate(lpDate, lang)}${lastPayment.description ? ` · ${lastPayment.description}` : ''}`
          : (lang === 'bn' ? 'এখনো কোনো পেমেন্ট নেই' : 'No payments recorded yet'),
        customerId: best.id,
        rows: [
          { label: lang === 'bn' ? 'বর্তমান বাকি' : 'Current balance', value: fmtMoney(due, currencySymbol), tone: due > 0 ? 'negative' : 'positive' },
          { label: lang === 'bn' ? 'মোট জমা' : 'Total paid', value: fmtMoney(totalPaid, currencySymbol), tone: 'positive' },
        ],
      };
    }

    return {
      kind: 'customer_question',
      rawTranscript: raw.trim(),
      title: best.name,
      heroValue: fmtMoney(due, currencySymbol),
      heroTone: due > 0 ? 'negative' : 'positive',
      subtitle:
        due > 0
          ? (lang === 'bn' ? 'বর্তমান প্রাপ্য বাকি' : 'Current balance due')
          : due < 0
            ? (lang === 'bn' ? 'অগ্রিম জমা আছে' : 'Advance credit balance')
            : (lang === 'bn' ? 'সম্পূর্ণ পরিশোধিত' : 'All settled up'),
      customerId: best.id,
      rows: [
        { label: lang === 'bn' ? 'মোট চার্জ' : 'Total charged', value: fmtMoney(totalCharged, currencySymbol) },
        { label: lang === 'bn' ? 'মোট জমা' : 'Total paid', value: fmtMoney(totalPaid, currencySymbol), tone: 'positive' },
        ...(lastPayment && toDateObj(lastPayment.date)
          ? [{
              label: lang === 'bn' ? 'শেষ পেমেন্ট' : 'Last payment',
              value: `${fmtMoney(Number(lastPayment.amount) || 0, currencySymbol)} (${fmtShortDate(toDateObj(lastPayment.date)!, lang)})`,
            }]
          : []),
      ],
    };
  }

  // D) This month's collections / charges
  if (/\b(?:this\s+month|monthly|collected|collection|collections)\b|(?:এই\s*মাস|চলতি\s*মাস|আদায়|আদায়)/.test(norm)) {
    const now = new Date();
    const monthTxs = transactions.filter((t) => {
      const d = toDateObj(t.date);
      return d && d.getFullYear() === now.getFullYear() && d.getMonth() === now.getMonth();
    });
    const monthDue = monthTxs.filter((t) => t.type === 'due').reduce((s, t) => s + (Number(t.amount) || 0), 0);
    const monthPaid = monthTxs.filter((t) => t.type === 'payment').reduce((s, t) => s + (Number(t.amount) || 0), 0);
    const askPaid = /\b(?:collect|collected|collection|paid|payment|received|income)\b|(?:আদায়|আদায়|জমা|পেয়েছি|পেয়েছি)/.test(norm);
    return {
      kind: 'customer_question',
      rawTranscript: raw.trim(),
      title: askPaid
        ? (lang === 'bn' ? 'এই মাসের আদায়' : 'Collected This Month')
        : (lang === 'bn' ? 'এই মাসের সারসংক্ষেপ' : 'This Month Summary'),
      heroValue: fmtMoney(askPaid ? monthPaid : monthDue, currencySymbol),
      heroTone: askPaid ? 'positive' : 'negative',
      subtitle: now.toLocaleDateString(lang === 'bn' ? 'bn-BD' : 'en-US', { month: 'long', year: 'numeric' }),
      rows: [
        { label: lang === 'bn' ? 'মোট চার্জ' : 'Charges', value: fmtMoney(monthDue, currencySymbol), tone: 'negative' },
        { label: lang === 'bn' ? 'মোট জমা' : 'Payments', value: fmtMoney(monthPaid, currencySymbol), tone: 'positive' },
        { label: lang === 'bn' ? 'মোট লেনদেন' : 'Entries', value: String(monthTxs.length) },
      ],
    };
  }

  // E) Total receivable / ledger summary
  return {
    kind: 'customer_question',
    rawTranscript: raw.trim(),
    title: lang === 'bn' ? 'মোট প্রাপ্য পাওনা' : 'Total Receivable',
    heroValue: fmtMoney(totalDue, currencySymbol),
    heroTone: totalDue > 0 ? 'negative' : 'positive',
    subtitle:
      lang === 'bn'
        ? `${debtors.length} টি অ্যাকাউন্টে বাকি আছে`
        : `${debtors.length} accounts with open due`,
    rows: [
      { label: lang === 'bn' ? 'মোট অ্যাকাউন্ট' : 'Total accounts', value: String(active.length) },
      ...(debtors[0]
        ? [{
            label: lang === 'bn' ? 'সর্বোচ্চ বাকি' : 'Highest due',
            value: `${debtors[0].name} (${fmtMoney(Number(debtors[0].outstandingDue) || 0, currencySymbol)})`,
            tone: 'negative' as const,
          }]
        : []),
    ],
  };
}

// ---------- Intent 5: Multi-Entry Batch (up to 3 accounts) ----------
function tryParseMultiEntry(
  raw: string,
  customers: Customer[],
  tagConfig?: UserTagConfig,
  transactions: Transaction[] = []
): VoiceIntentResult | null {
  const { date: sharedDate } = extractDate(raw);
  const sharedType = extractActionType(raw);

  // Split by comma, "and", "also", "then", "&", "এবং", "আর", "সাথে"
  const rawSegments = raw
    .split(/\s*(?:,|;|&|\band\b|\balso\b|\bthen\b|\bplus\b|এবং|আর|ও)\s*/i)
    .map((s) => s.trim())
    .filter((s) => s.length >= 3);

  if (rawSegments.length < 2) return null;

  const entries: SmartMultiEntryItem[] = [];
  const seenKey = new Set<string>();

  for (const seg of rawSegments) {
    if (entries.length >= 3) break;
    const { amount } = extractAmount(seg, []);
    if (!amount || amount <= 0) continue;

    const segNorm = normalizeText(seg);
    const hasOwnType = /\b(?:paid|payment|received|got|collect|charge|charged|due|add|spent|bought)\b|(?:বাকি|জমা|পেলাম|দিলাম|খরচ|পরিশোধ)/.test(segNorm);
    const type = hasOwnType ? extractActionType(seg) : sharedType;

    const parsed = parseVoiceTranscript(seg, customers, tagConfig, transactions);
    if (!parsed.customerId) continue;

    const dedupe = `${parsed.customerId}-${amount}-${type}`;
    if (seenKey.has(dedupe)) continue;
    seenKey.add(dedupe);

    const tag = suggestTagFromDescription(parsed.description || raw, type, tagConfig, transactions);
    entries.push({
      id: `multi_${entries.length}_${parsed.customerId}`,
      customerId: parsed.customerId,
      customerName: parsed.customerName,
      accountType: parsed.accountType,
      matchScore: parsed.matchScore,
      type,
      amount,
      description: parsed.description,
      tagId: parsed.tagId || tag?.id || null,
      date: sharedDate,
    });
  }

  // Must actually identify 2+ valid account entries with distinct names/amounts
  if (entries.length < 2) return null;
  const distinctCustomers = new Set(entries.map((e) => e.customerId));
  if (distinctCustomers.size < 2 && entries.length < 2) return null;

  return {
    kind: 'multi_entry',
    rawTranscript: raw.trim(),
    entries: entries.slice(0, 3),
  };
}

// ---------- Main Smart Voice Intent Router ----------
export function analyzeVoiceTranscript(
  rawTranscript: string,
  params: {
    customers: Customer[];
    transactions: Transaction[];
    goals: SavingGoal[];
    tagConfig?: UserTagConfig;
    lang: Language;
    currencySymbol: string;
  }
): VoiceIntentResult {
  const { customers, transactions, goals, tagConfig, lang, currencySymbol } = params;
  const activeCustomers = customers.filter((c) => !c.isDeleted);
  const cleaned = stripConversationalFillers(rawTranscript.trim()) || rawTranscript.trim();

  // 1) Divisional / overflow settlement ("A gave 10000, clear A's due and put rest on B")
  const split = tryParseSplitOverflow(cleaned, activeCustomers);
  if (split) return split;

  // 2) Create new account ("Create client Rahim phone 017...")
  const createAcct = tryParseCreateAccount(cleaned);
  if (createAcct) return createAcct;

  // 3) Reserve / Goal estimation ("How many months to complete my goal?")
  const goalEst = tryParseGoalEstimation(cleaned, goals, lang);
  if (goalEst) return goalEst;

  // 4) Ledger & customer Q&A ("How much does Wahid owe?", "Who owes the most?")
  const question = tryParseQuestion(cleaned, activeCustomers, transactions, lang, currencySymbol);
  if (question) return question;

  // 5) Batch multi-entry (up to 3 accounts at once)
  const multi = tryParseMultiEntry(cleaned, activeCustomers, tagConfig, transactions);
  if (multi) return multi;

  // 6) Default: Single transaction entry -> Confirm Voice Log
  return {
    kind: 'single_entry',
    rawTranscript: rawTranscript.trim(),
    entry: parseVoiceTranscript(cleaned, activeCustomers, tagConfig, transactions),
  };
}
