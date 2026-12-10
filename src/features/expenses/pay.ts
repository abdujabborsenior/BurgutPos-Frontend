import { useQuery } from '@tanstack/react-query';
import { expensesApi } from '@/api/expenses.api';
import { qk } from '@/api/keys';
import type { SalaryBalance } from '@/api/types';
import { t } from '@/i18n';
import { formatDateKey, formatMoney, plural } from '@/lib/format';
import { useAuthStore } from '@/stores/auth.store';
import { useExpenseAccess } from './access';

/** «01.12.2026 — 06.12.2026», or one date for a single day. */
export const describePeriod = (from: string, to: string) =>
  from === to ? formatDateKey(from) : `${formatDateKey(from)} — ${formatDateKey(to)}`;

const days = (count: number) => `${count} ${plural(count, ['день', 'дня', 'дней'])}`;

/** Nothing to hand out yet: no meals and — when the viewer sees it — nothing earned. */
export const nothingAccrued = (balance: Pick<SalaryBalance, 'meals' | 'earned'>) =>
  balance.meals.count === 0 && balance.earned !== null && balance.earned.total === 0;

/**
 * When the payday is, said the way the cashier reads it: today, in 3 days,
 * overdue. A daily wage is due every day, so it says how many days are unpaid.
 */
export function payday(
  balance: Pick<SalaryBalance, 'daysLeft' | 'period' | 'terms' | 'meals' | 'earned'>,
): {
  text: string;
  tone: 'danger' | 'warning' | 'neutral';
} {
  const { daysLeft } = balance;
  if (nothingAccrued(balance)) return { text: t('Начислений нет'), tone: 'neutral' };
  if (daysLeft < 0) {
    return balance.terms.schedule === 'DAILY'
      ? { text: t('Не выплачено за {days}', { days: days(1 - daysLeft) }), tone: 'danger' }
      : { text: t('Просрочено на {days}', { days: days(-daysLeft) }), tone: 'danger' };
  }
  if (daysLeft === 0) return { text: t('Выплата сегодня'), tone: 'warning' };
  if (daysLeft === 1) return { text: t('Выплата завтра'), tone: 'neutral' };
  return {
    text: t('Выплата через {days} · {date}', {
      days: days(daysLeft),
      date: formatDateKey(balance.period.payday),
    }),
    tone: 'neutral',
  };
}

/** Money the employee earned reads green, money that comes off it red. */
export const signedMoney = (value: number) =>
  value < 0 ? `−${formatMoney(-value)}` : formatMoney(value);

/**
 * The employee's balance since the last payout: «Финансы» read anyone's from
 * the staff list, everyone else only their own.
 */
export function useSalaryBalance(employeeId: number | null) {
  const me = useAuthStore((state) => state.user);
  const { manager } = useExpenseAccess();
  const self = me !== null && employeeId === me.id;
  const all = useQuery({
    queryKey: qk.salaryBalances,
    queryFn: expensesApi.salaryBalances,
    enabled: manager && employeeId !== null,
  });
  const mine = useQuery({
    queryKey: qk.mySalary,
    queryFn: expensesApi.myBalance,
    enabled: !manager && self,
  });
  if (employeeId === null) return null;
  if (manager) return all.data?.find((row) => row.employee.id === employeeId) ?? null;
  return self ? (mine.data ?? null) : null;
}
