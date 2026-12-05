import { ChevronDown, MessageSquare, Minus, Plus, ShoppingBag, Undo2, X } from 'lucide-react';
import { useState } from 'react';
import type { OrderItemView } from '@/api/types';
import { IconButton } from '@/components/ui';
import { cn } from '@/lib/cn';
import { DISH_UNIT_LABELS, FRACTIONAL_DISH_UNITS } from '@/lib/labels';
import { formatMoney, formatQty, formatTime } from '@/lib/format';
import type { CartLine } from '@/stores/cart.store';

/** «С собой» on a line: orange, the colour of everything that leaves the venue. */
export function TakeawayMark({ className }: { className?: string }) {
  return (
    <span
      className={cn(
        'inline-flex shrink-0 items-center gap-1 rounded-md bg-togo-50 px-1.5 py-0.5 text-[11px] font-semibold text-togo-600 ring-1 ring-togo-500/25',
        className,
      )}
      title="С собой — без обслуживания"
    >
      <ShoppingBag className="size-3" />С собой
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
      title={on ? 'Выключить режим «С собой»' : 'Включить режим «С собой» (новые позиции)'}
      className={cn(
        'inline-flex h-9 shrink-0 items-center gap-1.5 rounded-xl px-3 text-[13px] font-semibold transition-colors',
        on
          ? 'bg-togo-500 text-white shadow-[0_1px_2px_rgb(18_16_72/0.15)] hover:bg-togo-600'
          : 'border border-ink-200 bg-white text-ink-800 shadow-[0_1px_2px_rgb(18_16_72/0.05)] hover:border-togo-500/50 hover:text-togo-600',
      )}
    >
      <ShoppingBag className="size-4" />С собой
    </button>
  );
}

export function SentLines({
  items,
  canCancel,
  onCancel,
}: {
  items: OrderItemView[];
  canCancel: boolean;
  onCancel: (item: OrderItemView) => void;
}) {
  const [showCancelled, setShowCancelled] = useState(false);
  const active = items.filter((item) => item.status === 'ACTIVE');
  const cancelled = items.filter((item) => item.status === 'CANCELLED');
  return (
    <div>
      {active.map((item) => (
        <div key={item.id} className="group flex items-start gap-3 border-b border-ink-100 py-2.5 last:border-0">
          <div className="min-w-0 flex-1">
            <p className="flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-[14px] leading-snug font-medium text-ink-900">
              {item.name}
              {item.takeaway && <TakeawayMark />}
            </p>
            <p className="mt-0.5 text-xs text-ink-500 tabular">
              {formatQty(item.quantity)} {DISH_UNIT_LABELS[item.unit]} × {formatMoney(item.price)}
              <span className="text-ink-300"> · </span>
              {formatTime(item.createdAt)}
              {item.createdBy ? ` · ${item.createdBy.fullName}` : ''}
            </p>
            {item.comment && <p className="mt-0.5 text-xs text-brand-700 italic">{item.comment}</p>}
          </div>
          <span className="pt-0.5 text-[14px] font-semibold text-ink-900 tabular">{formatMoney(item.total)}</span>
          {canCancel && (
            <IconButton label="Отменить позицию" icon={<Undo2 />} size="xs" variant="danger" onClick={() => onCancel(item)} />
          )}
        </div>
      ))}
      {cancelled.length > 0 && (
        <div className="mt-2">
          <button
            type="button"
            onClick={() => setShowCancelled((value) => !value)}
            className="inline-flex items-center gap-1 text-xs font-semibold text-ink-500 hover:text-ink-800"
          >
            Отменено ({cancelled.length})
            <ChevronDown className={cn('size-3.5 transition-transform', showCancelled && 'rotate-180')} />
          </button>
          {showCancelled && (
            <ul className="mt-1.5 flex flex-col gap-1.5">
              {cancelled.map((item) => (
                <li key={item.id} className="rounded-lg bg-danger-50/60 px-2.5 py-1.5 text-xs">
                  <div className="flex justify-between gap-2">
                    <span className="text-ink-500 line-through">
                      {item.name} × {formatQty(item.quantity)}
                      {item.takeaway ? ' · с собой' : ''}
                    </span>
                    <span className="text-ink-500 line-through tabular">{formatMoney(item.total)}</span>
                  </div>
                  <p className="mt-0.5 text-danger-700">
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
      <button type="button" aria-label="Меньше" className={button} onClick={() => onChange(fractional ? 0 : line.quantity - 1)}>
        <Minus className="size-3.5" />
      </button>
      <button
        type="button"
        onClick={onEdit}
        title="Изменить количество"
        className="h-8 min-w-11 rounded-lg px-1.5 text-center text-[14px] font-bold text-ink-900 tabular hover:bg-white"
      >
        {formatQty(line.quantity)}
        {fractional && <span className="ml-0.5 text-[10px] font-medium text-ink-500">{DISH_UNIT_LABELS[line.unit]}</span>}
      </button>
      <button
        type="button"
        aria-label="Больше"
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
                placeholder="Комментарий для кухни"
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
                <span className="truncate">{line.comment || 'Комментарий'}</span>
              </button>
            )}
            {onToggleTakeaway && (
              <button
                type="button"
                aria-pressed={line.takeaway === true}
                onClick={() => onToggleTakeaway(line)}
                title={line.takeaway ? 'Вернуть в зал — с обслуживанием' : 'С собой — без обслуживания'}
                className={cn(
                  'inline-flex shrink-0 items-center gap-1 rounded-md px-1.5 py-0.5 text-[11px] font-semibold transition-colors',
                  line.takeaway
                    ? 'bg-togo-500 text-white hover:bg-togo-600'
                    : 'text-ink-400 hover:bg-togo-50 hover:text-togo-600',
                )}
              >
                <ShoppingBag className="size-3" />
                {line.takeaway ? 'С собой' : <span className="sr-only">С собой</span>}
              </button>
            )}
            <span className="text-[13px] font-semibold text-ink-900 tabular">{formatMoney(line.price * line.quantity)}</span>
            <button
              type="button"
              aria-label="Убрать из корзины"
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
  totalLabel = 'К оплате',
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
