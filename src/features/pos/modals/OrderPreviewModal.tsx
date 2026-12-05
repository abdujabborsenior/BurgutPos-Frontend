import { useQuery } from '@tanstack/react-query';
import { Eye, LockKeyhole } from 'lucide-react';
import { getErrorMessage } from '@/api/http';
import { qk } from '@/api/keys';
import { ordersApi } from '@/api/pos.api';
import type { OrderDetail } from '@/api/types';
import { Badge, Button, EmptyState, Modal, PageSpinner } from '@/components/ui';
import { formatDuration, formatMoney, formatShortDateTime } from '@/lib/format';
import { ORDER_TYPE_LABELS } from '@/lib/labels';
import { SentLines, TotalsBlock } from '../components/OrderLines';

export interface PreviewTarget {
  id: number;
  title: string;
}

function totalsRows(order: OrderDetail) {
  return [
    { label: 'Сумма позиций', value: formatMoney(order.subtotal) },
    ...(order.discountAmount > 0
      ? [{ label: 'Скидка', value: `−${formatMoney(order.discountAmount)}`, tone: 'danger' as const }]
      : []),
    ...(order.serviceAmount > 0
      ? [{ label: `Обслуживание ${order.servicePercent}%`, value: formatMoney(order.serviceAmount) }]
      : []),
    ...(order.deliveryFee > 0 ? [{ label: 'Доставка', value: formatMoney(order.deliveryFee) }] : []),
  ];
}

/**
 * «Просмотр заказа»: what is on the table and how much it costs — without
 * opening the order (no lock is taken, nothing can be changed).
 */
export function OrderPreviewModal({ target, onClose }: { target: PreviewTarget | null; onClose: () => void }) {
  const query = useQuery({
    queryKey: qk.order(target?.id ?? 0),
    queryFn: () => ordersApi.get(target?.id ?? 0),
    enabled: target !== null,
  });
  const order = query.data;

  return (
    <Modal
      open={target !== null}
      onClose={onClose}
      size="md"
      icon={<Eye />}
      title={target ? `Просмотр · ${target.title}` : 'Просмотр заказа'}
      description={
        order
          ? `#${order.number} · ${ORDER_TYPE_LABELS[order.type]} · открыт ${formatShortDateTime(order.createdAt)} · ${formatDuration(order.createdAt)}`
          : undefined
      }
      footer={
        <Button variant="secondary" onClick={onClose}>
          Закрыть
        </Button>
      }
    >
      {query.isLoading ? (
        <PageSpinner />
      ) : query.isError || !order ? (
        <EmptyState compact title="Не удалось загрузить заказ" description={getErrorMessage(query.error)} />
      ) : (
        <div className="flex flex-col gap-4">
          <div className="flex flex-wrap items-center gap-2 text-xs">
            <Badge tone="brand" size="sm">
              {order.waiter ? order.waiter.fullName : 'Без официанта'}
            </Badge>
            {order.guests ? <Badge size="sm">Гостей: {order.guests}</Badge> : null}
            {order.precheckAt && (
              <Badge tone="warning" size="sm" dot>
                Счёт выдан {formatShortDateTime(order.precheckAt)}
              </Badge>
            )}
            {order.lock && (
              <Badge tone="warning" size="sm">
                <LockKeyhole className="size-3" /> Открыт: {order.lock.user.fullName}
              </Badge>
            )}
          </div>
          <div className="max-h-[50vh] overflow-y-auto pr-1 scrollbar-thin">
            <SentLines items={order.items} canCancel={false} onCancel={() => undefined} />
          </div>
          <div className="border-t border-ink-100 pt-3">
            <TotalsBlock rows={totalsRows(order)} total={order.total} />
          </div>
        </div>
      )}
    </Modal>
  );
}
