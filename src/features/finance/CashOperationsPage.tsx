import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { ArrowDownToLine, ArrowUpFromLine, Scale, Wallet } from 'lucide-react';
import { useState } from 'react';
import { t, tc } from '@/i18n';
import { qk } from '@/api/keys';
import { financeApi, shiftsApi, type CashOperationParams } from '@/api/shifts.api';
import type { CashOperationRow, CashOperationType } from '@/api/types';
import {
  Badge,
  Button,
  Combobox,
  DataTable,
  EmptyState,
  Field,
  PageHeader,
  Pagination,
  Panel,
  PeriodCard,
  SearchInput,
  Select,
  StatCard,
  Toolbar,
  type Column,
  type SelectOption,
} from '@/components/ui';
import { useUserOptions } from '@/features/reports/components/useFilterOptions';
import { oneOf, toId } from '@/features/reports/components/report-utils';
import { CashOperationModal } from '@/features/shifts/CashOperationModal';
import { useListState } from '@/hooks/useListState';
import { usePeriodParams } from '@/hooks/usePeriodParams';
import { cn } from '@/lib/cn';
import { formatDateTime, formatMoney, plural } from '@/lib/format';
import { CASH_OPERATION_LABELS } from '@/lib/labels';
import { Permission } from '@/lib/permissions';
import { formatId } from '@/lib/numbers';

const TYPE_OPTIONS: SelectOption<CashOperationType | null>[] = [
  { value: null, label: t('Все') },
  { value: 'IN', label: CASH_OPERATION_LABELS.IN },
  { value: 'OUT', label: CASH_OPERATION_LABELS.OUT },
];

const columns: Column<CashOperationRow>[] = [
  {
    key: 'createdAt',
    header: t('Дата'),
    cell: (row) => <span className="whitespace-nowrap text-ink-700 tabular">{formatDateTime(row.createdAt)}</span>,
  },
  {
    key: 'type',
    header: t('Операция'),
    cell: (row) => (
      <Badge size="sm" tone={row.type === 'IN' ? 'success' : 'warning'}>
        {CASH_OPERATION_LABELS[row.type]}
      </Badge>
    ),
  },
  {
    key: 'amount',
    header: t('Сумма'),
    cell: (row) => (
      <span
        className={cn(
          'font-semibold whitespace-nowrap tabular',
          row.type === 'IN' ? 'text-success-700' : 'text-warning-700',
        )}
      >
        {row.type === 'IN' ? '+' : '−'}
        {formatMoney(row.amount)}
      </span>
    ),
  },
  {
    key: 'comment',
    header: t('Комментарий'),
    cell: (row) => <span className="block min-w-[220px] text-left text-ink-800">{row.comment}</span>,
  },
  {
    key: 'shift',
    header: t('Смена'),
    cell: (row) => <span className="text-ink-600 tabular">№ {formatId(row.shiftId)}</span>,
  },
  {
    key: 'createdBy',
    header: t('Сотрудник'),
    cell: (row) => <span className="font-medium whitespace-nowrap text-ink-900">{row.createdBy?.fullName ?? '—'}</span>,
  },
];

const operationsWord = (count: number) => `${count} ${plural(count, ['операция', 'операции', 'операций'])}`;

/**
 * «Финансы» → Кассовые операции: every приход / расход of the drawer for the
 * period, across shifts, with totals — and new ones into the open shift.
 */
export default function CashOperationsPage() {
  const { period, setPeriod } = usePeriodParams({ preset: 'thisMonth' });
  const list = useListState({ limit: 20 });
  const type = oneOf(list.filters.type, ['IN', 'OUT'] as const);
  const userId = toId(list.filters.userId);
  const users = useUserOptions(Permission.FinanceManage);
  const [operation, setOperation] = useState<CashOperationType | null>(null);

  const current = useQuery({ queryKey: qk.shiftCurrent, queryFn: shiftsApi.current });
  const shift = current.data;

  const params: CashOperationParams = {
    page: list.page,
    limit: list.limit,
    search: list.search || undefined,
    from: period.from,
    to: period.to,
    type,
    userId,
  };
  const query = useQuery({
    queryKey: qk.cashOperations(params),
    queryFn: () => financeApi.operations(params),
    placeholderData: keepPreviousData,
  });
  const totals = query.data?.totals;
  const total = query.data?.total;
  const noShift = !current.isLoading && !shift;

  return (
    <div className="flex flex-col gap-4">
      <PageHeader
        title={t('Кассовые операции')}
        subtitle={total === undefined ? ' ' : operationsWord(total)}
        actions={
          <div className="flex flex-wrap items-center gap-2.5">
            <Button
              variant="secondary"
              leftIcon={<ArrowDownToLine className="size-4" />}
              disabled={!shift}
              title={noShift ? t('Смена не открыта') : undefined}
              onClick={() => setOperation('IN')}
            >
              {t('Приход')}
            </Button>
            <Button
              variant="secondary"
              leftIcon={<ArrowUpFromLine className="size-4" />}
              disabled={!shift}
              title={noShift ? t('Смена не открыта') : undefined}
              onClick={() => setOperation('OUT')}
            >
              {tc('касса', 'Расход')}
            </Button>
          </div>
        }
      />
      <PeriodCard value={period} onChange={setPeriod}>
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          <Select
            label={t('Операция')}
            value={type ?? null}
            onChange={(value) => list.setFilter('type', value)}
            options={TYPE_OPTIONS}
          />
          <Field label={t('Сотрудник')}>
            <Combobox
              value={userId ?? null}
              onChange={(value) => list.setFilter('userId', value)}
              options={users.data ?? []}
              placeholder={t('Все')}
              clearable
            />
          </Field>
        </div>
      </PeriodCard>

      <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
        <StatCard
          label={t('Приход')}
          icon={<ArrowDownToLine />}
          loading={!totals}
          value={<span className="text-success-700">{formatMoney(totals?.in ?? 0)}</span>}
          hint={totals ? operationsWord(totals.inCount) : undefined}
        />
        <StatCard
          label={tc('касса', 'Расход')}
          icon={<ArrowUpFromLine />}
          loading={!totals}
          value={<span className="text-warning-700">{formatMoney(totals?.out ?? 0)}</span>}
          hint={totals ? operationsWord(totals.outCount) : undefined}
        />
        <StatCard
          label={t('Сальдо')}
          icon={<Scale />}
          loading={!totals}
          value={
            totals
              ? `${totals.balance > 0 ? '+' : totals.balance < 0 ? '−' : ''}${formatMoney(Math.abs(totals.balance))}`
              : '—'
          }
          hint={t('Приход минус расход за период')}
        />
      </div>

      <Panel>
        <Toolbar>
          <SearchInput value={list.search} onChange={list.setSearch} placeholder={t('Поиск по комментарию')} />
        </Toolbar>
        <DataTable
          columns={columns}
          rows={query.data?.items}
          rowKey={(row) => row.id}
          loading={query.isLoading}
          fetching={query.isPlaceholderData}
          numberedFrom={(list.page - 1) * list.limit}
          empty={
            <EmptyState
              compact
              icon={<Wallet />}
              title={t('Нет операций')}
              description={t(
                'За выбранный период приходов и расходов не было — измените период или фильтры.',
              )}
            />
          }
        />
        <Pagination
          className="mt-4"
          page={list.page}
          limit={list.limit}
          total={total ?? 0}
          onPageChange={list.setPage}
          onLimitChange={list.setLimit}
        />
      </Panel>

      {shift && (
        <CashOperationModal
          open={operation !== null}
          type={operation ?? 'IN'}
          expectedCash={shift.cash.expected}
          onClose={() => setOperation(null)}
        />
      )}
    </div>
  );
}
