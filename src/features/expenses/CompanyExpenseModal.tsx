import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation, useQuery } from '@tanstack/react-query';
import { Banknote, CreditCard, Landmark } from 'lucide-react';
import { useEffect, useMemo } from 'react';
import { Controller, useForm, useWatch } from 'react-hook-form';
import { toast } from 'sonner';
import { z } from 'zod';
import { expensesApi } from '@/api/expenses.api';
import { getErrorMessage } from '@/api/http';
import { qk } from '@/api/keys';
import { shiftsApi } from '@/api/shifts.api';
import type { PaymentMethodType } from '@/api/types';
import { Button, Combobox, Field, Modal, NumericInput, Textarea } from '@/components/ui';
import { usePaymentMethods } from '@/features/pos/usePosData';
import { useUserOptions } from '@/features/reports/components/useFilterOptions';
import { cn } from '@/lib/cn';
import { formatCurrency, formatMoney } from '@/lib/format';
import { invalidateScopes } from '@/lib/realtime';
import { useAuthStore } from '@/stores/auth.store';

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
      .refine((value) => value !== null, 'Укажите сумму')
      .refine((value) => value > 0, 'Сумма должна быть больше нуля')
      .refine(
        (value) => !isCash || value <= available,
        `Не больше ${formatMoney(Math.max(available, 0))} сум — столько ожидается в кассе`,
      ),
    methodId: z
      .number()
      .nullable()
      .refine((value) => value !== null, 'Выберите способ оплаты'),
    employeeId: z
      .number()
      .nullable()
      .refine((value) => value !== null, 'Укажите, кто взял деньги'),
    comment: z
      .string()
      .trim()
      .min(1, 'Укажите, на что взяты деньги')
      .max(500, 'Не более 500 символов'),
  });
}

type Schema = ReturnType<typeof buildSchema>;
type FormInput = z.input<Schema>;
type FormValues = z.output<Schema>;

/**
 * «Расход компании»: who takes how much out of the till, what for, and how —
 * cash leaves the drawer (the shift's expected cash goes down), a card or
 * online payment only gets recorded.
 */
export function CompanyExpenseModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  const me = useAuthStore((state) => state.user);
  const methods = usePaymentMethods();
  const users = useUserOptions();
  const shift = useQuery({ queryKey: qk.shiftCurrent, queryFn: shiftsApi.current, enabled: open });
  const available = shift.data?.cash.expected ?? 0;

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
  // «Провести расход» stays off until every required field is filled.
  const missing = [
    !method && 'способ оплаты',
    !(amount !== null && amount > 0) && 'сумму',
    employeeId === null && 'кто взял',
    !comment?.trim() && 'на что',
  ].filter(Boolean);
  const ready = missing.length === 0 && !overDrawer && !(isCash && shift.isLoading);

  useEffect(() => {
    if (open) form.reset(defaults);
  }, [open, defaults, form]);

  const mutation = useMutation({
    mutationFn: (values: FormValues) =>
      expensesApi.createCompany({
        amount: values.amount as number,
        methodId: values.methodId as number,
        employeeId: values.employeeId as number,
        comment: values.comment,
      }),
    onSuccess: (expense) => {
      invalidateScopes('expenses', 'shift', 'dashboard');
      toast.success('Расход компании проведён', {
        description: `${formatCurrency(expense.amount)} · ${expense.method?.name ?? ''} · ${expense.employee?.fullName ?? ''}`,
      });
      onClose();
    },
    onError: (error) => toast.error(getErrorMessage(error)),
  });

  const { errors } = form.formState;
  return (
    <Modal
      open={open}
      onClose={onClose}
      locked={mutation.isPending}
      size="md"
      icon={<Banknote />}
      title="Расход компании"
      description="Кто и сколько взял из кассы, на что и каким способом."
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={mutation.isPending}>
            Отмена
          </Button>
          <Button
            type="submit"
            form="company-expense-form"
            loading={mutation.isPending}
            disabled={!ready}
            title={
              missing.length
                ? `Заполните: ${missing.join(', ')}`
                : overDrawer
                  ? 'Сумма больше, чем наличных в кассе'
                  : undefined
            }
          >
            Провести расход
          </Button>
        </>
      }
    >
      <form
        id="company-expense-form"
        className="flex flex-col gap-4"
        onSubmit={form.handleSubmit((values) => {
          if (ready) mutation.mutate(values);
        })}
        noValidate
      >
        <Controller
          control={form.control}
          name="methodId"
          render={({ field }) => (
            <Field label="Способ оплаты" required error={errors.methodId?.message}>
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
              label="Сумма"
              required
              autoFocus
              inputSize="lg"
              decimals={2}
              min={0}
              suffix="сум"
              value={field.value}
              onChange={field.onChange}
              onBlur={field.onBlur}
              error={
                errors.amount?.message ??
                (overDrawer
                  ? `Не больше ${formatMoney(Math.max(available, 0))} сум — столько ожидается в кассе`
                  : undefined)
              }
              hint={
                isCash ? (
                  <>
                    Наличные выдаются из кассы. Доступно:{' '}
                    <span className="text-ink-700 tabular font-semibold">
                      {formatCurrency(available)}
                    </span>
                  </>
                ) : method ? (
                  `Оплата «${method.name}» — наличные в кассе не меняются`
                ) : undefined
              }
            />
          )}
        />
        <Controller
          control={form.control}
          name="employeeId"
          render={({ field }) => (
            <Combobox
              label="Кто взял"
              required
              value={field.value}
              onChange={field.onChange}
              options={users.data ?? []}
              placeholder="Выберите сотрудника"
              error={errors.employeeId?.message}
            />
          )}
        />
        <Textarea
          label="На что"
          required
          rows={2}
          maxLength={500}
          placeholder="Например: овощи на базаре, оплата поставщику, хозтовары"
          error={errors.comment?.message}
          {...form.register('comment')}
        />
      </form>
    </Modal>
  );
}
