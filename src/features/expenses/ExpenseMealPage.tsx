import { useMutation } from '@tanstack/react-query';
import { CheckCircle2 } from 'lucide-react';
import { useState } from 'react';
import { Navigate, useNavigate, useParams } from 'react-router';
import { toast } from 'sonner';
import { expensesApi } from '@/api/expenses.api';
import { getErrorCode, getErrorMessage } from '@/api/http';
import type { MealKind } from '@/api/types';
import { Button, Combobox, Textarea } from '@/components/ui';
import { MenuPane } from '@/features/pos/components/MenuPane';
import { CartLines, TotalsBlock } from '@/features/pos/components/OrderLines';
import { EmptyCart, PanelHeader, PanelShell } from '@/features/pos/components/OrderPanel';
import { ShiftBanner } from '@/features/pos/components/ShiftBanner';
import { useCart } from '@/features/pos/useCart';
import { usePosMenu, useSettings, useShiftStatus } from '@/features/pos/usePosData';
import { useUserOptions } from '@/features/reports/components/useFilterOptions';
import { t } from '@/i18n';
import { formatMoney } from '@/lib/format';
import { EXPENSE_KIND_LABELS } from '@/lib/labels';
import { printKitchenTickets } from '@/lib/print';
import { invalidateScopes } from '@/lib/realtime';
import { formatOrderNumber } from '@/lib/numbers';
import { useAuthStore } from '@/stores/auth.store';
import { expensesPath, kindOfSlug, useExpenseAccess } from './access';
import { MealBalanceNote } from './salary';

/** «Расход сотрудника» / «Расход шефа»: dishes picked from the menu like an order. */
export default function ExpenseMealPage() {
  const { kind: slug } = useParams();
  const access = useExpenseAccess();
  const kind = kindOfSlug(slug);
  if (kind === null || kind === 'COMPANY' || kind === 'SALARY' || !access.can(kind)) {
    return <Navigate to="/pos/expenses" replace />;
  }
  return <MealComposer key={kind} kind={kind} />;
}

function MealComposer({ kind }: { kind: MealKind }) {
  const navigate = useNavigate();
  const me = useAuthStore((state) => state.user);
  const { manager } = useExpenseAccess();
  const { data: settings } = useSettings();
  const { data: shift } = useShiftStatus();
  const menu = usePosMenu();
  const users = useUserOptions();
  const cart = useCart(`expense:${kind}`, settings?.allowNegativeStock ?? false);
  const staff = kind === 'STAFF';
  const self = me && !me.isSuperadmin ? me.id : null;
  const [employeeId, setEmployeeId] = useState<number | null>(staff ? self : null);
  const [comment, setComment] = useState('');
  const [touched, setTouched] = useState(false);
  const employeeMissing = staff && employeeId === null;

  const create = useMutation({
    mutationFn: () =>
      expensesApi.createMeal({
        kind,
        employeeId: employeeId ?? undefined,
        items: cart.toInput(),
        comment: comment.trim() || undefined,
      }),
    onSuccess: ({ expense, order, addedItemIds }) => {
      cart.clear();
      invalidateScopes('expenses', 'orders', 'stock', 'shift', 'dashboard', 'board', 'counters');
      toast.success(t('{kind} оформлен', { kind: EXPENSE_KIND_LABELS[kind] }), {
        description: `${expense.employee?.fullName ?? t('Без имени')} · ${formatMoney(expense.amount)} ${t('сум')} · ${t('заказ #{number}', { number: formatOrderNumber(order.number) })}`,
      });
      if (settings?.autoPrintKitchenTicket) {
        void printKitchenTickets(order, settings, addedItemIds, { completedBy: me?.fullName });
      }
      navigate(expensesPath(kind));
    },
    onError: (error) => {
      toast.error(getErrorMessage(error));
      if (getErrorCode(error) === 'SHIFT_CLOSED') invalidateScopes('shift');
      invalidateScopes('menu');
    },
  });

  const submit = () => {
    setTouched(true);
    if (employeeMissing) {
      toast.error(t('Выберите сотрудника'));
      return;
    }
    create.mutate();
  };

  return (
    <div className="flex flex-col gap-4 lg:h-[calc(100dvh-108px)]">
      <ShiftBanner />
      <div className="flex min-h-0 flex-1 flex-col gap-4 lg:flex-row">
        <MenuPane
          categories={menu.data}
          loading={menu.isLoading}
          cartQuantities={cart.quantities}
          allowNegative={settings?.allowNegativeStock ?? false}
          onPick={cart.pick}
        />
        <PanelShell>
          <PanelHeader
            back={expensesPath(kind)}
            title={EXPENSE_KIND_LABELS[kind]}
            subtitle={
              staff
                ? t('Питание за счёт заведения')
                : t('Оплачивается наличными и сразу выдаётся из кассы')
            }
          />
          <div className="min-h-0 flex-1 scrollbar-thin overflow-y-auto px-5 py-4">
            <div className="flex flex-col gap-4">
              {staff && !manager ? (
                <div className="border-ink-150 bg-ink-50 rounded-xl border px-3.5 py-2.5 text-sm">
                  <span className="text-ink-500">{t('Сотрудник:')} </span>
                  <span className="text-ink-900 font-semibold">{me?.fullName}</span>
                </div>
              ) : (
                <Combobox
                  label={staff ? t('Сотрудник') : t('Руководитель')}
                  required={staff}
                  clearable={!staff}
                  value={employeeId}
                  onChange={setEmployeeId}
                  options={users.data ?? []}
                  placeholder={staff ? t('Выберите сотрудника') : t('Не указан')}
                  error={touched && employeeMissing ? t('Выберите сотрудника') : undefined}
                />
              )}
              {/* What this meal adds to: the employee's expenses since the last payout. */}
              {staff && <MealBalanceNote employeeId={employeeId} />}
              <div>
                <p className="text-ink-500 mb-2 text-xs font-semibold tracking-[0.06em] uppercase">
                  {t('Блюда')}
                </p>
                {cart.lines.length === 0 ? (
                  <EmptyCart
                    title={t('Блюда не выбраны')}
                    hint={t('Выберите блюда в меню слева — например, плов, чай, лепёшку и салат.')}
                  />
                ) : (
                  <CartLines
                    lines={cart.lines}
                    onQuantity={cart.changeQuantity}
                    onEditQuantity={cart.editQuantity}
                    onComment={cart.comment}
                    onRemove={cart.remove}
                  />
                )}
              </div>
              <Textarea
                label={t('Комментарий')}
                rows={2}
                maxLength={300}
                placeholder={staff ? t('Например: обед') : t('Например: ужин с гостями')}
                value={comment}
                onChange={(event) => setComment(event.target.value)}
              />
            </div>
          </div>
          <div className="border-ink-100 border-t px-5 py-4">
            <TotalsBlock rows={[]} total={cart.subtotal} totalLabel={t('Сумма расхода')} />
            <p className="text-ink-500 mt-2 text-xs">
              {staff
                ? t('Не входит в выручку. Копится и вычитается при выплате зарплаты.')
                : t(
                    'Попадёт в «Наличные» на дашборде; та же сумма выдаётся из кассы — остаток кассы не изменится.',
                  )}
            </p>
            <Button
              size="xl"
              fullWidth
              className="mt-4"
              leftIcon={<CheckCircle2 className="size-5" />}
              disabled={cart.lines.length === 0 || !shift || employeeMissing}
              title={
                employeeMissing
                  ? t('Выберите сотрудника')
                  : cart.lines.length === 0
                    ? t('Выберите блюда')
                    : undefined
              }
              loading={create.isPending}
              onClick={submit}
            >
              {!shift ? t('Смена не открыта') : t('Оформить расход')}
            </Button>
          </div>
        </PanelShell>
      </div>
      {cart.quantityModal}
    </div>
  );
}
