import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation, useQuery } from '@tanstack/react-query';
import { Banknote, CreditCard, Landmark, Package } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { Controller, useForm, useWatch } from 'react-hook-form';
import { toast } from 'sonner';
import { z } from 'zod';
import { expensesApi } from '@/api/expenses.api';
import { getErrorMessage } from '@/api/http';
import { qk } from '@/api/keys';
import { shiftsApi } from '@/api/shifts.api';
import type { PaymentMethodType } from '@/api/types';
import {
  Button,
  Combobox,
  Field,
  Input,
  Modal,
  NumericInput,
  Segmented,
  Switch,
  Textarea,
} from '@/components/ui';
import { usePaymentMethods } from '@/features/pos/usePosData';
import { useUserOptions } from '@/features/reports/components/useFilterOptions';
import { t, tRich } from '@/i18n';
import { cn } from '@/lib/cn';
import { formatCurrency, formatMoney, plural, todayKey } from '@/lib/format';
import { invalidateScopes } from '@/lib/realtime';
import { useAuthStore } from '@/stores/auth.store';
import { lineProblem, type GoodsLine } from './goods';
import { GoodsLines } from './GoodsLines';

type Subject = 'money' | 'goods';

/** Mirrors the API: «за период» covers at most about a quarter. */
const MAX_PERIOD_DAYS = 93;

/** Days in [from, to], both ends included. */
const daysIn = (from: string, to: string) =>
  Math.round((Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / 86_400_000) + 1;

const todayRange = () => ({ from: todayKey(), to: todayKey() });

const METHOD_ICONS: Record<PaymentMethodType, React.ReactNode> = {
  CASH: <Banknote />,
  CARD: <CreditCard />,
  ONLINE: <Landmark />,
  OTHER: <Landmark />,
};

/** Mirrors the API; cash cannot exceed what the drawer is expected to hold. */
function buildSchema(isCash: boolean, available: number) {
  return z.object({
    amount: z
      .number()
      .nullable()
      .refine((value) => value !== null, t('Укажите сумму'))
      .refine((value) => value > 0, t('Сумма должна быть больше нуля'))
      .refine(
        (value) => !isCash || value <= available,
        t('Не больше {sum} сум — столько ожидается в кассе', {
          sum: formatMoney(Math.max(available, 0)),
        }),
      ),
    methodId: z
      .number()
      .nullable()
      .refine((value) => value !== null, t('Выберите способ оплаты')),
    employeeId: z
      .number()
      .nullable()
      .refine((value) => value !== null, t('Укажите, кто взял деньги')),
    comment: z
      .string()
      .trim()
      .min(1, t('Укажите, на что взяты деньги'))
      .max(500, t('Не более 500 символов')),
  });
}

type Schema = ReturnType<typeof buildSchema>;
type FormInput = z.input<Schema>;
type FormValues = z.output<Schema>;

/**
 * «Расход компании»: who takes what, and what for.
 *  - Деньги: how much and how — cash leaves the drawer (the shift's
 *    expected cash goes down), a card or online payment only gets recorded;
 *  - Товар со склада: goods taken from the stock, valued at cost; the
 *    stock goes down, the drawer does not change.
 */
export function CompanyExpenseModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  const me = useAuthStore((state) => state.user);
  const methods = usePaymentMethods();
  const users = useUserOptions();
  const shift = useQuery({ queryKey: qk.shiftCurrent, queryFn: shiftsApi.current, enabled: open });
  const available = shift.data?.cash.expected ?? 0;
  const [subject, setSubject] = useState<Subject>('money');
  const [lines, setLines] = useState<GoodsLine[]>([]);
  const [goodsTried, setGoodsTried] = useState(false);
  // «За период»: the days the money or the goods cover — продукты на неделю.
  const [periodOn, setPeriodOn] = useState(false);
  const [period, setPeriod] = useState(todayRange);
  const goodsMode = subject === 'goods';
  const goodsOptions = useQuery({
    queryKey: ['stock', 'expense-goods'],
    queryFn: expensesApi.goodsOptions,
    enabled: open && goodsMode,
  });

  const cashMethod = methods.data?.find((method) => method.type === 'CASH');
  const defaults = useMemo<FormInput>(
    () => ({
      amount: null,
      methodId: cashMethod?.id ?? null,
      employeeId: me && !me.isSuperadmin ? me.id : null,
      comment: '',
    }),
    [cashMethod?.id, me],
  );

  const form = useForm<FormInput, unknown, FormValues>({
    defaultValues: defaults,
    resolver: (values, context, options) => {
      const method = methods.data?.find((item) => item.id === values.methodId);
      return zodResolver(buildSchema(method?.type === 'CASH', available))(values, context, options);
    },
  });
  const [methodId, amount, employeeId, comment] = useWatch({
    control: form.control,
    name: ['methodId', 'amount', 'employeeId', 'comment'],
  });
  const method = methods.data?.find((item) => item.id === methodId);
  const isCash = method?.type === 'CASH';
  // Cash cannot exceed the drawer — said right away, not after a click.
  const overDrawer = isCash && shift.data != null && amount !== null && amount > available;
  const linesInvalid = lines.some((line) => lineProblem(line) !== null);
  const periodDays = period.from && period.to ? daysIn(period.from, period.to) : 0;
  const periodProblem = !periodOn
    ? null
    : !period.from || !period.to
      ? t('Укажите обе даты')
      : period.to < period.from
        ? t('Дата «по» раньше даты «с»')
        : periodDays > MAX_PERIOD_DAYS
          ? t('Не больше {count} дней', { count: MAX_PERIOD_DAYS })
          : null;
  const periodInput =
    periodOn && !periodProblem ? { periodFrom: period.from, periodTo: period.to } : {};
  // «Провести расход» stays off until every required field is filled.
  const missing = (
    goodsMode
      ? [
          lines.length === 0 && t('товар'),
          employeeId === null && t('кто взял'),
          !comment?.trim() && t('на что'),
        ]
      : [
          !method && t('способ оплаты'),
          !(amount !== null && amount > 0) && t('сумму'),
          employeeId === null && t('кто взял'),
          !comment?.trim() && t('на что'),
        ]
  ).filter(Boolean);
  const ready =
    !periodProblem &&
    (goodsMode
      ? missing.length === 0 && !linesInvalid
      : missing.length === 0 && !overDrawer && !(isCash && shift.isLoading));

  useEffect(() => {
    if (open) form.reset(defaults);
  }, [open, defaults, form]);

  // The goods part starts empty next time the window opens.
  const close = () => {
    setSubject('money');
    setLines([]);
    setGoodsTried(false);
    setPeriodOn(false);
    setPeriod(todayRange());
    onClose();
  };

  const mutation = useMutation({
    mutationFn: (values: FormValues) =>
      expensesApi.createCompany({
        amount: values.amount as number,
        methodId: values.methodId as number,
        employeeId: values.employeeId as number,
        comment: values.comment,
        ...periodInput,
      }),
    onSuccess: (expense) => {
      invalidateScopes('expenses', 'shift', 'dashboard');
      toast.success(t('Расход компании проведён'), {
        description: `${formatCurrency(expense.amount)} · ${expense.method?.name ?? ''} · ${expense.employee?.fullName ?? ''}`,
      });
      close();
    },
    onError: (error) => toast.error(getErrorMessage(error)),
  });

  const goods = useMutation({
    mutationFn: () =>
      expensesApi.createCompanyGoods({
        employeeId: employeeId as number,
        comment: (comment ?? '').trim(),
        items: lines.map((line) => ({
          itemType: line.option.itemType,
          itemId: line.option.itemId,
          location: line.location ?? undefined,
          quantity: line.quantity as number,
        })),
        ...periodInput,
      }),
    onSuccess: (expense) => {
      invalidateScopes('expenses', 'stock', 'dashboard');
      toast.success(t('Расход компании проведён'), {
        description: `${t('Товар со склада на {sum}', { sum: formatCurrency(expense.amount) })} · ${expense.employee?.fullName ?? ''}`,
      });
      close();
    },
    onError: (error) => {
      toast.error(getErrorMessage(error));
      // Someone may have taken from the stock meanwhile.
      void goodsOptions.refetch();
    },
  });
  const pending = mutation.isPending || goods.isPending;

  const { errors } = form.formState;
  return (
    <Modal
      open={open}
      onClose={close}
      locked={pending}
      size="md"
      icon={goodsMode ? <Package /> : <Banknote />}
      title={t('Расход компании')}
      description={
        goodsMode
          ? t('Кто и что взял со склада и на что. Товар списывается по себестоимости.')
          : t('Кто и сколько взял из кассы, на что и каким способом.')
      }
      footer={
        <>
          <Button variant="secondary" onClick={close} disabled={pending}>
            {t('Отмена')}
          </Button>
          <Button
            type="submit"
            form="company-expense-form"
            loading={pending}
            disabled={!ready}
            title={
              missing.length
                ? t('Заполните: {fields}', { fields: missing.join(', ') })
                : overDrawer && !goodsMode
                  ? t('Сумма больше, чем наличных в кассе')
                  : linesInvalid && goodsMode
                    ? t('Проверьте количество товаров')
                    : (periodProblem ?? undefined)
            }
          >
            {t('Провести расход')}
          </Button>
        </>
      }
    >
      <form
        id="company-expense-form"
        className="flex flex-col gap-4"
        onSubmit={(event) => {
          if (goodsMode) {
            event.preventDefault();
            setGoodsTried(true);
            if (ready) goods.mutate();
            return;
          }
          void form.handleSubmit((values) => {
            if (ready) mutation.mutate(values);
          })(event);
        }}
        noValidate
      >
        <Segmented
          variant="track"
          value={subject}
          onChange={setSubject}
          items={[
            { value: 'money', label: t('Деньги'), icon: <Banknote /> },
            { value: 'goods', label: t('Товар со склада'), icon: <Package /> },
          ]}
        />
        {goodsMode ? (
          <GoodsLines
            options={goodsOptions.data ?? []}
            lines={lines}
            onChange={setLines}
            showErrors={goodsTried}
          />
        ) : (
          <>
            <Controller
              control={form.control}
              name="methodId"
              render={({ field }) => (
                <Field label={t('Способ оплаты')} required error={errors.methodId?.message}>
                  <div className="flex flex-wrap gap-2">
                    {(methods.data ?? []).map((item) => {
                      const active = field.value === item.id;
                      return (
                        <button
                          key={item.id}
                          type="button"
                          onClick={() => {
                            field.onChange(item.id);
                            if (form.formState.isSubmitted) void form.trigger('amount');
                          }}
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
              )}
            />
            <Controller
              control={form.control}
              name="amount"
              render={({ field }) => (
                <NumericInput
                  label={t('Сумма')}
                  required
                  autoFocus
                  inputSize="lg"
                  decimals={2}
                  min={0}
                  suffix={t('сум')}
                  value={field.value}
                  onChange={field.onChange}
                  onBlur={field.onBlur}
                  error={
                    errors.amount?.message ??
                    (overDrawer
                      ? t('Не больше {sum} сум — столько ожидается в кассе', {
                          sum: formatMoney(Math.max(available, 0)),
                        })
                      : undefined)
                  }
                  hint={
                    isCash
                      ? tRich('Наличные выдаются из кассы. Доступно: {sum}', {
                          sum: (
                            <span className="text-ink-700 tabular font-semibold">
                              {formatCurrency(available)}
                            </span>
                          ),
                        })
                      : method
                        ? t('Оплата «{method}» — наличные в кассе не меняются', {
                            method: method.name,
                          })
                        : undefined
                  }
                />
              )}
            />
          </>
        )}
        <Controller
          control={form.control}
          name="employeeId"
          render={({ field }) => (
            <Combobox
              label={t('Кто взял')}
              required
              value={field.value}
              onChange={field.onChange}
              options={users.data ?? []}
              placeholder={t('Выберите сотрудника')}
              error={errors.employeeId?.message}
            />
          )}
        />
        <Textarea
          label={t('На что')}
          required
          rows={2}
          maxLength={500}
          placeholder={
            goodsMode
              ? t('Например: для банкета, на кухню филиала, угощение гостям')
              : t('Например: овощи на базаре, оплата поставщику, хозтовары')
          }
          error={errors.comment?.message}
          {...form.register('comment')}
        />
        <div className="border-ink-150 rounded-xl border px-3.5 py-3">
          <Switch
            checked={periodOn}
            onChange={setPeriodOn}
            label={t('За период')}
            description={t('Например, продукты на неделю: с какого по какое число')}
          />
          {periodOn && (
            <div className="mt-3 grid grid-cols-2 gap-3">
              <Input
                type="date"
                label={t('С')}
                required
                value={period.from}
                max={period.to || undefined}
                onChange={(event) =>
                  setPeriod((current) => ({ ...current, from: event.target.value }))
                }
              />
              <Input
                type="date"
                label={t('По')}
                required
                value={period.to}
                min={period.from || undefined}
                onChange={(event) =>
                  setPeriod((current) => ({ ...current, to: event.target.value }))
                }
                error={periodProblem ?? undefined}
                hint={
                  periodProblem
                    ? undefined
                    : `${periodDays} ${plural(periodDays, ['день', 'дня', 'дней'])}`
                }
              />
            </div>
          )}
        </div>
      </form>
    </Modal>
  );
}
