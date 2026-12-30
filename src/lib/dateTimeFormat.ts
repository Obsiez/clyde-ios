import { useSyncExternalStore } from 'react';
import type { Language } from './translations';

export type TimeFormatId = '12h' | '24h';
export type DateFormatId =
  | 'dd/mm/yyyy'
  | 'mm/dd/yyyy'
  | 'yyyy-mm-dd'
  | 'dd mmm yyyy'
  | 'mmm dd, yyyy';

export const TIME_FORMAT_STORAGE_KEY = 'clyde_time_format';
export const DATE_FORMAT_STORAGE_KEY = 'clyde_date_format';
export const DATETIME_FORMAT_EVENT = 'clyde-datetime-format-changed';

export interface DateFormatOption {
  id: DateFormatId;
  label: string;
  labelBn: string;
  sample: string;
}

export const DATE_FORMAT_OPTIONS: DateFormatOption[] = [
  { id: 'dd/mm/yyyy', label: 'DD/MM/YYYY', labelBn: 'দিন/মাস/বছর', sample: '28/12/2026' },
  { id: 'mm/dd/yyyy', label: 'MM/DD/YYYY', labelBn: 'মাস/দিন/বছর', sample: '12/28/2026' },
  { id: 'yyyy-mm-dd', label: 'YYYY-MM-DD', labelBn: 'বছর-মাস-দিন', sample: '2026-12-28' },
  { id: 'dd mmm yyyy', label: 'DD MMM YYYY', labelBn: 'দিন মাস বছর', sample: '28 Dec 2026' },
  { id: 'mmm dd, yyyy', label: 'MMM DD, YYYY', labelBn: 'মাস দিন, বছর', sample: 'Dec 28, 2026' },
];

const BN_DIGITS = ['০', '১', '২', '৩', '৪', '৫', '৬', '৭', '৮', '৯'];
const EN_MONTHS_SHORT = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const BN_MONTHS_SHORT = ['জানু', 'ফেব্রু', 'মার্চ', 'এপ্রি', 'মে', 'জুন', 'জুলাই', 'আগ', 'সেপ্টে', 'অক্টো', 'নভে', 'ডিসে'];

function localizeDigits(value: string, lang: Language): string {
  if (lang !== 'bn') return value;
  return value.replace(/\d/g, (d) => BN_DIGITS[Number(d)] ?? d);
}

function normalizeDate(raw: Date | number | string | { toDate?: () => Date } | null | undefined): Date | null {
  if (!raw) return null;
  if (raw instanceof Date) return isNaN(raw.getTime()) ? null : raw;
  if (typeof raw === 'object' && typeof raw.toDate === 'function') {
    try {
      const d = raw.toDate();
      return d instanceof Date && !isNaN(d.getTime()) ? d : null;
    } catch {
      return null;
    }
  }
  if (typeof raw === 'number') {
    const d = new Date(raw);
    return isNaN(d.getTime()) ? null : d;
  }
  const str = String(raw).trim();
  // Preserve local calendar day for pure YYYY-MM-DD strings
  const isoDateOnly = /^(\d{4})-(\d{2})-(\d{2})$/.exec(str);
  if (isoDateOnly) {
    const d = new Date(Number(isoDateOnly[1]), Number(isoDateOnly[2]) - 1, Number(isoDateOnly[3]));
    return isNaN(d.getTime()) ? null : d;
  }
  const d = new Date(str);
  return isNaN(d.getTime()) ? null : d;
}

export function getSavedTimeFormat(): TimeFormatId {
  if (typeof window === 'undefined') return '12h';
  try {
    const stored = localStorage.getItem(TIME_FORMAT_STORAGE_KEY);
    return stored === '24h' ? '24h' : '12h';
  } catch {
    return '12h';
  }
}

export function setSavedTimeFormat(format: TimeFormatId) {
  const safe: TimeFormatId = format === '24h' ? '24h' : '12h';
  if (typeof window === 'undefined') return;
  try {
    localStorage.setItem(TIME_FORMAT_STORAGE_KEY, safe);
  } catch {}
  listeners.forEach((cb) => cb());
  window.dispatchEvent(new CustomEvent(DATETIME_FORMAT_EVENT, { detail: { timeFormat: safe } }));
}

export function getSavedDateFormat(): DateFormatId {
  if (typeof window === 'undefined') return 'dd/mm/yyyy';
  try {
    const stored = localStorage.getItem(DATE_FORMAT_STORAGE_KEY) as DateFormatId | null;
    if (stored && DATE_FORMAT_OPTIONS.some((opt) => opt.id === stored)) {
      return stored;
    }
  } catch {}
  return 'dd/mm/yyyy';
}

export function setSavedDateFormat(format: DateFormatId) {
  const safe: DateFormatId = DATE_FORMAT_OPTIONS.some((opt) => opt.id === format)
    ? format
    : 'dd/mm/yyyy';
  if (typeof window === 'undefined') return;
  try {
    localStorage.setItem(DATE_FORMAT_STORAGE_KEY, safe);
  } catch {}
  listeners.forEach((cb) => cb());
  window.dispatchEvent(new CustomEvent(DATETIME_FORMAT_EVENT, { detail: { dateFormat: safe } }));
}

const listeners = new Set<() => void>();

function subscribeDateTimeFormat(listener: () => void) {
  if (typeof window === 'undefined') return () => {};
  const onEvent = () => listener();
  const onStorage = (e: StorageEvent) => {
    if (!e.key || e.key === TIME_FORMAT_STORAGE_KEY || e.key === DATE_FORMAT_STORAGE_KEY) {
      listener();
    }
  };
  listeners.add(listener);
  window.addEventListener(DATETIME_FORMAT_EVENT, onEvent);
  window.addEventListener('storage', onStorage);
  return () => {
    listeners.delete(listener);
    window.removeEventListener(DATETIME_FORMAT_EVENT, onEvent);
    window.removeEventListener('storage', onStorage);
  };
}

export function useTimeFormat(): TimeFormatId {
  return useSyncExternalStore(
    subscribeDateTimeFormat,
    getSavedTimeFormat,
    () => '12h'
  );
}

export function useDateFormat(): DateFormatId {
  return useSyncExternalStore(
    subscribeDateTimeFormat,
    getSavedDateFormat,
    () => 'dd/mm/yyyy'
  );
}

export function useDateTimeFormat(): { timeFormat: TimeFormatId; dateFormat: DateFormatId } {
  const timeFormat = useTimeFormat();
  const dateFormat = useDateFormat();
  return { timeFormat, dateFormat };
}

export function isMonospaceFontEnabled(): boolean {
  if (typeof document === 'undefined') return false;
  if (document.documentElement.getAttribute('data-disable-mono') === 'true') return false;
  try {
    const stored = localStorage.getItem('enable_monospace');
    if (stored === 'true') return true;
    return false;
  } catch {
    return false;
  }
}

export function formatAppDate(
  raw: Date | number | string | { toDate?: () => Date } | null | undefined,
  lang: Language = 'en',
  opts?: { includeYear?: boolean; overrideFormat?: DateFormatId }
): string {
  const dt = normalizeDate(raw);
  if (!dt) return '';
  const fmt = opts?.overrideFormat ?? getSavedDateFormat();
  const includeYear = opts?.includeYear !== false;

  const dd = String(dt.getDate()).padStart(2, '0');
  const mm = String(dt.getMonth() + 1).padStart(2, '0');
  const yyyy = String(dt.getFullYear());
  const monthIdx = dt.getMonth();
  const mmm = lang === 'bn' ? BN_MONTHS_SHORT[monthIdx] : EN_MONTHS_SHORT[monthIdx];

  let formatted: string;
  switch (fmt) {
    case 'mm/dd/yyyy':
      formatted = includeYear ? `${mm}/${dd}/${yyyy}` : `${mm}/${dd}`;
      break;
    case 'yyyy-mm-dd':
      formatted = includeYear ? `${yyyy}-${mm}-${dd}` : `${mm}-${dd}`;
      break;
    case 'dd mmm yyyy':
      formatted = includeYear ? `${dd} ${mmm} ${yyyy}` : `${dd} ${mmm}`;
      break;
    case 'mmm dd, yyyy':
      formatted = includeYear ? `${mmm} ${dd}, ${yyyy}` : `${mmm} ${dd}`;
      break;
    case 'dd/mm/yyyy':
    default:
      formatted = includeYear ? `${dd}/${mm}/${yyyy}` : `${dd}/${mm}`;
      break;
  }
  return localizeDigits(formatted, lang);
}

export function formatAppTime(
  raw: Date | number | string | { toDate?: () => Date } | null | undefined,
  lang: Language = 'en',
  opts?: { overrideFormat?: TimeFormatId }
): string {
  const dt = normalizeDate(raw);
  if (!dt) return '';
  const fmt = opts?.overrideFormat ?? getSavedTimeFormat();
  const h24 = dt.getHours();
  const min = String(dt.getMinutes()).padStart(2, '0');

  if (fmt === '24h') {
    return localizeDigits(`${String(h24).padStart(2, '0')}:${min}`, lang);
  }
  const isPm = h24 >= 12;
  const h12 = h24 % 12 || 12;
  const suffix = lang === 'bn' ? (isPm ? 'PM' : 'AM') : (isPm ? 'PM' : 'AM');
  return `${localizeDigits(`${String(h12).padStart(2, '0')}:${min}`, lang)} ${suffix}`;
}

export function formatAppDateTime(
  raw: Date | number | string | { toDate?: () => Date } | null | undefined,
  lang: Language = 'en',
  separator = ' · '
): string {
  const d = formatAppDate(raw, lang);
  const t = formatAppTime(raw, lang);
  if (!d) return t;
  if (!t) return d;
  return `${d}${separator}${t}`;
}

export function formatTime24String(
  time24: string,
  lang: Language = 'en',
  overrideFormat?: TimeFormatId
): string {
  const [hRaw, mRaw] = (time24 || '09:00').split(':').map(Number);
  const h = Number.isFinite(hRaw) ? Math.max(0, Math.min(23, hRaw)) : 9;
  const m = Number.isFinite(mRaw) ? Math.max(0, Math.min(59, mRaw)) : 0;
  const dt = new Date(2026, 0, 1, h, m, 0);
  return formatAppTime(dt, lang, { overrideFormat });
}
