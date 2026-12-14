import { ArrowLeftRight, Ban, Eye, Lock, LockKeyhole, PencilLine, Printer } from 'lucide-react';
import type { ReactNode } from 'react';
import { IconButton } from '@/components/ui';
import { t } from '@/i18n';
import { cn } from '@/lib/cn';
import { formatMoney, formatShortDateTime, formatTime, plural } from '@/lib/format';
import { formatOrderNumber } from '@/lib/numbers';
import { DRAFT_BAR, TONES, type OrderTone } from './boardTone';

/** What the employee may do with the tile — rights are resolved by the caller. */
export interface OrderCardActions {
  onOpen: () => void;
  /** «Просмотр заказа»: the content without opening the order. */
  onPreview?: () => void;
  onTransfer?: () => void;
  onCancel?: () => void;
  onPay?: () => void;
  onPrint?: () => void;
  printing?: boolean;
}

/** The tile is read at arm's length: the glyphs are bigger and darker than
 *  elsewhere in the app, and only the two decisive actions are coloured. */
const ACTION = '[&_svg]:size-[18px]';
const NEUTRAL = `${ACTION} text-ink-800 hover:bg-ink-100 hover:text-ink-950`;

/**
 * Open order tile. The coloured header and footer frame the two things read
 * from across the room — which table and whose order — while the white middle
 * keeps the numbers and the actions legible.
 */
export function OrderCard({
  title,
  number,
  createdAt,
  total,
  hiddenTotal = t('Занят'),
  footer,
  tone = 'open',
  printCount = 0,
  precheckAt = null,
  removedCount = 0,
  extra,
  lockedBy,
  actions,
}: {
  title: string;
  /** Daily order number (#412). */
  number: number;
  createdAt: string;
  /** null — a colleague's order: the sum is theirs (and the superadmin's) only. */
  total: number | null;
  /** What stands in the place of a hidden sum. */
  hiddenTotal?: string;
  footer: ReactNode;
  tone?: OrderTone;
  /** How many times the bill was printed — shown on the printer button. */
  printCount?: number;
  /** When the bill was printed: «Счёт выдан · 14:21» on a fire tile. */
  precheckAt?: string | null;
  /** Lines taken off the order: «Отменено: 2 позиции» on a red tile. */
  removedCount?: number;
  extra?: ReactNode;
  /** «Блокировка стола»: a colleague has the order open right now — shown in
   *  the yellow of work in progress, over the tile's own colour. */
  lockedBy?: string | null;
  actions: OrderCardActions;
}) {
  const colors = TONES[tone];
  const Mark = colors.icon;

  return (
    <div
      className={cn(
        'group shadow-raised flex min-h-[156px] flex-col overflow-hidden rounded-2xl bg-white ring-1 transition-transform duration-150 hover:-translate-y-0.5',
        colors.ring,
      )}
    >
      <button
        type="button"
        onClick={actions.onOpen}
        title={colors.label}
        className={cn('flex h-9 shrink-0 items-center justify-center gap-1.5 px-3', colors.bar)}
      >
        {Mark && <Mark aria-hidden className="size-4 shrink-0" strokeWidth={2.4} />}
        <span className="truncate text-[15px] font-bold tracking-[0.01em] uppercase">{title}</span>
        <span className="sr-only">· {colors.label}</span>
      </button>
      <button
        type="button"
        onClick={actions.onOpen}
        className="flex flex-1 flex-col items-center justify-center px-2 pt-1.5 pb-0.5"
      >
        <span className="text-ink-500 tabular text-xs">
          #{formatOrderNumber(number)} · {formatShortDateTime(createdAt)}
        </span>
        <span className="text-ink-900 tabular mt-0.5 text-[21px] leading-tight font-bold">
          {total === null ? hiddenTotal : formatMoney(total)}
        </span>
        {extra}
        {tone === 'removed' && removedCount > 0 && (
          <span className="bg-danger-50 text-danger-700 mt-1 inline-flex items-center rounded-full px-2 py-0.5 text-[11px] font-semibold">
            {t('Отменено: {count} {items}', {
              count: removedCount,
              items: plural(removedCount, ['позиция', 'позиции', 'позиций']),
            })}
          </span>
        )}
        {tone === 'printed' && precheckAt && (
          <span className="bg-fire-50 text-fire-600 mt-1 inline-flex items-center rounded-full px-2 py-0.5 text-[11px] font-semibold">
            {t('Счёт выдан · {time}', { time: formatTime(precheckAt) })}
          </span>
        )}
        {lockedBy && (
          <span
            className="bg-busy-50 text-busy-700 ring-busy-400/60 mt-1 inline-flex max-w-full items-center gap-1 truncate rounded-full px-2 py-0.5 text-[11px] font-semibold ring-1"
            title={t('Стол заблокирован: заказ сейчас открыт у сотрудника {name}', {
              name: lockedBy,
            })}
          >
            <LockKeyhole className="size-3 shrink-0" />
            <span className="truncate">{lockedBy}</span>
          </span>
        )}
      </button>
      <div className="flex shrink-0 items-center justify-center gap-0.5 pb-1.5">
        <IconButton
          label={actions.onPreview ? t('Просмотр заказа') : t('Открыть заказ')}
          icon={<Eye />}
          size="sm"
          className={NEUTRAL}
          onClick={actions.onPreview ?? actions.onOpen}
        />
        {actions.onTransfer && (
          <IconButton
            label={t('Перенести')}
            icon={<ArrowLeftRight />}
            size="sm"
            className={NEUTRAL}
            onClick={actions.onTransfer}
          />
        )}
        {actions.onCancel && (
          <IconButton
            label={t('Отменить заказ')}
            icon={<Ban />}
            size="sm"
            variant="danger"
            className={ACTION}
            onClick={actions.onCancel}
          />
        )}
        {actions.onPay && (
          <IconButton
            label={t('Закрыть и оплатить')}
            icon={<Lock />}
            size="sm"
            variant="brand"
            className={ACTION}
            onClick={actions.onPay}
          />
        )}
        {actions.onPrint && (
          <IconButton
            label={
              printCount > 0
                ? t('Печать счёта · уже напечатан: {count}', { count: printCount })
                : t('Печать счёта')
            }
            icon={<Printer />}
            size="sm"
            className={NEUTRAL}
            badge={printCount || undefined}
            loading={actions.printing}
            onClick={actions.onPrint}
          />
        )}
      </div>
      <div
        className={cn(
          'shrink-0 truncate px-3 py-1 text-center text-[13px] font-semibold',
          colors.bar,
        )}
      >
        {footer}
      </div>
    </div>
  );
}

/**
 * «Стол занят — оформляется заказ»: someone is putting a new order together
 * for the table and has not sent it yet. Yellow stripes and «Оформляется» tell
 * it apart from a green order the kitchen already has.
 */
export function DraftTableCard({
  name,
  itemsCount,
  total,
  holder,
  mine,
  onClick,
}: {
  name: string;
  itemsCount: number;
  /** null — a colleague's: only they and the superadmin see the sum. */
  total: number | null;
  holder: string;
  /** My own unsent order (from this or another device). */
  mine: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      title={
        mine
          ? t('Продолжить оформление заказа')
          : t('Стол занят: {name} оформляет здесь заказ', { name: holder })
      }
      className="shadow-raised ring-busy-500 flex min-h-[156px] flex-col overflow-hidden rounded-2xl bg-white text-left ring-1 transition-transform duration-150 hover:-translate-y-0.5"
    >
      <span className={cn('flex h-9 w-full shrink-0 items-center justify-center px-3', DRAFT_BAR)}>
        <span className="truncate text-[15px] font-bold tracking-[0.01em] uppercase">{name}</span>
      </span>
      <span className="flex w-full flex-1 flex-col items-center justify-center px-2 py-1.5">
        <span className="text-busy-700 inline-flex items-center gap-1 text-[11px] font-semibold tracking-[0.12em] uppercase">
          <PencilLine className="size-3.5" />
          {t('Оформляется')}
        </span>
        <span className="text-ink-900 tabular mt-0.5 text-[21px] leading-tight font-bold">
          {total === null ? t('Занят') : itemsCount > 0 ? formatMoney(total) : '—'}
        </span>
        <span className="text-ink-500 mt-0.5 text-xs">
          {itemsCount > 0
            ? t('{count} {items} · не отправлен', {
                count: itemsCount,
                items: plural(itemsCount, ['позиция', 'позиции', 'позиций']),
              })
            : t('Позиции ещё не выбраны')}
        </span>
      </span>
      <span
        className={cn(
          'w-full shrink-0 truncate px-3 py-1 text-center text-[13px] font-semibold',
          DRAFT_BAR,
        )}
      >
        {mine ? t('{name} · вы', { name: holder }) : holder}
      </span>
    </button>
  );
}

/** What the colours of the tables board mean — one line, next to the filter. */
export function BoardLegend() {
  const states = (['open', 'printed', 'removed'] as const).map((tone) => TONES[tone]);
  return (
    <ul
      aria-label={t('Обозначения')}
      className="text-ink-600 flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs font-medium"
    >
      <li className="flex items-center gap-1.5">
        <span aria-hidden className="border-ink-200 size-3.5 rounded-[5px] border bg-white" />
        {t('Свободен')}
      </li>
      <li className="flex items-center gap-1.5">
        <span aria-hidden className={cn('size-3.5 rounded-[5px]', DRAFT_BAR)} />
        {t('Оформляется')}
      </li>
      {states.map((state) => {
        const Icon = state.icon;
        return (
          <li key={state.label} className="flex items-center gap-1.5">
            <span
              aria-hidden
              className={cn('flex size-3.5 items-center justify-center rounded-[5px]', state.bar)}
            >
              {Icon && <Icon className="size-2.5" strokeWidth={3} />}
            </span>
            {state.label}
          </li>
        );
      })}
    </ul>
  );
}

/** Free table: the name and one word, so a glance across the hall is enough. */
export function FreeTableCard({
  name,
  onClick,
  disabled,
}: {
  name: string;
  onClick: () => void;
  disabled?: boolean;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      className="border-ink-150 shadow-card hover:border-brand-500 hover:bg-brand-50 hover:shadow-raised flex min-h-[156px] flex-col items-center justify-center rounded-2xl border bg-white px-3 transition-all duration-150 hover:-translate-y-0.5 disabled:cursor-not-allowed disabled:opacity-60 disabled:hover:translate-y-0"
    >
      <span className="text-ink-900 line-clamp-2 text-center text-[19px] leading-tight font-bold tracking-[-0.01em] uppercase">
        {name}
      </span>
      <span className="text-ink-400 mt-1.5 text-[11px] font-semibold tracking-[0.14em] uppercase">
        {t('Свободен')}
      </span>
    </button>
  );
}

/**
 * First tile of a channel board: a new order is started where the eye already
 * is — among the orders themselves, not in a corner of the page.
 */
export function NewOrderCard({
  title,
  icon,
  onClick,
  disabled,
  hint,
}: {
  title: string;
  icon: ReactNode;
  onClick: () => void;
  disabled?: boolean;
  hint?: string;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      title={hint}
      className="border-ink-200 hover:border-brand-400 hover:bg-brand-50 disabled:hover:border-ink-200 flex min-h-[156px] flex-col items-center justify-center gap-2 rounded-2xl border-2 border-dashed bg-white px-3 py-4 transition-colors duration-150 disabled:cursor-not-allowed disabled:opacity-60 disabled:hover:bg-white"
    >
      <span className="text-ink-900 text-[15px] font-semibold">{title}</span>
      <span className="bg-brand-50 text-brand-700 flex size-12 items-center justify-center rounded-full [&_svg]:size-6">
        {icon}
      </span>
      <span className="text-ink-600 text-[13px] font-medium">{t('Создать заказ')}</span>
    </button>
  );
}
