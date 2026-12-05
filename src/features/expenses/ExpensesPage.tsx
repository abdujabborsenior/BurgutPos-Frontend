import { keepPreviousData, useQuery } from '@tanstack/react-query';
import {
  Ban,
  Banknote,
  ChefHat,
  CreditCard,
  Crown,
  Package,
  Plus,
  Receipt,
  Users,
  Wallet,
} from 'lucide-react';
import { useState } from 'react';
import { Navigate, useNavigate, useParams } from 'react-router';
import { expensesApi, type ExpenseListParams } from '@/api/expenses.api';
import { qk } from '@/api/keys';
import type { ExpenseKind, ExpenseRow, ExpenseTotals } from '@/api/types';
import { ForbiddenPage } from '@/components/feedback/StatusPages';
import {
  Badge,
  Button,
  Card,
  CardHeader,
  Combobox,
  DataTable,
  EmptyState,
  Field,
  IconButton,
  Pagination,
  Panel,
  PeriodCard,
  SearchInput,
  Segmented,
  Select,
  StatCard,
  Toolbar,
  type Column,
  type SelectOption,
} from '@/components/ui';
import { ShiftBanner } from '@/features/pos/components/ShiftBanner';
import { usePaymentMethods, useShiftStatus } from '@/features/pos/usePosData';
import { OrderDetailsModal } from '@/features/reports/components/OrderDetailsModal';
import { oneOf, toId } from '@/features/reports/components/report-utils';
import { useUserOptions } from '@/features/reports/components/useFilterOptions';
import { useListState } from '@/hooks/useListState';
import { usePeriodParams } from '@/hooks/usePeriodParams';
import { cn } from '@/lib/cn';
import { formatDateTime, formatMoney, formatQty, plural } from '@/lib/format';
import { EXPENSE_KIND_LABELS, STOCK_UNIT_LABELS } from '@/lib/labels';
import { Permission } from '@/lib/permissions';
import { useCan } from '@/stores/auth.store';
import { CancelExpenseModal } from './CancelExpenseModal';
import { CompanyExpenseModal } from './CompanyExpenseModal';
import { expensesPath, kindOfSlug, newMealPath, useExpenseAccess } from './access';

const KIND_ICONS: Record<ExpenseKind, React.ReactNode> = {
  COMPANY: <Wallet />,
  STAFF: <ChefHat />,
  OWNER: <Crown />,
};

const STATUSES = ['active', 'cancelled'] as const;
const STATUS_OPTIONS: SelectOption<(typeof STATUSES)[number] | null>[] = [
  { value: null, label: 'Все' },
  { value: 'active', label: 'Действующие' },
  { value: 'cancelled', label: 'Отменённые' },
];

const recordsWord = (count: number) => `${count} ${plural(count, ['запись', 'записи', 'записей'])}`;

/** «Плов × 1» — whole units read as they are, weighed ones carry their unit. */
const lineLabel = (line: ExpenseRow['lines'][number]) =>
  `${line.name} × ${formatQty(line.quantity)}${line.unit === 'KG' || line.unit === 'L' ? ` ${STOCK_UNIT_LABELS[line.unit]}` : ''}`;

/** Goods taken from the stock always say their unit: «Мол гўшти × 2,5 кг». */
const goodsLabel = (line: ExpenseRow['lines'][number]) =>
  `${line.name} × ${formatQty(line.quantity)} ${STOCK_UNIT_LABELS[line.unit]}`;

/**
 * «Расходы» — the POS tab next to Столы / С собой / Доставка / Зал:
 * расход компании (money out, cash or card), расход сотрудника (meals of the
 * staff) and расход шефа (the boss's meals, booked as cash). Each section is
 * its own URL: /pos/expenses/company | staff | owner.
 */
export default function ExpensesPage() {
  const { kind: slug } = useParams();
  const access = useExpenseAccess();
  const kind = kindOfSlug(slug);
  if (!kind || !access.can(kind)) {
    return access.kinds.length ? (
      <Navigate to={expensesPath(access.kinds[0])} replace />
    ) : (
      <ForbiddenPage />
    );
  }
  return <ExpensesSection key={kind} kind={kind} />;
}

function ExpensesSection({ kind }: { kind: ExpenseKind }) {
  const navigate = useNavigate();
  const access = useExpenseAccess();
  const canOpenOrders = useCan(Permission.ReportsView);
  const { data: shift, isLoading: shiftLoading } = useShiftStatus();
  const { period, setPeriod } = usePeriodParams({ preset: 'today' });
  const list = useListState({ limit: 20 });
  const employeeId = toId(list.filters.employee);
  // «Способ»: a payment method, or «goods» — taken from the stock.
  const goodsOnly = list.filters.method === 'goods';
  const methodId = goodsOnly ? undefined : toId(list.filters.method);
  const status = oneOf(list.filters.status, STATUSES);
  const users = useUserOptions();
  const methods = usePaymentMethods();
  const [companyOpen, setCompanyOpen] = useState(false);
  const [cancelling, setCancelling] = useState<ExpenseRow | null>(null);
  const [orderId, setOrderId] = useState<number | null>(null);

  const meal = kind !== 'COMPANY';
  const params: ExpenseListParams = {
    kind,
    page: list.page,
    limit: list.limit,
    search: list.search || undefined,
    from: period.from,
    to: period.to,
    employeeId,
    methodId: kind === 'COMPANY' ? methodId : undefined,
    subject: kind === 'COMPANY' && goodsOnly ? 'goods' : undefined,
    status,
  };
  const query = useQuery({
    queryKey: qk.expenses(params),
    queryFn: () => expensesApi.list(params),
    placeholderData: keepPreviousData,
  });
  const totals = query.data?.totals;
  const noShift = !shiftLoading && !shift;

  const add = () => {
    if (kind === 'COMPANY') setCompanyOpen(true);
    else navigate(newMealPath(kind));
  };

  const personHeader =
    kind === 'COMPANY' ? 'Кто взял' : kind === 'STAFF' ? 'Сотрудник' : 'Руководитель';
  const columns: Column<ExpenseRow>[] = [
    {
      key: 'createdAt',
      header: 'Дата',
      cell: (row) => (
        <span className="text-ink-700 tabular whitespace-nowrap">
          {formatDateTime(row.createdAt)}
        </span>
      ),
    },
    {
      key: 'employee',
      header: personHeader,
      cell: (row) => (
        <span className="text-ink-900 font-medium whitespace-nowrap">
          {row.employee?.fullName ?? '—'}
        </span>
      ),
    },
    ...(meal
      ? [
          {
            key: 'lines',
            header: 'Блюда',
            // The comment («Обед») sits under the dishes — no column of its own.
            cell: (row: ExpenseRow) => (
              <span className="block min-w-[220px] text-left">
                <span className="text-ink-800 block">
                  {row.lines.length ? row.lines.map(lineLabel).join(', ') : '—'}
                </span>
                {row.comment && (
                  <span className="text-ink-500 mt-0.5 block text-[12px]">{row.comment}</span>
                )}
              </span>
            ),
          },
        ]
      : [
          {
            key: 'method',
            header: 'Способ',
            cell: (row: ExpenseRow) =>
              row.isGoods ? (
                <Badge size="sm" tone="brand">
                  Товар со склада
                </Badge>
              ) : row.method ? (
                <Badge size="sm" tone={row.method.type === 'CASH' ? 'warning' : 'neutral'}>
                  {row.method.name}
                </Badge>
              ) : (
                '—'
              ),
          },
        ]),
    {
      key: 'amount',
      header: 'Сумма',
      cell: (row) => (
        <span
          className={cn(
            'tabular font-semibold whitespace-nowrap',
            row.cancelledAt ? 'text-ink-400 line-through' : 'text-ink-900',
          )}
        >
          {formatMoney(row.amount)}
        </span>
      ),
    },
    ...(meal
      ? []
      : [
          {
            key: 'comment',
            header: 'На что',
            // Goods: what was taken sits under what it was taken for.
            cell: (row: ExpenseRow) => (
              <span className="block min-w-[200px] text-left">
                <span className="text-ink-800 block">{row.comment || '—'}</span>
                {row.isGoods && row.lines.length > 0 && (
                  <span className="text-ink-500 mt-0.5 block text-[12px]">
                    {row.lines.map(goodsLabel).join(', ')}
                  </span>
                )}
              </span>
            ),
          },
        ]),
    ...(meal
      ? [
          {
            key: 'order',
            header: 'Заказ',
            cell: (row: ExpenseRow) => (
              <span className="text-ink-600 tabular whitespace-nowrap">
                {row.order ? `#${row.order.number}` : '—'}
              </span>
            ),
          },
        ]
      : []),
    {
      key: 'createdBy',
      header: 'Оформил',
      cell: (row) => (
        <span className="flex flex-col items-center leading-tight whitespace-nowrap">
          <span className="text-ink-800">{row.createdBy?.fullName ?? '—'}</span>
          <span className="text-ink-500 tabular text-[11.5px]">смена №{row.shiftId}</span>
        </span>
      ),
    },
    {
      key: 'status',
      header: '',
      align: 'center',
      cell: (row) =>
        row.cancelledAt ? (
          <span title={row.cancelReason ? `Причина: ${row.cancelReason}` : undefined}>
            <Badge size="sm" tone="danger">
              Отменён
            </Badge>
          </span>
        ) : access.manager && row.shiftOpen ? (
          <IconButton
            label="Отменить расход"
            icon={<Ban />}
            size="sm"
            className="hover:text-danger-600"
            onClick={() => setCancelling(row)}
          />
        ) : null,
    },
  ];

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Segmented
          value={kind}
          onChange={(value) => navigate(expensesPath(value))}
          items={access.kinds.map((item) => ({
            value: item,
            label: EXPENSE_KIND_LABELS[item],
            icon: KIND_ICONS[item],
          }))}
        />
        <Button
          leftIcon={<Plus className="size-4" />}
          disabled={!shift}
          title={noShift ? 'Смена не открыта' : undefined}
          onClick={add}
        >
          {kind === 'COMPANY'
            ? 'Новый расход'
            : kind === 'STAFF'
              ? 'Оформить питание'
              : 'Оформить расход шефа'}
        </Button>
      </div>
      <ShiftBanner />

      <PeriodCard value={period} onChange={setPeriod}>
        <div
          className={cn(
            'grid grid-cols-1 gap-4',
            access.manager ? 'md:grid-cols-3' : 'md:grid-cols-2',
          )}
        >
          {kind === 'COMPANY' && (
            <Select
              label="Способ"
              value={goodsOnly ? 'goods' : (methodId ?? null)}
              onChange={(value) => list.setFilter('method', value)}
              options={[
                { value: null, label: 'Все' },
                ...(methods.data ?? []).map((method) => ({ value: method.id, label: method.name })),
                { value: 'goods', label: 'Товар со склада' },
              ]}
            />
          )}
          {access.manager && (
            <Field label={personHeader}>
              <Combobox
                value={employeeId ?? null}
                onChange={(value) => list.setFilter('employee', value)}
                options={users.data ?? []}
                placeholder="Все"
                clearable
              />
            </Field>
          )}
          <Select
            label="Статус"
            value={status ?? null}
            onChange={(value) => list.setFilter('status', value)}
            options={STATUS_OPTIONS}
          />
        </div>
      </PeriodCard>

      <Stats kind={kind} totals={totals} manager={access.manager} />

      <div
        className={cn('grid gap-4', meal && access.manager && 'xl:grid-cols-[minmax(0,1fr)_320px]')}
      >
        <Panel className="min-w-0">
          <Toolbar>
            <SearchInput value={list.search} onChange={list.setSearch} placeholder="Поиск" />
          </Toolbar>
          <DataTable
            columns={columns}
            rows={query.data?.items}
            rowKey={(row) => row.id}
            loading={query.isLoading}
            fetching={query.isPlaceholderData}
            numberedFrom={(list.page - 1) * list.limit}
            rowClassName={(row) => (row.cancelledAt ? 'opacity-60' : undefined)}
            onRowClick={
              meal && canOpenOrders ? (row) => row.order && setOrderId(row.order.id) : undefined
            }
            empty={
              <EmptyState
                compact
                icon={KIND_ICONS[kind]}
                title="Расходов нет"
                description={
                  kind === 'COMPANY'
                    ? 'За выбранный период из кассы ничего не выдавалось.'
                    : kind === 'STAFF'
                      ? 'Питание сотрудников за выбранный период не оформлялось.'
                      : 'Расходов шефа за выбранный период нет.'
                }
              />
            }
          />
          <Pagination
            className="mt-4"
            page={list.page}
            limit={list.limit}
            total={query.data?.total ?? 0}
            onPageChange={list.setPage}
            onLimitChange={list.setLimit}
          />
        </Panel>
        {meal && access.manager && (
          <ByEmployee
            kind={kind}
            totals={totals}
            selected={employeeId}
            onSelect={(id) => list.setFilter('employee', id === employeeId ? null : id)}
          />
        )}
      </div>

      <CompanyExpenseModal open={companyOpen} onClose={() => setCompanyOpen(false)} />
      <CancelExpenseModal expense={cancelling} onClose={() => setCancelling(null)} />
      <OrderDetailsModal orderId={orderId} onClose={() => setOrderId(null)} />
    </div>
  );
}

function Stats({
  kind,
  totals,
  manager,
}: {
  kind: ExpenseKind;
  totals: ExpenseTotals | undefined;
  /** An employee sees only his own meals — no «how many people» card for him. */
  manager: boolean;
}) {
  const loading = !totals;
  const cancelledHint =
    totals && totals.cancelled.count > 0
      ? `Отменено: ${totals.cancelled.count} на ${formatMoney(totals.cancelled.amount)}`
      : undefined;
  if (kind === 'COMPANY') {
    const cash = (totals?.byMethod ?? []).filter((method) => method.type === 'CASH');
    const other = (totals?.byMethod ?? []).filter((method) => method.type !== 'CASH');
    const sum = (rows: typeof cash) => rows.reduce((total, row) => total + row.amount, 0);
    return (
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-4">
        <StatCard
          label="Всего расходов"
          icon={<Receipt />}
          tone="brand"
          loading={loading}
          value={formatMoney(totals?.amount ?? 0)}
          hint={totals ? (cancelledHint ?? recordsWord(totals.count)) : undefined}
        />
        <StatCard
          label="Наличными из кассы"
          icon={<Banknote />}
          loading={loading}
          value={formatMoney(sum(cash))}
          hint="Уменьшают наличные в кассе смены"
        />
        <StatCard
          label="Картой и онлайн"
          icon={<CreditCard />}
          loading={loading}
          value={formatMoney(sum(other))}
          hint={
            other.length
              ? other.map((row) => `${row.name}: ${formatMoney(row.amount)}`).join(' · ')
              : 'Наличные в кассе не меняются'
          }
        />
        <StatCard
          label="Товаром со склада"
          icon={<Package />}
          loading={loading}
          value={formatMoney(totals?.goods ?? 0)}
          hint="По себестоимости, списано со склада"
        />
      </div>
    );
  }
  const people = (totals?.byEmployee ?? []).filter((row) => row.employee).length;
  return (
    <div className={cn('grid grid-cols-1 gap-4', manager ? 'md:grid-cols-3' : 'md:grid-cols-2')}>
      <StatCard
        label={kind === 'STAFF' ? 'Питание сотрудников' : 'Расход шефа'}
        icon={KIND_ICONS[kind]}
        tone="brand"
        loading={loading}
        value={formatMoney(totals?.amount ?? 0)}
        hint={
          kind === 'STAFF'
            ? 'Не входит в выручку; вычитается из доли в «По сотрудникам»'
            : 'Учтён как оплата наличными и выдан из кассы'
        }
      />
      <StatCard
        label="Записей"
        icon={<Receipt />}
        loading={loading}
        value={formatMoney(totals?.count ?? 0)}
        hint={cancelledHint ?? 'Без отменённых'}
      />
      {manager && (
        <StatCard
          label={kind === 'STAFF' ? 'Сотрудников' : 'Руководителей'}
          icon={<Users />}
          loading={loading}
          value={formatMoney(people)}
          hint={
            kind === 'OWNER' && totals?.byEmployee.some((row) => !row.employee)
              ? 'Есть записи без имени'
              : undefined
          }
        />
      )}
    </div>
  );
}

/** Who ate how much in the period — a click filters the list by that person. */
function ByEmployee({
  kind,
  totals,
  selected,
  onSelect,
}: {
  kind: ExpenseKind;
  totals: ExpenseTotals | undefined;
  selected: number | undefined;
  onSelect: (id: number) => void;
}) {
  const rows = totals?.byEmployee ?? [];
  return (
    <Card className="self-start">
      <CardHeader
        title={kind === 'STAFF' ? 'По сотрудникам' : 'По руководителям'}
        icon={<Users />}
        subtitle="За выбранный период"
      />
      <div className="px-5 pt-2 pb-4">
        {!rows.length ? (
          <p className="text-ink-500 py-6 text-center text-sm">Нет данных</p>
        ) : (
          <ul className="flex flex-col">
            {rows.map((row) => {
              const id = row.employee?.id;
              const active = id !== undefined && id === selected;
              return (
                <li key={id ?? 'none'} className="border-ink-100 border-b last:border-b-0">
                  <button
                    type="button"
                    disabled={id === undefined}
                    onClick={() => id !== undefined && onSelect(id)}
                    className={cn(
                      'flex w-full items-center justify-between gap-3 rounded-lg px-2 py-2.5 text-left text-sm transition-colors',
                      id !== undefined && 'hover:bg-ink-50',
                      active && 'bg-brand-50',
                    )}
                  >
                    <span className="min-w-0">
                      <span
                        className={cn(
                          'block truncate font-medium',
                          active ? 'text-brand-900' : 'text-ink-900',
                        )}
                      >
                        {row.employee?.fullName ?? 'Без имени'}
                      </span>
                      <span className="text-ink-500 text-xs">{recordsWord(row.count)}</span>
                    </span>
                    <span className="text-ink-900 tabular shrink-0 font-semibold">
                      {formatMoney(row.amount)}
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </Card>
  );
}
