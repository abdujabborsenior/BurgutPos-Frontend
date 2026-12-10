import type { ExpenseGoodsOption, StockLocation } from '@/api/types';
import { t } from '@/i18n';
import { formatQty } from '@/lib/format';
import { FRACTIONAL_DISH_UNITS, STOCK_UNIT_LABELS } from '@/lib/labels';

export interface GoodsLine {
  key: string;
  option: ExpenseGoodsOption;
  /** Goods of the menu only. */
  location: StockLocation | null;
  quantity: number | null;
}

export const optionKey = (option: Pick<ExpenseGoodsOption, 'itemType' | 'itemId'>) =>
  `${option.itemType}:${option.itemId}`;

/** What the line's place holds right now. */
export const availableOf = (line: Pick<GoodsLine, 'option' | 'location'>) =>
  line.option.itemType === 'INGREDIENT'
    ? (line.option.quantity ?? 0)
    : line.location === 'WAREHOUSE'
      ? (line.option.warehouseQty ?? 0)
      : (line.option.saleQty ?? 0);

/** Weighed units take decimals; pieces and portions of the menu do not. */
export const decimalsOf = (option: ExpenseGoodsOption) =>
  option.itemType === 'INGREDIENT'
    ? option.unit === 'PCS'
      ? 0
      : 3
    : FRACTIONAL_DISH_UNITS.includes(option.unit as never)
      ? 3
      : 0;

/** The reason a line cannot be taken as it is — null when it can. */
export function lineProblem(line: GoodsLine): string | null {
  if (line.quantity === null || line.quantity <= 0) return t('Укажите количество');
  if (line.quantity > availableOf(line)) {
    return t('Не больше {quantity} {unit}', {
      quantity: formatQty(Math.max(availableOf(line), 0)),
      unit: STOCK_UNIT_LABELS[line.option.unit],
    });
  }
  return null;
}

export const lineCost = (line: GoodsLine) =>
  Math.round((line.quantity ?? 0) * line.option.unitCost * 100) / 100;
