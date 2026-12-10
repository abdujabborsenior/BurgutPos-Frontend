import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation, useQuery } from '@tanstack/react-query';
import { Eye, EyeOff, UserRound } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Controller, useForm, useWatch } from 'react-hook-form';
import { toast } from 'sonner';
import { z } from 'zod';
import { getErrorMessage } from '@/api/http';
import { qk } from '@/api/keys';
import { rolesApi, usersApi } from '@/api/team.api';
import type { PaySchedule, UserView } from '@/api/types';
import { Button, IconButton, Input, Modal, NumericInput, Select, Switch } from '@/components/ui';
import { t } from '@/i18n';
import { cn } from '@/lib/cn';
import { plural, todayKey } from '@/lib/format';
import { PAY_SCHEDULE_LABELS } from '@/lib/labels';
import { invalidateScopes } from '@/lib/realtime';
import { useAuthStore } from '@/stores/auth.store';
import { refreshOwnProfile } from './profile';

// Same rules as the API (users/dto/user.dto.ts).
const LOGIN_RE = /^[A-Za-z0-9._-]+$/;
const PHONE_RE = /^\+?[0-9\s()-]{7,20}$/;
/** A new employee's share — the same default as the API (DEFAULT_WAITER_PERCENT). */
const DEFAULT_WAITER_PERCENT = 6;
/** Same limits as the API (PayTermsDto). */
const MAX_PAY_RATE = 1_000_000_000;
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const PAY_SCHEDULES = ['DAILY', 'DAYS', 'MONTHLY'] as const satisfies readonly PaySchedule[];

const fields = {
  fullName: z
    .string()
    .trim()
    .min(1, t('Укажите имя сотрудника'))
    .max(120, t('Не более 120 символов')),
  login: z
    .string()
    .trim()
    .min(3, t('Минимум 3 символа'))
    .max(64, t('Не более 64 символов'))
    .regex(LOGIN_RE, t('Только латинские буквы, цифры, «.», «-» и «_»')),
  phone: z
    .string()
    .trim()
    .refine(
      (value) => value === '' || PHONE_RE.test(value.replace(/\s+/g, ' ')),
      t('Некорректный номер телефона'),
    ),
  roleId: z
    .number()
    .nullable()
    .refine((value) => value !== null, t('Выберите роль')),
  isActive: z.boolean(),
  waiterPercent: z
    .number()
    .min(0, t('Не меньше 0'))
    .max(100, t('Не больше 100'))
    .nullable()
    .refine((value) => value !== null, t('Укажите процент, 0 — не начислять')),
  paySchedule: z.enum(PAY_SCHEDULES),
  // Checked only for «Раз в N дней» (payDaysRule): a hidden field never blocks the form.
  payPeriodDays: z.number().nullable(),
  payRate: z
    .number()
    .min(0, t('Не меньше 0'))
    .max(MAX_PAY_RATE, t('Слишком большая ставка'))
    .nullable()
    .refine((value) => value !== null, t('Укажите ставку, 0 — без ставки')),
  paySince: z.string().regex(DATE_RE, t('Укажите дату')),
};

/** «Раз в N дней» needs its N, 2–90 whole days — the API refuses anything else. */
const payDaysRule = (
  values: { paySchedule: PaySchedule; payPeriodDays: number | null },
  ctx: z.RefinementCtx,
) => {
  if (values.paySchedule !== 'DAYS') return;
  const days = values.payPeriodDays;
  const message =
    days === null
      ? t('Укажите, раз в сколько дней')
      : !Number.isInteger(days)
        ? t('Целое число дней')
        : days < 2
          ? t('От 2 дней')
          : days > 90
            ? t('Не более 90 дней')
            : null;
  if (message) ctx.addIssue({ code: 'custom', path: ['payPeriodDays'], message });
};

/** The fixed part of the pay reads by its period: «за день», «за 15 дней», «в месяц». */
const rateLabel = (schedule: PaySchedule, days: number | null) =>
  schedule === 'DAILY'
    ? t('Ставка за день')
    : schedule === 'MONTHLY'
      ? t('Оклад в месяц')
      : days
        ? t('Ставка за {count} {unit}', {
            count: days,
            unit: plural(days, ['день', 'дня', 'дней']),
          })
        : t('Ставка за период');

const createSchema = z
  .object({
    ...fields,
    password: z
      .string()
      .min(1, t('Укажите пароль'))
      .min(6, t('Минимум 6 символов'))
      .max(128, t('Не более 128 символов')),
  })
  .superRefine(payDaysRule);

const editSchema = z
  .object({
    ...fields,
    password: z
      .string()
      .max(128, t('Не более 128 символов'))
      .refine((value) => value === '' || value.length >= 6, t('Минимум 6 символов')),
  })
  .superRefine(payDaysRule);

type FormInput = z.input<typeof createSchema>;
type FormValues = z.output<typeof createSchema>;

/** A new employee: paid daily, no fixed rate, counted from today — as the API defaults. */
const empty = (): FormInput => ({
  fullName: '',
  login: '',
  password: '',
  phone: '',
  roleId: null,
  isActive: true,
  waiterPercent: DEFAULT_WAITER_PERCENT,
  paySchedule: 'DAILY',
  payPeriodDays: null,
  payRate: 0,
  paySince: todayKey(),
});

export function EmployeeFormModal({
  open,
  employee,
  onClose,
}: {
  open: boolean;
  /** null → create mode */
  employee: UserView | null;
  onClose: () => void;
}) {
  const meId = useAuthStore((state) => state.user?.id);
  // The percent and the pay terms are money paid out: only the superadmin
  // sets them (the API enforces it too).
  const canSetPercent = useAuthStore((state) => state.user?.isSuperadmin ?? false);
  const isSelf = employee !== null && employee.id === meId;
  const [showPassword, setShowPassword] = useState(false);
  const rolesQuery = useQuery({ queryKey: qk.roles(), queryFn: () => rolesApi.list() });
  const roles = rolesQuery.data?.items ?? [];

  const form = useForm<FormInput, unknown, FormValues>({
    resolver: zodResolver(employee ? editSchema : createSchema),
    defaultValues: empty(),
  });
  const [schedule, periodDays] = useWatch({
    control: form.control,
    name: ['paySchedule', 'payPeriodDays'],
  });

  useEffect(() => {
    if (!open) return;
    form.reset(
      employee
        ? {
            fullName: employee.fullName,
            login: employee.login,
            password: '',
            phone: employee.phone ?? '',
            roleId: employee.role?.id ?? null,
            isActive: employee.isActive,
            waiterPercent: employee.waiterPercent,
            paySchedule: employee.paySchedule,
            payPeriodDays: employee.payPeriodDays,
            payRate: employee.payRate,
            paySince: employee.paySince,
          }
        : empty(),
    );
  }, [open, employee, form]);

  const close = () => {
    setShowPassword(false);
    onClose();
  };

  const mutation = useMutation({
    mutationFn: (values: FormValues) => {
      const { roleId } = values;
      const percent = canSetPercent
        ? {
            waiterPercent: values.waiterPercent,
            paySchedule: values.paySchedule,
            payPeriodDays: values.paySchedule === 'DAYS' ? values.payPeriodDays : null,
            payRate: values.payRate as number,
            // A new employee's untouched «Учёт с» is the venue's today — the
            // server's clock decides it, not this browser's.
            ...(employee || form.formState.dirtyFields.paySince
              ? { paySince: values.paySince }
              : {}),
          }
        : {};
      if (employee) {
        return usersApi.update(employee.id, {
          fullName: values.fullName,
          login: values.login,
          phone: values.phone || null,
          roleId,
          ...(isSelf ? {} : { isActive: values.isActive }),
          ...(values.password ? { password: values.password } : {}),
          ...percent,
        });
      }
      return usersApi.create({
        fullName: values.fullName,
        login: values.login,
        password: values.password,
        phone: values.phone || undefined,
        roleId,
        isActive: values.isActive,
        ...percent,
      });
    },
    onSuccess: (_, values) => {
      if (!employee) {
        toast.success(t('Сотрудник создан'));
      } else {
        // The server ends the employee's sessions when credentials change or access is revoked.
        const revoked = !isSelf && employee.isActive && !values.isActive;
        const credentials = values.password !== '' || values.login !== employee.login;
        toast.success(t('Сотрудник сохранён'), {
          description: revoked
            ? t('Доступ отключён, все сеансы сотрудника завершены')
            : credentials
              ? isSelf
                ? t('Ваши сеансы на других устройствах завершены')
                : t('Сотруднику нужно войти заново')
              : undefined,
        });
      }
      // The pay terms move the salary balances and paydays in «Расходы».
      invalidateScopes('team', 'expenses');
      if (isSelf) void refreshOwnProfile();
      close();
    },
    onError: (error) => toast.error(getErrorMessage(error)),
  });

  const { errors } = form.formState;
  return (
    <Modal
      open={open}
      onClose={close}
      locked={mutation.isPending}
      size="lg"
      icon={<UserRound />}
      title={employee ? t('Редактирование сотрудника') : t('Новый сотрудник')}
      description={t(
        'Логин и пароль используются для входа в систему, роль определяет доступные разделы.',
      )}
      footer={
        <>
          <Button variant="secondary" onClick={close} disabled={mutation.isPending}>
            {t('Отмена')}
          </Button>
          <Button type="submit" form="employee-form" loading={mutation.isPending}>
            {employee ? t('Сохранить') : t('Создать')}
          </Button>
        </>
      }
    >
      <form
        id="employee-form"
        className="grid gap-4 sm:grid-cols-2"
        onSubmit={form.handleSubmit((values) => mutation.mutate(values))}
        noValidate
      >
        <Input
          containerClassName="sm:col-span-2"
          label={t('ФИО')}
          required
          autoFocus
          maxLength={120}
          placeholder={t('Например: Азиз Каримов')}
          error={errors.fullName?.message}
          {...form.register('fullName')}
        />
        <Input
          label={t('Логин')}
          required
          maxLength={64}
          autoComplete="off"
          spellCheck={false}
          placeholder="aziz.karimov"
          hint={t('Латинские буквы, цифры, «.», «-», «_»')}
          error={errors.login?.message}
          {...form.register('login')}
        />
        <Input
          label={t('Пароль')}
          required={!employee}
          type={showPassword ? 'text' : 'password'}
          maxLength={128}
          autoComplete="new-password"
          placeholder={employee ? '••••••' : undefined}
          hint={employee ? t('Оставьте пустым, чтобы не менять') : t('Минимум 6 символов')}
          error={errors.password?.message}
          rightSlot={
            <IconButton
              size="xs"
              label={showPassword ? t('Скрыть пароль') : t('Показать пароль')}
              icon={showPassword ? <EyeOff /> : <Eye />}
              onClick={() => setShowPassword((value) => !value)}
            />
          }
          {...form.register('password')}
        />
        <Input
          label={t('Телефон')}
          type="tel"
          maxLength={20}
          autoComplete="off"
          placeholder="+998 90 123 45 67"
          error={errors.phone?.message}
          {...form.register('phone')}
        />
        <Controller
          control={form.control}
          name="roleId"
          render={({ field }) => (
            <Select
              label={t('Роль')}
              required
              placeholder={rolesQuery.isLoading ? t('Загрузка…') : t('Выберите роль')}
              value={field.value}
              onChange={field.onChange}
              options={roles.map((role) => ({
                value: role.id,
                label: role.name,
                hint: role.description ?? undefined,
              }))}
              hint={
                rolesQuery.isSuccess && roles.length === 0
                  ? t('Сначала создайте роль в разделе «Роли и доступ»')
                  : undefined
              }
              error={errors.roleId?.message}
            />
          )}
        />
        <Controller
          control={form.control}
          name="waiterPercent"
          render={({ field }) => (
            <div
              className={cn(
                'flex items-center justify-between gap-4 rounded-xl border px-4 py-3 sm:col-span-2',
                errors.waiterPercent ? 'border-danger-200' : 'border-ink-150',
              )}
            >
              <label htmlFor="employee-waiter-percent" className="min-w-0">
                <span className="text-ink-800 block text-sm font-medium">{t('Процент официанта')}</span>
                <span className="text-ink-500 mt-0.5 block text-xs">
                  {errors.waiterPercent?.message ? (
                    <span className="text-danger-600">{errors.waiterPercent.message}</span>
                  ) : canSetPercent ? (
                    t('Доля от его продаж в зале без обслуживания')
                  ) : (
                    t('Доля от продаж в зале · изменяет только суперадмин')
                  )}
                </span>
              </label>
              <NumericInput
                id="employee-waiter-percent"
                containerClassName="w-28 shrink-0"
                decimals={2}
                min={0}
                max={100}
                suffix="%"
                align="right"
                disabled={!canSetPercent}
                value={field.value}
                onChange={field.onChange}
                onBlur={field.onBlur}
              />
            </div>
          )}
        />
        <div className="border-ink-150 rounded-xl border px-4 py-3 sm:col-span-2">
          <p className="text-ink-800 text-sm font-medium">{t('Зарплата')}</p>
          <p className="text-ink-500 mt-0.5 text-xs">
            {canSetPercent
              ? t('Расходы сотрудника копятся до дня выплаты и закрываются выплатой зарплаты')
              : t('Как часто выдаётся зарплата · изменяет только суперадмин')}
          </p>
          <div className="mt-3 grid gap-3 sm:grid-cols-2">
            <Controller
              control={form.control}
              name="paySchedule"
              render={({ field }) => (
                <Select
                  label={t('Выплата')}
                  required
                  disabled={!canSetPercent}
                  value={field.value}
                  onChange={(value) => {
                    field.onChange(value);
                    if (form.formState.isSubmitted) void form.trigger('payPeriodDays');
                  }}
                  options={PAY_SCHEDULES.map((value) => ({
                    value,
                    label:
                      value === 'DAYS' ? t('Раз в несколько дней') : PAY_SCHEDULE_LABELS[value],
                  }))}
                />
              )}
            />
            {schedule === 'DAYS' && (
              <Controller
                control={form.control}
                name="payPeriodDays"
                render={({ field }) => (
                  <NumericInput
                    label={t('Каждые')}
                    required
                    decimals={0}
                    min={2}
                    max={90}
                    suffix={plural(field.value ?? 0, ['день', 'дня', 'дней'])}
                    disabled={!canSetPercent}
                    value={field.value}
                    onChange={field.onChange}
                    onBlur={field.onBlur}
                    error={errors.payPeriodDays?.message}
                  />
                )}
              />
            )}
            <Controller
              control={form.control}
              name="payRate"
              render={({ field }) => (
                <NumericInput
                  label={rateLabel(schedule, periodDays)}
                  required
                  decimals={2}
                  min={0}
                  suffix={t('сум')}
                  disabled={!canSetPercent}
                  value={field.value}
                  onChange={field.onChange}
                  onBlur={field.onBlur}
                  hint={t('0 — без ставки, только процент официанта')}
                  error={errors.payRate?.message}
                />
              )}
            />
            <Input
              type="date"
              label={t('Учёт с')}
              required
              disabled={!canSetPercent}
              hint={t('С этого дня считаются расходы до первой выплаты')}
              error={errors.paySince?.message}
              {...form.register('paySince')}
            />
          </div>
        </div>
        <Controller
          control={form.control}
          name="isActive"
          render={({ field }) => (
            <Switch
              className="rounded-xl border border-ink-150 px-4 py-3 sm:col-span-2"
              label={t('Доступ в систему')}
              description={
                isSelf
                  ? t('Нельзя отключить собственную учётную запись')
                  : t('Отключённый сотрудник не сможет войти, а его текущие сеансы будут завершены')
              }
              checked={field.value}
              onChange={field.onChange}
              disabled={isSelf}
            />
          )}
        />
      </form>
    </Modal>
  );
}
