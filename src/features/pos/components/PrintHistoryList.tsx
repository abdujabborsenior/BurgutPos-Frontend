import type { OrderPrintKind, OrderPrintView } from '@/api/types';
import { Badge } from '@/components/ui';
import { t } from '@/i18n';
import { formatDateTime } from '@/lib/format';

const PRINT_KIND_LABELS: Record<OrderPrintKind, string> = {
  PRECHECK: t('Счёт'),
  RECEIPT: t('Чек'),
};

/** «История печати чеков»: every bill and receipt printed for an order, oldest first. */
export function PrintHistoryList({ prints }: { prints: OrderPrintView[] }) {
  if (prints.length === 0) return <p className="text-ink-500 text-sm">{t('Ещё не печатался')}</p>;
  return (
    <ul className="divide-ink-100 flex flex-col divide-y text-sm">
      {prints.map((print) => (
        <li key={print.id} className="flex items-center justify-between gap-4 py-2">
          <span className="flex min-w-0 flex-wrap items-center gap-2">
            <span className="text-ink-900 font-medium">{print.printedBy?.fullName ?? '—'}</span>
            {print.printerName && (
              <Badge size="sm" tone="neutral">
                {print.printerName}
              </Badge>
            )}
            <span className="text-ink-500 text-xs">{PRINT_KIND_LABELS[print.kind]}</span>
          </span>
          <span className="text-ink-700 tabular shrink-0">{formatDateTime(print.createdAt)}</span>
        </li>
      ))}
    </ul>
  );
}
