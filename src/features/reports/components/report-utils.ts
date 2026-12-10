import type { SortOrder } from '@/api/types';
import { t } from '@/i18n';
import { formatDateKey, formatMoney } from '@/lib/format';

const NBSP = '\u00a0';

// ─────────────────────────────── URL params ───────────────────────────────

/** Positive integer id from a URL param; anything else means "no filter". */
export function toId(value: string | undefined): number | undefined {
  if (!value) return undefined;
  const id = Number(value);
  return Number.isSafeInteger(id) && id > 0 ? id : undefined;
}

/** The URL value when it is one of `allowed`, otherwise undefined. */
export function oneOf<T extends string>(value: string | undefined, allowed: readonly T[]): T | undefined {
  return value !== undefined && (allowed as readonly string[]).includes(value) ? (value as T) : undefined;
}

type SortSetter = (sortBy: string | undefined, sortOrder: SortOrder | undefined) => void;

/**
 * DataTable cycles a column ASC → DESC → off, and "off" falls back to the
 * default sort. On the default column that click would change nothing, so
 * there the direction flips instead.
 */
export function sortHandler(
  current: { sortBy?: string; sortOrder?: SortOrder },
  fallback: { sortBy: string; sortOrder: SortOrder },
  setSort: SortSetter,
): SortSetter {
  return (sortBy, sortOrder) => {
    if (sortBy === undefined && current.sortBy === fallback.sortBy && current.sortOrder === fallback.sortOrder) {
      setSort(fallback.sortBy, fallback.sortOrder === 'ASC' ? 'DESC' : 'ASC');
      return;
    }
    setSort(sortBy, sortOrder);
  };
}

// ─────────────────────────────── Numbers ───────────────────────────────

/** Client-side total with rounding, so float drift (0.1 + 0.2) never reaches the screen. */
export function sumBy<T>(rows: readonly T[], pick: (row: T) => number | null | undefined, digits = 2): number {
  const factor = 10 ** digits;
  return Math.round(rows.reduce((sum, row) => sum + (pick(row) ?? 0), 0) * factor) / factor;
}

/** Share of `part` in `whole`, in percent with one decimal; 0 for an empty whole. */
export function ratio(part: number, whole: number): number {
  return whole > 0 ? Math.round((part / whole) * 1000) / 10 : 0;
}

/** Whole counts (orders, guests, lines): 1 234. */
export const formatCount = (value: number | null | undefined): string => formatMoney(value);

/**
 * Units of the compact amounts, largest first. Spelled out rather than taken
 * from Intl's compact notation: its Uzbek forms differ between ICU builds
 * (Cyrillic even loses the space — "1,5минг"). In Russian the text is the
 * same as `Intl.NumberFormat('ru-RU', { notation: 'compact' })` gives.
 */
const COMPACT_UNITS = [
  { size: 1e12, unit: t('трлн') },
  { size: 1e9, unit: t('млрд') },
  { size: 1e6, unit: t('млн') },
  { size: 1e3, unit: t('тыс.') },
] as const;

const fractionFormatter = new Intl.NumberFormat('ru-RU', { maximumFractionDigits: 1 });

/** Axis ticks for large amounts: 250 тыс. · 1,5 млн */
export function formatCompactMoney(value: number): string {
  const abs = Math.abs(value);
  // The largest unit the value reaches once rounded: 999 960 is "1 млн", not "1 000 тыс.".
  const step = COMPACT_UNITS.find((item) => abs >= item.size * 0.99995);
  const text = step
    ? `${fractionFormatter.format(value / step.size)}${NBSP}${step.unit}`
    : fractionFormatter.format(value);
  return text.replace(/[\u202f\u00a0]/g, NBSP);
}

/** Differences keep their sign: +5 000 · −3 200 · 0 */
export function formatSignedMoney(value: number): string {
  if (value > 0) return `+${formatMoney(value)}`;
  if (value < 0) return `\u2212${formatMoney(Math.abs(value))}`;
  return formatMoney(0);
}

/** Money columns of the cash reports, by payment-method type. */
export const KIND_COLUMNS = [
  { key: 'cash', label: t('Наличными') },
  { key: 'card', label: t('Картой') },
  { key: 'transfer', label: t('Переводом') },
  { key: 'other', label: t('Другое') },
] as const;
export type KindKey = (typeof KIND_COLUMNS)[number]['key'];

/** "Другое" appears only when such money exists — most restaurants never use it. */
export const visibleKinds = (totals: Record<KindKey, number> | undefined) =>
  KIND_COLUMNS.filter((kind) => kind.key !== 'other' || Boolean(totals?.other));

/**
 * "203 заказа": the count and its noun. The caller picks the noun with
 * `plural(value, [...])`, where the i18n check sees the forms.
 */
export const countOf = (value: number, noun: string) => `${formatCount(value)}${NBSP}${noun}`;

// ─────────────────────────────── Dates ───────────────────────────────

/** Short weekday names by `getUTCDay()`, Sunday first, in the interface language. */
const WEEKDAYS = [t('вс'), t('пн'), t('вт'), t('ср'), t('чт'), t('пт'), t('сб')];

/** "2026-11-05" → "05.11.2026, чт" (a calendar day, so its weekday is read in UTC). */
export function formatDayWithWeekday(key: string): string {
  const date = new Date(`${key}T00:00:00Z`);
  if (Number.isNaN(date.getTime())) return formatDateKey(key);
  return `${formatDateKey(key)}, ${WEEKDAYS[date.getUTCDay()]}`;
}

/** 8 → "08:00" */
export function formatHour(hour: number): string {
  return `${String(hour).padStart(2, '0')}:00`;
}
