import { ArrowLeftRight, Ban, Eye, Lock, LockKeyhole, PencilLine, Printer } from 'lucide-react';
import type { ReactNode } from 'react';
import { IconButton } from '@/components/ui';
import { cn } from '@/lib/cn';
import { formatMoney, formatShortDateTime, plural } from '@/lib/format';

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

/** Green is eaten here (стол / зал), orange leaves the venue (с собой / доставка). */
export type OrderTone = 'occupied' | 'togo';

/** The tile is read at arm's length: the glyphs are bigger and darker than
 *  elsewhere in the app, and only the two decisive actions are coloured. */
const ACTION = '[&_svg]:size-[18px]';
const NEUTRAL = `${ACTION} text-ink-800 hover:bg-ink-100 hover:text-ink-950`;

const TONES: Record<OrderTone, { bar: string; ring: string }> = {
  occupied: { bar: 'bg-occupied-500', ring: 'ring-occupied-500' },
  togo: { bar: 'bg-togo-500', ring: 'ring-togo-500' },
};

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
  footer,
  tone = 'occupied',
  printCount = 0,
  extra,
  lockedBy,
  actions,
}: {
  title: string;
  /** Daily order number (#412). */
  number: number;
  createdAt: string;
  total: number;
  footer: ReactNode;
  tone?: OrderTone;
  /** How many times the bill was printed — shown on the printer button. */
  printCount?: number;
  extra?: ReactNode;
  /** «Блокировка стола»: a colleague has the order open right now. */
  lockedBy?: string | null;
  actions: OrderCardActions;
}) {
  const colors = TONES[tone];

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
        className={cn('flex h-9 shrink-0 items-center justify-center px-3 text-white', colors.bar)}
      >
        <span className="truncate text-[15px] font-bold tracking-[0.01em] uppercase">{title}</span>
      </button>
      <button
        type="button"
        onClick={actions.onOpen}
        className="flex flex-1 flex-col items-center justify-center px-2 pt-1.5 pb-0.5"
      >
        <span className="text-ink-500 tabular text-xs">
          #{number} · {formatShortDateTime(createdAt)}
        </span>
        <span className="text-ink-900 tabular mt-0.5 text-[21px] leading-tight font-bold">
          {formatMoney(total)}
        </span>
        {extra}
        {lockedBy && (
          <span
            className="bg-warning-50 text-warning-700 mt-1 inline-flex max-w-full items-center gap-1 truncate rounded-full px-2 py-0.5 text-[11px] font-semibold"
            title={`Стол заблокирован: заказ сейчас открыт у сотрудника ${lockedBy}`}
          >
            <LockKeyhole className="size-3 shrink-0" />
            <span className="truncate">{lockedBy}</span>
          </span>
        )}
      </button>
      <div className="flex shrink-0 items-center justify-center gap-0.5 pb-1.5">
        <IconButton
          label={actions.onPreview ? 'Просмотр заказа' : 'Открыть заказ'}
          icon={<Eye />}
          size="sm"
          className={NEUTRAL}
          onClick={actions.onPreview ?? actions.onOpen}
        />
        {actions.onTransfer && (
          <IconButton
            label="Перенести"
            icon={<ArrowLeftRight />}
            size="sm"
            className={NEUTRAL}
            onClick={actions.onTransfer}
          />
        )}
        {actions.onCancel && (
          <IconButton
            label="Отменить заказ"
            icon={<Ban />}
            size="sm"
            variant="danger"
            className={ACTION}
            onClick={actions.onCancel}
          />
        )}
        {actions.onPay && (
          <IconButton
            label="Закрыть и оплатить"
            icon={<Lock />}
            size="sm"
            variant="brand"
            className={ACTION}
            onClick={actions.onPay}
          />
        )}
        {actions.onPrint && (
          <IconButton
            label={printCount > 0 ? `Печать счёта · уже напечатан: ${printCount}` : 'Печать счёта'}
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
          'shrink-0 truncate px-3 py-1 text-center text-[13px] font-semibold text-white',
          colors.bar,
        )}
      >
        {footer}
      </div>
    </div>
  );
}

/** Busy-but-unsent: the occupied green, striped like work in progress. */
const DRAFT_BAR =
  'bg-[repeating-linear-gradient(135deg,var(--color-occupied-500)_0_12px,var(--color-occupied-600)_12px_24px)]';

/**
 * «Стол занят — оформляется заказ»: someone is putting a new order together
 * for the table and has not sent it yet. It reads as taken from across the
 * room (the same green), the stripes and «Оформляется» tell it apart from an
 * order the kitchen already has.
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
  total: number;
  holder: string;
  /** My own unsent order (from this or another device). */
  mine: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      title={mine ? 'Продолжить оформление заказа' : `Стол занят: ${holder} оформляет здесь заказ`}
      className="shadow-raised ring-occupied-500 flex min-h-[156px] flex-col overflow-hidden rounded-2xl bg-white text-left ring-1 transition-transform duration-150 hover:-translate-y-0.5"
    >
      <span
        className={cn(
          'flex h-9 w-full shrink-0 items-center justify-center px-3 text-white',
          DRAFT_BAR,
        )}
      >
        <span className="truncate text-[15px] font-bold tracking-[0.01em] uppercase">{name}</span>
      </span>
      <span className="flex w-full flex-1 flex-col items-center justify-center px-2 py-1.5">
        <span className="text-occupied-600 inline-flex items-center gap-1 text-[11px] font-semibold tracking-[0.12em] uppercase">
          <PencilLine className="size-3.5" />
          Оформляется
        </span>
        <span className="text-ink-900 tabular mt-0.5 text-[21px] leading-tight font-bold">
          {itemsCount > 0 ? formatMoney(total) : '—'}
        </span>
        <span className="text-ink-500 mt-0.5 text-xs">
          {itemsCount > 0
            ? `${itemsCount} ${plural(itemsCount, ['позиция', 'позиции', 'позиций'])} · не отправлен`
            : 'Позиции ещё не выбраны'}
        </span>
      </span>
      <span
        className={cn(
          'w-full shrink-0 truncate px-3 py-1 text-center text-[13px] font-semibold text-white',
          DRAFT_BAR,
        )}
      >
        {mine ? `${holder} · вы` : holder}
      </span>
    </button>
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
        Свободен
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
      <span className="text-ink-600 text-[13px] font-medium">Создать заказ</span>
    </button>
  );
}
