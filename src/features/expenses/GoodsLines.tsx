import { Package, X } from 'lucide-react';
import type { ExpenseGoodsOption, StockLocation } from '@/api/types';
import { Combobox, IconButton, NumericInput } from '@/components/ui';
import { t } from '@/i18n';
import { cn } from '@/lib/cn';
import { formatMoney, formatQty } from '@/lib/format';
import { LOCATION_LABELS, STOCK_UNIT_LABELS } from '@/lib/labels';
import { availableOf, decimalsOf, lineCost, lineProblem, optionKey, type GoodsLine } from './goods';

const stockHint = (option: ExpenseGoodsOption) => {
  const unit = STOCK_UNIT_LABELS[option.unit];
  return option.itemType === 'INGREDIENT'
    ? t('Склад · {quantity} {unit}', { quantity: formatQty(option.quantity ?? 0), unit })
    : t('В продаже {sale} · на складе {warehouse} {unit}', {
        sale: formatQty(option.saleQty ?? 0),
        warehouse: formatQty(option.warehouseQty ?? 0),
        unit,
      });
};

/**
 * The goods of «Расход компании» товаром: pick from the stock, say how much
 * (and, for goods of the menu, from where); each line shows what it costs.
 */
export function GoodsLines({
  options,
  lines,
  onChange,
  showErrors,
}: {
  options: ExpenseGoodsOption[];
  lines: GoodsLine[];
  onChange: (lines: GoodsLine[]) => void;
  showErrors: boolean;
}) {
  const taken = new Set(lines.map((line) => optionKey(line.option)));
  const update = (key: string, patch: Partial<GoodsLine>) =>
    onChange(lines.map((line) => (line.key === key ? { ...line, ...patch } : line)));
  const add = (key: string | null) => {
    const option = options.find((item) => optionKey(item) === key);
    if (!option) return;
    const location: StockLocation | null =
      option.itemType === 'DISH'
        ? (option.saleQty ?? 0) > 0 || (option.warehouseQty ?? 0) <= 0
          ? 'SALE'
          : 'WAREHOUSE'
        : null;
    onChange([...lines, { key: crypto.randomUUID(), option, location, quantity: null }]);
  };
  const total = lines.reduce((sum, line) => sum + lineCost(line), 0);

  return (
    <div className="flex flex-col gap-3">
      <Combobox
        label={t('Товар со склада')}
        required
        value={null}
        onChange={add}
        options={options
          .filter((option) => !taken.has(optionKey(option)))
          .map((option) => ({
            value: optionKey(option),
            label: option.name,
            hint: stockHint(option),
          }))}
        placeholder={t('Найдите ингредиент или товар')}
        emptyText={t('Ничего не найдено на складе')}
      />
      {lines.length === 0 ? (
        <div className="border-ink-200 text-ink-500 flex items-center gap-2.5 rounded-xl border border-dashed px-3.5 py-3 text-[13px]">
          <Package className="size-4 shrink-0" />
          {t('Выберите, что взяли со склада: мясо, масло, напитки…')}
        </div>
      ) : (
        <ul className="border-ink-150 divide-ink-100 divide-y rounded-xl border">
          {lines.map((line) => {
            const problem = showErrors || line.quantity !== null ? lineProblem(line) : null;
            const unit = STOCK_UNIT_LABELS[line.option.unit];
            return (
              <li key={line.key} className="flex flex-col gap-2 px-3.5 py-3">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-ink-900 truncate text-sm font-semibold">
                      {line.option.name}
                    </p>
                    <p className="text-ink-500 text-xs">
                      {formatMoney(line.option.unitCost)} {t('сум')} / {unit}
                    </p>
                  </div>
                  <IconButton
                    label={t('Убрать')}
                    icon={<X />}
                    size="sm"
                    className="hover:text-danger-600 -mt-1 -mr-1.5"
                    onClick={() => onChange(lines.filter((item) => item.key !== line.key))}
                  />
                </div>
                {line.option.itemType === 'DISH' && (
                  <div className="flex flex-wrap gap-1.5">
                    {(['SALE', 'WAREHOUSE'] as const).map((place) => {
                      const amount =
                        place === 'SALE'
                          ? (line.option.saleQty ?? 0)
                          : (line.option.warehouseQty ?? 0);
                      const active = line.location === place;
                      return (
                        <button
                          key={place}
                          type="button"
                          onClick={() => update(line.key, { location: place })}
                          className={cn(
                            'h-7 rounded-lg border px-2.5 text-[12px] font-semibold transition-colors',
                            active
                              ? 'border-brand-900 bg-brand-900 text-white'
                              : 'border-ink-200 text-ink-600 hover:border-ink-300 bg-white',
                          )}
                        >
                          {LOCATION_LABELS[place]} · {formatQty(amount)}
                        </button>
                      );
                    })}
                  </div>
                )}
                <div className="flex items-start gap-3">
                  <NumericInput
                    containerClassName="flex-1"
                    inputSize="sm"
                    decimals={decimalsOf(line.option)}
                    min={0}
                    suffix={unit}
                    placeholder={t('Количество')}
                    value={line.quantity}
                    onChange={(value) => update(line.key, { quantity: value })}
                    // Always a hint: the field keeps one wrapper, so an error
                    // appearing mid-typing does not take the focus away.
                    hint={t('Доступно: {quantity} {unit}', {
                      quantity: formatQty(Math.max(availableOf(line), 0)),
                      unit,
                    })}
                    error={problem ?? undefined}
                  />
                  <span className="text-ink-800 tabular w-28 shrink-0 pt-1.5 text-right text-sm font-semibold">
                    {formatMoney(lineCost(line))}
                  </span>
                </div>
              </li>
            );
          })}
        </ul>
      )}
      {lines.length > 0 && (
        <div className="flex items-center justify-between text-sm">
          <span className="text-ink-600">{t('По себестоимости')}</span>
          <span className="text-ink-900 tabular font-semibold">
            {formatMoney(total)} {t('сум')}
          </span>
        </div>
      )}
    </div>
  );
}
