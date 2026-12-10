import type { OrderStatus } from '@/api/types';
import type { BadgeTone } from '@/components/ui';
import { t } from '@/i18n';

/** How an order status reads everywhere in reports: the list and the order window. */
export const ORDER_STATUS_VIEW: Record<OrderStatus, { label: string; tone: BadgeTone }> = {
  OPEN: { label: t('Ожидает оплаты'), tone: 'warning' },
  PAID: { label: t('Оплачен'), tone: 'success' },
  CANCELLED: { label: t('Отменён'), tone: 'danger' },
  MERGED: { label: t('Объединён'), tone: 'neutral' },
  EXPENSE: { label: t('Расход сотрудника'), tone: 'brand' },
};
