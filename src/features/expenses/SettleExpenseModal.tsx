import { useMutation } from '@tanstack/react-query';
import { ChefHat, Crown, HandCoins } from 'lucide-react';
import { useState } from 'react';
import { toast } from 'sonner';
import { expensesApi } from '@/api/expenses.api';
import { getErrorMessage } from '@/api/http';
import type { MealKind, OrderDetail } from '@/api/types';
import { Button, Combobox, Modal, Textarea } from '@/components/ui';
import { useUserOptions } from '@/features/reports/components/useFilterOptions';
import { t } from '@/i18n';
import { cn } from '@/lib/cn';
import { formatMoney } from '@/lib/format';
import { EXPENSE_KIND_LABELS } from '@/lib/labels';
import { invalidateScopes } from '@/lib/realtime';
import { formatOrderNumber } from '@/lib/numbers';

const KINDS: { kind: MealKind; icon: React.ReactNode; hint: string }[] = [
  {
    kind: 'OWNER',
    icon: <Crown />,
    hint: t('Оплата наличными — сумма сразу выдаётся из кассы'),
  },
  { kind: 'STAFF', icon: <ChefHat />, hint: t('Без оплаты, не входит в выручку') },
];

/**
 * «Списать на расход»: the boss (or an employee) ate at a table — instead of
 * paying, the open order is closed as расход шефа / расход сотрудника. The
 * service charge is dropped: the house does not charge itself.
 */
export function SettleExpenseModal({
  order,
  onClose,
  onSettled,
}: {
  order: OrderDetail | null;
  onClose: () => void;
  onSettled: (order: OrderDetail) => void;
}) {
  const users = useUserOptions();
  const [kind, setKind] = useState<MealKind>('OWNER');
  const [employeeId, setEmployeeId] = useState<number | null>(null);
  const [comment, setComment] = useState('');
  const [touched, setTouched] = useState(false);
  const missing = kind === 'STAFF' && employeeId === null;
  const amount = order ? order.total - order.serviceAmount : 0;

  const close = () => {
    setKind('OWNER');
    setEmployeeId(null);
    setComment('');
    setTouched(false);
    onClose();
  };

  const mutation = useMutation({
    mutationFn: () =>
      expensesApi.settleOrder(order?.id as number, {
        kind,
        employeeId: employeeId ?? undefined,
        comment: comment.trim() || undefined,
      }),
    onSuccess: ({ expense, order: settled }) => {
      toast.success(
        t('Заказ #{number} списан: {kind}', {
          number: formatOrderNumber(settled.number),
          kind: EXPENSE_KIND_LABELS[kind].toLowerCase(),
        }),
        {
          description: `${expense.employee?.fullName ?? t('Без имени')} · ${formatMoney(expense.amount)} ${t('сум')}`,
        },
      );
      invalidateScopes('expenses', 'board', 'counters', 'orders', 'dashboard', 'shift');
      onSettled(settled);
      close();
    },
    onError: (error) => toast.error(getErrorMessage(error)),
  });

  return (
    <Modal
      open={order !== null}
      onClose={close}
      locked={mutation.isPending}
      size="md"
      icon={<HandCoins />}
      title={t('Списать на расход · заказ #{number}', { number: formatOrderNumber(order?.number) })}
      description={
        order
          ? order.serviceAmount > 0
            ? t('{sum} сум — обслуживание не начисляется.', { sum: formatMoney(amount) })
            : `${formatMoney(amount)} ${t('сум')}.`
          : undefined
      }
      footer={
        <>
          <Button variant="secondary" onClick={close} disabled={mutation.isPending}>
            {t('Отмена')}
          </Button>
          <Button
            loading={mutation.isPending}
            disabled={missing}
            title={missing ? t('Выберите сотрудника') : undefined}
            onClick={() => {
              setTouched(true);
              if (!missing) mutation.mutate();
            }}
          >
            {t('Списать на расход')}
          </Button>
        </>
      }
    >
      <div className="flex flex-col gap-4">
        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
          {KINDS.map((item) => {
            const active = item.kind === kind;
            return (
              <button
                key={item.kind}
                type="button"
                onClick={() => setKind(item.kind)}
                className={cn(
                  'flex flex-col items-start gap-1 rounded-xl border px-3.5 py-3 text-left transition-colors',
                  active
                    ? 'border-brand-900 bg-brand-50 ring-brand-900 ring-1'
                    : 'border-ink-200 hover:border-ink-300',
                )}
              >
                <span className="text-ink-900 flex items-center gap-2 text-sm font-semibold [&>svg]:size-4">
                  {item.icon}
                  {EXPENSE_KIND_LABELS[item.kind]}
                </span>
                <span className="text-ink-500 text-xs">{item.hint}</span>
              </button>
            );
          })}
        </div>
        <Combobox
          label={kind === 'STAFF' ? t('Сотрудник') : t('Руководитель')}
          required={kind === 'STAFF'}
          clearable={kind === 'OWNER'}
          value={employeeId}
          onChange={setEmployeeId}
          options={users.data ?? []}
          placeholder={kind === 'STAFF' ? t('Выберите сотрудника') : t('Не указан')}
          error={touched && missing ? t('Выберите сотрудника') : undefined}
        />
        <Textarea
          label={t('Комментарий')}
          rows={2}
          maxLength={500}
          value={comment}
          onChange={(event) => setComment(event.target.value)}
        />
      </div>
    </Modal>
  );
}
