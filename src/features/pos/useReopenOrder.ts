import { useMutation, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { getErrorMessage } from '@/api/http';
import { qk } from '@/api/keys';
import { ordersApi } from '@/api/pos.api';
import type { OrderDetail } from '@/api/types';
import { usePrompt } from '@/components/ui';
import { t } from '@/i18n';
import { formatMoney } from '@/lib/format';
import { invalidateScopes } from '@/lib/realtime';
import { formatOrderNumber } from '@/lib/numbers';

/**
 * «Восстановить заказ»: a paid order becomes open again — the money it holds
 * is reversed (storno) in the current shift — or a cancelled order comes
 * back with the lines cancelled together with it. A reason is mandatory.
 */
export function useReopenOrder() {
  const prompt = usePrompt();
  const queryClient = useQueryClient();
  const mutation = useMutation({
    mutationFn: ({ id, reason }: { id: number; reason: string }) => ordersApi.reopen(id, reason),
    onSuccess: (order) => {
      queryClient.setQueryData(qk.order(order.id), order);
      toast.success(t('Заказ #{number} восстановлен', { number: formatOrderNumber(order.number) }));
      invalidateScopes('board', 'counters', 'orders', 'dashboard', 'shift');
    },
    onError: (error) => toast.error(getErrorMessage(error, t('Не удалось восстановить заказ'))),
  });

  const reopen = async (order: {
    id: number;
    number: number;
    total: number;
    status?: OrderDetail['status'];
  }): Promise<OrderDetail | null> => {
    const cancelled = order.status === 'CANCELLED';
    const reason = await prompt({
      title: t('Восстановить заказ #{number}?', { number: formatOrderNumber(order.number) }),
      description: cancelled
        ? t(
            'Заказ снова станет открытым на {amount} сум: позиции, отменённые вместе с ним, вернутся в заказ и снова спишутся со склада.',
            { amount: formatMoney(order.total) },
          )
        : t(
            'Оплата {amount} сум будет сторнирована в текущей смене, а заказ снова станет открытым: его можно изменить, оплатить заново или отменить с возвратом денег гостю.',
            { amount: formatMoney(order.total) },
          ),
      confirmText: t('Восстановить'),
      tone: 'danger',
      reason: {
        label: t('Причина'),
        placeholder: cancelled
          ? t('Например: заказ отменили по ошибке')
          : t('Например: ошиблись способом оплаты'),
        required: true,
        minLength: 3,
      },
    });
    if (reason === null) return null;
    try {
      return await mutation.mutateAsync({ id: order.id, reason: reason.trim() });
    } catch {
      return null; // already reported by onError
    }
  };

  return { reopen, pendingId: mutation.isPending ? mutation.variables?.id : undefined };
}
