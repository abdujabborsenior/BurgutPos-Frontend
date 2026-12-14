import { useQuery } from '@tanstack/react-query';
import {
  ArrowLeftRight,
  Ban,
  DoorOpen,
  HandCoins,
  History,
  LockKeyholeOpen,
  Merge,
  Percent,
  Plus,
  Printer,
  Receipt,
  Repeat,
  RotateCcw,
  Undo2,
  UserRound,
  Wallet,
} from 'lucide-react';
import { useState, type ReactNode } from 'react';
import { getErrorMessage } from '@/api/http';
import { qk } from '@/api/keys';
import { ordersApi } from '@/api/pos.api';
import type { OrderDetail, OrderHistoryEvent, OrderHistoryKind } from '@/api/types';
import { EmptyState, Modal, Skeleton } from '@/components/ui';
import { t } from '@/i18n';
import { cn } from '@/lib/cn';
import { dateKey, formatMoney, formatQty, formatShortDateTime, formatTime } from '@/lib/format';
import { DISH_UNIT_LABELS } from '@/lib/labels';
import { formatOrderNumber } from '@/lib/numbers';
import { PrintHistoryList } from '../components/PrintHistoryList';
import { orderTitle } from '../orderTitle';

type Tone = 'brand' | 'neutral' | 'success' | 'warning' | 'danger';

const KIND_VIEW: Record<OrderHistoryKind, { icon: ReactNode; tone: Tone }> = {
  opened: { icon: <DoorOpen />, tone: 'brand' },
  added: { icon: <Plus />, tone: 'brand' },
  removed: { icon: <Undo2 />, tone: 'danger' },
  precheck: { icon: <Printer />, tone: 'neutral' },
  receipt: { icon: <Receipt />, tone: 'neutral' },
  payment: { icon: <Wallet />, tone: 'success' },
  reversal: { icon: <RotateCcw />, tone: 'warning' },
  discount: { icon: <Percent />, tone: 'brand' },
  moved: { icon: <ArrowLeftRight />, tone: 'neutral' },
  merged: { icon: <Merge />, tone: 'neutral' },
  merged_into: { icon: <Merge />, tone: 'neutral' },
  waiter: { icon: <UserRound />, tone: 'neutral' },
  type: { icon: <Repeat />, tone: 'neutral' },
  unlocked: { icon: <LockKeyholeOpen />, tone: 'warning' },
  cancelled: { icon: <Ban />, tone: 'danger' },
  reopened: { icon: <RotateCcw />, tone: 'warning' },
  expense: { icon: <HandCoins />, tone: 'brand' },
  expense_cancelled: { icon: <Ban />, tone: 'danger' },
};

const TONE_CLASSES: Record<Tone, string> = {
  brand: 'bg-brand-50 text-brand-800 ring-brand-100',
  neutral: 'bg-ink-50 text-ink-600 ring-ink-150',
  success: 'bg-success-50 text-success-700 ring-success-100',
  warning: 'bg-warning-50 text-warning-700 ring-warning-100',
  danger: 'bg-danger-50 text-danger-700 ring-danger-100',
};

type OrderRef = Pick<OrderDetail, 'id' | 'number' | 'type' | 'table' | 'prints'>;

const subtitle = (order: OrderRef) =>
  order.type === 'TABLE' && order.table
    ? `${orderTitle(order)} · #${formatOrderNumber(order.number)}`
    : orderTitle(order);

/** `order = null` closes the modal; the last order stays on screen while it fades. */
function useShownOrder(order: OrderRef | null) {
  const [shown, setShown] = useState(order);
  if (order !== null && order !== shown) setShown(order);
  return shown;
}

/** «История печати чеков»: every bill and receipt printed for the order. */
export function PrintHistoryModal({
  order,
  onClose,
}: {
  order: OrderRef | null;
  onClose: () => void;
}) {
  const shown = useShownOrder(order);
  return (
    <Modal
      open={order !== null}
      onClose={onClose}
      size="md"
      icon={<Printer />}
      title={t('История печати чеков')}
      description={shown ? subtitle(shown) : undefined}
    >
      {shown && <PrintHistoryList prints={shown.prints} />}
    </Modal>
  );
}

/** «История сервиса»: who did what with the order, oldest first. */
export function OrderHistoryModal({
  order,
  onClose,
}: {
  order: OrderRef | null;
  onClose: () => void;
}) {
  const shown = useShownOrder(order);
  return (
    <Modal
      open={order !== null}
      onClose={onClose}
      size="lg"
      icon={<History />}
      title={t('История сервиса')}
      description={shown ? subtitle(shown) : undefined}
    >
      {shown && <Timeline orderId={shown.id} />}
    </Modal>
  );
}

function Timeline({ orderId }: { orderId: number }) {
  const query = useQuery({
    queryKey: qk.orderHistory(orderId),
    queryFn: () => ordersApi.history(orderId),
    // Opened to see what just happened: never trust a timeline cached minutes ago.
    staleTime: 0,
    refetchOnMount: 'always',
  });

  if (query.isLoading) {
    return (
      <div className="flex flex-col gap-4">
        {Array.from({ length: 4 }, (_, index) => (
          <Skeleton key={index} className="h-12 rounded-xl" />
        ))}
      </div>
    );
  }
  if (query.error || !query.data) {
    return (
      <EmptyState
        compact
        title={t('Не удалось загрузить историю')}
        description={getErrorMessage(query.error)}
      />
    );
  }

  // The time alone while the order stays within one day; the date once it does not.
  const events = query.data;
  const firstDay = events.length ? dateKey(new Date(events[0].at)) : '';
  return (
    <ol className="relative flex flex-col">
      {events.map((event, index) => (
        <Step
          key={`${event.at}-${event.kind}-${index}`}
          event={event}
          last={index === events.length - 1}
          sameDay={dateKey(new Date(event.at)) === firstDay}
        />
      ))}
    </ol>
  );
}

function Step({
  event,
  last,
  sameDay,
}: {
  event: OrderHistoryEvent;
  last: boolean;
  sameDay: boolean;
}) {
  const view = KIND_VIEW[event.kind];
  const negative = event.amount !== null && event.amount < 0;
  return (
    <li className="relative flex gap-3.5 pb-4 last:pb-0">
      {!last && (
        <span aria-hidden className="bg-ink-150 absolute top-9 bottom-0 left-[17px] w-px" />
      )}
      <span
        className={cn(
          'relative flex size-9 shrink-0 items-center justify-center rounded-full ring-1 [&_svg]:size-4',
          TONE_CLASSES[view.tone],
        )}
      >
        {view.icon}
      </span>
      <div className="min-w-0 flex-1 pt-1">
        <div className="flex items-baseline justify-between gap-3">
          <p className="text-ink-900 text-sm font-semibold">{event.title}</p>
          <time className="text-ink-500 tabular shrink-0 text-xs" dateTime={event.at}>
            {sameDay ? formatTime(event.at) : formatShortDateTime(event.at)}
          </time>
        </div>
        {event.detail && (
          <p className="text-ink-600 mt-0.5 text-[13px] leading-snug">{event.detail}</p>
        )}
        {event.lines.length > 0 && (
          <ul className="text-ink-700 mt-1.5 flex flex-col gap-0.5 text-[13px]">
            {event.lines.map((line, index) => (
              <li key={index} className="flex gap-1.5">
                <span className={cn('min-w-0 flex-1', negative && 'text-ink-500')}>
                  {line.name}
                  {line.takeaway && <span className="text-togo-600"> · {t('с собой')}</span>}
                  {line.comment && <span className="text-brand-700 italic"> · {line.comment}</span>}
                </span>
                <span className="tabular shrink-0 font-medium">
                  {formatQty(line.quantity)} {DISH_UNIT_LABELS[line.unit]}
                </span>
              </li>
            ))}
          </ul>
        )}
        <div className="mt-1 flex items-center justify-between gap-3 text-xs">
          <span className="text-ink-500">{event.actor ?? '—'}</span>
          {event.amount !== null && event.amount !== 0 && (
            <span
              className={cn(
                'tabular font-semibold',
                negative
                  ? 'text-danger-600'
                  : event.kind === 'payment'
                    ? 'text-success-700'
                    : 'text-ink-800',
              )}
            >
              {negative ? `−${formatMoney(-event.amount)}` : formatMoney(event.amount)}
            </span>
          )}
        </div>
      </div>
    </li>
  );
}
