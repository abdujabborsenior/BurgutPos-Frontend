import { keepPreviousData, useMutation, useQuery } from '@tanstack/react-query';
import { Check, CircleCheckBig, Eye, Info, TriangleAlert } from 'lucide-react';
import { Link } from 'react-router';
import { toast } from 'sonner';
import { getErrorMessage } from '@/api/http';
import { qk } from '@/api/keys';
import { syncApi, type ConflictView } from '@/api/sync.api';
import {
  Button,
  EmptyState,
  PageHeader,
  PageSpinner,
  Pagination,
  Segmented,
} from '@/components/ui';
import { useListState } from '@/hooks/useListState';
import { t } from '@/i18n';
import { cn } from '@/lib/cn';
import { formatDateTime } from '@/lib/format';
import { Permission } from '@/lib/permissions';
import { invalidateScopes } from '@/lib/realtime';
import { useCan } from '@/stores/auth.store';
import { ServerOnly } from './ServerOnly';

/**
 * «Расхождения»: what two computers did differently while they could not see
 * each other. Nothing was lost — a person looks at each case and ticks it off.
 */
export default function ConflictsPage() {
  const list = useListState({ limit: 20, filters: { view: 'open' } });
  const open = list.filters.view !== 'done';
  const params = { open, page: list.page, limit: list.limit };
  const query = useQuery({
    queryKey: qk.conflicts(params),
    queryFn: () => syncApi.conflicts(params),
    placeholderData: keepPreviousData,
  });
  const resolve = useMutation({
    mutationFn: (conflict: ConflictView) => syncApi.resolve(conflict.id),
    onSuccess: () => {
      toast.success(t('Отмечено как проверенное'));
      invalidateScopes('sync');
    },
    onError: (error) => toast.error(getErrorMessage(error)),
  });

  return (
    <div className="flex flex-col gap-4">
      <PageHeader
        title={t('Расхождения')}
        subtitle={t(
          'Что было сделано по-разному на двух компьютерах, пока не было интернета. Данные сохранены — нужно только проверить.',
        )}
        actions={
          <Segmented
            items={[
              { value: 'open', label: t('Проверить'), count: open ? query.data?.total : undefined },
              { value: 'done', label: t('Проверенные') },
            ]}
            value={open ? 'open' : 'done'}
            onChange={(value) => list.setFilter('view', value)}
          />
        }
      />
      <ServerOnly>
        {query.isLoading ? (
          <PageSpinner />
        ) : !query.data?.items.length ? (
          <EmptyState
            className="min-h-[40vh]"
            icon={<CircleCheckBig />}
            title={open ? t('Расхождений нет') : t('Проверенных расхождений нет')}
            description={open ? t('Данные всех компьютеров сошлись.') : undefined}
          />
        ) : (
          <>
            <ul className="flex flex-col gap-3">
              {query.data.items.map((conflict) => (
                <ConflictCard
                  key={conflict.id}
                  conflict={conflict}
                  busy={resolve.isPending && resolve.variables.id === conflict.id}
                  onResolve={() => resolve.mutate(conflict)}
                />
              ))}
            </ul>
            <Pagination
              page={list.page}
              limit={list.limit}
              total={query.data.total}
              onPageChange={list.setPage}
              onLimitChange={list.setLimit}
            />
          </>
        )}
      </ServerOnly>
    </div>
  );
}

function ConflictCard({
  conflict,
  busy,
  onResolve,
}: {
  conflict: ConflictView;
  busy: boolean;
  onResolve: () => void;
}) {
  const canOpenOrders = useCan(Permission.PosAccess);
  // Without advice there is nothing to do: it is only for information.
  const serious = conflict.advice !== null && !conflict.resolvedAt;
  return (
    <li className="border-ink-150/80 shadow-card flex flex-wrap items-start gap-4 rounded-2xl border bg-white p-5">
      <span
        className={cn(
          'flex size-10 shrink-0 items-center justify-center rounded-xl [&>svg]:size-5',
          serious ? 'bg-warning-50 text-warning-600' : 'bg-ink-100 text-ink-500',
        )}
      >
        {serious ? <TriangleAlert aria-hidden /> : <Info aria-hidden />}
      </span>
      <div className="min-w-0 flex-1 basis-72">
        <h2 className="text-ink-900 text-[15px] font-semibold">{conflict.title}</h2>
        <p className="text-ink-700 mt-1 text-sm">{conflict.text}</p>
        {conflict.advice && (
          <p className="text-ink-900 mt-2 text-sm font-medium">{conflict.advice}</p>
        )}
        <p className="text-ink-500 tabular mt-2 text-[13px]">
          {formatDateTime(conflict.happenedAt)}
          {conflict.device && ` · ${conflict.device.name} (${conflict.device.letter})`}
          {conflict.resolvedAt &&
            ` · ${t('Проверено: {name}, {time}', {
              name: conflict.resolvedBy?.fullName ?? '—',
              time: formatDateTime(conflict.resolvedAt),
            })}`}
        </p>
      </div>
      <div className="flex shrink-0 flex-wrap gap-2">
        {conflict.orderId !== null && canOpenOrders && (
          <Link to={`/pos/order/${conflict.orderId}`}>
            <Button size="sm" variant="secondary" leftIcon={<Eye className="size-4" />}>
              {t('Открыть заказ')}
            </Button>
          </Link>
        )}
        {!conflict.resolvedAt && (
          <Button
            size="sm"
            leftIcon={<Check className="size-4" />}
            loading={busy}
            onClick={onResolve}
          >
            {t('Проверено')}
          </Button>
        )}
      </div>
    </li>
  );
}
