import { useQuery } from '@tanstack/react-query';
import { MapPin, Phone, ShoppingBag, Truck, UtensilsCrossed } from 'lucide-react';
import { useLocation, useNavigate } from 'react-router';
import { toast } from 'sonner';
import { qk } from '@/api/keys';
import { ordersApi, type OrderListParams } from '@/api/pos.api';
import type { OrderType } from '@/api/types';
import { PageSpinner } from '@/components/ui';
import { t } from '@/i18n';
import { Permission } from '@/lib/permissions';
import { ORDER_STATUS_LABELS } from '@/lib/labels';
import { formatOrderNumber } from '@/lib/numbers';
import { useCan } from '@/stores/auth.store';
import { eatInTone } from './components/boardTone';
import { NewOrderCard, OrderCard } from './components/OrderCard';
import { useOrderDialogs } from './components/OrderDialogs';
import { ShiftBanner } from './components/ShiftBanner';
import { useShiftStatus } from './usePosData';

/**
 * `eatIn` — eaten here like at a table: coloured by what happened to the
 * order (busy / bill printed / something taken off); `togo` — the channel's orange.
 */
const CHANNELS: Record<
  string,
  { type: OrderType; title: string; icon: React.ReactNode; tone: 'togo' | 'eatIn' }
> = {
  '/pos/takeaway': { type: 'TAKEAWAY', title: t('С собой'), icon: <ShoppingBag />, tone: 'togo' },
  '/pos/delivery': { type: 'DELIVERY', title: t('Доставка'), icon: <Truck />, tone: 'togo' },
  '/pos/hall': { type: 'HALL', title: t('Зал'), icon: <UtensilsCrossed />, tone: 'eatIn' },
};

/**
 * Доска одного канала: плитка «Создать заказ» и открытые заказы рядом с ней.
 * Оплаченные и отменённые заказы живут в Отчёт → Заказы, где их можно
 * отфильтровать по периоду, типу и статусу.
 */
export default function ChannelOrdersPage() {
  const location = useLocation();
  const channel = CHANNELS[location.pathname] ?? CHANNELS['/pos/takeaway'];
  const navigate = useNavigate();
  const canCreate = useCan(Permission.OrdersCreate);
  const { data: shift } = useShiftStatus();
  const { actionsFor, lockedName, dialogs } = useOrderDialogs();

  const params: OrderListParams = {
    type: channel.type,
    status: 'OPEN',
    limit: 200,
    sortBy: 'createdAt',
    sortOrder: 'ASC',
  };
  const { data, isLoading } = useQuery({
    queryKey: qk.orders(params),
    queryFn: () => ordersApi.list(params),
    refetchInterval: 60_000,
  });

  const create = () => {
    if (!canCreate) {
      toast.warning(t('У вас нет права создавать заказы'));
      return;
    }
    if (!shift) {
      toast.warning(t('Смена не открыта. Откройте смену, чтобы принимать заказы'));
      return;
    }
    navigate(`/pos/order/new?type=${channel.type}`);
  };

  return (
    <div className="flex flex-col gap-5">
      <ShiftBanner />
      {isLoading ? (
        <PageSpinner />
      ) : (
        <div className="grid grid-cols-[repeat(auto-fill,minmax(220px,1fr))] gap-3">
          <NewOrderCard
            title={channel.title}
            icon={channel.icon}
            onClick={create}
            disabled={!canCreate || !shift}
            hint={!shift ? t('Смена не открыта') : undefined}
          />
          {data?.items.map((order) => (
            <OrderCard
              key={order.id}
              title={`#${formatOrderNumber(order.number)}`}
              number={order.number}
              createdAt={order.createdAt}
              total={order.total}
              hiddenTotal={ORDER_STATUS_LABELS[order.status]}
              tone={channel.tone === 'togo' ? 'togo' : eatInTone(order)}
              printCount={order.precheckCount}
              precheckAt={order.precheckAt}
              removedCount={order.removedCount}
              footer={order.waiter?.fullName ?? order.createdBy?.fullName ?? '—'}
              lockedBy={lockedName(order.lock?.user ?? null)}
              extra={
                channel.type === 'DELIVERY' && order.deliveryAddress ? (
                  <span className="text-ink-500 mt-0.5 flex max-w-full items-center gap-1 truncate px-2 text-[11px]">
                    <MapPin className="size-3 shrink-0" />
                    <span className="truncate">{order.deliveryAddress}</span>
                  </span>
                ) : order.customerName ? (
                  <span className="text-ink-500 mt-0.5 max-w-full truncate px-2 text-[11px]">
                    {order.customerName}
                  </span>
                ) : order.customerPhone ? (
                  <span className="text-ink-500 mt-0.5 flex items-center gap-1 text-[11px]">
                    <Phone className="size-3" /> {order.customerPhone}
                  </span>
                ) : null
              }
              actions={actionsFor({
                id: order.id,
                number: order.number,
                type: channel.type,
                total: order.total,
                title: order.customerName ?? t('Заказ #{number}', { number: formatOrderNumber(order.number) }),
                tableId: null,
                waiterId: order.waiter?.id ?? null,
                lockedBy: order.lock?.user ?? null,
              })}
            />
          ))}
        </div>
      )}
      {dialogs}
    </div>
  );
}
