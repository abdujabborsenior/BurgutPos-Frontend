import type { OrderDetail } from '@/api/types';
import { ORDER_TYPE_LABELS } from '@/lib/labels';
import { formatOrderNumber } from '@/lib/numbers';

/** How an order is named on screen: its table, or its type and number. */
export function orderTitle(order: Pick<OrderDetail, 'type' | 'table' | 'number'>): string {
  return order.type === 'TABLE' && order.table
    ? order.table.name
    : `${ORDER_TYPE_LABELS[order.type]} · #${formatOrderNumber(order.number)}`;
}
