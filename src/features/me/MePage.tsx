import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { Banknote, Clock, KeyRound, ReceiptText, ShoppingBag, Wallet } from 'lucide-react';
import { useState } from 'react';
import { useNavigate } from 'react-router';
import { expensesApi } from '@/api/expenses.api';
import { qk } from '@/api/keys';
import { ordersApi, type OrderListParams } from '@/api/pos.api';
import { meApi } from '@/api/shifts.api';
import type { OrderListItem, OrderStatus } from '@/api/types';
import {
  Avatar,
  Badge,
  Button,
  DataTable,
  EmptyState,
  PageHeader,
  Pagination,
  Panel,
  PeriodCard,
  StatCard,
  type Column,
} from '@/components/ui';
import { ChangePasswordModal } from '@/features/auth/ChangePasswordModal';
import { MyBalanceCard } from '@/features/expenses/salary';
import { useListState } from '@/hooks/useListState';
import { usePeriodParams } from '@/hooks/usePeriodParams';
import { t, tc, tRich } from '@/i18n';
import { cn } from '@/lib/cn';
import { formatDateTime, formatMoney, plural } from '@/lib/format';
import { ORDER_STATUS_LABELS, ORDER_TYPE_LABELS } from '@/lib/labels';
import { Permission } from '@/lib/permissions';
import { formatOrderNumber } from '@/lib/numbers';
import { useAuthStore, useCan } from '@/stores/auth.store';

const STATUS_TONE: Record<OrderStatus, 'success' | 'warning' | 'danger' | 'neutral'> = {
  PAID: 'success',
  OPEN: 'warning',
  CANCELLED: 'danger',
  MERGED: 'neutral',
  EXPENSE: 'neutral',
};

const percentLabel = (value: number) => String(Math.round(value * 100) / 100).replace('.', ',');

const columns: Column<OrderListItem>[] = [
  {
    key: 'number',
    header: t('Заказ'),
    cell: (row) => <span className="font-semibold text-ink-900 tabular">#{formatOrderNumber(row.number)}</span>,
  },
  {
    key: 'where',
    header: t('Где'),
    cell: (row) => (row.table ? row.table.name : ORDER_TYPE_LABELS[row.type]),
  },
  {
    key: 'createdAt',
    header: tc('время', 'Открыт'),
    cell: (row) => <span className="whitespace-nowrap text-ink-700 tabular">{formatDateTime(row.createdAt)}</span>,
  },
  {
    key: 'status',
    header: t('Статус'),
    cell: (row) => (
      <Badge size="sm" tone={STATUS_TONE[row.status]}>
        {ORDER_STATUS_LABELS[row.status]}
      </Badge>
    ),
  },
  {
    key: 'total',
    header: t('Сумма'),
    cell: (row) => <span className="font-semibold whitespace-nowrap text-ink-900 tabular">{formatMoney(row.total)}</span>,
  },
];

/**
 * Страница «Я»: who I am, how much I sold as a waiter for the period and —
 * when the role shows it («Отображение заработка официанта») — what I earned.
 * Money that comes off the pay (my meals) reads red, money earned green.
 */
export default function MePage() {
  const me = useAuthStore((state) => state.user);
  const canPos = useCan(Permission.PosAccess);
  const navigate = useNavigate();
  const { period, setPeriod } = usePeriodParams();
  const list = useListState({ limit: 10 });
  const [passwordOpen, setPasswordOpen] = useState(false);

  const stats = useQuery({
    queryKey: qk.meStats({ from: period.from, to: period.to }),
    queryFn: () => meApi.stats({ from: period.from, to: period.to }),
    placeholderData: keepPreviousData,
  });
  const data = stats.data;
  // Since the last payout: my meals, what I earned and when the payday is.
  const balance = useQuery({
    queryKey: qk.mySalary,
    queryFn: expensesApi.myBalance,
    enabled: me !== null && !me.isSuperadmin,
  });

  const orderParams: OrderListParams = {
    page: list.page,
    limit: list.limit,
    mine: true,
    from: period.from,
    to: period.to,
    sortBy: 'createdAt',
    sortOrder: 'DESC',
  };
  const orders = useQuery({
    queryKey: qk.orders({ ...orderParams, scope: 'me' }),
    queryFn: () => ordersApi.list(orderParams),
    placeholderData: keepPreviousData,
    enabled: canPos,
  });

  const roleName = me?.isSuperadmin ? t('Суперадмин') : (me?.role?.name ?? t('Без роли'));
  const loading = !data;

  return (
    <div className="flex flex-col gap-4">
      <PageHeader title={t('Я')} subtitle={t('Мои продажи и заработок')} />

      <Panel>
        <div className="flex flex-wrap items-center gap-4">
          <Avatar name={me?.fullName} size="lg" />
          <div className="min-w-0 flex-1">
            <p className="truncate text-[17px] font-semibold text-ink-900">{me?.fullName}</p>
            <p className="mt-0.5 text-[13px] text-ink-500">
              {tRich('{role} · логин {login}', {
                role: roleName,
                login: <span className="font-medium text-ink-700">{me?.login}</span>,
              })}
            </p>
          </div>
          {!me?.isSuperadmin && (
            <Button variant="secondary" leftIcon={<KeyRound className="size-4" />} onClick={() => setPasswordOpen(true)}>
              {t('Сменить пароль')}
            </Button>
          )}
        </div>
      </Panel>

      {balance.data && <MyBalanceCard balance={balance.data} />}

      <PeriodCard value={period} onChange={setPeriod} />

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          label={t('Оплаченные заказы')}
          icon={<ShoppingBag />}
          loading={loading}
          value={data ? data.ordersCount : '—'}
          hint={data ? t('Средний чек {sum}', { sum: formatMoney(data.averageCheck) }) : undefined}
        />
        <StatCard label={t('Продажи')} icon={<Banknote />} loading={loading} value={data ? formatMoney(data.revenue) : '—'} />
        <StatCard
          label={t('Ожидает оплаты')}
          icon={<Clock />}
          loading={loading}
          value={data ? formatMoney(data.pending.revenue) : '—'}
          hint={
            data
              ? `${data.pending.ordersCount} ${plural(data.pending.ordersCount, ['открытый заказ', 'открытых заказа', 'открытых заказов'])}`
              : undefined
          }
        />
        {data?.canSeeEarnings ? (
          <StatCard
            label={t('Мой заработок ({percent}%)', { percent: percentLabel(data.percent) })}
            icon={<Wallet />}
            tone="success"
            value={formatMoney(data.earnings ?? 0)}
            hint={
              data.expenses.amount > 0 ? (
                tRich('Питание {meals} · к выплате {payout}', {
                  meals: (
                    <span className="text-danger-600 tabular font-semibold">
                      −{formatMoney(data.expenses.amount)}
                    </span>
                  ),
                  payout: (
                    <span
                      className={cn(
                        'tabular font-semibold',
                        (data.payout ?? 0) < 0 ? 'text-danger-600' : 'text-success-700',
                      )}
                    >
                      {(data.payout ?? 0) < 0 ? '−' : ''}
                      {formatMoney(Math.abs(data.payout ?? 0))}
                    </span>
                  ),
                })
              ) : (data.pending.earnings ?? 0) > 0
                  ? t('ещё {sum} после оплаты открытых заказов', {
                      sum: formatMoney(data.pending.earnings ?? 0),
                    })
                  : t('{percent}% от продаж в зале без обслуживания', {
                      percent: percentLabel(data.percent),
                    })
            }
          />
        ) : (
          <StatCard
            label={t('Мой заработок')}
            icon={<Wallet />}
            loading={loading}
            value={<span className="text-ink-400">{t('Скрыт')}</span>}
            hint={t('Ваша роль не показывает заработок')}
          />
        )}
      </div>

      {canPos && (
        <Panel>
          <h2 className="mb-3 text-[15px] font-semibold text-ink-900">{t('Мои заказы')}</h2>
          <DataTable
            columns={columns}
            rows={orders.data?.items}
            rowKey={(row) => row.id}
            loading={orders.isLoading}
            fetching={orders.isPlaceholderData}
            numberedFrom={(list.page - 1) * list.limit}
            onRowClick={(row) => navigate(`/pos/order/${row.id}`)}
            empty={
              <EmptyState
                compact
                icon={<ReceiptText />}
                title={t('Нет заказов')}
                description={t('За выбранный период вы не обслуживали заказы.')}
              />
            }
          />
          <Pagination
            className="mt-4"
            page={list.page}
            limit={list.limit}
            total={orders.data?.total ?? 0}
            onPageChange={list.setPage}
            onLimitChange={list.setLimit}
          />
        </Panel>
      )}

      <ChangePasswordModal open={passwordOpen} onClose={() => setPasswordOpen(false)} />
    </div>
  );
}
