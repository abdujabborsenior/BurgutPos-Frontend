import { useQuery } from '@tanstack/react-query';
import { Eye, EyeOff, LockKeyhole } from 'lucide-react';
import { getErrorMessage } from '@/api/http';
import { qk } from '@/api/keys';
import { ordersApi } from '@/api/pos.api';
import type { OrderMoney, OrderPreview } from '@/api/types';
import { Badge, Button, EmptyState, Modal, PageSpinner } from '@/components/ui';
import { t } from '@/i18n';
import { formatDuration, formatMoney, formatShortDateTime } from '@/lib/format';
import { ORDER_TYPE_LABELS } from '@/lib/labels';
import { formatOrderNumber } from '@/lib/numbers';
import { SentLines, TotalsBlock } from '../components/OrderLines';

export interface PreviewTarget {
  id: number;
  title: string;
}

/** The sums, when they were sent: one's own order or the superadmin. */
const hasMoney = (order: OrderPreview): order is OrderPreview & OrderMoney => order.total !== null;

function totalsRows(order: OrderPreview & OrderMoney) {
  return [
    { label: t('Сумма позиций'), value: formatMoney(order.subtotal) },
    ...(order.discountAmount > 0
      ? [{ label: t('Скидка'), value: `−${formatMoney(order.discountAmount)}`, tone: 'danger' as const }]
      : []),
    ...(order.serviceAmount > 0
      ? [
          {
            label: t('Обслуживание {percent}%', { percent: order.servicePercent }),
            value: formatMoney(order.serviceAmount),
          },
        ]
      : []),
    ...(order.deliveryFee > 0 ? [{ label: t('Доставка'), value: formatMoney(order.deliveryFee) }] : []),
  ];
}

/**
 * «Просмотр заказа»: what is on the table — without opening the order (no
 * lock is taken, nothing can be changed). How much it costs is shown only to
 * the employee it belongs to and to the superadmin.
 */
export function OrderPreviewModal({ target, onClose }: { target: PreviewTarget | null; onClose: () => void }) {
  const query = useQuery({
    queryKey: qk.orderPreview(target?.id ?? 0),
    queryFn: () => ordersApi.preview(target?.id ?? 0),
    enabled: target !== null,
  });
  const order = query.data;

  return (
    <Modal
      open={target !== null}
      onClose={onClose}
      size="md"
      icon={<Eye />}
      title={target ? t('Просмотр · {title}', { title: target.title }) : t('Просмотр заказа')}
      description={
        order
          ? t('#{number} · {type} · открыт {time} · {duration}', {
              number: formatOrderNumber(order.number),
              type: ORDER_TYPE_LABELS[order.type],
              time: formatShortDateTime(order.createdAt),
              duration: formatDuration(order.createdAt),
            })
          : undefined
      }
      footer={
        <Button variant="secondary" onClick={onClose}>
          {t('Закрыть')}
        </Button>
      }
    >
      {query.isLoading ? (
        <PageSpinner />
      ) : query.isError || !order ? (
        <EmptyState compact title={t('Не удалось загрузить заказ')} description={getErrorMessage(query.error)} />
      ) : (
        <div className="flex flex-col gap-4">
          <div className="flex flex-wrap items-center gap-2 text-xs">
            <Badge tone="brand" size="sm">
              {order.waiter ? order.waiter.fullName : t('Без официанта')}
            </Badge>
            {order.guests ? (
              <Badge size="sm">{t('Гостей: {count}', { count: order.guests })}</Badge>
            ) : null}
            {order.precheckAt && (
              <Badge tone="warning" size="sm" dot>
                {t('Счёт выдан {time}', { time: formatShortDateTime(order.precheckAt) })}
              </Badge>
            )}
            {order.lock && (
              <Badge tone="warning" size="sm">
                <LockKeyhole className="size-3" /> {t('Открыт: {name}', { name: order.lock.user.fullName })}
              </Badge>
            )}
          </div>
          <div className="max-h-[50vh] overflow-y-auto pr-1 scrollbar-thin">
            <SentLines items={order.items} canCancel={false} onCancel={() => undefined} />
          </div>
          <div className="border-t border-ink-100 pt-3">
            {hasMoney(order) ? (
              <TotalsBlock rows={totalsRows(order)} total={order.total} />
            ) : (
              <p className="text-ink-500 flex items-center gap-2 text-[13px]">
                <EyeOff className="size-4 shrink-0" />
                {t('Сумму видит только сотрудник, который ведёт этот заказ')}
              </p>
            )}
          </div>
        </div>
      )}
    </Modal>
  );
}
