import { LayoutGrid, MapPin } from 'lucide-react';
import { useMemo } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router';
import { toast } from 'sonner';
import type { BoardTable } from '@/api/types';
import { Button, EmptyState, PageSpinner, Segmented, type SegmentItem } from '@/components/ui';
import { t } from '@/i18n';
import { Permission } from '@/lib/permissions';
import { useAuthStore, useCan } from '@/stores/auth.store';
import { eatInTone } from './components/boardTone';
import { BoardLegend, DraftTableCard, FreeTableCard, OrderCard } from './components/OrderCard';
import { useOrderDialogs } from './components/OrderDialogs';
import { ShiftBanner } from './components/ShiftBanner';
import { useBoard, useShiftStatus } from './usePosData';

type Filter = 'all' | 'open' | 'mine' | `hall:${number}`;

/** A table someone is placing an order for is taken just like one with an order. */
const isBusy = (table: BoardTable) => Boolean(table.order ?? table.draft);
/** Usually one; computers without the internet may each have opened an order at one table. */
const ordersOf = (table: BoardTable) => (table.order ? [table.order, ...(table.otherOrders ?? [])] : []);
const isMine = (table: BoardTable, meId: number | undefined) =>
  table.order
    ? ordersOf(table).some((order) => order.waiter?.id === meId)
    : table.draft?.user.id === meId;

/** One of several orders at one table, so nobody takes it for the only one. */
function SharedTableMark({ index, count }: { index: number; count: number }) {
  return (
    <span className="bg-warning-50 text-warning-700 mt-1 inline-flex items-center rounded-full px-2 py-0.5 text-[11px] font-semibold">
      {t('Заказ {index} из {count} за столом', { index, count })}
    </span>
  );
}

export default function TablesBoardPage() {
  const { data: halls, isLoading } = useBoard();
  const { data: shift } = useShiftStatus();
  const me = useAuthStore((state) => state.user);
  const canCreate = useCan(Permission.OrdersCreate);
  const canManageHalls = useCan(Permission.AdminManage);
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const filter = (params.get('filter') as Filter | null) ?? 'all';
  const { actionsFor, lockedName, dialogs } = useOrderDialogs();

  const stats = useMemo(() => {
    const all = halls?.flatMap((hall) => hall.tables) ?? [];
    return {
      open: all.filter(isBusy).length,
      mine: all.filter((table) => isMine(table, me?.id)).length,
      perHall: new Map(halls?.map((hall) => [hall.id, hall.tables.filter(isBusy).length])),
    };
  }, [halls, me?.id]);

  const visibleHalls = useMemo(() => {
    if (!halls) return [];
    return halls
      .filter((hall) => !filter.startsWith('hall:') || hall.id === Number(filter.slice(5)))
      .map((hall) => ({
        ...hall,
        tables: hall.tables.filter((table) => {
          if (filter === 'open') return isBusy(table);
          if (filter === 'mine') return isMine(table, me?.id);
          return true;
        }),
      }))
      .filter((hall) => hall.tables.length > 0);
  }, [halls, filter, me?.id]);

  const items: SegmentItem<Filter>[] = [
    { value: 'all', label: t('Все'), count: stats.open || undefined },
    { value: 'open', label: t('Открытые столы'), count: stats.open || undefined },
    { value: 'mine', label: t('Мои заказы'), count: stats.mine || undefined },
    ...(halls ?? []).map((hall) => ({
      value: `hall:${hall.id}` as Filter,
      label: hall.name,
      count: stats.perHall.get(hall.id) || undefined,
    })),
  ];

  const openFreeTable = (tableId: number) => {
    if (!canCreate) {
      toast.warning(t('У вас нет права создавать заказы'));
      return;
    }
    if (!shift) {
      toast.warning(t('Смена не открыта. Откройте смену, чтобы принимать заказы'));
      return;
    }
    navigate(`/pos/order/new?type=TABLE&tableId=${tableId}`);
  };

  if (isLoading) return <PageSpinner />;

  if (!halls?.length) {
    return (
      <EmptyState
        className="min-h-[60vh]"
        icon={<MapPin />}
        title={t('Залы и столы ещё не настроены')}
        description={t('Создайте залы и добавьте в них столы — после этого они появятся здесь.')}
        action={
          canManageHalls && (
            <Link to="/halls/halls">
              <Button>{t('Настроить залы')}</Button>
            </Link>
          )
        }
      />
    );
  }

  return (
    <div className="flex flex-col gap-5">
      <ShiftBanner />
      <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3">
        <Segmented
          items={items}
          value={filter}
          onChange={(value) =>
            setParams(
              (current) => {
                const next = new URLSearchParams(current);
                if (value === 'all') next.delete('filter');
                else next.set('filter', value);
                return next;
              },
              { replace: true },
            )
          }
        />
        <BoardLegend />
      </div>

      {visibleHalls.length === 0 ? (
        <EmptyState
          icon={<LayoutGrid />}
          title={filter === 'mine' ? t('У вас нет открытых заказов') : t('Нет занятых столов')}
          description={t('Все столы свободны.')}
        />
      ) : (
        visibleHalls.map((hall) => (
          <section key={hall.id}>
            <h2 className="text-ink-700 mb-3 flex items-center gap-2.5 text-[13px] font-bold tracking-[0.06em] uppercase">
              {hall.name}
              {(stats.perHall.get(hall.id) ?? 0) > 0 && (
                <span className="bg-brand-50 text-brand-800 tabular rounded-md px-1.5 py-0.5 text-[11px] font-bold">
                  {stats.perHall.get(hall.id)}
                </span>
              )}
            </h2>
            <div className="grid grid-cols-[repeat(auto-fill,minmax(200px,1fr))] gap-3">
              {hall.tables.map((table) =>
                table.order ? (
                  ordersOf(table).map((order, index, all) => (
                    <OrderCard
                      key={order.id}
                      title={table.name}
                      number={order.number}
                      createdAt={order.createdAt}
                      total={order.total}
                      tone={eatInTone(order)}
                      printCount={order.precheckCount}
                      precheckAt={order.precheckAt}
                      removedCount={order.removedCount}
                      footer={order.waiter?.fullName ?? t('Без официанта')}
                      lockedBy={lockedName(order.lock?.user ?? null)}
                      extra={all.length > 1 && <SharedTableMark index={index + 1} count={all.length} />}
                      actions={actionsFor({
                        id: order.id,
                        number: order.number,
                        type: 'TABLE',
                        total: order.total,
                        title: table.name,
                        tableId: table.id,
                        waiterId: order.waiter?.id ?? null,
                        lockedBy: order.lock?.user ?? null,
                      })}
                    />
                  ))
                ) : table.draft ? (
                  <DraftTableCard
                    key={table.id}
                    name={table.name}
                    itemsCount={table.draft.itemsCount}
                    total={table.draft.total}
                    holder={table.draft.user.fullName}
                    mine={table.draft.user.id === me?.id}
                    onClick={() => openFreeTable(table.id)}
                  />
                ) : (
                  <FreeTableCard
                    key={table.id}
                    name={table.name}
                    onClick={() => openFreeTable(table.id)}
                  />
                ),
              )}
            </div>
          </section>
        ))
      )}
      {dialogs}
    </div>
  );
}
