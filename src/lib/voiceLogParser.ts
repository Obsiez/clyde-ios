import type { Customer, Transaction, UserTagConfig } from '../types';
import { suggestTagFromDescription } from './tagSystem';

type TransactionType = Transaction['type'];

export type VoiceAccountFilter = 'customer' | 'credit_card';

export interface VoiceMatchCandidate {
  customer: Customer;
  score: number;
}

export interface ParsedVoiceLog {
  rawTranscript: string;
  accountType: VoiceAccountFilter;
  type: TransactionType;
  customerId: string | null;
  customerName: string;
  matchScore: number;
  candidates: VoiceMatchCandidate[];
  amount: number | null;
  date: Date;
  description: string;
  tagId: string | null;
}

// Convert Bengali digits (০-৯) to ASCII (0-9)
export function toAsciiDigits(input: string): string {
  return input.replace(/[০-৯]/g, (d) => String(d.charCodeAt(0) - 0x09e6));
}

// Normalize for matching (handles case, punctuation, Bengali/English characters)
export function normalizeText(input: string): string {
  return toAsciiDigits(input)
    .toLowerCase()
    .replace(/[\u200B-\u200D\uFEFF]/g, '')
    .replace(/[.,!?;:"'()[\]{}।৳$€£₹/\\\-–—]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

// Lightweight phonetic key for English/Banglish names (e.g. Wahid ~ Waheed ~ Wajid)
export function phoneticKey(word: string): string {
  return word
    .toLowerCase()
    .replace(/ph/g, 'f')
    .replace(/bh/g, 'b')
    .replace(/dh/g, 'd')
    .replace(/gh/g, 'g')
    .replace(/kh/g, 'k')
    .replace(/th/g, 't')
    .replace(/sh/g, 's')
    .replace(/ch/g, 'c')
    .replace(/ee/g, 'i')
    .replace(/ea/g, 'i')
    .replace(/oo/g, 'u')
    .replace(/aa/g, 'a')
    .replace(/w/g, 'v')
    .replace(/z/g, 'j')
    .replace(/q/g, 'k')
    .replace(/(.)\1+/g, '$1');
}

function levenshtein(a: string, b: string): number {
  if (a === b) return 0;
  if (!a.length) return b.length;
  if (!b.length) return a.length;
  const dp: number[] = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    let prev = i - 1;
    dp[0] = i;
    for (let j = 1; j <= b.length; j++) {
      const temp = dp[j];
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      dp[j] = Math.min(dp[j] + 1, dp[j - 1] + 1, prev + cost);
      prev = temp;
    }
  }
  return dp[b.length];
}

export function similarity(a: string, b: string): number {
  if (!a || !b) return 0;
  if (a === b) return 1;
  const maxLen = Math.max(a.length, b.length);
  const direct = 1 - levenshtein(a, b) / maxLen;
  const pa = phoneticKey(a);
  const pb = phoneticKey(b);
  const pMax = Math.max(pa.length, pb.length);
  const phon = pMax > 0 ? 1 - levenshtein(pa, pb) / pMax : 0;
  return Math.max(direct, phon * 0.96);
}

// ---------- Spoken Number Parser (English & Bangla) ----------
export const EN_SMALL_NUMS: Record<string, number> = {
  zero: 0, oh: 0, one: 1, a: 1, an: 1, two: 2, three: 3, four: 4, five: 5,
  six: 6, seven: 7, eight: 8, nine: 9, ten: 10, eleven: 11, twelve: 12,
  thirteen: 13, fourteen: 14, fifteen: 15, sixteen: 16, seventeen: 17,
  eighteen: 18, nineteen: 19,
  twenty: 20, thirty: 30, forty: 40, fourty: 40, fifty: 50,
  sixty: 60, seventy: 70, eighty: 80, ninety: 90,
};

export const EN_SCALES: Record<string, number> = {
  hundred: 100,
  thousand: 1000,
  hajar: 1000,
  hazar: 1000,
  lakh: 100000,
  lac: 100000,
  million: 1000000,
};

export const BN_NUM_WORDS: Record<string, number> = {
  'শূন্য': 0, 'এক': 1, 'দুই': 2, 'তিন': 3, 'চার': 4, 'পাঁচ': 5, 'পাচ': 5,
  'ছয়': 6, 'ছয়': 6, 'সাত': 7, 'আট': 8, 'নয়': 9, 'নয়': 9, 'দশ': 10,
  'এগারো': 11, 'বারো': 12, 'তেরো': 13, 'চৌদ্দ': 14, 'পনেরো': 15,
  'ষোলো': 16, 'সতেরো': 17, 'আঠারো': 18, 'উনিশ': 19, 'বিশ': 20,
  'পঁচিশ': 25, 'তিরিশ': 30, 'চল্লিশ': 40, 'পঞ্চাশ': 50, 'ষাট': 60,
  'সত্তর': 70, 'আশি': 80, 'নব্বই': 90,
  'একশ': 100, 'একশো': 100, 'দুইশ': 200, 'দুইশো': 200, 'দুশো': 200,
  'তিনশ': 300, 'তিনশো': 300, 'চারশ': 400, 'চারশো': 400,
  'পাঁচশ': 500, 'পাঁচশো': 500, 'পাচশ': 500, 'পাচশো': 500,
  'ছয়শ': 600, 'ছয়শ': 600, 'ছয়শো': 600, 'ছয়শো': 600,
  'সাতশ': 700, 'সাতশো': 700, 'আটশ': 800, 'আটশো': 800,
  'নয়শ': 900, 'নয়শ': 900, 'নয়শো': 900, 'নয়শো': 900,
  'দেড়শো': 150, 'দেড়শো': 150, 'আড়াইশো': 250, 'আড়াইশো': 250,
  'দেড়': 1.5, 'দেড়': 1.5, 'আড়াই': 2.5, 'আড়াই': 2.5,
};

export const BN_SCALES: Record<string, number> = {
  'শো': 100, 'শত': 100, 'শ': 100,
  'হাজার': 1000,
  'লাখ': 100000, 'লক্ষ': 100000,
};

const MONTH_MAP: Record<string, number> = {
  jan: 0, january: 0, 'জানুয়ারি': 0, 'জানুয়ারি': 0,
  feb: 1, february: 1, 'ফেব্রুয়ারি': 1, 'ফেব্রুয়ারি': 1,
  mar: 2, march: 2, 'মার্চ': 2,
  apr: 3, april: 3, 'এপ্রিল': 3,
  may: 4, 'মে': 4,
  jun: 5, june: 5, 'জুন': 5,
  jul: 6, july: 6, 'জুলাই': 6,
  aug: 7, august: 7, 'আগস্ট': 7,
  sep: 8, sept: 8, september: 8, 'সেপ্টেম্বর': 8,
  oct: 9, october: 9, 'অক্টোবর': 9,
  nov: 10, november: 10, 'নভেম্বর': 10,
  dec: 11, december: 11, 'ডিসেম্বর': 11,
};

const WEEKDAY_MAP: Record<string, number> = {
  sunday: 0, sun: 0, 'রবিবার': 0,
  monday: 1, mon: 1, 'সোমবার': 1,
  tuesday: 2, tue: 2, tues: 2, 'মঙ্গলবার': 2,
  wednesday: 3, wed: 3, 'বুধবার': 3,
  thursday: 4, thu: 4, thurs: 4, 'বৃহস্পতিবার': 4,
  friday: 5, fri: 5, 'শুক্রবার': 5,
  saturday: 6, sat: 6, 'শনিবার': 6,
};

export function parseSpokenWordsToNumber(words: string[]): number | null {
  let total = 0;
  let current = 0;
  let found = false;

  for (let i = 0; i < words.length; i++) {
    const w = words[i];
    if (w === 'and' && found) continue;
    if (w in EN_SMALL_NUMS) {
      // Handle "a/an" only right before hundred/thousand/lakh/million
      if ((w === 'a' || w === 'an') && !(words[i + 1] in EN_SCALES)) continue;
      current += EN_SMALL_NUMS[w];
      found = true;
    } else if (w in BN_NUM_WORDS) {
      current += BN_NUM_WORDS[w];
      found = true;
    } else if (w in EN_SCALES) {
      const scale = EN_SCALES[w];
      if (current === 0) current = 1;
      if (scale === 100) {
        current *= 100;
      } else {
        total += current * scale;
        current = 0;
      }
      found = true;
    } else if (w in BN_SCALES) {
      const scale = BN_SCALES[w];
      if (current === 0) current = 1;
      if (scale === 100) {
        current *= 100;
      } else {
        total += current * scale;
        current = 0;
      }
      found = true;
    } else if (/^\d+(\.\d+)?$/.test(w)) {
      current += parseFloat(w);
      found = true;
    } else if (found) {
      break;
    }
  }

  if (!found) return null;
  const val = total + current;
  return val > 0 ? Math.round(val * 100) / 100 : null;
}

// ---------- Conversational Filler Stripper (EN / BN / Banglish) ----------
const CONVERSATIONAL_PHRASE_PATTERNS: RegExp[] = [
  /\b(?:hey|hi|hello|yo|ok|okay|alright|so|well|like|uh+|um+|ah+|er+|hmm+)\s+(?:clyde|assistant|app|bro|bhai|vai|man)?\b/gi,
  /\b(?:can you|could you|would you|please|kindly|just|i want to|i need to|i would like to|let me|help me|go ahead and|make sure to|don't forget to|remember to|you know|i mean|actually|basically|literally|obviously)\b/gi,
  /(?:দয়া\s*করে|অনুগ্রহ\s*করে|একটু|আরে|আচ্ছা|মানে|হুম+|উম+|আহ+|প্লিজ|ওকে|ভাই|দোস্ত|শোনো|শুনুন|বলো|বলুন|দেখো|দেখুন)/gi,
];

export function stripConversationalFillers(rawText: string): string {
  let out = rawText.trim();
  for (const rx of CONVERSATIONAL_PHRASE_PATTERNS) {
    out = out.replace(rx, ' ');
  }
  return out.replace(/\s+/g, ' ').trim();
}

// ---------- Filler Token Dictionary ----------
export const FILLER_TOKENS = new Set([
  // Ledger action words
  'add', 'added', 'adding', 'subtract', 'minus', 'deduct', 'due', 'dues', 'charge', 'charged',
  'payment', 'paid', 'pay', 'paying', 'received', 'receive', 'got', 'collect', 'collected',
  'spent', 'spend', 'bought', 'buy', 'purchase', 'purchased', 'gave', 'give', 'given',
  'sent', 'send', 'transferred', 'transfer', 'deposited', 'deposit', 'repaid', 'repay',
  'refund', 'refunded', 'settled', 'settle', 'clear', 'cleared', 'return', 'returned',
  'credit', 'debit', 'bill', 'billed', 'invoice', 'owed', 'owe', 'owes', 'loan', 'lent', 'lend',
  'entry', 'entries', 'log', 'logged', 'record', 'recorded', 'save', 'saved', 'put', 'putt',
  'split', 'overflow', 'rest', 'remaining', 'leftover', 'left', 'balance', 'amount', 'total',
  'create', 'new', 'open', 'make', 'register', 'named', 'called', 'phone', 'number',
  // Pronouns, prepositions & conversational filler
  'to', 'from', 'for', 'on', 'in', 'at', 'of', 'the', 'a', 'an', 'my', 'me', 'i', 'im', 'his', 'her',
  'their', 'our', 'your', 'you', 'he', 'she', 'it', 'its', 'this', 'that', 'these', 'those',
  'is', 'are', 'was', 'were', 'be', 'been', 'being', 'has', 'have', 'had', 'do', 'does', 'did',
  'will', 'would', 'shall', 'should', 'can', 'could', 'may', 'might', 'with', 'without', 'and',
  'or', 'but', 'then', 'also', 'too', 'plus', 'as', 'by', 'into', 'onto', 'out', 'off', 'up', 'down',
  'just', 'only', 'very', 'really', 'like', 'well', 'okay', 'ok', 'alright', 'hey', 'hi', 'hello',
  'um', 'umm', 'uh', 'uhh', 'ah', 'ahh', 'er', 'hmm', 'hm', 'oh', 'yo', 'yeah', 'yes', 'yep', 'nah',
  'nope', 'please', 'kindly', 'thanks', 'thank', 'bro', 'bhai', 'vai', 'sir', 'boss', 'man', 'dude',
  'actually', 'basically', 'literally', 'maybe', 'probably', 'something', 'anything', 'nothing',
  'stuff', 'thing', 'things', 'note', 'memo', 'reason', 'desc', 'description', 'regarding', 'about',
  'clyde', 'ledger', 'app', 'account', 'accounts', 'card', 'cards', 'customer', 'customers', 'client',
  'clients', 'user', 'profile', 'expense', 'expenses', 'money', 'cash', 'taka', 'tk', 'bdt', 'usd',
  'dollar', 'dollars', 'paisa', 'poisha', 'ta', 'ti', 'khana', 'korchi', 'korsi', 'dichilam', 'disi',
  'diyechi', 'pabo', 'pabe', 'dibe', 'dibo', 'nisilam', 'nisi', 'hobe', 'holo', 'kore', 'koro', 'korte',
  'ekta', 'ektu', 'amar', 'tar', 'tader', 'amake', 'take', 'taderke', 'theke', 'jonno', 'ar', 'ebong',
  // Date words
  'today', 'yesterday', 'tomorrow', 'last', 'next', 'week', 'month', 'year', 'day', 'days', 'ago',
  'now', 'night', 'morning', 'evening', 'afternoon', 'tonight',
  // Number helper words
  'hundred', 'thousand', 'hajar', 'hazar', 'lakh', 'lac', 'million', 'zero', 'one', 'two', 'three',
  'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'twenty', 'thirty', 'forty', 'fifty',
  'sixty', 'seventy', 'eighty', 'ninety',
  // Bengali filler & grammar tokens
  'জন্য', 'কে', 'এর', 'কাছ', 'কাছে', 'থেকে', 'টাকা', 'বাকি', 'জমা', 'পেলাম', 'পেয়েছি', 'পেয়েছি',
  'দিলাম', 'দিয়েছি', 'দিয়েছি', 'দিয়েছে', 'দিয়েছে', 'দিল', 'খরচ', 'পরিশোধ', 'যোগ', 'বাদ', 'বিয়োগ',
  'আজ', 'আজকে', 'গতকাল', 'গতকালকে', 'পরশু', 'দিন', 'আগে', 'সপ্তাহ', 'মাস', 'বছর', 'কার্ড',
  'অ্যাকাউন্ট', 'নতুন', 'ক্লায়েন্ট', 'ক্লায়েন্ট', 'কাস্টমার', 'আদায়', 'আদায়', 'শোধ', 'ফেরত',
  'পাওনা', 'ধার', 'বিল', 'নিল', 'নিয়েছে', 'নিয়েছে', 'একটু', 'আচ্ছা', 'মানে', 'ওকে', 'প্লিজ', 'ভাই',
  'আমি', 'আমার', 'আমাকে', 'তার', 'তাকে', 'আর', 'এবং', 'করে', 'করো', 'করুন', 'হবে', 'হলো', 'হয়েছে',
  'এটা', 'ওটা', 'যে', 'বা', 'না', 'হ্যাঁ', 'ও', 'এখন', 'সব', 'মোট', 'বাকিটা', 'ক্লিয়ার', 'ক্লিয়ার',
  'হাজার', 'লাখ', 'লক্ষ', 'শো', 'শত', 'টা', 'টি', 'নোট', 'বাবদ', 'কারণ', 'উম', 'আহ', 'হুম',
]);

// ---------- Date Extraction ----------
export function extractDate(rawText: string): { date: Date; matchedPhrases: string[] } {
  const now = new Date();
  const base = new Date(now.getFullYear(), now.getMonth(), now.getDate(), now.getHours(), now.getMinutes());
  const ascii = toAsciiDigits(rawText).toLowerCase();
  const matchedPhrases: string[] = [];

  const parseCount = (token: string): number | null => {
    const t = token.trim();
    if (/^\d+$/.test(t)) return parseInt(t, 10);
    if (t in EN_SMALL_NUMS && EN_SMALL_NUMS[t] > 0) return EN_SMALL_NUMS[t];
    if (t in BN_NUM_WORDS && BN_NUM_WORDS[t] > 0) return Math.round(BN_NUM_WORDS[t]);
    return null;
  };

  const dbyMatch = ascii.match(/\b(day before yesterday)\b|(গত\s*পরশু|পরশু)/);
  if (dbyMatch) {
    base.setDate(base.getDate() - 2);
    matchedPhrases.push(dbyMatch[0]);
    return { date: base, matchedPhrases };
  }

  const yestMatch = ascii.match(/\b(yesterday|last night)\b|(গতকাল|গতকালকে)/);
  if (yestMatch) {
    base.setDate(base.getDate() - 1);
    matchedPhrases.push(yestMatch[0]);
    return { date: base, matchedPhrases };
  }

  const todayMatch = ascii.match(/\b(today|this morning|this evening|tonight)\b|(আজকে|আজ)/);
  if (todayMatch) {
    matchedPhrases.push(todayMatch[0]);
    return { date: base, matchedPhrases };
  }

  const relEn = ascii.match(/\b(\d+|a|an|one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|fourteen|fifteen|twenty|thirty)\s+(day|days|week|weeks|month|months)\s+ago\b/);
  if (relEn) {
    const n = parseCount(relEn[1]) ?? 1;
    const unit = relEn[2];
    if (unit.startsWith('day')) base.setDate(base.getDate() - n);
    else if (unit.startsWith('week')) base.setDate(base.getDate() - n * 7);
    else if (unit.startsWith('month')) base.setMonth(base.getMonth() - n);
    matchedPhrases.push(relEn[0]);
    return { date: base, matchedPhrases };
  }

  if (/\blast\s+week\b/.test(ascii)) {
    base.setDate(base.getDate() - 7);
    matchedPhrases.push('last week');
    return { date: base, matchedPhrases };
  }
  if (/\blast\s+month\b/.test(ascii)) {
    base.setMonth(base.getMonth() - 1);
    matchedPhrases.push('last month');
    return { date: base, matchedPhrases };
  }

  const relBn = ascii.match(/(\d+|এক|দুই|তিন|চার|পাঁচ|পাচ|ছয়|ছয়|সাত|আট|নয়|নয়|দশ)\s*(দিন|সপ্তাহ|মাস)\s*আগে/);
  if (relBn) {
    const n = parseCount(relBn[1]) ?? 1;
    const unit = relBn[2];
    if (unit === 'দিন') base.setDate(base.getDate() - n);
    else if (unit === 'সপ্তাহ') base.setDate(base.getDate() - n * 7);
    else if (unit === 'মাস') base.setMonth(base.getMonth() - n);
    matchedPhrases.push(relBn[0]);
    return { date: base, matchedPhrases };
  }

  const lastDayEn = ascii.match(/\b(?:last|on|previous)\s+(sunday|sun|monday|mon|tuesday|tue|tues|wednesday|wed|thursday|thu|thurs|friday|fri|saturday|sat)\b/);
  if (lastDayEn) {
    const target = WEEKDAY_MAP[lastDayEn[1]];
    let diff = base.getDay() - target;
    if (diff <= 0) diff += 7;
    base.setDate(base.getDate() - diff);
    matchedPhrases.push(lastDayEn[0]);
    return { date: base, matchedPhrases };
  }
  const lastDayBn = ascii.match(/(?:গত\s*)?(রবিবার|সোমবার|মঙ্গলবার|বুধবার|বৃহস্পতিবার|শুক্রবার|শনিবার)/);
  if (lastDayBn) {
    const target = WEEKDAY_MAP[lastDayBn[1]];
    let diff = base.getDay() - target;
    if (diff <= 0) diff += 7;
    base.setDate(base.getDate() - diff);
    matchedPhrases.push(lastDayBn[0]);
    return { date: base, matchedPhrases };
  }

  const slashMatch = ascii.match(/\b(\d{1,2})[\/\-](\d{1,2})(?:[\/\-](\d{2,4}))?\b/);
  if (slashMatch) {
    const d = parseInt(slashMatch[1], 10);
    const m = parseInt(slashMatch[2], 10) - 1;
    let y = slashMatch[3] ? parseInt(slashMatch[3], 10) : now.getFullYear();
    if (y < 100) y += 2000;
    if (m >= 0 && m <= 11 && d >= 1 && d <= 31) {
      const candidate = new Date(y, m, d, now.getHours(), now.getMinutes());
      if (candidate.getTime() > now.getTime() && !slashMatch[3]) {
        candidate.setFullYear(candidate.getFullYear() - 1);
      }
      matchedPhrases.push(slashMatch[0]);
      return { date: candidate, matchedPhrases };
    }
  }

  const monthNamesPattern = Object.keys(MONTH_MAP).join('|');
  const mDay = ascii.match(new RegExp(`(?:on\\s+)?(${monthNamesPattern})\\s+(\\d{1,2})(?:st|nd|rd|th)?(?:[,\\s]+(\\d{4}))?`));
  if (mDay) {
    const m = MONTH_MAP[mDay[1]];
    const d = parseInt(mDay[2], 10);
    const y = mDay[3] ? parseInt(mDay[3], 10) : now.getFullYear();
    if (d >= 1 && d <= 31) {
      const candidate = new Date(y, m, d, now.getHours(), now.getMinutes());
      if (candidate.getTime() > now.getTime() && !mDay[3]) {
        candidate.setFullYear(candidate.getFullYear() - 1);
      }
      matchedPhrases.push(mDay[0]);
      return { date: candidate, matchedPhrases };
    }
  }
  const dMonth = ascii.match(new RegExp(`(\\d{1,2})(?:st|nd|rd|th)?\\s+(?:of\\s+)?(${monthNamesPattern})(?:[,\\s]+(\\d{4}))?`));
  if (dMonth) {
    const d = parseInt(dMonth[1], 10);
    const m = MONTH_MAP[dMonth[2]];
    const y = dMonth[3] ? parseInt(dMonth[3], 10) : now.getFullYear();
    if (d >= 1 && d <= 31) {
      const candidate = new Date(y, m, d, now.getHours(), now.getMinutes());
      if (candidate.getTime() > now.getTime() && !dMonth[3]) {
        candidate.setFullYear(candidate.getFullYear() - 1);
      }
      matchedPhrases.push(dMonth[0]);
      return { date: candidate, matchedPhrases };
    }
  }

  return { date: base, matchedPhrases };
}

// ---------- Amount Extraction ----------
export function extractAmount(rawText: string, datePhrases: string[] = []): { amount: number | null; matchedSpan: string } {
  let cleaned = toAsciiDigits(rawText).toLowerCase();
  for (const p of datePhrases) {
    cleaned = cleaned.replace(p.toLowerCase(), ' ');
  }
  cleaned = cleaned
    .replace(/(\d),(\d)/g, '$1$2')
    .replace(/(\d),(\d)/g, '$1$2')
    .replace(/[৳$€£₹]/g, ' ');

  const suffixRegex = /\b(\d+(?:\.\d+)?)\s*(k|thousand|hajar|hazar|lakh|lac|হাজার|লাখ|লক্ষ|শো|শত|hundred)\b/;
  const suffixMatch = cleaned.match(suffixRegex);
  if (suffixMatch) {
    const num = parseFloat(suffixMatch[1]);
    const unit = suffixMatch[2];
    const mult =
      unit === 'k' || unit === 'thousand' || unit === 'hajar' || unit === 'hazar' || unit === 'হাজার'
        ? 1000
        : unit === 'lakh' || unit === 'lac' || unit === 'লাখ' || unit === 'লক্ষ'
          ? 100000
          : 100;
    const val = Math.round(num * mult * 100) / 100;
    if (val > 0) return { amount: val, matchedSpan: suffixMatch[0] };
  }

  const adjCurrency = cleaned.match(/\b(\d+(?:\.\d{1,2})?)\s*(?:taka|tk|bdt|usd|dollars?|টাকা)\b/);
  if (adjCurrency) {
    const val = parseFloat(adjCurrency[1]);
    if (val > 0) return { amount: val, matchedSpan: adjCurrency[0] };
  }

  const numCurrency = cleaned.match(/\b(\d+(?:\.\d{1,2})?)\b/);
  if (numCurrency) {
    const val = parseFloat(numCurrency[1]);
    if (val > 0) return { amount: val, matchedSpan: numCurrency[0] };
  }

  const tokens = normalizeText(cleaned).split(' ').filter(Boolean);
  for (let i = 0; i < tokens.length; i++) {
    const tok = tokens[i];
    if (
      tok in EN_SMALL_NUMS ||
      tok in EN_SCALES ||
      tok in BN_NUM_WORDS ||
      tok in BN_SCALES
    ) {
      if ((tok === 'a' || tok === 'an') && !(tokens[i + 1] in EN_SCALES)) continue;
      const slice = tokens.slice(i, i + 6);
      const parsed = parseSpokenWordsToNumber(slice);
      if (parsed && parsed > 0) {
        return { amount: parsed, matchedSpan: slice.join(' ') };
      }
    }
  }

  return { amount: null, matchedSpan: '' };
}

// ---------- Action / Transaction Type Extraction ----------
export function extractActionType(rawText: string): TransactionType {
  const norm = normalizeText(rawText);

  if (/(gave\s+me|paid\s+me|sent\s+me|transferred\s+me|returned\s+me|got\s+from|received\s+from|collected\s+from|কাছ\s*থেকে\s*(?:পেলাম|পেয়েছি|পেয়েছি|আদায়|আদায়)|আমাকে\s*(?:দিয়েছে|দিয়েছে|দিল|পাঠিয়েছে|পাঠিয়েছে))/.test(norm)) {
    return 'payment';
  }
  if (/(gave\s+to|give\s+to|paid\s+for|add\s+to|charge\s+to|spent\s+on|bought|কে\s*(?:দিলাম|দিয়েছি|দিয়েছি)|জন্য\s*খরচ)/.test(norm)) {
    return 'due';
  }

  const paymentKeywords = [
    'subtract', 'minus', 'deduct', 'paid', 'payment', 'pay', 'received', 'receive',
    'got', 'collect', 'collected', 'deposit', 'deposited', 'repaid', 'repay',
    'refund', 'settled', 'settle', 'clear', 'cleared', 'return', 'returned', 'credit',
    'জমা', 'পেলাম', 'পেয়েছি', 'পেয়েছি', 'পরিশোধ', 'বাদ', 'বিয়োগ', 'বিয়োগ', 'দিয়েছে', 'দিয়েছে',
    'পাঠিয়েছে', 'পাঠিয়েছে', 'ফেরত', 'আদায়', 'আদায়', 'শোধ',
  ];
  const dueKeywords = [
    'add', 'due', 'charge', 'charged', 'spent', 'spend', 'bought', 'buy', 'purchase',
    'gave', 'give', 'bill', 'billed', 'invoice', 'owed', 'owe', 'debit', 'expense',
    'lent', 'lend', 'loan',
    'বাকি', 'খরচ', 'দিলাম', 'দিয়েছি', 'দিয়েছি', 'কিনলাম', 'কিনেছি', 'বিল', 'যোগ', 'ধার', 'পাওনা', 'নিল', 'নিয়েছে', 'নিয়েছে',
  ];

  const tokens = norm.split(' ');
  let payScore = 0;
  let dueScore = 0;
  for (const tok of tokens) {
    if (paymentKeywords.includes(tok)) payScore += 1;
    if (dueKeywords.includes(tok)) dueScore += 1;
  }

  if (payScore > dueScore) return 'payment';
  return 'due';
}

// ---------- Fuzzy Customer Matching ----------
export function matchCustomer(rawText: string, customers: Customer[]): {
  best: Customer | null;
  score: number;
  candidates: VoiceMatchCandidate[];
} {
  if (!customers.length) return { best: null, score: 0, candidates: [] };

  const normFull = normalizeText(rawText);
  const rawTokens = normFull.split(' ').filter((t) => t.length >= 2 && !/^\d+$/.test(t));
  const candidateTokens = rawTokens.filter((t) => !FILLER_TOKENS.has(t));
  const tokensToSearch = candidateTokens.length > 0 ? candidateTokens : rawTokens;

  const scored: VoiceMatchCandidate[] = [];

  for (const customer of customers) {
    const custNorm = normalizeText(customer.name || '');
    if (!custNorm) continue;

    if (custNorm.length >= 2 && normFull.includes(custNorm)) {
      scored.push({ customer, score: 1.0 });
      continue;
    }

    const custWords = custNorm.split(' ').filter((w) => w.length >= 2);
    let bestScore = 0;

    if (custWords.length > 1) {
      const winSize = custWords.length;
      for (let i = 0; i <= tokensToSearch.length - 1; i++) {
        const phrase = tokensToSearch.slice(i, i + winSize).join(' ');
        const s = similarity(phrase, custNorm);
        if (s > bestScore) bestScore = s;
      }
    }

    for (const cw of custWords) {
      for (const tw of tokensToSearch) {
        const s = similarity(tw, cw);
        const prefixBonus = cw.startsWith(tw) && tw.length >= 3 ? 0.90 : 0;
        const wordScore = Math.max(s, prefixBonus);
        const adjusted = custWords.length === 1 ? wordScore : wordScore * 0.96;
        if (adjusted > bestScore) bestScore = adjusted;
      }
    }

    if (bestScore >= 0.56) {
      scored.push({ customer, score: Math.min(1, bestScore) });
    }
  }

  scored.sort((a, b) => b.score - a.score);
  const top = scored.slice(0, 4);
  if (top.length > 0 && top[0].score >= 0.62) {
    return { best: top[0].customer, score: top[0].score, candidates: top };
  }
  return { best: null, score: top[0]?.score ?? 0, candidates: top };
}

// ---------- Gibberish-Proof Description Filtering ----------
const KNOWN_NOTE_WORDS = new Set([
  'coffee', 'tea', 'cha', 'chai', 'lunch', 'dinner', 'breakfast', 'snack', 'snacks', 'food', 'meal',
  'grocery', 'groceries', 'bazar', 'bazaar', 'market', 'rice', 'oil', 'milk', 'sugar', 'meat', 'fish',
  'vegetable', 'vegetables', 'fruit', 'fruits', 'bread', 'egg', 'eggs', 'water', 'juice', 'drink',
  'rent', 'house', 'flat', 'room', 'electricity', 'gas', 'wifi', 'internet', 'broadband', 'mobile',
  'recharge', 'balance', 'phone', 'data', 'medicine', 'medical', 'doctor', 'hospital', 'pharmacy',
  'test', 'clinic', 'fuel', 'gas', 'petrol', 'octane', 'diesel', 'uber', 'pathao', 'cng', 'rickshaw',
  'bus', 'train', 'flight', 'ticket', 'fare', 'travel', 'trip', 'hotel', 'delivery', 'courier', 'charge',
  'shopping', 'shirt', 'pant', 'pants', 'dress', 'shoe', 'shoes', 'bag', 'watch', 'gift', 'laptop',
  'repair', 'service', 'maintenance', 'salary', 'wage', 'bonus', 'advance', 'commission', 'profit',
  'product', 'goods', 'stock', 'item', 'items', 'order', 'package', 'parcel', 'books', 'book', 'pen',
  'print', 'paper', 'tuition', 'fee', 'fees', 'school', 'college', 'course', 'gym', 'salon', 'haircut',
  'laundry', 'subscription', 'netflix', 'spotify', 'youtube', 'icloud', 'storage', 'software', 'app',
  'bank', 'bkash', 'nagad', 'rocket', 'upay', 'interest', 'tax', 'vat', 'fine', 'penalty', 'emi',
  'installment', 'savings', 'deposit', 'utility', 'utilities', 'water', 'shop', 'store', 'office',
  'কফি', 'চা', 'লাঞ্চ', 'ডিনার', 'নাস্তা', 'খাবার', 'বাজার', 'চাল', 'ডাল', 'তেল', 'দুধ', 'চিনি',
  'মাছ', 'মাংস', 'সবজি', 'ফল', 'পানি', 'ভাড়া', 'ভাড়া', 'বাসা', 'বিদ্যুৎ', 'গ্যাস', 'ইন্টারনেট',
  'ওয়াইফাই', 'ওয়াইফাই', 'রিচার্জ', 'মোবাইল', 'ওষুধ', 'ডাক্তার', 'হাসপাতাল', 'ফার্মেসি', 'তেল',
  'পেট্রোল', 'ভাড়া', 'রিকশা', 'সিএনজি', 'বাস', 'টিকিট', 'যাতায়াত', 'যাতায়াত', 'ডেলিভারি', 'কুরিয়ার',
  'কুরিয়ার', 'শপিং', 'কাপড়', 'কাপড়', 'জুতা', 'উপহার', 'মেরামত', 'বেতন', 'বোনাস', 'অ্যাডভান্স',
  'পণ্য', 'মাল', 'অর্ডার', 'বই', 'টিউশন', 'ফি', 'জিম', 'সেলুন', 'লন্ড্রি', 'সাবস্ক্রিপশন', 'বিকাশ',
  'নগদ', 'রকেট', 'ব্যাংক', 'ট্যাক্স', 'কিস্তি', 'অফিস', 'দোকান',
]);

// Returns true if a single token looks like real human speech rather than STT gibberish
function isPlausibleWord(token: string): boolean {
  const t = token.trim().toLowerCase();
  if (!t || t.length < 2 || t.length > 24) return false;
  if (/^\d+$/.test(t)) return false;
  if (FILLER_TOKENS.has(t)) return false;
  if (KNOWN_NOTE_WORDS.has(t)) return true;

  // Reject excessive repeated letters like "aaa", "hmmm", "xxxx", "zzzz"
  if (/(.)\1{2,}/.test(t)) return false;

  // Bengali script tokens with >= 2 chars that aren't filler pass (unless repeating one char)
  if (/^[\u0980-\u09FF]+$/.test(t)) {
    const uniqueChars = new Set(t.replace(/[\u09BE-\u09CD\u0981-\u0983]/g, '').split('')).size;
    return uniqueChars >= 2 && t.length <= 18;
  }

  // Pure ASCII Latin words: require at least one vowel and sensible vowel/consonant shape
  if (/^[a-z]+$/.test(t)) {
    if (t.length < 3) return false; // skip stray 2-letter fragments like "uh", "er", "xk"
    const vowels = (t.match(/[aeiouy]/g) || []).length;
    if (vowels === 0) return false; // consonant-only noise like "brrr", "tsk", "qwrt"
    const consonantCluster = /[bcdfghjklmnpqrstvwxz]{5,}/.test(t);
    if (consonantCluster) return false;
    const unique = new Set(t.split('')).size;
    if (unique <= 1) return false;
    return true;
  }

  return false;
}

export function cleanDescriptionText(raw: string): string {
  const tokens = normalizeText(raw)
    .split(' ')
    .filter((w) => isPlausibleWord(w));
  if (tokens.length === 0) return '';
  // Reject suspicious long chains of unknown words (likely off-topic chatter or bad STT)
  const knownHits = tokens.filter((w) => KNOWN_NOTE_WORDS.has(w)).length;
  if (tokens.length >= 4 && knownHits === 0) {
    return '';
  }
  const text = tokens.slice(0, 4).join(' ');
  if (/^[a-z]/.test(text)) {
    return text.charAt(0).toUpperCase() + text.slice(1);
  }
  return text;
}

export function getDefaultEntryDescription(type: TransactionType, lang: 'en' | 'bn'): string {
  if (lang === 'bn') return type === 'payment' ? 'জমা' : 'বাকি';
  return type === 'payment' ? 'Payment' : 'Charge';
}

// ---------- Description Extraction ----------
function extractDescription(
  rawText: string,
  matchedCustomerName: string,
  amountSpan: string,
  datePhrases: string[]
): string {
  // 1) Explicit "for <reason>" / "note <reason>" / "memo <reason>" (highest trust)
  const forMatch = rawText.match(/\b(?:for|note|memo|reason|desc|description|regarding|about)\s+(.+)$/i);
  if (forMatch) {
    let tail = forMatch[1].trim();
    for (const p of datePhrases) {
      tail = tail.replace(new RegExp(p.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'ig'), ' ');
    }
    if (matchedCustomerName) {
      for (const part of normalizeText(matchedCustomerName).split(' ')) {
        if (part.length >= 2) {
          tail = tail.replace(new RegExp(`\\b${part}\\b`, 'ig'), ' ');
        }
      }
    }
    if (amountSpan) {
      tail = tail.replace(new RegExp(amountSpan.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'ig'), ' ');
    }
    // Strip trailing date / filler clutter
    const cleaned = cleanDescriptionText(tail);
    if (cleaned) return cleaned;
  }

  // 2) Explicit Bengali "<reason> জন্য / বাবদ"
  const bnForMatch = rawText.match(/(.+?)\s*(?:এর\s*জন্য|জন্য|বাবদ)/);
  if (bnForMatch) {
    let head = bnForMatch[1];
    if (matchedCustomerName) {
      head = head.replace(new RegExp(matchedCustomerName.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'ig'), ' ');
    }
    if (amountSpan) {
      head = head.replace(new RegExp(amountSpan.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'ig'), ' ');
    }
    head = head.replace(/[০-৯0-9,./৳]+/g, ' ');
    const cleaned = cleanDescriptionText(head);
    if (cleaned) return cleaned;
  }

  // 3) Strict fallback: ONLY keep recognized ledger/note words (never dump random/gibberish speech)
  let leftoverRaw = toAsciiDigits(rawText);
  for (const p of datePhrases) {
    leftoverRaw = leftoverRaw.replace(new RegExp(p.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'ig'), ' ');
  }
  if (amountSpan) {
    leftoverRaw = leftoverRaw.replace(new RegExp(amountSpan.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'ig'), ' ');
  }
  if (matchedCustomerName) {
    for (const part of normalizeText(matchedCustomerName).split(' ')) {
      if (part.length >= 2) {
        leftoverRaw = leftoverRaw.replace(new RegExp(`\\b${part}\\b`, 'ig'), ' ');
      }
    }
  }

  const recognizedOnly = normalizeText(leftoverRaw)
    .split(' ')
    .filter((w) => KNOWN_NOTE_WORDS.has(w));

  if (recognizedOnly.length > 0) {
    const phrase = recognizedOnly.slice(0, 3).join(' ');
    return /^[a-z]/.test(phrase) ? phrase.charAt(0).toUpperCase() + phrase.slice(1) : phrase;
  }

  return '';
}

// ---------- Main Public Entry Point ----------
export function parseVoiceTranscript(
  rawTranscript: string,
  customers: Customer[],
  tagConfig?: UserTagConfig,
  transactions: Transaction[] = []
): ParsedVoiceLog {
  const cleanedTranscript = stripConversationalFillers(rawTranscript.trim()) || rawTranscript.trim();
  const { date, matchedPhrases } = extractDate(cleanedTranscript);
  const { amount, matchedSpan } = extractAmount(cleanedTranscript, matchedPhrases);
  const type = extractActionType(cleanedTranscript);
  const mentionsCard = /\b(?:credit\s*)?card\b|ক্রেডিট\s*কার্ড|কার্ড/i.test(cleanedTranscript);
  const matchingPool = mentionsCard
    ? customers.filter((c) => c.accountType === 'credit_card')
    : customers;
  const { best, score, candidates } = matchCustomer(cleanedTranscript, matchingPool);

  const accountType: VoiceAccountFilter =
    mentionsCard || best?.accountType === 'credit_card'
      ? 'credit_card'
      : 'customer';

  const extractedDesc = extractDescription(cleanedTranscript, best?.name || '', matchedSpan, matchedPhrases);
  const suggestionSource = extractedDesc || cleanedTranscript;
  const suggestedTag = suggestTagFromDescription(suggestionSource, type, tagConfig, transactions);

  const hasBengali = /[\u0980-\u09FF]/.test(rawTranscript);
  // Use clean extracted description; if empty and a tag matched cleanly, use the tag label
  const finalDescription = extractedDesc || (suggestedTag ? (hasBengali ? suggestedTag.bn : suggestedTag.en) : '');

  return {
    rawTranscript: rawTranscript.trim(),
    accountType,
    type,
    customerId: best?.id ?? null,
    customerName: best?.name ?? '',
    matchScore: score,
    candidates,
    amount,
    date,
    description: finalDescription,
    tagId: suggestedTag?.id ?? null,
  };
}
