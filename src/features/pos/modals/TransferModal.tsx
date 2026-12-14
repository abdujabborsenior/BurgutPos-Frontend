import { useMutation } from '@tanstack/react-query';
import { ArrowLeftRight, Merge, UserRound } from 'lucide-react';
import { useState } from 'react';
import { toast } from 'sonner';
import { getErrorMessage } from '@/api/http';
import { ordersApi } from '@/api/pos.api';
import type { BoardOrder, BoardTable, OrderDetail } from '@/api/types';
import { Button, EmptyState, Modal, PageSpinner, Segmented, Select, useConfirm } from '@/components/ui';
import { t } from '@/i18n';
import { cn } from '@/lib/cn';
import { formatMoney } from '@/lib/format';
import { Permission } from '@/lib/permissions';
import { invalidateScopes } from '@/lib/realtime';
import { formatOrderNumber } from '@/lib/numbers';
import { useCan } from '@/stores/auth.store';
import { useBoard, useWaiters } from '../usePosData';

export interface TransferTarget {
  id: number;
  /** Daily order number shown to people. */
  number: number;
  type: OrderDetail['type'];
  tableId: number | null;
  waiterId: number | null;
  title: string;
  /** «Изменить стол» / «Изменить официанта»: just that, without the other tab. */
  mode?: 'table' | 'waiter';
}

function TransferForm({ order, onDone }: { order: TransferTarget; onDone: (updated: OrderDetail) => void }) {
  // «Сменить стол» moves the order; another waiter is «Управление чужими столами».
  const canMove = useCan(Permission.OrdersTransfer) && order.type === 'TABLE';
  const canAssign = useCan(Permission.OrdersManageAll);
  const [tab, setTab] = useState<'table' | 'waiter'>(order.mode ?? (canMove ? 'table' : 'waiter'));
  const [waiterId, setWaiterId] = useState<number | null>(order.waiterId);
  const board = useBoard();
  const waiters = useWaiters();
  const confirm = useConfirm();

  const done = (updated: OrderDetail, message: string) => {
    toast.success(message);
    invalidateScopes('board', 'counters', 'orders');
    onDone(updated);
  };

  const move = useMutation({
    mutationFn: (tableId: number) => ordersApi.move(order.id, tableId),
    onSuccess: (updated) =>
      done(updated, t('Заказ перенесён: {table}', { table: updated.table?.name ?? '' })),
    onError: (error) => toast.error(getErrorMessage(error)),
  });
  const merge = useMutation({
    mutationFn: (targetOrderId: number) => ordersApi.merge(order.id, targetOrderId),
    onSuccess: (updated) =>
      done(updated, t('Заказы объединены в #{number}', { number: formatOrderNumber(updated.number) })),
    onError: (error) => toast.error(getErrorMessage(error)),
  });
  const changeWaiter = useMutation({
    mutationFn: (id: number) => ordersApi.changeWaiter(order.id, id),
    onSuccess: (updated) =>
      done(updated, t('Официант: {name}', { name: updated.waiter?.fullName ?? '—' })),
    onError: (error) => toast.error(getErrorMessage(error)),
  });
  const pending = move.isPending || merge.isPending || changeWaiter.isPending;

  const askMerge = async (target: BoardOrder, table: BoardTable) => {
    const params = {
      number: formatOrderNumber(order.number),
      target: formatOrderNumber(target.number),
      table: table.name,
      amount: formatMoney(target.total),
      from: order.title,
    };
    const ok = await confirm({
      title: t('Объединить с заказом #{number}?', { number: params.target }),
      description:
        // A colleague's bill has no sum here: the question goes without it.
        target.total === null
          ? table.id === order.tableId
            ? t('Все позиции заказа #{number} перейдут в заказ #{target} за этим же столом.', params)
            : t(
                'Все позиции заказа #{number} перейдут в заказ стола «{table}». Стол «{from}» освободится.',
                params,
              )
          : table.id === order.tableId
            ? t('Все позиции заказа #{number} перейдут в заказ #{target} ({amount} сум) за этим же столом.', params)
            : t(
                'Все позиции заказа #{number} перейдут в заказ стола «{table}» ({amount} сум). Стол «{from}» освободится.',
                params,
              ),
      confirmText: t('Объединить'),
    });
    if (ok) merge.mutate(target.id);
  };

  // Computers without the internet may each have opened an order at this table.
  const ownTable = board.data?.flatMap((hall) => hall.tables).find((table) => table.id === order.tableId);
  const neighbours = [ownTable?.order, ...(ownTable?.otherOrders ?? [])].filter(
    (other): other is BoardOrder => Boolean(other) && other?.id !== order.id,
  );

  return (
    <div className="flex flex-col gap-5">
      {canMove && canAssign && !order.mode && (
        <Segmented
          value={tab}
          onChange={setTab}
          items={[
            { value: 'table', label: t('Другой стол'), icon: <ArrowLeftRight /> },
            { value: 'waiter', label: t('Другой официант'), icon: <UserRound /> },
          ]}
        />
      )}

      {tab === 'table' ? (
        board.isLoading ? (
          <PageSpinner />
        ) : (
          <div className="flex max-h-[55vh] flex-col gap-5 overflow-y-auto pr-1 scrollbar-thin">
            <p className="text-[13px] text-ink-500">
              {t('Выберите свободный стол для переноса или занятый — чтобы объединить заказы.')}
            </p>
            {ownTable &&
              neighbours.map((other) => (
                <div
                  key={other.id}
                  className="border-warning-200 bg-warning-50 text-warning-700 flex flex-wrap items-center gap-3 rounded-xl border px-3.5 py-2.5 text-[13px]"
                >
                  <p className="min-w-0 flex-1 font-medium">
                    {other.total === null
                      ? t('За этим столом есть ещё заказ: #{number}', {
                          number: formatOrderNumber(other.number),
                        })
                      : t('За этим столом есть ещё заказ: #{number}, {amount} сум', {
                          number: formatOrderNumber(other.number),
                          amount: formatMoney(other.total),
                        })}
                  </p>
                  <Button
                    size="sm"
                    variant="secondary"
                    leftIcon={<Merge className="size-4" />}
                    disabled={pending}
                    onClick={() => void askMerge(other, ownTable)}
                  >
                    {t('Объединить')}
                  </Button>
                </div>
              ))}
            {board.data?.map((hall) => (
              <div key={hall.id}>
                <p className="mb-2 text-xs font-semibold tracking-[0.06em] text-ink-500 uppercase">{hall.name}</p>
                <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 md:grid-cols-4">
                  {hall.tables.map((table) => {
                    const current = table.id === order.tableId;
                    const occupied = Boolean(table.order);
                    return (
                      <button
                        key={table.id}
                        type="button"
                        disabled={current || pending}
                        onClick={() => {
                          if (table.order) void askMerge(table.order, table);
                          else move.mutate(table.id);
                        }}
                        className={cn(
                          'flex h-16 flex-col items-center justify-center rounded-xl border px-2 text-center transition-colors disabled:cursor-not-allowed',
                          current
                            ? 'border-brand-800 bg-brand-900 text-white'
                            : occupied
                              ? 'border-ink-200 bg-ink-50 text-ink-700 hover:border-brand-300'
                              : 'border-ink-200 bg-white text-ink-900 hover:border-brand-400 hover:bg-brand-50',
                        )}
                      >
                        <span className="truncate text-[13px] font-semibold">{table.name}</span>
                        <span className={cn('mt-0.5 flex items-center gap-1 text-[11px]', current ? 'text-brand-200' : 'text-ink-500')}>
                          {current ? t('текущий') : occupied ? (
                            <>
                              <Merge className="size-3" /> #{formatOrderNumber(table.order?.number)}
                            </>
                          ) : (
                            t('свободен')
                          )}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>
        )
      ) : waiters.isLoading ? (
        <PageSpinner />
      ) : !waiters.data?.length ? (
        <EmptyState
          compact
          title={t('Нет официантов')}
          description={t('Назначьте сотрудникам роль с правом «Создание заказа».')}
        />
      ) : (
        <div className="flex flex-col gap-4">
          <Select
            label={t('Официант')}
            value={waiterId}
            onChange={setWaiterId}
            placeholder={t('Выберите официанта')}
            options={waiters.data.map((waiter) => ({ value: waiter.id, label: waiter.fullName, hint: waiter.roleName ?? undefined }))}
          />
          <Button
            disabled={!waiterId || waiterId === order.waiterId}
            loading={changeWaiter.isPending}
            onClick={() => waiterId && changeWaiter.mutate(waiterId)}
          >
            {t('Назначить официанта')}
          </Button>
        </div>
      )}
    </div>
  );
}

export function TransferModal({
  order,
  onClose,
  onTransferred,
}: {
  order: TransferTarget | null;
  onClose: () => void;
  onTransferred?: (order: OrderDetail) => void;
}) {
  return (
    <Modal
      open={order !== null}
      onClose={onClose}
      size="lg"
      icon={order?.mode === 'waiter' ? <UserRound /> : <ArrowLeftRight />}
      title={
        order?.mode === 'table'
          ? t('Изменить стол · заказ #{number}', { number: formatOrderNumber(order.number) })
          : order?.mode === 'waiter'
            ? t('Изменить официанта · заказ #{number}', { number: formatOrderNumber(order.number) })
            : t('Перенос заказа #{number}', { number: formatOrderNumber(order?.number) })
      }
      description={order?.title}
    >
      {order && (
        <TransferForm
          key={order.id}
          order={order}
          onDone={(updated) => {
            onTransferred?.(updated);
            onClose();
          }}
        />
      )}
    </Modal>
  );
}
