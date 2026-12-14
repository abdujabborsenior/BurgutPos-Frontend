import { keepPreviousData, useMutation, useQuery } from '@tanstack/react-query';
import {
  Ban,
  Banknote,
  ChefHat,
  CreditCard,
  Crown,
  FileSpreadsheet,
  HandCoins,
  Package,
  Plus,
  Receipt,
  Users,
  Wallet,
} from 'lucide-react';
import { useState } from 'react';
import { Navigate, useNavigate, useParams } from 'react-router';
import { toast } from 'sonner';
import { expensesApi, type ExpenseListParams } from '@/api/expenses.api';
import { getErrorMessage } from '@/api/http';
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
import { t } from '@/i18n';
import { cn } from '@/lib/cn';
import { formatDateTime, formatMoney, formatQty, plural } from '@/lib/format';
import { dayOf } from '@/lib/period';
import { EXPENSE_KIND_LABELS, STOCK_UNIT_LABELS } from '@/lib/labels';
import { Permission } from '@/lib/permissions';
import { formatId, formatOrderNumber } from '@/lib/numbers';
import { useCan } from '@/stores/auth.store';
import { CancelExpenseModal } from './CancelExpenseModal';
import { CompanyExpenseModal } from './CompanyExpenseModal';
import { expensesPath, kindOfSlug, newMealPath, useExpenseAccess } from './access';
import { describePeriod } from './pay';
import { MyBalanceCard, SalaryBalances } from './salary';
import { SalaryPayoutModal, type PayoutTarget } from './SalaryPayoutModal';

const KIND_ICONS: Record<ExpenseKind, React.ReactNode> = {
  COMPANY: <Wallet />,
  STAFF: <ChefHat />,
  SALARY: <HandCoins />,
  OWNER: <Crown />,
};

const SETTLEMENTS = ['open', 'settled'] as const;
const SETTLEMENT_OPTIONS: SelectOption<(typeof SETTLEMENTS)[number] | null>[] = [
  { value: null, label: t('Все') },
  { value: 'open', label: t('Ждут выплаты') },
  { value: 'settled', label: t('Закрыты выплатой') },
];

const STATUSES = ['active', 'cancelled'] as const;
const STATUS_OPTIONS: SelectOption<(typeof STATUSES)[number] | null>[] = [
  { value: null, label: t('Все') },
  { value: 'active', label: t('Действующие') },
  { value: 'cancelled', label: t('Отменённые') },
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
 * staff — they accumulate until a payout closes them), зарплата (payouts for
 * a period) and расход шефа (the boss's meals, booked as cash). Each section
 * is its own URL: /pos/expenses/company | staff | salary | owner.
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
  const settlement = oneOf(list.filters.settlement, SETTLEMENTS);
  const users = useUserOptions();
  const methods = usePaymentMethods();
  const [companyOpen, setCompanyOpen] = useState(false);
  const [cancelling, setCancelling] = useState<ExpenseRow | null>(null);
  const [orderId, setOrderId] = useState<number | null>(null);
  const [payout, setPayout] = useState<PayoutTarget | null>(null);

  const meal = kind === 'STAFF' || kind === 'OWNER';
  const salary = kind === 'SALARY';
  const myBalance = useQuery({
    queryKey: qk.mySalary,
    queryFn: expensesApi.myBalance,
    enabled: kind === 'STAFF' && !access.manager,
  });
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
    settlement: kind === 'STAFF' ? settlement : undefined,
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
    else if (kind === 'SALARY') setPayout({ employeeId: null });
    else navigate(newMealPath(kind));
  };

  // «Скачать Excel» (superadmin): the days of the chosen period, day by day.
  const excel = useMutation({
    mutationFn: () => expensesApi.exportDays({ from: dayOf(period.from), to: dayOf(period.to) }),
    onError: (error) => toast.error(getErrorMessage(error)),
  });

  const personHeader =
    kind === 'COMPANY' ? t('Кто взял') : kind === 'OWNER' ? t('Руководитель') : t('Сотрудник');
  // Статус, plus «Сотрудник» for a manager and «Способ» / «Выплата» where they apply.
  const filterCount =
    1 + (access.manager ? 1 : 0) + (kind === 'COMPANY' || kind === 'STAFF' ? 1 : 0);
  const columns: Column<ExpenseRow>[] = [
    {
      key: 'createdAt',
      header: t('Дата'),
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
            header: t('Блюда'),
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
          ...(salary
            ? [
                {
                  key: 'period',
                  header: t('За период'),
                  cell: (row: ExpenseRow) => (
                    <span className="text-ink-800 tabular whitespace-nowrap">
                      {row.periodFrom && row.periodTo
                        ? describePeriod(row.periodFrom, row.periodTo)
                        : '—'}
                    </span>
                  ),
                },
              ]
            : []),
          {
            key: 'method',
            header: t('Способ'),
            cell: (row: ExpenseRow) =>
              row.isGoods ? (
                <Badge size="sm" tone="brand">
                  {t('Товар со склада')}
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
      header: t('Сумма'),
      cell: (row) => (
        <span
          className={cn(
            'tabular font-semibold whitespace-nowrap',
            row.cancelledAt
              ? 'text-ink-400 line-through'
              : row.kind === 'STAFF'
                ? 'text-danger-600'
                : 'text-ink-900',
          )}
        >
          {row.kind === 'STAFF' && !row.cancelledAt ? '−' : ''}
          {formatMoney(row.amount)}
        </span>
      ),
    },
    ...(salary
      ? [
          {
            key: 'settled',
            header: t('Закрыто расходов'),
            // The meals the payout took off the pay — red, they came off it.
            cell: (row: ExpenseRow) =>
              row.settled?.count ? (
                <span className="flex flex-col items-center leading-tight whitespace-nowrap">
                  <span className="text-danger-600 tabular font-semibold">
                    −{formatMoney(row.settled.amount)}
                  </span>
                  <span className="text-ink-500 text-[11.5px]">
                    {recordsWord(row.settled.count)}
                  </span>
                </span>
              ) : (
                <span className="text-ink-400">—</span>
              ),
          },
          {
            key: 'comment',
            header: t('Комментарий'),
            cell: (row: ExpenseRow) => (
              <span className="text-ink-700 block min-w-[160px] text-left">
                {row.comment || '—'}
              </span>
            ),
          },
        ]
      : []),
    ...(meal || salary
      ? []
      : [
          {
            key: 'comment',
            header: t('На что'),
            // Goods: what was taken sits under what it was taken for.
            cell: (row: ExpenseRow) => (
              <span className="block min-w-[200px] text-left">
                <span className="text-ink-800 block">{row.comment || '—'}</span>
                {row.periodFrom && row.periodTo && (
                  <span className="text-brand-800 mt-0.5 block text-[12px] font-medium">
                    {t('За {period}', { period: describePeriod(row.periodFrom, row.periodTo) })}
                  </span>
                )}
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
            header: t('Заказ'),
            cell: (row: ExpenseRow) => (
              <span className="text-ink-600 tabular whitespace-nowrap">
                {row.order ? `#${formatOrderNumber(row.order.number)}` : '—'}
              </span>
            ),
          },
        ]
      : []),
    ...(kind === 'STAFF'
      ? [
          {
            key: 'settledBy',
            header: t('Выплата'),
            // Accumulating until the payday, closed once the pay is handed out.
            cell: (row: ExpenseRow) =>
              row.cancelledAt ? null : row.settledBy ? (
                <span
                  title={t('Закрыт выплатой №{id}', { id: formatId(row.settledBy.id) })}
                  className="flex flex-col items-center leading-tight whitespace-nowrap"
                >
                  <Badge size="sm" tone="success">
                    {t('Закрыт')}
                  </Badge>
                  <span className="text-ink-500 tabular mt-0.5 text-[11px]">
                    {describePeriod(row.settledBy.periodFrom, row.settledBy.periodTo)}
                  </span>
                </span>
              ) : (
                <Badge size="sm" tone="warning">
                  {t('Ждёт выплаты')}
                </Badge>
              ),
          },
        ]
      : []),
    {
      key: 'createdBy',
      header: t('Оформил'),
      cell: (row) => (
        <span className="flex flex-col items-center leading-tight whitespace-nowrap">
          <span className="text-ink-800">{row.createdBy?.fullName ?? '—'}</span>
          <span className="text-ink-500 tabular text-[11.5px]">
            {t('смена №{id}', { id: formatId(row.shiftId) })}
          </span>
        </span>
      ),
    },
    {
      key: 'status',
      header: '',
      align: 'center',
      cell: (row) =>
        row.cancelledAt ? (
          <span
            title={
              row.cancelReason ? t('Причина: {reason}', { reason: row.cancelReason }) : undefined
            }
          >
            <Badge size="sm" tone="danger">
              {t('Отменён')}
            </Badge>
          </span>
        ) : access.manager && row.shiftOpen ? (
          <IconButton
            label={t('Отменить расход')}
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
        <div className="flex flex-wrap items-center gap-2">
          {access.canExport && (
            <Button
              variant="secondary"
              leftIcon={<FileSpreadsheet className="size-4" />}
              loading={excel.isPending}
              title={t('Все расходы выбранного периода по дням — для суперадмина')}
              onClick={() => excel.mutate()}
            >
              {t('Скачать Excel')}
            </Button>
          )}
          <Button
            leftIcon={salary ? <HandCoins className="size-4" /> : <Plus className="size-4" />}
            disabled={!shift}
            title={noShift ? t('Смена не открыта') : undefined}
            onClick={add}
          >
            {kind === 'COMPANY'
              ? t('Новый расход')
              : kind === 'STAFF'
                ? t('Оформить питание')
                : kind === 'SALARY'
                  ? t('Выдать зарплату')
                  : t('Оформить расход шефа')}
          </Button>
        </div>
      </div>
      <ShiftBanner />
      {kind === 'STAFF' && myBalance.data && <MyBalanceCard balance={myBalance.data} />}
      {salary && (
        <SalaryBalances
          onPay={(row) => setPayout({ employeeId: row.employee.id, period: row.suggested })}
        />
      )}

      <PeriodCard value={period} onChange={setPeriod}>
        <div
          className={cn(
            'grid grid-cols-1 gap-4',
            filterCount > 2 ? 'md:grid-cols-3' : 'md:grid-cols-2',
          )}
        >
          {kind === 'COMPANY' && (
            <Select
              label={t('Способ')}
              value={goodsOnly ? 'goods' : (methodId ?? null)}
              onChange={(value) => list.setFilter('method', value)}
              options={[
                { value: null, label: t('Все') },
                ...(methods.data ?? []).map((method) => ({ value: method.id, label: method.name })),
                { value: 'goods', label: t('Товар со склада') },
              ]}
            />
          )}
          {access.manager && (
            <Field label={personHeader}>
              <Combobox
                value={employeeId ?? null}
                onChange={(value) => list.setFilter('employee', value)}
                options={users.data ?? []}
                placeholder={t('Все')}
                clearable
              />
            </Field>
          )}
          {kind === 'STAFF' && (
            <Select
              label={t('Выплата')}
              value={settlement ?? null}
              onChange={(value) => list.setFilter('settlement', value)}
              options={SETTLEMENT_OPTIONS}
            />
          )}
          <Select
            label={t('Статус')}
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
            <SearchInput value={list.search} onChange={list.setSearch} placeholder={t('Поиск')} />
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
                title={t('Расходов нет')}
                description={
                  kind === 'COMPANY'
                    ? t('За выбранный период из кассы ничего не выдавалось.')
                    : kind === 'STAFF'
                      ? t('Питание сотрудников за выбранный период не оформлялось.')
                      : kind === 'SALARY'
                        ? t('За выбранный период зарплата не выдавалась.')
                        : t('Расходов шефа за выбранный период нет.')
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
      <SalaryPayoutModal target={payout} onClose={() => setPayout(null)} />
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
      ? t('Отменено: {count} на {sum}', {
          count: totals.cancelled.count,
          sum: formatMoney(totals.cancelled.amount),
        })
      : undefined;
  if (kind === 'COMPANY' || kind === 'SALARY') {
    const cash = (totals?.byMethod ?? []).filter((method) => method.type === 'CASH');
    const other = (totals?.byMethod ?? []).filter((method) => method.type !== 'CASH');
    const sum = (rows: typeof cash) => rows.reduce((total, row) => total + row.amount, 0);
    const company = kind === 'COMPANY';
    return (
      <div
        className={cn(
          'grid grid-cols-1 gap-4 md:grid-cols-2',
          company ? 'xl:grid-cols-4' : 'xl:grid-cols-3',
        )}
      >
        <StatCard
          label={company ? t('Всего расходов') : t('Выплачено зарплаты')}
          icon={company ? <Receipt /> : <HandCoins />}
          tone="brand"
          loading={loading}
          value={formatMoney(totals?.amount ?? 0)}
          hint={totals ? (cancelledHint ?? recordsWord(totals.count)) : undefined}
        />
        <StatCard
          label={t('Наличными из кассы')}
          icon={<Banknote />}
          loading={loading}
          value={formatMoney(sum(cash))}
          hint={t('Уменьшают наличные в кассе смены')}
        />
        <StatCard
          label={t('Картой и онлайн')}
          icon={<CreditCard />}
          loading={loading}
          value={formatMoney(sum(other))}
          hint={
            other.length
              ? other.map((row) => `${row.name}: ${formatMoney(row.amount)}`).join(' · ')
              : t('Наличные в кассе не меняются')
          }
        />
        {company && (
          <StatCard
            label={t('Товаром со склада')}
            icon={<Package />}
            loading={loading}
            value={formatMoney(totals?.goods ?? 0)}
            hint={t('По себестоимости, списано со склада')}
          />
        )}
      </div>
    );
  }
  const people = (totals?.byEmployee ?? []).filter((row) => row.employee).length;
  return (
    <div className={cn('grid grid-cols-1 gap-4', manager ? 'md:grid-cols-3' : 'md:grid-cols-2')}>
      <StatCard
        label={kind === 'STAFF' ? t('Питание сотрудников') : t('Расход шефа')}
        icon={KIND_ICONS[kind]}
        // Staff meals come off the pay — red, like everywhere else.
        tone={kind === 'STAFF' && (totals?.amount ?? 0) > 0 ? 'danger' : 'brand'}
        loading={loading}
        value={`${kind === 'STAFF' && (totals?.amount ?? 0) > 0 ? '−' : ''}${formatMoney(totals?.amount ?? 0)}`}
        hint={
          kind === 'STAFF'
            ? t('Не входит в выручку; копится и вычитается при выплате зарплаты')
            : t('Учтён как оплата наличными и выдан из кассы')
        }
      />
      <StatCard
        label={t('Записей')}
        icon={<Receipt />}
        loading={loading}
        value={formatMoney(totals?.count ?? 0)}
        hint={cancelledHint ?? t('Без отменённых')}
      />
      {manager && (
        <StatCard
          label={kind === 'STAFF' ? t('Сотрудников') : t('Руководителей')}
          icon={<Users />}
          loading={loading}
          value={formatMoney(people)}
          hint={
            kind === 'OWNER' && totals?.byEmployee.some((row) => !row.employee)
              ? t('Есть записи без имени')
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
        title={kind === 'STAFF' ? t('По сотрудникам') : t('По руководителям')}
        icon={<Users />}
        subtitle={t('За выбранный период')}
      />
      <div className="px-5 pt-2 pb-4">
        {!rows.length ? (
          <p className="text-ink-500 py-6 text-center text-sm">{t('Нет данных')}</p>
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
                        {row.employee?.fullName ?? t('Без имени')}
                      </span>
                      <span className="text-ink-500 text-xs">{recordsWord(row.count)}</span>
                    </span>
                    <span
                      className={cn(
                        'tabular shrink-0 font-semibold',
                        kind === 'STAFF' ? 'text-danger-600' : 'text-ink-900',
                      )}
                    >
                      {kind === 'STAFF' && row.amount > 0 ? '−' : ''}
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
