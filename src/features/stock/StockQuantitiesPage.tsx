import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { PackageCheck } from 'lucide-react';
import { useState } from 'react';
import { qk } from '@/api/keys';
import { categoriesApi } from '@/api/menu.api';
import { stockApi } from '@/api/stock.api';
import type { BalanceRow } from '@/api/types';
import {
  DataTable,
  EmptyState,
  PageHeader,
  Pagination,
  Panel,
  SearchInput,
  Select,
  Toolbar,
  type Column,
} from '@/components/ui';
import { DishStockModal } from '@/features/menu/DishStockModal';
import { useListState } from '@/hooks/useListState';
import { plural } from '@/lib/format';
import { DISH_UNIT_LABELS } from '@/lib/labels';
import { LoadError, StockCellButton, StockQty } from './StockParts';
import { toId } from './stock.utils';

/**
 * «Управление остатками» — the one screen of a role with this exclusive
 * permission: the dishes whose stock is counted («назначенные товары») and
 * how many of each are left in sale. Only that number can be changed here;
 * the warehouse, tracking and everything else stay with «Склад».
 */
export default function StockQuantitiesPage() {
  const list = useListState({ sortBy: 'name', sortOrder: 'ASC', limit: 20 });
  const [editing, setEditing] = useState<BalanceRow | null>(null);
  const categoryId = list.filters.categoryId ?? '';

  const params = {
    page: list.page,
    limit: list.limit,
    search: list.search,
    categoryId: toId(categoryId),
    tracked: true,
    sortBy: list.sortBy,
    sortOrder: list.sortOrder,
  };
  const query = useQuery({
    queryKey: qk.balance(params),
    queryFn: () => stockApi.balance(params),
    placeholderData: keepPreviousData,
  });
  const categories = useQuery({
    queryKey: qk.categoryOptions,
    queryFn: () => categoriesApi.options(),
    staleTime: 5 * 60_000,
  });

  const columns: Column<BalanceRow>[] = [
    {
      key: 'name',
      header: 'Название',
      sortKey: 'name',
      cell: (row) => <span className="font-semibold text-ink-900">{row.name}</span>,
    },
    {
      key: 'category',
      header: 'Категория',
      sortKey: 'category',
      cell: (row) => <span className="text-ink-700">{row.category.name}</span>,
    },
    {
      key: 'sale',
      header: 'В продаже',
      sortKey: 'saleQty',
      cell: (row) => (
        <StockCellButton hint="Изменить количество" onClick={() => setEditing(row)}>
          <StockQty value={row.saleQty} className="font-semibold" />
          <span className="ml-1 text-ink-500">{DISH_UNIT_LABELS[row.unit]}</span>
        </StockCellButton>
      ),
    },
  ];

  const total = query.data?.total;
  return (
    <div className="flex flex-col gap-4">
      <PageHeader
        title="Управление остатками"
        subtitle={
          total === undefined ? ' ' : `${total} ${plural(total, ['позиция', 'позиции', 'позиций'])} с учётом остатка`
        }
      />
      <Panel>
        <Toolbar>
          <SearchInput value={list.search} onChange={list.setSearch} placeholder="Поиск" />
          <Select
            className="w-full sm:w-60"
            value={categoryId}
            onChange={(value) => list.setFilter('categoryId', value)}
            options={[
              { value: '', label: 'Все категории' },
              ...(categories.data ?? []).map((category) => ({ value: String(category.id), label: category.name })),
            ]}
          />
        </Toolbar>
        {query.isError ? (
          <LoadError error={query.error} />
        ) : (
          <DataTable
            columns={columns}
            rows={query.data?.items}
            rowKey={(row) => row.id}
            loading={query.isLoading}
            fetching={query.isPlaceholderData}
            numberedFrom={(list.page - 1) * list.limit}
            sortBy={list.sortBy}
            sortOrder={list.sortOrder}
            onSortChange={(by, order) => list.setSort(by ?? 'name', by ? order : 'ASC')}
            onRowClick={(row) => setEditing(row)}
            empty={
              <EmptyState
                compact
                icon={<PackageCheck />}
                title="Нет позиций"
                description="Учёт остатка не включён ни для одного блюда — его включают в разделе «Склад»."
              />
            }
          />
        )}
        <Pagination
          className="mt-4"
          page={list.page}
          limit={list.limit}
          total={total ?? 0}
          onPageChange={list.setPage}
          onLimitChange={list.setLimit}
        />
      </Panel>
      <DishStockModal dish={editing} onClose={() => setEditing(null)} quantityOnly comment="Управление остатками" />
    </div>
  );
}
