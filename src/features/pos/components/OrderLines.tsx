import { ChevronDown, MessageSquare, Minus, Plus, ShoppingBag, Undo2, X } from 'lucide-react';
import { useState } from 'react';
import type { OrderPreviewLine } from '@/api/types';
import { IconButton } from '@/components/ui';
import { t } from '@/i18n';
import { cn } from '@/lib/cn';
import { DISH_UNIT_LABELS, FRACTIONAL_DISH_UNITS } from '@/lib/labels';
import { formatMoney, formatQty, formatTime, plural } from '@/lib/format';
import type { CartLine } from '@/stores/cart.store';
import type { OrderLinesView } from '@/stores/ui.store';

/** «С собой» on a line: orange, the colour of everything that leaves the venue. */
export function TakeawayMark({ className }: { className?: string }) {
  return (
    <span
      className={cn(
        'inline-flex shrink-0 items-center gap-1 rounded-md bg-togo-50 px-1.5 py-0.5 text-[11px] font-semibold text-togo-600 ring-1 ring-togo-500/25',
        className,
      )}
      title={t('С собой — без обслуживания')}
    >
      <ShoppingBag className="size-3" />
      {t('С собой')}
    </span>
  );
}

/**
 * «Режим «С собой»» in the corner of the order panel: lines added while it is
 * on are taken away — no service charge, the kitchen packs them.
 */
export function TakeawayModeButton({ on, onChange }: { on: boolean; onChange: (on: boolean) => void }) {
  return (
    <button
      type="button"
      aria-pressed={on}
      onClick={() => onChange(!on)}
      title={on ? t('Выключить режим «С собой»') : t('Включить режим «С собой» (новые позиции)')}
      className={cn(
        'inline-flex h-9 shrink-0 items-center gap-1.5 rounded-xl px-3 text-[13px] font-semibold transition-colors',
        on
          ? 'bg-togo-500 text-white shadow-[0_1px_2px_rgb(18_16_72/0.15)] hover:bg-togo-600'
          : 'border border-ink-200 bg-white text-ink-800 shadow-[0_1px_2px_rgb(18_16_72/0.05)] hover:border-togo-500/50 hover:text-togo-600',
      )}
    >
      <ShoppingBag className="size-4" />
      {t('С собой')}
    </button>
  );
}

/** One row of the sent lines: a line, or same dish lines merged («Объединить одинаковые»). */
interface SentRow<T extends OrderPreviewLine> {
  key: string;
  /** The lines behind the row, oldest first; the last one is what «Отменить» takes from. */
  lines: T[];
  quantity: number;
  /** null — a colleague's order looked at without its sums. */
  total: number | null;
}

const sameDishKey = (item: OrderPreviewLine) =>
  `${item.dishId}|${item.price}|${item.takeaway}|${item.comment ?? ''}`;
const byTime = (a: OrderPreviewLine, b: OrderPreviewLine) =>
  a.createdAt.localeCompare(b.createdAt) || a.id - b.id;

function toRows<T extends OrderPreviewLine>(items: T[], merge: boolean): SentRow<T>[] {
  const groups = new Map<string, T[]>();
  for (const item of [...items].sort(byTime)) {
    const key = merge ? sameDishKey(item) : String(item.id);
    groups.set(key, [...(groups.get(key) ?? []), item]);
  }
  return [...groups.entries()].map(([key, lines]) => ({
    key,
    lines,
    quantity: Math.round(lines.reduce((sum, line) => sum + line.quantity, 0) * 1000) / 1000,
    total: lines.some((line) => line.total === null)
      ? null
      : lines.reduce((sum, line) => sum + (line.total ?? 0), 0),
  }));
}

/** Rows in the chosen order: by the latest addition behind each row. */
const sortRows = <T extends OrderPreviewLine>(rows: SentRow<T>[], oldestFirst: boolean) =>
  [...rows].sort((a, b) => {
    const order = byTime(a.lines[a.lines.length - 1], b.lines[b.lines.length - 1]);
    return oldestFirst ? order : -order;
  });

export function SentLines<T extends OrderPreviewLine>({
  items,
  canCancel,
  onCancel,
  view,
  onViewChange,
}: {
  items: T[];
  canCancel: boolean;
  onCancel: (item: T) => void;
  /** The order screen's ⋮ options; without them — as sent, cancelled folded away. */
  view?: OrderLinesView;
  onViewChange?: (patch: Partial<OrderLinesView>) => void;
}) {
  const [localCancelled, setLocalCancelled] = useState(false);
  const oldestFirst = view?.oldestFirst ?? true;
  const showCancelled = view ? view.showCancelled : localCancelled;
  const toggleCancelled = () =>
    onViewChange ? onViewChange({ showCancelled: !showCancelled }) : setLocalCancelled((value) => !value);

  const rows = sortRows(
    toRows(
      items.filter((item) => item.status === 'ACTIVE'),
      view?.mergeSame ?? false,
    ),
    oldestFirst,
  );
  const cancelled = items
    .filter((item) => item.status === 'CANCELLED')
    .sort((a, b) => {
      const order = (a.cancelledAt ?? '').localeCompare(b.cancelledAt ?? '') || a.id - b.id;
      return oldestFirst ? order : -order;
    });

  return (
    <div>
      {rows.map((row) => {
        const last = row.lines[row.lines.length - 1];
        const merged = row.lines.length > 1;
        return (
          <div key={row.key} className="group flex items-start gap-3 border-b border-ink-100 py-2.5 last:border-0">
            <div className="min-w-0 flex-1">
              <p className="flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-[14px] leading-snug font-medium text-ink-900">
                {last.name}
                {last.takeaway && <TakeawayMark />}
              </p>
              <p className="mt-0.5 text-xs text-ink-500 tabular">
                {formatQty(row.quantity)} {DISH_UNIT_LABELS[last.unit]}
                {last.price !== null && ` × ${formatMoney(last.price)}`}
                <span className="text-ink-300"> · </span>
                {formatTime(last.createdAt)}
                {merged
                  ? ` · ${t('добавлено {count} {times}', {
                      count: row.lines.length,
                      times: plural(row.lines.length, ['раз', 'раза', 'раз']),
                    })}`
                  : last.createdBy
                    ? ` · ${last.createdBy.fullName}`
                    : ''}
              </p>
              {last.comment && <p className="mt-0.5 text-xs text-brand-700 italic">{last.comment}</p>}
            </div>
            {row.total !== null && (
              <span className="pt-0.5 text-[14px] font-semibold text-ink-900 tabular">{formatMoney(row.total)}</span>
            )}
            {canCancel && (
              <IconButton
                label={merged ? t('Отменить из последнего добавления') : t('Отменить позицию')}
                icon={<Undo2 />}
                size="xs"
                variant="danger"
                onClick={() => onCancel(last)}
              />
            )}
          </div>
        );
      })}
      {cancelled.length > 0 && (
        <div className="mt-2">
          <button
            type="button"
            aria-expanded={showCancelled}
            onClick={toggleCancelled}
            className="inline-flex items-center gap-1 text-xs font-semibold text-ink-500 hover:text-ink-800"
          >
            {t('Отменено ({count})', { count: cancelled.length })}
            <ChevronDown className={cn('size-3.5 transition-transform', showCancelled && 'rotate-180')} />
          </button>
          {showCancelled && (
            <ul className="mt-1.5 flex flex-col gap-1.5">
              {cancelled.map((item) => (
                <li key={item.id} className="rounded-lg bg-danger-50/60 px-2.5 py-1.5 text-xs">
                  <div className="flex justify-between gap-2">
                    <span className="text-ink-500 line-through">
                      {item.name} × {formatQty(item.quantity)}
                      {item.takeaway ? ` · ${t('с собой')}` : ''}
                    </span>
                    {item.total !== null && (
                      <span className="text-ink-500 line-through tabular">{formatMoney(item.total)}</span>
                    )}
                  </div>
                  <p className="mt-0.5 text-danger-700">
                    {item.cancelledAt ? `${formatTime(item.cancelledAt)} · ` : ''}
                    {item.cancelReason}
                    {item.cancelledBy ? ` · ${item.cancelledBy.fullName}` : ''}
                  </p>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </div>
  );
}

function Stepper({ line, onChange, onEdit }: { line: CartLine; onChange: (quantity: number) => void; onEdit: () => void }) {
  const fractional = FRACTIONAL_DISH_UNITS.includes(line.unit);
  const button =
    'flex size-8 items-center justify-center rounded-lg border border-ink-200 bg-white text-ink-700 transition-colors hover:border-brand-300 hover:text-brand-900';
  return (
    <div className="flex items-center gap-1">
      <button type="button" aria-label={t('Меньше')} className={button} onClick={() => onChange(fractional ? 0 : line.quantity - 1)}>
        <Minus className="size-3.5" />
      </button>
      <button
        type="button"
        onClick={onEdit}
        title={t('Изменить количество')}
        className="h-8 min-w-11 rounded-lg px-1.5 text-center text-[14px] font-bold text-ink-900 tabular hover:bg-white"
      >
        {formatQty(line.quantity)}
        {fractional && <span className="ml-0.5 text-[10px] font-medium text-ink-500">{DISH_UNIT_LABELS[line.unit]}</span>}
      </button>
      <button
        type="button"
        aria-label={t('Больше')}
        className={button}
        onClick={() => (fractional ? onEdit() : onChange(line.quantity + 1))}
      >
        <Plus className="size-3.5" />
      </button>
    </div>
  );
}

export function CartLines({
  lines,
  onQuantity,
  onEditQuantity,
  onComment,
  onRemove,
  onToggleTakeaway,
}: {
  lines: CartLine[];
  onQuantity: (line: CartLine, quantity: number) => void;
  onEditQuantity: (line: CartLine) => void;
  onComment: (line: CartLine, comment: string) => void;
  onRemove: (line: CartLine) => void;
  /** Eat-in orders only: a line can be switched to «С собой» and back. */
  onToggleTakeaway?: (line: CartLine) => void;
}) {
  const [commenting, setCommenting] = useState<string | null>(null);
  return (
    <div className="flex flex-col gap-2">
      {lines.map((line) => (
        <div
          key={line.key}
          className={cn(
            'rounded-xl p-2.5 ring-1',
            line.takeaway ? 'bg-togo-50/70 ring-togo-500/20' : 'bg-brand-50/70 ring-brand-100',
          )}
        >
          <div className="flex items-center gap-2">
            <p className="min-w-0 flex-1 text-[13.5px] leading-snug font-semibold text-ink-900">{line.name}</p>
            <Stepper line={line} onChange={(quantity) => onQuantity(line, quantity)} onEdit={() => onEditQuantity(line)} />
          </div>
          <div className="mt-1.5 flex items-center gap-2">
            {commenting === line.key ? (
              <input
                autoFocus
                maxLength={255}
                defaultValue={line.comment}
                placeholder={t('Комментарий для кухни')}
                onBlur={(event) => {
                  onComment(line, event.target.value.trim());
                  setCommenting(null);
                }}
                onKeyDown={(event) => {
                  if (event.key === 'Enter') (event.target as HTMLInputElement).blur();
                  if (event.key === 'Escape') setCommenting(null);
                }}
                className="h-7 min-w-0 flex-1 rounded-lg border border-brand-200 bg-white px-2 text-xs text-ink-900 focus:border-brand-500 focus:outline-none"
              />
            ) : (
              <button
                type="button"
                onClick={() => setCommenting(line.key)}
                className={cn(
                  'inline-flex min-w-0 flex-1 items-center gap-1 text-left text-xs',
                  line.comment ? 'font-medium text-brand-700 italic' : 'text-ink-500 hover:text-brand-700',
                )}
              >
                <MessageSquare className="size-3 shrink-0" />
                <span className="truncate">{line.comment || t('Комментарий')}</span>
              </button>
            )}
            {onToggleTakeaway && (
              <button
                type="button"
                aria-pressed={line.takeaway === true}
                onClick={() => onToggleTakeaway(line)}
                title={
                  line.takeaway
                    ? t('Вернуть в зал — с обслуживанием')
                    : t('С собой — без обслуживания')
                }
                className={cn(
                  'inline-flex shrink-0 items-center gap-1 rounded-md px-1.5 py-0.5 text-[11px] font-semibold transition-colors',
                  line.takeaway
                    ? 'bg-togo-500 text-white hover:bg-togo-600'
                    : 'text-ink-400 hover:bg-togo-50 hover:text-togo-600',
                )}
              >
                <ShoppingBag className="size-3" />
                {line.takeaway ? t('С собой') : <span className="sr-only">{t('С собой')}</span>}
              </button>
            )}
            <span className="text-[13px] font-semibold text-ink-900 tabular">{formatMoney(line.price * line.quantity)}</span>
            <button
              type="button"
              aria-label={t('Убрать из корзины')}
              onClick={() => onRemove(line)}
              className="rounded-md p-1 text-ink-400 hover:bg-danger-50 hover:text-danger-600"
            >
              <X className="size-3.5" />
            </button>
          </div>
        </div>
      ))}
    </div>
  );
}

export function TotalsBlock({
  rows,
  total,
  totalLabel = t('К оплате'),
}: {
  rows: { label: string; value: string; tone?: 'danger' | 'muted' }[];
  total: number;
  totalLabel?: string;
}) {
  return (
    <div className="flex flex-col gap-1.5">
      {rows.map((row) => (
        <div key={row.label} className="flex items-center justify-between text-[13px]">
          <span className="text-ink-500">{row.label}</span>
          <span className={cn('font-medium tabular', row.tone === 'danger' ? 'text-danger-600' : 'text-ink-800')}>{row.value}</span>
        </div>
      ))}
      <div className="mt-1 flex items-baseline justify-between border-t border-dashed border-ink-200 pt-2.5">
        <span className="text-sm font-semibold text-ink-700">{totalLabel}</span>
        <span className="text-[26px] leading-none font-bold tracking-[-0.02em] text-brand-950 tabular">{formatMoney(total)}</span>
      </div>
    </div>
  );
}
