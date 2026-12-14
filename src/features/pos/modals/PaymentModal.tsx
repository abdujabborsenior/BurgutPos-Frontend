import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Banknote,
  CreditCard,
  Delete,
  HandCoins,
  RefreshCw,
  Smartphone,
  Wallet,
  X,
} from 'lucide-react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { toast } from 'sonner';
import { getErrorMessage } from '@/api/http';
import { qk } from '@/api/keys';
import { ordersApi } from '@/api/pos.api';
import type { OrderDetail, PaymentMethodOption, PaymentMethodType } from '@/api/types';
import { Button, Checkbox, Modal, NumericInput, PageSpinner } from '@/components/ui';
import { SettleExpenseModal } from '@/features/expenses/SettleExpenseModal';
import { t } from '@/i18n';
import { cn } from '@/lib/cn';
import { formatMoney } from '@/lib/format';
import { Permission } from '@/lib/permissions';
import { invalidateScopes } from '@/lib/realtime';
import { formatOrderNumber } from '@/lib/numbers';
import { useCan } from '@/stores/auth.store';
import { orderTitle } from '../orderTitle';
import { usePaymentMethods, useSettings } from '../usePosData';
import { usePrintOrder } from '../usePrintOrder';

const METHOD_ICONS: Record<PaymentMethodType, React.ReactNode> = {
  CASH: <Wallet />,
  CARD: <CreditCard />,
  ONLINE: <Smartphone />,
  OTHER: <Banknote />,
};

const DIGIT_KEYS = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '0', '00', '000'] as const;
const ADD_KEYS = [10_000, 20_000, 50_000, 100_000, 200_000, 500_000] as const;
const DISCOUNT_STEPS = [5, 10, 15, 20] as const;
/** 999 999 999 999 — far above any bill, keeps typed amounts sane. */
const MAX_DIGITS = 12;

const round2 = (value: number) => Math.round(value * 100) / 100;

/** The amount the keypad writes into: one per payment method. */
type Amounts = Map<number, number | null>;

function PaymentForm({
  order,
  methods,
  onDone,
  onCancel,
  onSettle,
}: {
  order: OrderDetail;
  methods: PaymentMethodOption[];
  onDone: (order: OrderDetail) => void;
  onCancel: () => void;
  /** «На расход»: close the order as a staff / boss meal instead. */
  onSettle?: () => void;
}) {
  const queryClient = useQueryClient();
  const { data: settings } = useSettings();
  const printing = usePrintOrder();
  const canDiscount = useCan(Permission.OrdersDiscount);
  const total = order.total;

  const defaultMethod = methods.find((method) => method.type === 'CASH') ?? methods[0];
  const [amounts, setAmounts] = useState<Amounts>(
    () => new Map(defaultMethod && total > 0 ? [[defaultMethod.id, total]] : []),
  );
  /** The method the keypad types into. */
  const [activeId, setActiveId] = useState<number | null>(defaultMethod?.id ?? null);
  /** A pre-filled amount is replaced by the first key, not appended to. */
  const [fresh, setFresh] = useState(true);
  const [print, setPrint] = useState(settings?.autoPrintReceipt ?? true);
  const [customPercent, setCustomPercent] = useState<number | null>(null);

  const methodById = useMemo(
    () => new Map(methods.map((method) => [method.id, method])),
    [methods],
  );
  const sum = (filter: (methodId: number) => boolean) =>
    round2([...amounts].reduce((acc, [id, value]) => (filter(id) ? acc + (value ?? 0) : acc), 0));
  const received = sum(() => true);
  const cashReceived = sum((id) => methodById.get(id)?.type === 'CASH');
  const remaining = round2(Math.max(0, total - received));
  const change = round2(Math.max(0, received - total));
  const nonCashOverpay = change > cashReceived;
  const payments = [...amounts]
    .filter(([, value]) => (value ?? 0) > 0)
    .map(([methodId, value]) => ({ methodId, amount: value ?? 0 }));
  const canSubmit = total === 0 || (received >= total && !nonCashOverpay);

  const pay = useMutation({
    mutationFn: () => ordersApi.pay(order.id, payments),
    onSuccess: (paid) => {
      toast.success(
        paid.changeAmount > 0
          ? t('Заказ #{number} оплачен · сдача {change}', {
              number: formatOrderNumber(paid.number),
              change: formatMoney(paid.changeAmount),
            })
          : t('Заказ #{number} оплачен', { number: formatOrderNumber(paid.number) }),
      );
      invalidateScopes('board', 'counters', 'orders', 'dashboard', 'shift');
      if (print) void printing.receipt(paid);
      onDone(paid);
    },
    onError: (error) => toast.error(getErrorMessage(error)),
  });

  const discount = useMutation({
    mutationFn: (percent: number | null) =>
      ordersApi.discount(order.id, percent === null ? null : 'PERCENT', percent ?? 0),
    onSuccess: (updated, percent) => {
      toast.success(
        percent === null
          ? t('Скидка убрана')
          : t('Скидка {percent}% применена', { percent: formatMoney(percent) }),
      );
      setCustomPercent(null);
      // The form re-opens on the new total (its key carries it).
      queryClient.setQueryData(qk.order(updated.id), updated);
      invalidateScopes('board', 'orders');
    },
    onError: (error) => toast.error(getErrorMessage(error)),
  });

  const busy = pay.isPending || discount.isPending;
  const others = (methodId: number) => sum((id) => id !== methodId);

  const write = useCallback((methodId: number, value: number | null) => {
    setAmounts((current) => new Map(current).set(methodId, value));
  }, []);

  /** Choosing a method: its own amount, or what is still due when it has none. */
  const choose = (methodId: number) => {
    if (!amounts.has(methodId)) {
      const due = round2(Math.max(0, total - received));
      write(methodId, due > 0 ? due : null);
    }
    setActiveId(methodId);
    setFresh(true);
  };

  /** ⟳ — this method takes whatever the others leave. */
  const fillRest = (methodId: number) => {
    const due = round2(Math.max(0, total - others(methodId)));
    write(methodId, due > 0 ? due : null);
    setActiveId(methodId);
    setFresh(true);
  };

  const remove = (methodId: number) => {
    setAmounts((current) => {
      const next = new Map(current);
      next.delete(methodId);
      return next;
    });
    if (activeId === methodId) {
      const rest = [...amounts.keys()].filter((id) => id !== methodId);
      setActiveId(rest[0] ?? null);
    }
    setFresh(true);
  };

  const keypad = useCallback(
    (key: string | number) => {
      if (activeId === null) return;
      const current = amounts.get(activeId) ?? null;
      const digits = fresh || current === null ? '' : String(Math.trunc(current));
      let next: number | null;
      if (typeof key === 'number') {
        next = (fresh ? 0 : (current ?? 0)) + key;
      } else if (key === 'clear') {
        next = null;
      } else if (key === 'back') {
        const shorter = digits.slice(0, -1);
        next = shorter ? Number(shorter) : null;
      } else {
        const joined = (digits + key).replace(/^0+(?=\d)/, '');
        if (joined.length > MAX_DIGITS) return;
        next = Number(joined);
      }
      write(activeId, next);
      setFresh(false);
    },
    [activeId, amounts, fresh, write],
  );

  const submit = useCallback(() => {
    if (canSubmit && !busy) pay.mutate();
  }, [busy, canSubmit, pay]);

  // The physical keyboard drives the keypad too, unless a field has the focus.
  const keypadRef = useRef(keypad);
  const submitRef = useRef(submit);
  useEffect(() => {
    keypadRef.current = keypad;
    submitRef.current = submit;
  });
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null;
      if (target?.closest('input, textarea, [contenteditable="true"]')) return;
      if (/^\d$/.test(event.key)) keypadRef.current(event.key);
      else if (event.key === 'Backspace') keypadRef.current('back');
      else if (event.key === 'Delete') keypadRef.current('clear');
      else if (event.key === 'Enter') submitRef.current();
      else return;
      event.preventDefault();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const currentPercent = order.discountType === 'PERCENT' ? order.discountValue : null;
  const keyClass =
    'flex items-center justify-center rounded-xl border border-ink-150 bg-ink-50 font-semibold text-ink-800 tabular transition-colors hover:bg-ink-100 active:bg-ink-150 disabled:cursor-not-allowed disabled:opacity-45';

  return (
    <div className="grid gap-6 md:grid-cols-[minmax(0,1fr)_300px]">
      {/* ───────────── Left: what is due and how it is paid ───────────── */}
      <div className="flex min-w-0 flex-col gap-4">
        <div className="border-ink-150 bg-ink-25 rounded-2xl border px-5 py-4">
          <div className="flex items-baseline justify-between gap-4">
            <span className="text-ink-700 text-base font-medium">{t('К оплате')}</span>
            <span className="text-ink-950 tabular text-[30px] leading-none font-bold tracking-[-0.02em]">
              {formatMoney(total)}
            </span>
          </div>
          {(order.discountAmount > 0 || order.serviceAmount > 0 || order.deliveryFee > 0) && (
            <p className="text-ink-500 tabular mt-2 flex flex-wrap justify-end gap-x-3 text-xs">
              <span>{t('Позиции {amount}', { amount: formatMoney(order.subtotal) })}</span>
              {order.discountAmount > 0 && (
                <span className="text-danger-600">
                  {currentPercent !== null
                    ? t('Скидка {percent}% −{amount}', {
                        percent: formatMoney(currentPercent),
                        amount: formatMoney(order.discountAmount),
                      })
                    : t('Скидка −{amount}', { amount: formatMoney(order.discountAmount) })}
                </span>
              )}
              {order.serviceAmount > 0 && (
                <span>
                  {t('Обслуживание {percent}% +{amount}', {
                    percent: formatMoney(order.servicePercent),
                    amount: formatMoney(order.serviceAmount),
                  })}
                </span>
              )}
              {order.deliveryFee > 0 && (
                <span>{t('Доставка +{amount}', { amount: formatMoney(order.deliveryFee) })}</span>
              )}
            </p>
          )}
        </div>

        <div className="flex flex-col gap-1 text-sm">
          <div className="flex items-center justify-between">
            <span className="text-ink-600">{t('Покрыто')}</span>
            <span className="text-ink-900 tabular font-semibold">
              {formatMoney(Math.min(received, total))} / {formatMoney(total)}
            </span>
          </div>
          {remaining > 0 && (
            <div className="flex items-center justify-between">
              <span className="text-ink-600">{t('Осталось')}</span>
              <span className="text-danger-600 tabular font-semibold">
                {formatMoney(remaining)}
              </span>
            </div>
          )}
          {change > 0 && (
            <div className="flex items-center justify-between">
              <span className="text-ink-600">{t('Сдача')}</span>
              <span className="text-success-700 tabular font-semibold">{formatMoney(change)}</span>
            </div>
          )}
          {nonCashOverpay && (
            <p className="text-danger-600 text-xs font-medium">
              {t(
                'Сдача выдаётся только наличными: безналичная оплата не может превышать сумму к оплате.',
              )}
            </p>
          )}
        </div>

        <div>
          <p className="text-ink-700 mb-2 text-[13px] font-medium">{t('Способ оплаты')}</p>
          <div className="flex flex-col gap-2">
            {methods.map((method) => {
              const chosen = amounts.has(method.id);
              const focused = chosen && activeId === method.id;
              return (
                <div
                  key={method.id}
                  className="grid grid-cols-[minmax(0,1fr)_44px_150px] items-center gap-2"
                >
                  <button
                    type="button"
                    onClick={() => choose(method.id)}
                    disabled={busy}
                    className={cn(
                      'flex h-11 min-w-0 items-center gap-2.5 rounded-xl border px-3.5 text-left text-sm font-semibold transition-colors [&_svg]:size-[18px] [&_svg]:shrink-0',
                      chosen
                        ? 'border-brand-900 bg-brand-900 text-white'
                        : 'border-ink-150 bg-ink-50 text-ink-500 hover:bg-ink-100 hover:text-ink-700',
                      focused && 'ring-brand-500/30 ring-4',
                    )}
                  >
                    {METHOD_ICONS[method.type]}
                    <span className="truncate">{method.name}</span>
                  </button>
                  <button
                    type="button"
                    title={t('Остаток — на этот способ')}
                    aria-label={t('Остаток на «{name}»', { name: method.name })}
                    onClick={() => fillRest(method.id)}
                    disabled={busy}
                    className="border-ink-200 text-ink-600 hover:border-ink-300 hover:text-brand-800 flex size-11 items-center justify-center rounded-xl border bg-white transition-colors"
                  >
                    <RefreshCw className="size-4" />
                  </button>
                  {chosen ? (
                    <div
                      className="relative"
                      onFocusCapture={() => {
                        setActiveId(method.id);
                        setFresh(false);
                      }}
                    >
                      <NumericInput
                        value={amounts.get(method.id) ?? null}
                        onChange={(value) => write(method.id, value)}
                        min={0}
                        decimals={2}
                        className={cn('pr-9', focused && 'border-brand-500')}
                      />
                      <button
                        type="button"
                        aria-label={t('Убрать «{name}»', { name: method.name })}
                        onClick={() => remove(method.id)}
                        className="text-ink-400 hover:text-danger-600 absolute top-1/2 right-2 -translate-y-1/2 rounded-md p-1"
                      >
                        <X className="size-4" />
                      </button>
                    </div>
                  ) : (
                    <span />
                  )}
                </div>
              );
            })}
          </div>
        </div>

        {canDiscount && (
          <div>
            <p className="text-ink-700 mb-2 text-[13px] font-medium">{t('Скидка')}</p>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                disabled={busy || order.discountType === null}
                onClick={() => discount.mutate(null)}
                className={cn(
                  'h-9 rounded-lg border px-3 text-sm font-semibold transition-colors disabled:cursor-default',
                  order.discountType === null
                    ? 'border-brand-900 bg-brand-50 text-brand-900'
                    : 'border-ink-200 text-ink-700 hover:border-ink-300 bg-white',
                )}
              >
                {t('Без скидки')}
              </button>
              {DISCOUNT_STEPS.map((percent) => (
                <button
                  key={percent}
                  type="button"
                  disabled={busy || currentPercent === percent}
                  onClick={() => discount.mutate(percent)}
                  className={cn(
                    'tabular h-9 rounded-lg border px-3 text-sm font-semibold transition-colors disabled:cursor-default',
                    currentPercent === percent
                      ? 'border-brand-900 bg-brand-50 text-brand-900'
                      : 'border-ink-200 text-ink-700 hover:border-ink-300 bg-white',
                  )}
                >
                  {percent}%
                </button>
              ))}
              <div className="flex items-center gap-1.5">
                <NumericInput
                  value={customPercent}
                  onChange={setCustomPercent}
                  min={0}
                  max={100}
                  decimals={2}
                  suffix="%"
                  placeholder={t('Другая')}
                  inputSize="sm"
                  containerClassName="w-28"
                />
                {customPercent !== null &&
                  customPercent > 0 &&
                  customPercent !== currentPercent && (
                    <Button
                      size="sm"
                      variant="brand-soft"
                      loading={discount.isPending && discount.variables === customPercent}
                      disabled={busy}
                      onClick={() => discount.mutate(customPercent)}
                    >
                      {t('Применить')}
                    </Button>
                  )}
              </div>
            </div>
            {order.discountType === 'AMOUNT' && (
              <p className="text-ink-500 mt-1.5 text-xs">
                {t('Сейчас скидка суммой: −{amount}. Процент заменит её.', {
                  amount: formatMoney(order.discountAmount),
                })}
              </p>
            )}
          </div>
        )}

        <div className="mt-auto flex flex-wrap items-center justify-between gap-3 pt-1">
          <Checkbox checked={print} onChange={setPrint} label={t('Напечатать чек')} />
          {onSettle && (
            <Button
              variant="secondary"
              size="sm"
              leftIcon={<HandCoins className="size-4" />}
              disabled={busy}
              onClick={onSettle}
              title={t('Не оплата: заказ списывается как расход шефа или сотрудника')}
            >
              {t('На расход')}
            </Button>
          )}
        </div>
      </div>

      {/* ───────────── Right: the keypad ───────────── */}
      <div className="flex flex-col gap-2">
        <div className="grid grid-cols-3 gap-2">
          {DIGIT_KEYS.map((key) => (
            <button
              key={key}
              type="button"
              disabled={activeId === null || busy}
              onClick={() => keypad(key)}
              className={cn(keyClass, 'h-14 text-xl')}
            >
              {key}
            </button>
          ))}
        </div>
        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            disabled={activeId === null || busy}
            onClick={() => keypad('clear')}
            className={cn(keyClass, 'text-ink-600 h-11 text-sm')}
          >
            {t('Очистить')}
          </button>
          <button
            type="button"
            aria-label={t('Стереть цифру')}
            disabled={activeId === null || busy}
            onClick={() => keypad('back')}
            className={cn(keyClass, 'text-ink-600 h-11')}
          >
            <Delete className="size-5" />
          </button>
        </div>
        <div className="grid grid-cols-3 gap-2">
          {ADD_KEYS.map((value) => (
            <button
              key={value}
              type="button"
              disabled={activeId === null || busy}
              onClick={() => keypad(value)}
              className={cn(keyClass, 'text-ink-600 h-11 text-[13px]')}
            >
              +{formatMoney(value)}
            </button>
          ))}
        </div>
        <div className="mt-auto grid grid-cols-2 gap-2 pt-2">
          <Button size="lg" variant="secondary" onClick={onCancel} disabled={busy}>
            {t('Отмена')}
          </Button>
          <Button
            size="lg"
            disabled={!canSubmit || discount.isPending}
            loading={pay.isPending}
            onClick={submit}
          >
            {t('Подтвердить')}
          </Button>
        </div>
      </div>
    </div>
  );
}

export function PaymentModal({
  orderId,
  onClose,
  onPaid,
}: {
  orderId: number | null;
  onClose: () => void;
  /** The order is closed — paid, or written off to «Расходы». */
  onPaid?: (order: OrderDetail) => void;
}) {
  const { data: methods, isLoading: methodsLoading } = usePaymentMethods();
  const canSettle = useCan([Permission.OrdersPay, Permission.FinanceManage]);
  const [settling, setSettling] = useState(false);
  const { data: order, isLoading } = useQuery({
    queryKey: qk.order(orderId ?? 0),
    queryFn: () => ordersApi.get(orderId as number),
    enabled: orderId !== null,
  });
  const hasItems = order?.items.some((item) => item.status === 'ACTIVE') ?? false;

  const finish = (closed: OrderDetail) => {
    setSettling(false);
    onPaid?.(closed);
    onClose();
  };

  return (
    <>
      <Modal
        open={orderId !== null && !settling}
        onClose={onClose}
        size="xl"
        title={
          <span className="flex items-baseline gap-2">
            {t('Оплата заказа')}
            {order && (
              <span className="text-ink-500 truncate text-[15px] font-medium">
                {orderTitle(order)}
              </span>
            )}
          </span>
        }
      >
        {isLoading || methodsLoading || !order || !methods ? (
          <PageSpinner />
        ) : order.status !== 'OPEN' ? (
          <p className="text-ink-600 py-8 text-center text-sm">{t('Заказ уже закрыт.')}</p>
        ) : methods.length === 0 ? (
          <p className="text-ink-600 py-8 text-center text-sm">
            {t('Нет активных способов оплаты. Добавьте их в настройках.')}
          </p>
        ) : (
          <PaymentForm
            key={`${order.id}-${order.total}`}
            order={order}
            methods={methods}
            onCancel={onClose}
            onDone={finish}
            onSettle={canSettle && hasItems ? () => setSettling(true) : undefined}
          />
        )}
      </Modal>
      <SettleExpenseModal
        order={settling && order ? order : null}
        onClose={() => setSettling(false)}
        onSettled={finish}
      />
    </>
  );
}
