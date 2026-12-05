import { useMutation } from '@tanstack/react-query';
import { Repeat } from 'lucide-react';
import { useState } from 'react';
import { toast } from 'sonner';
import { getErrorMessage } from '@/api/http';
import { ordersApi } from '@/api/pos.api';
import type { OrderDetail, OrderType } from '@/api/types';
import { Button, Input, Modal, NumericInput, PageSpinner, Segmented } from '@/components/ui';
import { cn } from '@/lib/cn';
import { ORDER_TYPE_LABELS } from '@/lib/labels';
import { invalidateScopes } from '@/lib/realtime';
import { useBoard } from '../usePosData';

const TYPES: OrderType[] = ['TABLE', 'TAKEAWAY', 'DELIVERY', 'HALL'];
const PHONE = /^\+?[0-9\s()-]{7,20}$/;

function ChangeTypeForm({ order, onDone }: { order: OrderDetail; onDone: (updated: OrderDetail) => void }) {
  const [type, setType] = useState<OrderType>(order.type === 'TABLE' ? 'TAKEAWAY' : 'TABLE');
  const [tableId, setTableId] = useState<number | null>(null);
  const [phone, setPhone] = useState(order.customerPhone ?? '');
  const [address, setAddress] = useState(order.deliveryAddress ?? '');
  const [name, setName] = useState(order.customerName ?? '');
  const [fee, setFee] = useState<number | null>(order.deliveryFee || null);
  const [touched, setTouched] = useState(false);
  const board = useBoard();

  const phoneError = type === 'DELIVERY' && !PHONE.test(phone.trim()) ? 'Укажите телефон клиента' : undefined;
  const addressError = type === 'DELIVERY' && address.trim().length < 3 ? 'Укажите адрес доставки' : undefined;
  const tableError = type === 'TABLE' && !tableId ? 'Выберите свободный стол' : undefined;
  const invalid = Boolean(phoneError || addressError || tableError);

  const change = useMutation({
    mutationFn: () =>
      ordersApi.changeType(order.id, {
        type,
        tableId: type === 'TABLE' ? (tableId ?? undefined) : undefined,
        customerName: name.trim() || undefined,
        customerPhone: phone.trim() || undefined,
        deliveryAddress: type === 'DELIVERY' ? address.trim() : undefined,
        deliveryFee: type === 'DELIVERY' ? (fee ?? 0) : undefined,
      }),
    onSuccess: (updated) => {
      toast.success(`Тип заказа: ${ORDER_TYPE_LABELS[updated.type]}`);
      invalidateScopes('board', 'counters', 'orders');
      onDone(updated);
    },
    onError: (error) => toast.error(getErrorMessage(error)),
  });

  const submit = () => {
    setTouched(true);
    if (!invalid) change.mutate();
  };

  return (
    <div className="flex flex-col gap-5">
      <Segmented
        value={type}
        onChange={(value) => {
          setType(value);
          setTouched(false);
        }}
        items={TYPES.filter((item) => item !== order.type || item === 'TABLE').map((item) => ({
          value: item,
          label: ORDER_TYPE_LABELS[item],
        }))}
      />

      {type === 'TABLE' &&
        (board.isLoading ? (
          <PageSpinner />
        ) : (
          <div className="flex max-h-[45vh] flex-col gap-4 overflow-y-auto pr-1 scrollbar-thin">
            {board.data?.map((hall) => (
              <div key={hall.id}>
                <p className="mb-2 text-xs font-semibold tracking-[0.06em] text-ink-500 uppercase">{hall.name}</p>
                <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 md:grid-cols-4">
                  {hall.tables.map((table) => {
                    const busy = Boolean(table.order);
                    const picked = table.id === tableId;
                    return (
                      <button
                        key={table.id}
                        type="button"
                        disabled={busy}
                        onClick={() => setTableId(table.id)}
                        className={cn(
                          'flex h-14 flex-col items-center justify-center rounded-xl border px-2 text-center transition-colors disabled:cursor-not-allowed disabled:opacity-50',
                          picked
                            ? 'border-brand-800 bg-brand-900 text-white'
                            : 'border-ink-200 bg-white text-ink-900 hover:border-brand-400 hover:bg-brand-50',
                        )}
                      >
                        <span className="text-[13px] font-semibold">{table.name}</span>
                        <span className={cn('text-[11px]', picked ? 'text-brand-200' : 'text-ink-500')}>
                          {busy ? 'занят' : 'свободен'}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            ))}
            {touched && tableError && <p className="text-xs font-medium text-danger-600">{tableError}</p>}
          </div>
        ))}

      {type === 'DELIVERY' && (
        <div className="grid gap-4 sm:grid-cols-2">
          <Input
            label="Телефон клиента"
            required
            value={phone}
            onChange={(event) => setPhone(event.target.value)}
            placeholder="+998 90 123 45 67"
            error={touched ? phoneError : undefined}
          />
          <Input label="Имя клиента" value={name} onChange={(event) => setName(event.target.value)} maxLength={120} />
          <Input
            containerClassName="sm:col-span-2"
            label="Адрес доставки"
            required
            value={address}
            onChange={(event) => setAddress(event.target.value)}
            maxLength={500}
            error={touched ? addressError : undefined}
          />
          <NumericInput label="Стоимость доставки" value={fee} onChange={setFee} min={0} suffix="сум" />
        </div>
      )}

      {(type === 'TAKEAWAY' || type === 'HALL') && (
        <p className="rounded-xl bg-ink-50 px-4 py-3 text-[13px] text-ink-600">
          {order.type === 'TABLE' ? 'Стол освободится. ' : ''}
          Обслуживание и доставка пересчитаются по правилам типа «{ORDER_TYPE_LABELS[type]}», счёт нужно будет
          распечатать заново.
        </p>
      )}

      <Button size="lg" loading={change.isPending} onClick={submit}>
        Сменить на «{ORDER_TYPE_LABELS[type]}»
      </Button>
    </div>
  );
}

/** «Сменить тип заказа»: стол ⇄ с собой / доставка / зал. */
export function ChangeTypeModal({
  order,
  onClose,
  onChanged,
}: {
  order: OrderDetail | null;
  onClose: () => void;
  onChanged: (order: OrderDetail) => void;
}) {
  return (
    <Modal
      open={order !== null}
      onClose={onClose}
      size="lg"
      icon={<Repeat />}
      title={`Сменить тип заказа #${order?.number ?? ''}`}
      description={order ? `Сейчас: ${ORDER_TYPE_LABELS[order.type]}${order.table ? ` · ${order.table.name}` : ''}` : undefined}
    >
      {order && (
        <ChangeTypeForm
          key={order.id}
          order={order}
          onDone={(updated) => {
            onChanged(updated);
            onClose();
          }}
        />
      )}
    </Modal>
  );
}
