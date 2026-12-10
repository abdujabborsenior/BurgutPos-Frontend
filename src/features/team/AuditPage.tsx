import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { ScrollText } from 'lucide-react';
import { useMemo } from 'react';
import { qk } from '@/api/keys';
import { auditApi, type AuditParams } from '@/api/team.api';
import type { AuditEventView } from '@/api/types';
import {
  Badge,
  Combobox,
  DataTable,
  EmptyState,
  Field,
  PageHeader,
  Pagination,
  Panel,
  PeriodCard,
  SearchInput,
  Toolbar,
  type Column,
} from '@/components/ui';
import { toId } from '@/features/reports/components/report-utils';
import { useListState } from '@/hooks/useListState';
import { usePeriodParams } from '@/hooks/usePeriodParams';
import { t } from '@/i18n';
import { formatDateTime, plural } from '@/lib/format';

type Tone = 'danger' | 'warning' | 'success' | 'brand' | 'neutral';

/** Colour only where it means something: money going out or being undone. */
const ACTION_TONE: Record<string, Tone> = {
  'order.cancel': 'danger',
  'order.item_cancel': 'danger',
  'order.reopen': 'warning',
  'order.discount': 'warning',
  'order.unlock': 'warning',
  'cash.out': 'warning',
  'cash.in': 'success',
  'stock.write_off': 'danger',
  'record.delete': 'danger',
  'user.delete': 'danger',
  'role.delete': 'danger',
  'shift.open': 'brand',
  'shift.close': 'brand',
};

const columns: Column<AuditEventView>[] = [
  {
    key: 'createdAt',
    header: t('Дата'),
    cell: (row) => <span className="whitespace-nowrap text-ink-700 tabular">{formatDateTime(row.createdAt)}</span>,
  },
  {
    key: 'actor',
    header: t('Сотрудник'),
    cell: (row) => <span className="font-medium whitespace-nowrap text-ink-900">{row.actorName}</span>,
  },
  {
    key: 'action',
    header: t('Событие'),
    cell: (row) => (
      <Badge size="sm" tone={ACTION_TONE[row.action] ?? 'neutral'}>
        {row.actionLabel}
      </Badge>
    ),
  },
  {
    key: 'summary',
    header: t('Описание'),
    cell: (row) => <span className="block min-w-[320px] text-left leading-snug text-ink-800">{row.summary}</span>,
  },
];

/**
 * Журнал событий: who did what that matters — cancellations, discounts,
 * restored orders, cash in/out, shifts, staff, roles and settings.
 */
export default function AuditPage() {
  const { period, setPeriod } = usePeriodParams({ preset: 'thisWeek' });
  const list = useListState({ limit: 20 });
  const action = list.filters.action || undefined;
  const actorId = toId(list.filters.actorId);

  const filters = useQuery({ queryKey: qk.auditFilters, queryFn: auditApi.filters, staleTime: 60_000 });
  const actionOptions = useMemo(
    () => (filters.data?.actions ?? []).map((item) => ({ value: item.value, label: item.label })),
    [filters.data],
  );
  const actorOptions = useMemo(
    () => (filters.data?.actors ?? []).map((user) => ({ value: user.id, label: user.fullName })),
    [filters.data],
  );

  const params: AuditParams = {
    page: list.page,
    limit: list.limit,
    search: list.search || undefined,
    from: period.from,
    to: period.to,
    action,
    actorId,
  };
  const query = useQuery({
    queryKey: qk.audit(params),
    queryFn: () => auditApi.list(params),
    placeholderData: keepPreviousData,
  });
  const total = query.data?.total;

  return (
    <div className="flex flex-col gap-4">
      <PageHeader
        title={t('Журнал событий')}
        subtitle={
          total === undefined
            ? ' '
            : `${total} ${plural(total, ['событие', 'события', 'событий'])}`
        }
      />
      <PeriodCard value={period} onChange={setPeriod}>
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          <Field label={t('Событие')}>
            <Combobox
              value={action ?? null}
              onChange={(value) => list.setFilter('action', value)}
              options={actionOptions}
              placeholder={t('Все события')}
              clearable
            />
          </Field>
          <Field label={t('Сотрудник')}>
            <Combobox
              value={actorId ?? null}
              onChange={(value) => list.setFilter('actorId', value)}
              options={actorOptions}
              placeholder={t('Все')}
              clearable
            />
          </Field>
        </div>
      </PeriodCard>
      <Panel>
        <Toolbar>
          <SearchInput value={list.search} onChange={list.setSearch} placeholder={t('Поиск')} />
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
              icon={<ScrollText />}
              title={t('Нет событий')}
              description={t('За выбранный период событий не было — измените период или фильтры.')}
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
    </div>
  );
}
