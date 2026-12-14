import { useMutation, useQuery } from '@tanstack/react-query';
import { MonitorSmartphone, Pencil, Unplug } from 'lucide-react';
import { useState } from 'react';
import { toast } from 'sonner';
import { getErrorMessage } from '@/api/http';
import { qk } from '@/api/keys';
import { syncApi, type ComputerView } from '@/api/sync.api';
import {
  Badge,
  DataTable,
  EmptyState,
  IconButton,
  PageHeader,
  Panel,
  useConfirm,
  type Column,
} from '@/components/ui';
import { t } from '@/i18n';
import { formatDateTime } from '@/lib/format';
import { invalidateScopes } from '@/lib/realtime';
import { RenameComputerModal } from './RenameComputerModal';
import { ServerOnly } from './ServerOnly';

/** A computer speaks to the server all the time it is on; silent for longer, it is off. */
const ONLINE_MS = 3 * 60_000;

const PLATFORMS: Record<string, string> = { win32: 'Windows', linux: 'Linux', darwin: 'macOS' };

const dash = <span className="text-ink-400">—</span>;

/** Is the computer there now? `now` — the moment the list was loaded. */
function state(
  row: ComputerView,
  now: number,
): { tone: 'success' | 'neutral' | 'danger'; label: string } {
  if (row.revokedAt) return { tone: 'danger', label: t('Отсоединён') };
  if (row.lastSeenAt && now - Date.parse(row.lastSeenAt) < ONLINE_MS)
    return { tone: 'success', label: t('На связи') };
  return { tone: 'neutral', label: t('Не на связи') };
}

/**
 * «Компьютеры»: the desktop programs that keep a copy of the data. They
 * appear here by themselves once somebody who may change the settings has
 * signed in on them.
 */
export default function ComputersPage() {
  const confirm = useConfirm();
  const [renaming, setRenaming] = useState<ComputerView | null>(null);
  const query = useQuery({
    queryKey: qk.computers,
    queryFn: syncApi.computers,
    refetchInterval: 60_000,
  });

  const disconnect = useMutation({
    mutationFn: (row: ComputerView) => syncApi.disconnect(row.no),
    onSuccess: () => {
      toast.success(t('Компьютер отключён'));
      invalidateScopes('sync');
    },
    onError: (error) => toast.error(getErrorMessage(error)),
  });

  const askDisconnect = async (row: ComputerView) => {
    const ok = await confirm({
      title: t('Отключить компьютер «{name}» ({letter})?', { name: row.name, letter: row.letter }),
      description: t(
        'Он больше не сможет работать без интернета и получать копию данных. Сделайте это, если компьютер продан или потерян. Чтобы подключить его снова, достаточно войти на нём под владельцем.',
      ),
      confirmText: t('Отключить'),
      tone: 'danger',
    });
    if (ok) disconnect.mutate(row);
  };

  const columns: Column<ComputerView>[] = [
    {
      key: 'letter',
      header: t('Буква'),
      cell: (row) => (
        <span
          className="bg-brand-50 text-brand-900 inline-flex size-8 items-center justify-center rounded-lg text-sm font-bold"
          title={t('Заказы без интернета: {example}', { example: `${row.letter}-12` })}
        >
          {row.letter}
        </span>
      ),
    },
    {
      key: 'name',
      header: t('Компьютер'),
      cell: (row) => <span className="text-ink-900 font-semibold">{row.name}</span>,
    },
    {
      key: 'state',
      header: t('Связь'),
      cell: (row) => {
        const { tone, label } = state(row, query.dataUpdatedAt);
        return (
          <Badge size="sm" tone={tone} dot>
            {label}
          </Badge>
        );
      },
    },
    {
      key: 'lastSeenAt',
      header: t('Последняя связь'),
      cell: (row) =>
        row.lastSeenAt ? (
          <span className="text-ink-700 tabular whitespace-nowrap">
            {formatDateTime(row.lastSeenAt)}
          </span>
        ) : (
          dash
        ),
    },
    {
      key: 'lastMergeAt',
      header: t('Работал без интернета'),
      cell: (row) =>
        row.lastMergeAt ? (
          <span className="text-ink-700 tabular whitespace-nowrap">
            {formatDateTime(row.lastMergeAt)}
          </span>
        ) : (
          dash
        ),
    },
    {
      key: 'program',
      header: t('Программа'),
      cell: (row) => (
        <span className="text-ink-700 whitespace-nowrap">
          {[row.platform ? (PLATFORMS[row.platform] ?? row.platform) : null, row.appVersion]
            .filter(Boolean)
            .join(' · ') || '—'}
        </span>
      ),
    },
    {
      key: 'actions',
      header: t('Действия'),
      cell: (row) =>
        row.revokedAt ? null : (
          <div className="flex items-center justify-center gap-1">
            <IconButton
              label={t('Переименовать')}
              icon={<Pencil />}
              size="sm"
              className="text-ink-700 hover:bg-brand-50 hover:text-brand-700"
              onClick={() => setRenaming(row)}
            />
            <IconButton
              label={t('Отключить')}
              icon={<Unplug />}
              size="sm"
              className="text-ink-700 hover:bg-danger-50 hover:text-danger-600"
              onClick={() => void askDisconnect(row)}
            />
          </div>
        ),
    },
  ];

  return (
    <div className="flex flex-col gap-4">
      <PageHeader
        title={t('Компьютеры')}
        subtitle={t('Программы BurgutPOS на компьютерах ресторана: они работают и без интернета.')}
      />
      <ServerOnly>
        <Panel>
          <DataTable
            columns={columns}
            rows={query.data}
            rowKey={(row) => row.no}
            rowClassName={(row) => (row.revokedAt ? 'opacity-60' : undefined)}
            loading={query.isLoading}
            fetching={query.isFetching}
            skeletonRows={3}
            empty={
              <EmptyState
                compact
                icon={<MonitorSmartphone />}
                title={t('Компьютеров пока нет')}
                description={t(
                  'Установите программу BurgutPOS на компьютер и войдите в ней один раз под владельцем — она появится здесь сама.',
                )}
              />
            }
          />
        </Panel>
      </ServerOnly>
      <RenameComputerModal computer={renaming} onClose={() => setRenaming(null)} />
    </div>
  );
}
