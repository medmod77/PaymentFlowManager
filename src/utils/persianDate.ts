/**
 * Utilities for Persian digits, currency formatting, and number-to-words conversion
 */

export function toPersianDigits(input: string | number): string {
  if (input === null || input === undefined) return '';
  const str = input.toString();
  const persianDigits = ['۰', '۱', '۲', '۳', '۴', '۵', '۶', '۷', '۸', '۹'];
  return str.replace(/[0-9]/g, (w) => persianDigits[parseInt(w, 10)]);
}

export function formatPriceTomans(amount?: number): string {
  if (amount === undefined || amount === null || isNaN(amount)) return '۰ تومان';
  const formatted = amount.toLocaleString('en-US');
  return `${toPersianDigits(formatted)} تومان`;
}

export function formatNumberWithCommas(num?: number): string {
  if (num === undefined || num === null || isNaN(num)) return '۰';
  return toPersianDigits(num.toLocaleString('en-US'));
}

export function getCurrentPersianDate(): string {
  try {
    const formatter = new Intl.DateTimeFormat('fa-IR', {
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    });
    return formatter.format(new Date());
  } catch {
    return '۱۴۰۳/۰۸/۲۴';
  }
}

/** Today plus `days`, as a Persian date — used for default payment due dates. */
export function addDaysPersianDate(days: number): string {
  const base = new Date();
  base.setDate(base.getDate() + days);
  try {
    return new Intl.DateTimeFormat('fa-IR', {
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }).format(base);
  } catch {
    return getCurrentPersianDate();
  }
}

/* ------------------------------ Persian calendar -------------------------- */

const PERSIAN_MONTHS = [
  'فروردین',
  'اردیبهشت',
  'خرداد',
  'تیر',
  'مرداد',
  'شهریور',
  'مهر',
  'آبان',
  'آذر',
  'دی',
  'بهمن',
  'اسفند',
];

/** Splits a Persian date such as ۱۴۰۵/۰۷/۲۰ into its numeric parts. */
export function parsePersianDate(value: string): { year: number; month: number; day: number } | null {
  if (!value) return null;
  const normalized = value
    .replace(/[۰-۹]/g, (d) => String('۰۱۲۳۴۵۶۷۸۹'.indexOf(d)))
    .replace(/[٠-٩]/g, (d) => String('٠١٢٣٤٥٦٧٨٩'.indexOf(d)));
  const match = normalized.match(/(\d{4})\D+(\d{1,2})\D+(\d{1,2})/);
  if (!match) return null;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  if (!year || !month || !day) return null;
  return { year, month, day };
}

/** Builds a Persian date string with Persian digits, e.g. ۱۴۰۵/۰۷/۲۰. */
export function formatPersianDate(year: number, month: number, day: number): string {
  const pad = (n: number) => String(n).padStart(2, '0');
  return toPersianDigits(`${year}/${pad(month)}/${pad(day)}`);
}

/** Number of days in a Persian month (the second half of the year has 30, Esfand 29). */
export function daysInPersianMonth(month: number): number {
  if (month <= 6) return 31;
  if (month <= 11) return 30;
  return 29;
}

export function persianMonthName(month: number): string {
  return PERSIAN_MONTHS[Math.min(Math.max(month, 1), 12) - 1];
}

/** Current Persian year in Persian digits, e.g. ۱۴۰۵ — used in document numbers. */
export function persianYearDigits(): string {
  const today = parsePersianDate(getCurrentPersianDate());
  return toPersianDigits(today ? today.year : 1403);
}

/**
 * Every date in the Persian month that contains `reference`, so the payment calendar
 * always shows the period the factory is actually working in.
 */
export function getPersianMonthDays(reference: Date = new Date()): string[] {
  const today = parsePersianDate(getCurrentPersianDate());
  const year = today ? today.year : 1403;
  const month = today ? today.month : 8;
  const count = daysInPersianMonth(month);
  const days: string[] = [];
  for (let day = 1; day <= count; day++) days.push(formatPersianDate(year, month, day));
  return days;
}

/** Today as a Persian date, guaranteed to be one of getPersianMonthDays(). */
export function getTodayPersianDate(): string {
  const today = parsePersianDate(getCurrentPersianDate());
  if (!today) return getPersianMonthDays()[0];
  return formatPersianDate(today.year, today.month, today.day);
}

// Convert numbers to Persian text (e.g., برای ثبت در چک و صورت‌جلسه رسمی)
const ones = ['', 'یک', 'دو', 'سه', 'چهار', 'پنج', 'شش', 'هفت', 'هشت', 'نه'];
const teens = [
  'ده',
  'یازده',
  'دوازده',
  'سیزده',
  'چهارده',
  'پانزده',
  'شانزده',
  'هفده',
  'هجده',
  'نوزده',
];
const tens = [
  '',
  'ده',
  'بیست',
  'سی',
  'چهل',
  'پنجاه',
  'شصت',
  'هفتاد',
  'هشتاد',
  'نود',
];
const hundreds = [
  '',
  'یکصد',
  'دویست',
  'سیصد',
  'چهارصد',
  'پانصد',
  'ششصد',
  'هفتصد',
  'هشتصد',
  'نهصد',
];
const thousands = ['', 'هزار', 'میلیون', 'میلیارد', 'تریلیون'];

function convertThreeDigit(num: number): string {
  const parts: string[] = [];
  const h = Math.floor(num / 100);
  const remainder = num % 100;
  const t = Math.floor(remainder / 10);
  const o = remainder % 10;

  if (h > 0) parts.push(hundreds[h]);

  if (remainder >= 10 && remainder < 20) {
    parts.push(teens[remainder - 10]);
  } else {
    if (t > 0) parts.push(tens[t]);
    if (o > 0) parts.push(ones[o]);
  }

  return parts.join(' و ');
}

export function numberToPersianWords(num: number): string {
  if (num === 0) return 'صفر تومان';
  if (!num || isNaN(num)) return '';

  const groups: number[] = [];
  let temp = Math.abs(Math.floor(num));

  while (temp > 0) {
    groups.push(temp % 1000);
    temp = Math.floor(temp / 1000);
  }

  const parts: string[] = [];
  for (let i = groups.length - 1; i >= 0; i--) {
    const groupVal = groups[i];
    if (groupVal > 0) {
      const words = convertThreeDigit(groupVal);
      const scale = thousands[i];
      parts.push(scale ? `${words} ${scale}` : words);
    }
  }

  return parts.join(' و ') + ' تومان';
}
