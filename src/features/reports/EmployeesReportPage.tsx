import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { reportsApi } from '@/api/analytics.api';
import { qk } from '@/api/keys';
import type { EmployeeReportRow, WaiterFigures } from '@/api/report-types';
import { DataTable, Pagination, Panel, StatCard, type Column } from '@/components/ui';
import { t } from '@/i18n';
import { formatMoney, formatPercent, plural } from '@/lib/format';
import { EmployeeOrdersModal, type EmployeeTarget } from './components/EmployeeOrdersModal';
import {
  KpiGrid,
  Pending,
  ReportEmpty,
  ReportError,
  ReportNote,
  StackedValue,
} from './components/ReportBits';
import { ReportHeader } from './components/ReportHeader';
import { countOf, formatCount } from './components/report-utils';
import { useClientTable } from './components/useClientTable';
import { useReportScope } from './scope/useReportScope';

type Figure = Exclude<keyof WaiterFigures, 'ordersCount'>;

/** «К выплате» can go below zero (ate more than earned): "−12 970". */
const formatSignedPayout = (value: number) =>
  value < 0 ? `−${formatMoney(Math.abs(value))}` : formatMoney(value);

/**
 * Column titles follow the service rate: "Без 10%". The share has no single
 * rate — every employee has their own percent, shown in its own column.
 */
function figureTitles(service: number): Record<Figure, string> {
  const percent = formatMoney(service);
  return {
    revenue: t('Выручка'),
    net: t('Без {percent}%', { percent }),
    base: t('Без {percent}% и С собой', { percent }),
    service: t('{percent}% от базы', { percent }),
    share: t('Доля'),
  };
}

const FIGURES: Figure[] = ['revenue', 'net', 'base', 'service', 'share'];

export default function EmployeesReportPage() {
  const scope = useReportScope();
  const params = scope.params;
  const query = useQuery({
    enabled: scope.ready,
    queryKey: qk.report('employees', params),
    queryFn: () => reportsApi.employees(params),
    placeholderData: keepPreviousData,
  });
  const data = query.data;
  const totals = data?.totals;
  const loading = query.isLoading;
  const stale = query.isPlaceholderData;
  const titles = figureTitles(data?.percent.service ?? 10);
  const [viewing, setViewing] = useState<EmployeeTarget | null>(null);

  const table = useClientTable(data?.items, {
    sorters: {
      name: (row) => row.fullName,
      percent: (row) => row.percent ?? -1,
      orders: (row) => row.ordersCount,
      revenue: (row) => row.revenue,
      net: (row) => row.net,
      base: (row) => row.base,
      service: (row) => row.service,
      share: (row) => row.share,
      expenses: (row) => row.expenses,
      payout: (row) => row.payout,
    },
    defaultSort: { sortBy: 'share', sortOrder: 'DESC' },
  });

  const columns: Column<EmployeeReportRow>[] = [
    {
      key: 'name',
      header: t('Сотрудник'),
      sortKey: 'name',
      cell: (row) => (
        <span className="text-ink-900 font-medium whitespace-nowrap">
          {row.fullName ?? t('Без официанта')}
        </span>
      ),
    },
    {
      key: 'percent',
      header: t('Процент'),
      sortKey: 'percent',
      cell: (row) =>
        row.percent === null ? (
          <span className="text-ink-400">—</span>
        ) : (
          <span className="text-ink-800 tabular font-medium">{formatPercent(row.percent)}</span>
        ),
    },
    {
      key: 'orders',
      header: t('Заказов'),
      sortKey: 'orders',
      cell: (row) => (
        <StackedValue
          value={row.ordersCount}
          pending={row.pending.ordersCount}
          format={formatCount}
        />
      ),
    },
    ...FIGURES.map((figure): Column<EmployeeReportRow> => ({
      key: figure,
      header: titles[figure],
      sortKey: figure,
      cell: (row) => (
        <StackedValue
          value={row[figure]}
          pending={row.pending[figure]}
          strong={figure === 'share'}
          tone={figure === 'share' ? 'success' : undefined}
        />
      ),
    })),
    {
      key: 'expenses',
      header: t('Расход'),
      sortKey: 'expenses',
      cell: (row) =>
        row.expenses > 0 ? (
          <span
            className="text-danger-600 tabular"
            title={countOf(row.expensesCount, plural(row.expensesCount, ['раз', 'раза', 'раз']))}
          >
            −{formatMoney(row.expenses)}
          </span>
        ) : (
          <span className="text-ink-400 tabular">0</span>
        ),
    },
    {
      key: 'payout',
      header: t('К выплате'),
      sortKey: 'payout',
      cell: (row) => (
        <StackedValue
          value={row.payout}
          pending={row.pending.share}
          strong
          tone={row.payout < 0 ? 'danger' : 'success'}
          format={formatSignedPayout}
        />
      ),
    },
  ];

  return (
    <div className="flex flex-col gap-4">
      <ReportHeader
        title={t('Отчёт по сотрудникам')}
        kind="employees"
        exportParams={params}
        facts={
          data &&
          `${countOf(data.items.length, plural(data.items.length, ['сотрудник', 'сотрудника', 'сотрудников']))} · ${countOf(data.totals.ordersCount, plural(data.totals.ordersCount, ['заказ', 'заказа', 'заказов']))}`
        }
      />
      {scope.ready && !(query.isError && !data) && (
        <KpiGrid stale={stale} columns={7}>
          {FIGURES.map((figure) => (
            <StatCard
              key={figure}
              label={titles[figure]}
              tone={figure === 'share' ? 'success' : 'default'}
              loading={loading}
              value={totals ? formatMoney(totals[figure]) : '—'}
              hint={totals && <Pending value={totals.pending[figure]} />}
            />
          ))}
          <StatCard
            label={t('Расход')}
            loading={loading}
            value={
              totals ? (
                <span className={totals.expenses > 0 ? 'text-danger-600' : undefined}>
                  {totals.expenses > 0 ? '−' : ''}
                  {formatMoney(totals.expenses)}
                </span>
              ) : (
                '—'
              )
            }
            hint={t('Питание сотрудников')}
          />
          <StatCard
            label={t('К выплате')}
            tone={totals && totals.payout < 0 ? 'danger' : 'success'}
            loading={loading}
            value={totals ? formatSignedPayout(totals.payout) : '—'}
            hint={totals && <Pending value={totals.pending.share} />}
          />
        </KpiGrid>
      )}
      {scope.card()}
      {!scope.ready ? (
        scope.hint
      ) : (
        <Panel>
          {query.isError && !data ? (
            <ReportError error={query.error} onRetry={() => void query.refetch()} />
          ) : (
            <div className="flex flex-col gap-4">
              <DataTable
                columns={columns}
                rows={table.rows}
                rowKey={(row) => row.userId ?? 'none'}
                onRowClick={setViewing}
                loading={loading}
                fetching={stale}
                numberedFrom={table.offset}
                sortBy={table.sortBy}
                sortOrder={table.sortOrder}
                onSortChange={table.onSortChange}
                empty={<ReportEmpty title={t('Нет заказов за период')} />}
              />
              <Pagination
                page={table.page}
                limit={table.limit}
                total={table.total}
                onPageChange={table.setPage}
                onLimitChange={table.setLimit}
              />
            </div>
          )}
        </Panel>
      )}
      <ReportNote>
        {t(
          'База доли — заказы с обслуживанием (за столом) без самого обслуживания: заказы с собой, доставка и зал в неё не входят. «Процент» — текущий процент сотрудника; оплаченный заказ считается по проценту на момент оплаты. «Расход» — питание сотрудника за период (Расходы → Расход сотрудника), «К выплате» — доля минус расход. Зелёным — заработанное, красным — то, что вычитается. Оранжевым — заказы, которые ещё ожидают оплаты. Нажмите на строку, чтобы открыть счета сотрудника.',
        )}
      </ReportNote>
      <EmployeeOrdersModal
        target={viewing}
        scopeParams={params}
        subtitle={scope.label}
        onClose={() => setViewing(null)}
      />
    </div>
  );
}
