import { keepPreviousData, useMutation, useQuery } from '@tanstack/react-query';
import { AlertTriangle, Banknote, CreditCard, HandCoins, Landmark } from 'lucide-react';
import { useState } from 'react';
import { toast } from 'sonner';
import { expensesApi } from '@/api/expenses.api';
import { getErrorMessage } from '@/api/http';
import { qk } from '@/api/keys';
import { shiftsApi } from '@/api/shifts.api';
import type { PaymentMethodType, SalaryPreview } from '@/api/types';
import {
  Button,
  Combobox,
  Field,
  Input,
  Modal,
  NumericInput,
  Skeleton,
  Textarea,
} from '@/components/ui';
import { usePaymentMethods } from '@/features/pos/usePosData';
import { useUserOptions } from '@/features/reports/components/useFilterOptions';
import { t, tRich } from '@/i18n';
import { cn } from '@/lib/cn';
import { formatCurrency, formatDateKey, formatMoney, plural } from '@/lib/format';
import { invalidateScopes } from '@/lib/realtime';
import { formatId } from '@/lib/numbers';
import { describePeriod, signedMoney } from './pay';

const METHOD_ICONS: Record<PaymentMethodType, React.ReactNode> = {
  CASH: <Banknote />,
  CARD: <CreditCard />,
  ONLINE: <Landmark />,
  OTHER: <Landmark />,
};

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

export interface PayoutTarget {
  employeeId: number | null;
  /** The days to pay for; the employee's unpaid period when omitted. */
  period?: { from: string; to: string };
}

/**
 * «Выдать зарплату»: whose pay and for which days. The window counts what was
 * earned for those days (the fixed pay and the waiter's share — green) and
 * the meals that come off it (red); the payout closes those meals.
 */
export function SalaryPayoutModal({
  target,
  onClose,
}: {
  target: PayoutTarget | null;
  onClose: () => void;
}) {
  // Every opening starts a fresh form; the last one stays on screen while the window fades.
  const [session, setSession] = useState({ target, count: 0 });
  if (target !== null && target !== session.target) {
    setSession({ target, count: session.count + 1 });
  }
  if (!session.target) return null;
  return (
    <PayoutForm
      key={session.count}
      target={session.target}
      open={target !== null}
      onClose={onClose}
    />
  );
}

function PayoutForm({
  target,
  open,
  onClose,
}: {
  target: PayoutTarget;
  open: boolean;
  onClose: () => void;
}) {
  const users = useUserOptions();
  const methods = usePaymentMethods();
  const balances = useQuery({ queryKey: qk.salaryBalances, queryFn: expensesApi.salaryBalances });
  const shift = useQuery({ queryKey: qk.shiftCurrent, queryFn: shiftsApi.current });
  const cash = methods.data?.find((method) => method.type === 'CASH');

  const [employeeId, setEmployeeId] = useState<number | null>(target.employeeId);
  const [period, setPeriod] = useState<{ from: string; to: string } | null>(target.period ?? null);
  const [amount, setAmount] = useState<number | null>(null);
  const [amountTouched, setAmountTouched] = useState(false);
  const [methodId, setMethodId] = useState<number | null>(null);
  const [comment, setComment] = useState('');

  // The unpaid period of the chosen employee, until the dates are edited.
  const balance = balances.data?.find((row) => row.employee.id === employeeId);
  const range = period ?? balance?.suggested ?? null;
  const method = methods.data?.find((item) => item.id === (methodId ?? cash?.id));
  const validRange =
    range !== null && DATE_RE.test(range.from) && DATE_RE.test(range.to) && range.from <= range.to;

  const preview = useQuery({
    queryKey: qk.salaryPreview({ employeeId, ...range }),
    queryFn: () =>
      expensesApi.salaryPreview({
        employeeId: employeeId as number,
        from: range!.from,
        to: range!.to,
      }),
    enabled: employeeId !== null && validRange,
    placeholderData: keepPreviousData,
  });
  const data = preview.data?.employee.id === employeeId ? preview.data : undefined;
  // The previous breakdown stays on screen while the new one loads, but only a
  // preview of exactly these days may be paid out.
  const current =
    data &&
    data.period.from === range?.from &&
    data.period.to === range.to &&
    !preview.isPlaceholderData
      ? data
      : undefined;
  // The suggested amount follows the period until the cashier types their own.
  const value = amountTouched ? amount : (current?.payout ?? null);

  const isCash = method?.type === 'CASH';
  const available = shift.data?.cash.expected ?? 0;
  const overDrawer = isCash && shift.data != null && value !== null && value > available;
  const missing = [
    employeeId === null && t('сотрудника'),
    !validRange && t('период'),
    value === null && t('сумму'),
    !method && t('способ выплаты'),
  ].filter(Boolean);
  const blocked = missing.length > 0 || overDrawer || Boolean(current?.overlap) || !current;

  const pay = useMutation({
    mutationFn: () =>
      expensesApi.createSalary({
        employeeId: employeeId as number,
        periodFrom: range!.from,
        periodTo: range!.to,
        amount: value as number,
        methodId: method!.id,
        comment: comment.trim() || undefined,
      }),
    onSuccess: (expense) => {
      invalidateScopes('expenses', 'shift', 'dashboard');
      toast.success(t('Зарплата выдана'), {
        description: `${expense.employee?.fullName ?? ''} · ${formatCurrency(expense.amount)} · ${t(
          'за {period}',
          { period: describePeriod(expense.periodFrom ?? '', expense.periodTo ?? '') },
        )}${
          expense.settled?.count
            ? ` · ${t('закрыто расходов: {count}', { count: expense.settled.count })}`
            : ''
        }`,
      });
      onClose();
    },
    onError: (error) => {
      toast.error(getErrorMessage(error));
      invalidateScopes('expenses');
    },
  });

  return (
    <Modal
      open={open}
      onClose={onClose}
      locked={pay.isPending}
      size="lg"
      icon={<HandCoins />}
      title={t('Выдать зарплату')}
      description={t('За какие дни и сколько. Расходы сотрудника за эти дни закроются выплатой.')}
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={pay.isPending}>
            {t('Отмена')}
          </Button>
          <Button
            type="submit"
            form="salary-payout-form"
            loading={pay.isPending}
            disabled={blocked}
            title={
              missing.length
                ? t('Заполните: {fields}', { fields: missing.join(', ') })
                : overDrawer
                  ? t('Сумма больше, чем наличных в кассе')
                  : current?.overlap
                    ? t('За эти дни зарплата уже выдана')
                    : !current && validRange && employeeId !== null
                      ? t('Расчёт обновляется…')
                      : undefined
            }
          >
            {value !== null
              ? t('Выдать {sum} сум', { sum: formatMoney(value) })
              : t('Выдать зарплату')}
          </Button>
        </>
      }
    >
      <form
        id="salary-payout-form"
        className="flex flex-col gap-4"
        noValidate
        onSubmit={(event) => {
          event.preventDefault();
          if (!blocked) pay.mutate();
        }}
      >
        <div className="grid gap-4 sm:grid-cols-[minmax(0,1fr)_auto_auto]">
          <Combobox
            label={t('Сотрудник')}
            required
            value={employeeId}
            onChange={(id) => {
              setEmployeeId(id);
              setPeriod(null);
              setAmountTouched(false);
            }}
            options={users.data ?? []}
            placeholder={t('Выберите сотрудника')}
          />
          <Input
            type="date"
            label={t('С')}
            required
            value={range?.from ?? ''}
            onChange={(event) => {
              setPeriod({ from: event.target.value, to: range?.to ?? event.target.value });
              setAmountTouched(false);
            }}
            className="tabular"
          />
          <Input
            type="date"
            label={t('По')}
            required
            value={range?.to ?? ''}
            min={range?.from}
            onChange={(event) => {
              setPeriod({ from: range?.from ?? event.target.value, to: event.target.value });
              setAmountTouched(false);
            }}
            error={range && range.from > range.to ? t('Раньше начала') : undefined}
            className="tabular"
          />
        </div>

        {employeeId === null ? (
          <p className="border-ink-150 text-ink-500 rounded-xl border border-dashed px-4 py-6 text-center text-sm">
            {t('Выберите сотрудника — период подставится с последней выплаты.')}
          </p>
        ) : !data ? (
          <Skeleton className="h-40 rounded-xl" />
        ) : (
          <Breakdown data={data} fetching={preview.isFetching} />
        )}

        {data?.overlap && (
          <p className="border-danger-200 bg-danger-50 text-danger-700 flex items-start gap-2 rounded-xl border px-3.5 py-2.5 text-[13px]">
            <AlertTriangle className="mt-0.5 size-4 shrink-0" />
            {t('За {period} зарплата уже выдана (выплата №{id}). Выберите дни после неё.', {
              period: describePeriod(data.overlap.periodFrom, data.overlap.periodTo),
              id: formatId(data.overlap.id),
            })}
          </p>
        )}

        <Field label={t('Способ выплаты')} required>
          <div className="flex flex-wrap gap-2">
            {(methods.data ?? []).map((item) => {
              const active = method?.id === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setMethodId(item.id)}
                  className={cn(
                    'inline-flex h-10 items-center gap-2 rounded-xl border px-3.5 text-[13px] font-semibold transition-colors [&>svg]:size-4',
                    active
                      ? 'border-brand-900 bg-brand-900 text-white'
                      : 'border-ink-200 text-ink-700 hover:border-ink-300 hover:text-ink-900 bg-white',
                  )}
                >
                  {METHOD_ICONS[item.type]}
                  {item.name}
                </button>
              );
            })}
          </div>
        </Field>

        <NumericInput
          label={t('Выдать')}
          required
          inputSize="lg"
          decimals={2}
          min={0}
          suffix={t('сум')}
          value={value}
          onChange={(next) => {
            setAmount(next);
            setAmountTouched(true);
          }}
          error={
            overDrawer
              ? t('Не больше {sum} сум — столько ожидается в кассе', {
                  sum: formatMoney(Math.max(available, 0)),
                })
              : undefined
          }
          hint={
            data && amountTouched && value !== data.payout ? (
              <button
                type="button"
                className="text-brand-700 font-medium hover:underline"
                onClick={() => setAmountTouched(false)}
              >
                {t('Вернуть рассчитанную сумму: {sum} сум', { sum: formatMoney(data.payout) })}
              </button>
            ) : isCash ? (
              tRich('Наличные выдаются из кассы. Доступно: {sum}', {
                sum: (
                  <span className="text-ink-700 tabular font-semibold">
                    {formatCurrency(available)}
                  </span>
                ),
              })
            ) : method ? (
              t('Оплата «{method}» — наличные в кассе не меняются', { method: method.name })
            ) : undefined
          }
        />
        <Textarea
          label={t('Комментарий')}
          rows={2}
          maxLength={500}
          placeholder={t('Например: аванс, премия включена')}
          value={comment}
          onChange={(event) => setComment(event.target.value)}
        />
      </form>
    </Modal>
  );
}

/** Earned (green) minus meals (red) = to pay out, with the meals day by day. */
function Breakdown({ data, fetching }: { data: SalaryPreview; fetching: boolean }) {
  const mealsWord = (count: number) =>
    `${count} ${plural(count, ['расход', 'расхода', 'расходов'])}`;
  return (
    <div
      className={cn(
        'border-ink-150 rounded-xl border transition-opacity',
        fetching && 'opacity-70',
      )}
    >
      <div className="border-ink-100 text-ink-600 flex flex-wrap items-center justify-between gap-2 border-b px-4 py-2.5 text-[13px]">
        <span>
          {describePeriod(data.period.from, data.period.to)} · {data.period.days}{' '}
          {plural(data.period.days, ['день', 'дня', 'дней'])}
        </span>
        <span className="text-ink-500">
          {t('Зарплата {schedule}', { schedule: data.terms.label })}
        </span>
      </div>
      <dl className="flex flex-col gap-1.5 px-4 py-3 text-sm">
        {data.terms.rate > 0 && (
          <Row
            label={t('Ставка за {days}', {
              days: `${data.period.days} ${plural(data.period.days, ['день', 'дня', 'дней'])}`,
            })}
            value={data.rate}
            tone="success"
          />
        )}
        {(data.share.orders > 0 || data.terms.rate === 0) && (
          <Row
            label={t('Доля официанта · {orders}', {
              orders: `${data.share.orders} ${plural(data.share.orders, ['заказ', 'заказа', 'заказов'])}`,
            })}
            value={data.share.share}
            tone="success"
          />
        )}
        <Row label={t('Заработано')} value={data.earned} tone="success" strong />
        <Row
          label={
            data.meals.count
              ? t('Расходы сотрудника · {count}', { count: mealsWord(data.meals.count) })
              : t('Расходы сотрудника')
          }
          value={-data.meals.amount}
          tone="danger"
        />
        {data.meals.days.length > 0 && (
          <ul className="border-ink-100 text-ink-600 ml-3 flex flex-col gap-0.5 border-l pl-3 text-[12.5px]">
            {data.meals.days.map((day) => (
              <li key={day.date} className="flex justify-between gap-3">
                <span>
                  {formatDateKey(day.date)}
                  {day.date < data.period.from && (
                    <span className="text-warning-700">
                      {' · '}
                      {t('из прошлого периода')}
                    </span>
                  )}
                  <span className="text-ink-400"> · {mealsWord(day.count)}</span>
                </span>
                <span className="text-danger-600 tabular">−{formatMoney(day.amount)}</span>
              </li>
            ))}
          </ul>
        )}
      </dl>
      <div className="border-ink-100 flex items-center justify-between gap-3 border-t px-4 py-3">
        <span className="text-ink-800 text-sm font-semibold">{t('К выплате')}</span>
        <span
          className={cn(
            'tabular text-[20px] font-bold',
            data.net < 0 ? 'text-danger-600' : 'text-success-700',
          )}
        >
          {signedMoney(data.net)} {t('сум')}
        </span>
      </div>
      {data.net < 0 && (
        <p className="text-danger-700 border-ink-100 border-t px-4 py-2 text-[12.5px]">
          {t('Расходы больше заработанного на {sum} сум — выплата 0 закроет их без выдачи денег.', {
            sum: formatMoney(-data.net),
          })}
        </p>
      )}
    </div>
  );
}

function Row({
  label,
  value,
  tone,
  strong,
}: {
  label: string;
  value: number;
  tone: 'success' | 'danger';
  strong?: boolean;
}) {
  return (
    <div className="flex items-baseline justify-between gap-3">
      <dt className={cn(strong ? 'text-ink-900 font-semibold' : 'text-ink-600')}>{label}</dt>
      <dd
        className={cn(
          'tabular',
          strong ? 'font-bold' : 'font-semibold',
          value === 0
            ? 'text-ink-400'
            : tone === 'success'
              ? 'text-success-700'
              : 'text-danger-600',
        )}
      >
        {value === 0 ? '0' : signedMoney(value)}
      </dd>
    </div>
  );
}
