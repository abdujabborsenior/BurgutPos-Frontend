import { useMutation } from '@tanstack/react-query';
import { Ban } from 'lucide-react';
import { useState } from 'react';
import { toast } from 'sonner';
import { expensesApi } from '@/api/expenses.api';
import { getErrorMessage } from '@/api/http';
import type { ExpenseRow } from '@/api/types';
import { Button, Checkbox, Modal, Textarea } from '@/components/ui';
import { t } from '@/i18n';
import { EXPENSE_KIND_LABELS } from '@/lib/labels';
import { formatCurrency } from '@/lib/format';
import { invalidateScopes } from '@/lib/realtime';
import { formatOrderNumber } from '@/lib/numbers';

/**
 * Cancels a mistaken expense (only while its shift is open). Cash comes back
 * to the drawer; a meal's order is cancelled too — the boss's cash sale is
 * reversed — and its dishes go back to stock unless they were already eaten.
 */
export function CancelExpenseModal({
  expense,
  onClose,
}: {
  expense: ExpenseRow | null;
  onClose: () => void;
}) {
  const [reason, setReason] = useState('');
  const [returnToStock, setReturnToStock] = useState(true);
  const [touched, setTouched] = useState(false);
  const invalid = reason.trim().length < 3;
  const meal = expense?.order != null;

  const close = () => {
    setReason('');
    setReturnToStock(true);
    setTouched(false);
    onClose();
  };

  const mutation = useMutation({
    mutationFn: () =>
      expensesApi.cancel(expense?.id as number, {
        reason: reason.trim(),
        returnToStock: meal ? returnToStock : undefined,
      }),
    onSuccess: (cancelled) => {
      toast.success(
        cancelled.kind === 'SALARY'
          ? t('Выплата зарплаты отменена')
          : t('{kind} отменён', { kind: EXPENSE_KIND_LABELS[cancelled.kind] }),
        {
          description: formatCurrency(cancelled.amount),
        },
      );
      invalidateScopes('expenses', 'shift', 'dashboard', 'orders', 'stock');
      close();
    },
    onError: (error) => toast.error(getErrorMessage(error)),
  });

  const salary = expense?.kind === 'SALARY';
  const returnsCash =
    expense?.method?.type === 'CASH' &&
    (expense.kind === 'COMPANY' || salary) &&
    expense.amount > 0;
  const reopens = salary ? (expense?.settled?.count ?? 0) : 0;
  return (
    <Modal
      open={expense !== null}
      onClose={close}
      locked={mutation.isPending}
      size="md"
      icon={<Ban />}
      title={
        salary
          ? t('Отменить выплату зарплаты')
          : expense
            ? t('Отменить: {kind}', { kind: EXPENSE_KIND_LABELS[expense.kind].toLowerCase() })
            : t('Отменить расход')
      }
      description={
        expense
          ? `${formatCurrency(expense.amount)}${expense.employee ? ` · ${expense.employee.fullName}` : ''}${
              returnsCash
                ? `. ${t('Наличные вернутся в кассу.')}`
                : expense.isGoods
                  ? `. ${t('Товар вернётся на склад.')}`
                  : ''
            }${
              meal
                ? `. ${t('Заказ #{number} будет отменён.', { number: formatOrderNumber(expense.order?.number) })}`
                : ''
            }${
              reopens
                ? `. ${t('Закрытые ею расходы сотрудника ({count}) снова будут ждать выплаты.', {
                    count: reopens,
                  })}`
                : ''
            }`
          : undefined
      }
      footer={
        <>
          <Button variant="secondary" onClick={close} disabled={mutation.isPending}>
            {t('Не отменять')}
          </Button>
          <Button
            variant="danger"
            loading={mutation.isPending}
            disabled={invalid}
            title={invalid ? t('Укажите причину (минимум 3 символа)') : undefined}
            onClick={() => {
              setTouched(true);
              if (!invalid) mutation.mutate();
            }}
          >
            {t('Отменить расход')}
          </Button>
        </>
      }
    >
      <div className="flex flex-col gap-4">
        <Textarea
          label={t('Причина')}
          required
          rows={2}
          maxLength={500}
          autoFocus
          placeholder={t('Например: оформлено по ошибке')}
          value={reason}
          onChange={(event) => setReason(event.target.value)}
          error={touched && invalid ? t('Укажите причину (минимум 3 символа)') : undefined}
        />
        {meal && (
          <Checkbox
            checked={returnToStock}
            onChange={setReturnToStock}
            label={t('Вернуть блюда на склад')}
            description={t('Снимите отметку, если блюда уже приготовлены и съедены.')}
          />
        )}
      </div>
    </Modal>
  );
}
