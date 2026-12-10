import { useQuery } from '@tanstack/react-query';
import { CalendarClock, HandCoins, Wallet } from 'lucide-react';
import { expensesApi } from '@/api/expenses.api';
import { qk } from '@/api/keys';
import type { SalaryBalance } from '@/api/types';
import { Badge, Button, Card, CardHeader, EmptyState, Skeleton } from '@/components/ui';
import { t, tRich } from '@/i18n';
import { cn } from '@/lib/cn';
import { formatDateKey, formatMoney, plural } from '@/lib/format';
import { describePaySchedule } from '@/lib/labels';
import { describePeriod, nothingAccrued, payday, signedMoney, useSalaryBalance } from './pay';

const TONE_TEXT = {
  danger: 'text-danger-700',
  warning: 'text-warning-700',
  neutral: 'text-ink-600',
} as const;

/**
 * «Накоплено с 01.12: −222 000 сум (4 расхода) · выплата сегодня» — what the
 * meal being booked adds to. Meals read red: they come off the pay.
 */
export function MealBalanceNote({ employeeId }: { employeeId: number | null }) {
  const balance = useSalaryBalance(employeeId);
  if (!balance) return null;
  const due = payday(balance);
  return (
    <div className="border-ink-150 bg-ink-25 rounded-xl border px-3.5 py-2.5 text-[13px]">
      <p className="text-ink-600">
        {tRich('Накоплено с {date}: {meals}', {
          date: formatDateKey(balance.period.from),
          meals:
            balance.meals.count > 0 ? (
              <>
                <span className="text-danger-600 tabular font-semibold">
                  −{formatMoney(balance.meals.amount)} {t('сум')}
                </span>{' '}
                <span className="text-ink-500">
                  ({balance.meals.count}{' '}
                  {plural(balance.meals.count, ['расход', 'расхода', 'расходов'])})
                </span>
              </>
            ) : (
              <span className="text-ink-800 font-medium">{t('расходов нет')}</span>
            ),
        })}
      </p>
      <p className={cn('mt-1 text-xs font-medium', TONE_TEXT[due.tone])}>
        <CalendarClock className="mr-1 inline size-3.5 align-[-3px]" />
        {due.text}
        <span className="text-ink-400 font-normal">
          {' · '}
          {t('расходы закроются выплатой зарплаты')}
        </span>
      </p>
    </div>
  );
}

/**
 * «Мой баланс» for an employee without «Финансы»: meals since the last payout
 * in red, what was earned in green, and when the payday is.
 */
export function MyBalanceCard({ balance }: { balance: SalaryBalance }) {
  const due = payday(balance);
  return (
    <Card className="px-5 py-4">
      <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3">
        <div>
          <p className="text-ink-500 text-xs font-semibold tracking-[0.06em] uppercase">
            {t('С {date} · зарплата {schedule}', {
              date: formatDateKey(balance.period.from),
              schedule: describePaySchedule(balance.terms.schedule, balance.terms.periodDays),
            })}
          </p>
          <p
            className={cn(
              'mt-1 flex items-center gap-1.5 text-sm font-medium',
              TONE_TEXT[due.tone],
            )}
          >
            <CalendarClock className="size-4" />
            {due.text}
          </p>
        </div>
        <dl className="flex flex-wrap gap-x-8 gap-y-2">
          <Figure
            label={t('Мои расходы')}
            value={-balance.meals.amount}
            tone="danger"
            hint={`${balance.meals.count} ${plural(balance.meals.count, ['запись', 'записи', 'записей'])}`}
          />
          {balance.earned && (
            <Figure label={t('Заработано')} value={balance.earned.total} tone="success" />
          )}
          {balance.balance !== null && (
            <Figure
              label={t('Остаток к выплате')}
              value={balance.balance}
              tone={balance.balance < 0 ? 'danger' : 'success'}
              strong
            />
          )}
        </dl>
      </div>
    </Card>
  );
}

function Figure({
  label,
  value,
  tone,
  hint,
  strong,
}: {
  label: string;
  value: number;
  tone: 'success' | 'danger';
  hint?: string;
  strong?: boolean;
}) {
  return (
    <div>
      <dt className="text-ink-500 text-xs">{label}</dt>
      <dd
        className={cn(
          'tabular leading-tight font-bold',
          strong ? 'text-[22px]' : 'text-lg',
          tone === 'success' ? 'text-success-700' : 'text-danger-600',
        )}
      >
        {value === 0 ? '0' : signedMoney(value)}{' '}
        <span className="text-xs font-semibold">{t('сум')}</span>
      </dd>
      {hint && <p className="text-ink-500 text-[11.5px]">{hint}</p>}
    </div>
  );
}

/**
 * «Зарплата»: every employee — the unpaid period, what has accumulated in it
 * (meals red, earnings green) and when the payday is. «Выдать» opens the
 * payout for exactly those days.
 */
export function SalaryBalances({ onPay }: { onPay: (balance: SalaryBalance) => void }) {
  const query = useQuery({ queryKey: qk.salaryBalances, queryFn: expensesApi.salaryBalances });
  const rows = query.data ?? [];
  // Due today or overdue — and with something to hand out.
  const due = rows.filter((row) => row.daysLeft <= 0 && !nothingAccrued(row)).length;
  return (
    <Card>
      <CardHeader
        title={t('К выплате')}
        icon={<HandCoins />}
        subtitle={
          query.data
            ? due > 0
              ? t('Сегодня и просрочено: {count}', {
                  count: `${due} ${plural(due, ['сотрудник', 'сотрудника', 'сотрудников'])}`,
                })
              : t('Сегодня выплат нет')
            : t('С последней выплаты каждого сотрудника')
        }
      />
      <div className="overflow-x-auto px-2 pb-3">
        {query.isLoading ? (
          <div className="flex flex-col gap-2 px-3 py-2">
            {Array.from({ length: 4 }, (_, index) => (
              <Skeleton key={index} className="h-11 rounded-lg" />
            ))}
          </div>
        ) : !rows.length ? (
          <EmptyState compact icon={<Wallet />} title={t('Сотрудников нет')} />
        ) : (
          <table className="w-full min-w-[860px] text-sm">
            <thead>
              <tr className="text-ink-500 text-left text-xs font-semibold">
                <th className="px-3 py-2">{t('Сотрудник')}</th>
                <th className="px-3 py-2">{t('Период')}</th>
                <th className="px-3 py-2">{t('Выплата')}</th>
                <th className="px-3 py-2 text-right">{t('Расходы')}</th>
                <th className="px-3 py-2 text-right">{t('Заработано на сегодня')}</th>
                <th className="px-3 py-2 text-right">{t('Остаток')}</th>
                <th className="px-3 py-2" />
              </tr>
            </thead>
            <tbody>
              {rows.map((row) => {
                const when = payday(row);
                return (
                  <tr key={row.employee.id} className="border-ink-100 border-t">
                    <td className="px-3 py-2.5">
                      <span className="text-ink-900 block font-medium">
                        {row.employee.fullName}
                      </span>
                      <span className="text-ink-500 text-xs">
                        {describePaySchedule(row.terms.schedule, row.terms.periodDays)}
                        {row.terms.rate
                          ? ` · ${t('ставка {sum}', { sum: formatMoney(row.terms.rate) })}`
                          : ''}
                      </span>
                    </td>
                    <td className="text-ink-700 tabular px-3 py-2.5 whitespace-nowrap">
                      {describePeriod(row.suggested.from, row.suggested.to)}
                    </td>
                    <td className="px-3 py-2.5 whitespace-nowrap">
                      <Badge
                        size="sm"
                        tone={
                          when.tone === 'danger'
                            ? 'danger'
                            : when.tone === 'warning'
                              ? 'warning'
                              : 'neutral'
                        }
                      >
                        {when.text}
                      </Badge>
                    </td>
                    <td className="px-3 py-2.5 text-right whitespace-nowrap">
                      <span
                        className={cn(
                          'tabular font-semibold',
                          row.meals.amount > 0 ? 'text-danger-600' : 'text-ink-400',
                        )}
                      >
                        {row.meals.amount > 0 ? `−${formatMoney(row.meals.amount)}` : '0'}
                      </span>
                      {row.meals.count > 0 && (
                        <span className="text-ink-500 block text-[11.5px]">
                          {row.meals.count}{' '}
                          {plural(row.meals.count, ['запись', 'записи', 'записей'])}
                        </span>
                      )}
                    </td>
                    <td className="px-3 py-2.5 text-right whitespace-nowrap">
                      <span
                        className={cn(
                          'tabular font-semibold',
                          row.earned?.total ? 'text-success-700' : 'text-ink-400',
                        )}
                      >
                        {formatMoney(row.earned?.total ?? 0)}
                      </span>
                      {row.earned && row.earned.share > 0 && (
                        <span className="text-ink-500 block text-[11.5px]">
                          {t('доля {sum}', { sum: formatMoney(row.earned.share) })}
                        </span>
                      )}
                    </td>
                    <td className="px-3 py-2.5 text-right whitespace-nowrap">
                      <span
                        className={cn(
                          'tabular font-bold',
                          (row.balance ?? 0) < 0 ? 'text-danger-600' : 'text-success-700',
                        )}
                      >
                        {signedMoney(row.balance ?? 0)}
                      </span>
                    </td>
                    <td className="px-3 py-2.5 text-right">
                      <Button
                        size="sm"
                        variant={
                          row.daysLeft <= 0 && !nothingAccrued(row) ? 'primary' : 'secondary'
                        }
                        onClick={() => onPay(row)}
                      >
                        {t('Выдать')}
                      </Button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </div>
    </Card>
  );
}
