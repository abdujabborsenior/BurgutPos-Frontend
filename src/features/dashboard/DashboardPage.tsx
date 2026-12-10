import { keepPreviousData, useQuery } from '@tanstack/react-query';
import {
  Banknote,
  ChefHat,
  ChevronLeft,
  HandCoins,
  ChevronRight,
  Clock,
  Crown,
  Receipt,
  ShoppingBag,
  TrendingUp,
  Users,
  Wallet,
} from 'lucide-react';
import { useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { dashboardApi } from '@/api/analytics.api';
import { qk } from '@/api/keys';
import { Card, CardHeader, EmptyState, Skeleton, StatCard } from '@/components/ui';
import { t } from '@/i18n';
import { cn } from '@/lib/cn';
import {
  formatDateKey,
  formatDayMonth,
  formatMoney,
  formatPercent,
  formatQty,
  plural,
  shiftDateKey,
  todayKey,
} from '@/lib/format';

const PERIODS = [3, 7, 10, 20, 30] as const;

function DayPicker({ value, onChange }: { value: string; onChange: (value: string) => void }) {
  const today = todayKey();
  return (
    <div className="border-ink-200 flex items-center gap-1 rounded-xl border bg-white p-0.5">
      <button
        type="button"
        aria-label={t('Предыдущий день')}
        onClick={() => onChange(shiftDateKey(value, -1))}
        className="text-ink-500 hover:bg-ink-100 hover:text-ink-900 rounded-lg p-1.5"
      >
        <ChevronLeft className="size-4" />
      </button>
      <span className="text-ink-800 min-w-24 text-center text-[13px] font-semibold">
        {value === today
          ? t('Сегодня')
          : value === shiftDateKey(today, -1)
            ? t('Вчера')
            : formatDateKey(value)}
      </span>
      <button
        type="button"
        aria-label={t('Следующий день')}
        disabled={value >= today}
        onClick={() => onChange(shiftDateKey(value, 1))}
        className="text-ink-500 hover:bg-ink-100 hover:text-ink-900 rounded-lg p-1.5 disabled:opacity-30 disabled:hover:bg-transparent"
      >
        <ChevronRight className="size-4" />
      </button>
    </div>
  );
}

function ChartTooltip({
  active,
  payload,
}: {
  active?: boolean;
  payload?: { payload: { date: string; amount: number; orders: number } }[];
}) {
  if (!active || !payload?.length) return null;
  const point = payload[0].payload;
  return (
    <div className="border-ink-150 shadow-pop rounded-xl border bg-white px-3.5 py-2.5">
      <p className="text-ink-500 text-xs font-medium">{formatDateKey(point.date)}</p>
      <p className="text-ink-900 tabular mt-0.5 text-[15px] font-semibold">
        {formatMoney(point.amount)} {t('сум')}
      </p>
      <p className="text-ink-500 text-xs">
        {point.orders} {plural(point.orders, ['заказ', 'заказа', 'заказов'])}
      </p>
    </div>
  );
}

export default function DashboardPage() {
  const [date, setDate] = useState(todayKey());
  const [days, setDays] = useState<number>(7);
  const [topPage, setTopPage] = useState(1);
  const isToday = date === todayKey();

  const summary = useQuery({
    queryKey: qk.dashboard('summary', { date }),
    queryFn: () => dashboardApi.summary(date),
    refetchInterval: 60_000,
  });
  const revenue = useQuery({
    queryKey: qk.dashboard('revenue', { days, date }),
    queryFn: () => dashboardApi.revenue(days, date),
    placeholderData: keepPreviousData,
  });
  const top = useQuery({
    queryKey: qk.dashboard('top', { page: topPage, date }),
    queryFn: () => dashboardApi.topDishes(topPage, 10, date),
    placeholderData: keepPreviousData,
  });
  const waiters = useQuery({
    queryKey: qk.dashboard('waiters', { date }),
    queryFn: () => dashboardApi.waiters(date),
  });

  const s = summary.data;
  const topPages = Math.max(1, Math.ceil((top.data?.total ?? 0) / 10));
  const day = formatDateKey(date);

  return (
    <div className="flex flex-col gap-4">
      <div className="grid gap-4 xl:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]">
        <Card>
          <CardHeader
            title={t('Способы оплаты')}
            icon={<Wallet />}
            actions={
              <DayPicker
                value={date}
                onChange={(value) => {
                  setDate(value);
                  setTopPage(1);
                }}
              />
            }
          />
          <div className="px-5 pt-3 pb-5">
            {summary.isLoading ? (
              <div className="flex flex-col gap-3">
                {Array.from({ length: 5 }, (_, i) => (
                  <Skeleton key={i} className="h-5" />
                ))}
              </div>
            ) : (
              <>
                <ul>
                  {s?.paymentMethods.map((method) => (
                    <li key={method.id} className="border-ink-100 border-b py-2.5 text-sm">
                      <div className="flex items-center justify-between">
                        <span className="text-ink-700">{method.name}</span>
                        <span
                          className={cn(
                            'tabular font-semibold',
                            method.amount > 0 ? 'text-ink-900' : 'text-ink-400',
                          )}
                        >
                          {formatMoney(method.amount)}
                        </span>
                      </div>
                      {method.ownerMeals > 0 && (
                        <div className="text-ink-500 mt-0.5 flex items-center justify-between text-xs">
                          <span className="flex items-center gap-1">
                            <Crown className="size-3" /> {t('в т.ч. расход шефа')}
                          </span>
                          <span className="tabular">{formatMoney(method.ownerMeals)}</span>
                        </div>
                      )}
                    </li>
                  ))}
                </ul>
                <div className="mt-3 flex items-center justify-between">
                  <span className="text-ink-900 text-[15px] font-semibold">{t('Итого')}</span>
                  <span className="text-brand-950 tabular text-lg font-bold">
                    {formatMoney(s?.total ?? 0)}
                  </span>
                </div>
                <div className="mt-1.5 flex items-center justify-between">
                  <span className="text-warning-600 flex items-center gap-1.5 text-[13px] font-semibold">
                    <Clock className="size-3.5" /> {t('Ожидает оплаты')}
                    {s?.pending.count ? (
                      <span className="text-warning-600/80 font-medium">
                        · {s.pending.count}{' '}
                        {plural(s.pending.count, ['заказ', 'заказа', 'заказов'])}
                      </span>
                    ) : null}
                  </span>
                  <span className="text-warning-600 tabular text-[15px] font-semibold">
                    +{formatMoney(s?.pending.total ?? 0)}
                  </span>
                </div>
              </>
            )}
          </div>
        </Card>

        <div className="grid grid-cols-2 gap-4">
          <StatCard
            label={isToday ? t('Выручка сегодня') : t('Выручка за {date}', { date: day })}
            icon={<Banknote />}
            value={formatMoney(s?.total ?? 0)}
            tone="brand"
            loading={summary.isLoading}
            hint={t('Все поступления по способам оплаты')}
          />
          <StatCard
            label={t('Закрытых заказов')}
            icon={<Receipt />}
            value={formatMoney(s?.ordersCount ?? 0)}
            loading={summary.isLoading}
            hint={
              s?.cancelled.count
                ? t('Отменено: {count} на {sum}', {
                    count: s.cancelled.count,
                    sum: formatMoney(s.cancelled.total),
                  })
                : t('Без отмен')
            }
          />
          <StatCard
            label={t('Средний чек')}
            icon={<TrendingUp />}
            value={formatMoney(s?.averageCheck ?? 0)}
            loading={summary.isLoading}
          />
          <StatCard
            label={t('Гостей')}
            icon={<Users />}
            value={formatMoney(s?.guests ?? 0)}
            loading={summary.isLoading}
            hint={t('По заказам за столами и в зале')}
          />
        </div>
      </div>

      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
        <StatCard
          label={
            isToday ? t('Расход компании сегодня') : t('Расход компании за {date}', { date: day })
          }
          icon={<Wallet />}
          value={formatMoney(s?.expenses.company.amount ?? 0)}
          loading={summary.isLoading}
          hint={
            s?.expenses.company.count
              ? [
                  t('Наличными {sum}', { sum: formatMoney(s.expenses.company.cash) }),
                  t('картой и онлайн {sum}', {
                    sum: formatMoney(
                      s.expenses.company.amount -
                        s.expenses.company.cash -
                        s.expenses.company.goods,
                    ),
                  }),
                  s.expenses.company.goods > 0 &&
                    t('товаром {sum}', { sum: formatMoney(s.expenses.company.goods) }),
                ]
                  .filter(Boolean)
                  .join(' · ')
              : t('Из кассы ничего не выдавалось')
          }
        />
        <StatCard
          label={t('Питание сотрудников')}
          icon={<ChefHat />}
          value={formatMoney(s?.expenses.staff.amount ?? 0)}
          loading={summary.isLoading}
          hint={
            s?.expenses.staff.count
              ? `${s.expenses.staff.count} ${plural(s.expenses.staff.count, ['раз', 'раза', 'раз'])} · ${t('не входит в выручку')}`
              : t('Не оформлялось')
          }
        />
        <StatCard
          label={t('Выплачено зарплаты')}
          icon={<HandCoins />}
          value={formatMoney(s?.expenses.salary.amount ?? 0)}
          loading={summary.isLoading}
          hint={
            s?.expenses.salary.count
              ? [
                  `${s.expenses.salary.count} ${plural(s.expenses.salary.count, ['выплата', 'выплаты', 'выплат'])}`,
                  t('наличными {sum}', { sum: formatMoney(s.expenses.salary.cash) }),
                ].join(' · ')
              : t('Не выдавалась')
          }
        />
        <StatCard
          label={t('Расход шефа')}
          icon={<Crown />}
          value={formatMoney(s?.expenses.owner.amount ?? 0)}
          loading={summary.isLoading}
          hint={
            s?.expenses.owner.count ? t('Учтён в «Наличных» и выдан из кассы') : t('Не оформлялось')
          }
        />
      </div>

      <Card>
        <CardHeader
          title={t('Выручка за {days}', {
            days: `${days} ${plural(days, ['день', 'дня', 'дней'])}`,
          })}
          subtitle={
            revenue.data
              ? t('Всего {sum} сум', { sum: formatMoney(revenue.data.total) })
              : undefined
          }
          actions={
            <div className="bg-ink-50 flex items-center gap-1 rounded-xl p-1">
              {PERIODS.map((period) => (
                <button
                  key={period}
                  type="button"
                  onClick={() => setDays(period)}
                  className={cn(
                    'tabular h-7 min-w-9 rounded-lg px-2 text-[12.5px] font-semibold transition-colors',
                    days === period
                      ? 'bg-brand-900 shadow-card text-white'
                      : 'text-ink-600 hover:text-ink-900 hover:bg-white',
                  )}
                >
                  {period}
                </button>
              ))}
            </div>
          }
        />
        <div className="h-[300px] px-3 pt-4 pb-3">
          {revenue.isLoading ? (
            <Skeleton className="h-full w-full rounded-xl" />
          ) : (
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={revenue.data?.items ?? []}
                margin={{ top: 8, right: 12, left: 4, bottom: 0 }}
              >
                <CartesianGrid vertical={false} stroke="#e4e6ef" />
                <XAxis
                  dataKey="date"
                  tickFormatter={formatDayMonth}
                  tickLine={false}
                  axisLine={false}
                  tick={{ fill: '#7a7f98', fontSize: 12 }}
                  dy={6}
                />
                <YAxis
                  tickFormatter={(value: number) => formatMoney(value)}
                  tickLine={false}
                  axisLine={false}
                  tick={{ fill: '#7a7f98', fontSize: 12 }}
                  width={92}
                />
                <Tooltip cursor={{ fill: 'rgba(29, 26, 107, 0.045)' }} content={<ChartTooltip />} />
                <Bar dataKey="amount" radius={[8, 8, 0, 0]} maxBarSize={days > 20 ? 28 : 64}>
                  {(revenue.data?.items ?? []).map((item) => (
                    <Cell
                      key={item.date}
                      fill={item.date === revenue.data?.to ? '#1d1a6b' : '#a9aaf0'}
                    />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          )}
        </div>
      </Card>

      <Card>
        <CardHeader
          title={isToday ? t('Топ блюд сегодня') : t('Топ блюд за {date}', { date: day })}
          icon={<ShoppingBag />}
        />
        <div className="px-5 pt-3 pb-5">
          {top.isLoading ? (
            <Skeleton className="h-48" />
          ) : !top.data?.items.length ? (
            <EmptyState
              compact
              title={t('Продаж пока нет')}
              description={t('Здесь появятся самые продаваемые блюда.')}
            />
          ) : (
            <>
              <div className="table-frame">
                <table className="table-grid w-full text-sm">
                  <thead>
                    <tr>
                      <th className="w-12 px-3 py-2.5 text-center">№</th>
                      <th className="px-3 py-2.5 text-left">{t('Название')}</th>
                      <th className="px-3 py-2.5 text-right">{t('Сумма')}</th>
                      <th className="w-28 px-3 py-2.5 text-right">{t('Кол-во')}</th>
                    </tr>
                  </thead>
                  <tbody className={cn(top.isFetching && 'opacity-60')}>
                    {top.data.items.map((item) => (
                      <tr key={item.dishId}>
                        <td className="text-ink-700 tabular px-3 py-2.5 text-center">
                          {item.position}
                        </td>
                        <td className="text-ink-900 px-3 py-2.5 font-medium">{item.name}</td>
                        <td className="text-ink-600 tabular px-3 py-2.5 text-right">
                          {formatMoney(item.amount)}
                        </td>
                        <td className="text-ink-900 tabular px-3 py-2.5 text-right font-semibold">
                          {formatQty(item.quantity)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              {topPages > 1 && (
                <div className="mt-4 flex items-center justify-center gap-2">
                  <button
                    type="button"
                    aria-label={t('Предыдущая страница')}
                    disabled={topPage <= 1}
                    onClick={() => setTopPage((page) => page - 1)}
                    className="border-ink-200 text-ink-600 hover:border-ink-300 flex size-9 items-center justify-center rounded-lg border bg-white disabled:opacity-40"
                  >
                    <ChevronLeft className="size-4" />
                  </button>
                  <span className="text-ink-700 tabular min-w-14 text-center text-sm font-semibold">
                    {topPage} / {topPages}
                  </span>
                  <button
                    type="button"
                    aria-label={t('Следующая страница')}
                    disabled={topPage >= topPages}
                    onClick={() => setTopPage((page) => page + 1)}
                    className="border-ink-200 text-ink-600 hover:border-ink-300 flex size-9 items-center justify-center rounded-lg border bg-white disabled:opacity-40"
                  >
                    <ChevronRight className="size-4" />
                  </button>
                </div>
              )}
            </>
          )}
        </div>
      </Card>

      <Card>
        <CardHeader
          title={t('Официанты')}
          icon={<Users />}
          subtitle={
            waiters.data
              ? t('Доля официантов: всего {sum} сум', {
                  sum: formatMoney(waiters.data.totalCommission),
                })
              : undefined
          }
        />
        <div className="px-5 pt-3 pb-5">
          {waiters.isLoading ? (
            <Skeleton className="h-40" />
          ) : !waiters.data?.items.length ? (
            <EmptyState
              compact
              title={t('Нет официантов')}
              description={t('Назначьте сотрудникам роль с правом «Официант».')}
            />
          ) : (
            <div className="table-frame">
              <table className="table-grid w-full text-sm">
                <thead>
                  <tr>
                    <th className="w-12 px-3 py-2.5 text-center">№</th>
                    <th className="px-3 py-2.5 text-left">{t('Название')}</th>
                    <th className="px-3 py-2.5 text-right">{t('Заказов')}</th>
                    <th className="px-3 py-2.5 text-right">{t('Продажи')}</th>
                    <th className="px-3 py-2.5 text-right">{t('Процент')}</th>
                    <th className="w-36 px-3 py-2.5 text-right">{t('Доля')}</th>
                  </tr>
                </thead>
                <tbody>
                  {waiters.data.items.map((waiter, index) => (
                    <tr key={waiter.userId}>
                      <td className="text-ink-700 tabular px-3 py-2.5 text-center">{index + 1}</td>
                      <td className="text-ink-900 px-3 py-2.5 font-medium">{waiter.fullName}</td>
                      <td className="text-ink-600 tabular px-3 py-2.5 text-right">
                        {waiter.ordersCount}
                      </td>
                      <td className="text-ink-600 tabular px-3 py-2.5 text-right">
                        {formatMoney(waiter.sales)}
                      </td>
                      <td className="text-ink-600 tabular px-3 py-2.5 text-right">
                        {formatPercent(waiter.percent)}
                      </td>
                      <td
                        className={cn(
                          'tabular px-3 py-2.5 text-right font-semibold',
                          waiter.commission > 0 ? 'text-brand-900' : 'text-ink-400',
                        )}
                      >
                        {formatMoney(waiter.commission)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </Card>
    </div>
  );
}
