import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  ArrowDownWideNarrow,
  ArrowLeft,
  ArrowLeftRight,
  Ban,
  ChefHat,
  ClipboardEdit,
  HandCoins,
  History,
  Layers,
  LockKeyhole,
  MoreVertical,
  Percent,
  Printer,
  Repeat,
  RotateCcw,
  Send,
  Trash2,
  UserRound,
  Wallet,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import { useForm, useWatch } from 'react-hook-form';
import { Link, Navigate, useNavigate, useParams, useSearchParams } from 'react-router';
import { toast } from 'sonner';
import { getErrorCode, getErrorMessage } from '@/api/http';
import { qk } from '@/api/keys';
import { ordersApi } from '@/api/pos.api';
import type { OrderDetail, OrderItemView, OrderType } from '@/api/types';
import {
  Badge,
  Button,
  DropdownMenu,
  EmptyState,
  IconButton,
  PageSpinner,
  Select,
} from '@/components/ui';
import { t, tRich } from '@/i18n';
import { cn } from '@/lib/cn';
import { EXPENSE_KIND_LABELS, ORDER_STATUS_LABELS, ORDER_TYPE_LABELS } from '@/lib/labels';
import { formatDateTime, formatDuration, formatMoney, formatShortDateTime } from '@/lib/format';
import { Permission, WAITER_PERMISSION } from '@/lib/permissions';
import { expensesPath } from '@/features/expenses/access';
import { SettleExpenseModal } from '@/features/expenses/SettleExpenseModal';
import { printKitchenTickets } from '@/lib/print';
import { invalidateScopes } from '@/lib/realtime';
import { formatId, formatOrderNumber } from '@/lib/numbers';
import { useAuthStore, useCan } from '@/stores/auth.store';
import { cartKeyForNew, cartKeyForOrder, useCartStore } from '@/stores/cart.store';
import { type OrderLinesView, useUiStore } from '@/stores/ui.store';
import { MenuPane } from './components/MenuPane';
import { EmptyCart, PanelHeader, PanelShell } from './components/OrderPanel';
import { CartLines, SentLines, TakeawayModeButton, TotalsBlock } from './components/OrderLines';
import { ShiftBanner } from './components/ShiftBanner';
import { CancelItemModal } from './modals/CancelItemModal';
import { CancelOrderModal } from './modals/CancelOrderModal';
import { ChangeTypeModal } from './modals/ChangeTypeModal';
import { DiscountModal } from './modals/DiscountModal';
import { OrderHistoryModal, PrintHistoryModal } from './modals/OrderHistoryModals';
import { OrderInfoFields, OrderInfoModal } from './modals/OrderInfoModal';
import { emptyOrderInfo, orderInfoSchema, type OrderInfoValues } from './modals/orderInfo';
import { PaymentModal } from './modals/PaymentModal';
import { orderTitle } from './orderTitle';
import { TransferModal, type TransferTarget } from './modals/TransferModal';
import { useCart } from './useCart';
import { useOrderActions } from './useOrderActions';
import { useOrderLock } from './useOrderLock';
import { useReopenOrder } from './useReopenOrder';
import { useBoard, usePosMenu, useSettings, useShiftStatus, useWaiters } from './usePosData';
import { usePrintOrder } from './usePrintOrder';
import { takeOverTable, useTableDraftPresence, useTableDraftStatus } from './useTableDrafts';

const ORDER_TYPES: OrderType[] = ['TABLE', 'TAKEAWAY', 'DELIVERY', 'HALL'];
/** Orders eaten in the venue: only they have «С собой» lines (no service charge on those). */
const EAT_IN: OrderType[] = ['TABLE', 'HALL'];

/** «Обслуживание 10%», noting when «С собой» lines are left out of it. */
const serviceLabel = (percent: number, someTakeaway: boolean) =>
  someTakeaway
    ? t('Обслуживание {percent}% · без «С собой»', { percent })
    : t('Обслуживание {percent}%', { percent });
const round2 = (value: number) => Math.round(value * 100) / 100;

const backPath = (type: OrderType) =>
  ({
    TABLE: '/pos/tables',
    TAKEAWAY: '/pos/takeaway',
    DELIVERY: '/pos/delivery',
    HALL: '/pos/hall',
  })[type];

export default function OrderScreen() {
  const { orderId } = useParams();
  const [params] = useSearchParams();
  if (orderId) {
    const id = Number(orderId);
    if (!Number.isInteger(id) || id <= 0) return <Navigate to="/pos/tables" replace />;
    return <ExistingOrder key={id} orderId={id} />;
  }
  const type = params.get('type') as OrderType | null;
  const tableId = Number(params.get('tableId')) || null;
  if (!type || !ORDER_TYPES.includes(type) || (type === 'TABLE' && !tableId)) {
    return <Navigate to="/pos/tables" replace />;
  }
  return <NewOrder key={`${type}-${tableId}`} type={type} tableId={tableId} />;
}

/** «Стол занят: Мохидил оформляет…» under the «Стол занят» heading → «Мохидил оформляет…». */
const takenReason = (message: string) => {
  // The server's message is in the interface language too: strip its prefix in either.
  const prefix = `${t('Стол занят')}:`;
  const text = (message.startsWith(prefix) ? message.slice(prefix.length) : message)
    .replace(/^Стол занят:\s*/, '')
    .trimStart();
  return text.charAt(0).toUpperCase() + text.slice(1);
};

// ─────────────────────────────── New order ───────────────────────────────

function NewOrder({ type, tableId }: { type: OrderType; tableId: number | null }) {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const me = useAuthStore((state) => state.user);
  const canManageAll = useCan(Permission.OrdersManageAll);
  const canUnlock = useCan(Permission.TablesUnlock);
  const iServe = Boolean(me && !me.isSuperadmin && me.permissions.includes(WAITER_PERMISSION));
  const { data: settings } = useSettings();
  const { data: shift } = useShiftStatus();
  const board = useBoard();
  const menu = usePosMenu();
  const waiters = useWaiters(canManageAll);
  const cartKey = cartKeyForNew(type, tableId);
  const cart = useCart(cartKey, settings?.allowNegativeStock ?? false);
  const [waiterId, setWaiterId] = useState<number | null>(iServe ? (me?.id ?? null) : null);
  const form = useForm<OrderInfoValues>({
    resolver: zodResolver(orderInfoSchema(type)),
    defaultValues: emptyOrderInfo,
  });

  let table:
    | (NonNullable<typeof board.data>[number]['tables'][number] & {
        hallName: string;
        hallServicePercent: number | null;
      })
    | null = null;
  for (const hall of board.data ?? []) {
    const found = hall.tables.find((item) => item.id === tableId);
    if (found) {
      table = { ...found, hallName: hall.name, hallServicePercent: hall.servicePercent };
      break;
    }
  }

  // «Стол занят — оформляется заказ»: the table is held while this screen is
  // open — but only a free table or my own. A screen showing «Стол занят»
  // waits: it does not snatch the table the moment a colleague's heartbeat is
  // late; «Снять блокировку стола» is the deliberate way to take it.
  const draftTableId = type === 'TABLE' ? tableId : null;
  const draftStatus = useTableDraftStatus(draftTableId);
  const othersDraft = table?.draft && table.draft.user.id !== me?.id ? table.draft : null;
  const mayHold = table !== null && !table.order && (!othersDraft || draftStatus?.kind === 'held');
  useTableDraftPresence(mayHold ? draftTableId : null);
  const takenMessage =
    draftStatus?.kind === 'held'
      ? null
      : draftStatus?.kind === 'taken'
        ? draftStatus.message
        : othersDraft
          ? t('Стол занят: {name} оформляет здесь заказ', { name: othersDraft.user.fullName })
          : null;
  const takeOver = useMutation({
    mutationFn: () => takeOverTable(draftTableId as number, cart.lines),
    onSuccess: () => toast.success(t('Блокировка стола снята — стол за вами')),
    onError: (error) => toast.error(getErrorMessage(error)),
  });

  // The same rule as the server: a hall's own percent (0 included) wins.
  const servicePercent =
    table?.hallServicePercent ??
    (settings?.serviceChargeOrderTypes.includes(type) ? settings.serviceChargePercent : 0);
  const eatIn = EAT_IN.includes(type);
  const watchedFee = useWatch({ control: form.control, name: 'deliveryFee' });
  const deliveryFee = type === 'DELIVERY' ? (watchedFee ?? 0) : 0;
  const service = round2((cart.serviceable * servicePercent) / 100);
  const total = round2(cart.subtotal + service + deliveryFee);

  const create = useMutation({
    mutationFn: (info: OrderInfoValues) =>
      ordersApi.create({
        type,
        tableId: tableId ?? undefined,
        waiterId: canManageAll ? (waiterId ?? undefined) : undefined,
        customerName: info.customerName || undefined,
        customerPhone: info.customerPhone || undefined,
        deliveryAddress: type === 'DELIVERY' ? info.deliveryAddress : undefined,
        deliveryFee: type === 'DELIVERY' ? (info.deliveryFee ?? 0) : undefined,
        comment: info.comment || undefined,
        items: cart.toInput(),
      }),
    onSuccess: ({ order, addedItemIds }) => {
      cart.clear();
      queryClient.setQueryData(qk.order(order.id), order);
      invalidateScopes('board', 'counters', 'orders', 'stock');
      toast.success(t('Заказ #{number} создан', { number: formatOrderNumber(order.number) }));
      if (settings?.autoPrintKitchenTicket)
        printKitchenTickets(order, settings, addedItemIds, { completedBy: me?.fullName });
      navigate(`/pos/order/${order.id}`, { replace: true });
    },
    onError: (error) => {
      toast.error(getErrorMessage(error));
      if (getErrorCode(error) === 'SHIFT_CLOSED') invalidateScopes('shift');
      invalidateScopes('board', 'menu');
    },
  });

  if (type === 'TABLE' && board.data && !table) {
    return (
      <EmptyState
        className="min-h-[60vh]"
        title={t('Стол не найден')}
        description={t('Возможно, он был архивирован.')}
        action={
          <Link to="/pos/tables">
            <Button>{t('К столам')}</Button>
          </Link>
        }
      />
    );
  }
  if (table?.order) return <Navigate to={`/pos/order/${table.order.id}`} replace />;

  const title =
    type === 'TABLE'
      ? (table?.name ?? '…')
      : t('Новый заказ · {type}', { type: ORDER_TYPE_LABELS[type] });

  return (
    <div className="flex flex-col gap-4 lg:h-[calc(100dvh-108px)]">
      <ShiftBanner />
      <div className="flex min-h-0 flex-1 flex-col gap-4 lg:flex-row">
        {takenMessage ? (
          <section className="border-ink-150/80 shadow-card flex flex-1 items-center justify-center rounded-2xl border bg-white">
            <EmptyState
              icon={<LockKeyhole />}
              title={t('Стол занят')}
              description={takenReason(takenMessage)}
              action={
                canUnlock && (
                  <Button
                    variant="secondary"
                    leftIcon={<LockKeyhole className="size-4" />}
                    loading={takeOver.isPending}
                    onClick={() => takeOver.mutate()}
                  >
                    {t('Снять блокировку стола')}
                  </Button>
                )
              }
            />
          </section>
        ) : (
          <MenuPane
            categories={menu.data}
            loading={menu.isLoading}
            cartQuantities={cart.quantities}
            allowNegative={settings?.allowNegativeStock ?? false}
            onPick={cart.pick}
          />
        )}
        <PanelShell>
          <PanelHeader
            back={backPath(type)}
            title={title}
            subtitle={
              type === 'TABLE' && table
                ? t('{hall} · новый заказ', { hall: table.hallName })
                : t('Позиции ещё не отправлены')
            }
            right={
              eatIn && !takenMessage ? (
                <TakeawayModeButton on={cart.takeawayMode} onChange={cart.setTakeawayMode} />
              ) : undefined
            }
          />
          <div className="min-h-0 flex-1 scrollbar-thin overflow-y-auto px-5 py-4">
            <div className="flex flex-col gap-4">
              {canManageAll && (
                <Select
                  label={t('Официант')}
                  value={waiterId}
                  onChange={setWaiterId}
                  options={[
                    { value: null, label: t('Без официанта') },
                    ...(waiters.data ?? []).map((waiter) => ({
                      value: waiter.id,
                      label: waiter.fullName,
                    })),
                  ]}
                />
              )}
              {type !== 'TABLE' && (
                <form id="new-order-info" onSubmit={(event) => event.preventDefault()}>
                  <OrderInfoFields type={type} form={form} />
                </form>
              )}
              <div>
                <p className="text-ink-500 mb-2 text-xs font-semibold tracking-[0.06em] uppercase">
                  {t('Новые позиции')}
                </p>
                {cart.lines.length === 0 ? (
                  <EmptyCart
                    hint={takenMessage ? t('Пока стол занят, заказ здесь не оформить.') : undefined}
                  />
                ) : (
                  <CartLines
                    lines={cart.lines}
                    onQuantity={cart.changeQuantity}
                    onEditQuantity={cart.editQuantity}
                    onComment={cart.comment}
                    onRemove={cart.remove}
                    onToggleTakeaway={eatIn ? cart.toggleTakeaway : undefined}
                  />
                )}
              </div>
            </div>
          </div>
          <div className="border-ink-100 border-t px-5 py-4">
            <TotalsBlock
              rows={[
                { label: t('Сумма позиций'), value: formatMoney(cart.subtotal) },
                ...(servicePercent > 0 && cart.lines.length > 0
                  ? [
                      {
                        label: serviceLabel(servicePercent, cart.serviceable < cart.subtotal),
                        value: formatMoney(service),
                      },
                    ]
                  : []),
                ...(deliveryFee > 0
                  ? [{ label: t('Доставка'), value: formatMoney(deliveryFee) }]
                  : []),
              ]}
              total={total}
              totalLabel={t('Итого')}
            />
            <Button
              size="xl"
              fullWidth
              className="mt-4"
              leftIcon={<Send className="size-5" />}
              disabled={cart.lines.length === 0 || !shift || Boolean(takenMessage)}
              loading={create.isPending}
              onClick={form.handleSubmit(
                (info) => create.mutate(info),
                () => toast.error(t('Заполните данные клиента')),
              )}
            >
              {!shift ? t('Смена не открыта') : takenMessage ? t('Стол занят') : t('Создать заказ')}
            </Button>
          </div>
        </PanelShell>
      </div>
      {cart.quantityModal}
    </div>
  );
}

// ─────────────────────────────── Existing order ───────────────────────────────

function ExistingOrder({ orderId }: { orderId: number }) {
  const {
    data: order,
    isLoading,
    error,
  } = useQuery({
    queryKey: qk.order(orderId),
    queryFn: () => ordersApi.get(orderId),
  });
  if (isLoading) return <PageSpinner />;
  if (error || !order) {
    return (
      <EmptyState
        className="min-h-[60vh]"
        title={t('Заказ не найден')}
        description={getErrorMessage(error, t('Заказ не существует или был удалён.'))}
        action={
          <Link to="/pos/tables">
            <Button>{t('К столам')}</Button>
          </Link>
        }
      />
    );
  }
  return order.status === 'OPEN' ? <OpenOrder order={order} /> : <ClosedOrder order={order} />;
}

function OpenOrder({ order }: { order: OrderDetail }) {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const me = useAuthStore((state) => state.user);
  const { data: settings } = useSettings();
  const { data: shift } = useShiftStatus();
  const menu = usePosMenu();
  const cart = useCart(cartKeyForOrder(order.id), settings?.allowNegativeStock ?? false);
  const { precheck } = useOrderActions();

  const canEdit = useCan(Permission.OrdersEdit);
  const canManageAll = useCan(Permission.OrdersManageAll);
  const canUnlock = useCan(Permission.TablesUnlock);
  const owns = order.waiter?.id === me?.id || (!order.waiter && order.createdBy?.id === me?.id);
  const canModify = canManageAll || owns;
  // «Блокировка стола»: while a colleague has the order open, it is read-only here.
  const lock = useOrderLock(order.id, canModify);
  const lockedOut = lock.state.status === 'locked';
  const active = canModify && !lockedOut;
  const canCancelItems = useCan(Permission.OrdersCancelItems) && active;
  const canCancel = useCan(Permission.OrdersCancel) && active;
  const canMoveTable = useCan(Permission.OrdersTransfer) && order.type === 'TABLE';
  const canChangeType = useCan(Permission.OrdersChangeType) && active;
  const canDiscount = useCan(Permission.OrdersDiscount) && active;
  const canPay = useCan(Permission.OrdersPay) && active;
  const canFinance = useCan(Permission.FinanceManage);
  const canPrint = useCan(Permission.OrdersPrint);
  const editable = canEdit && active;

  const [cancelItem, setCancelItem] = useState<OrderItemView | null>(null);
  const [cancelOrder, setCancelOrder] = useState(false);
  const [discountOpen, setDiscountOpen] = useState(false);
  const [transfer, setTransfer] = useState<TransferTarget | null>(null);
  const [typeOpen, setTypeOpen] = useState(false);
  const [infoOpen, setInfoOpen] = useState(false);
  const [paying, setPaying] = useState(false);
  const [settling, setSettling] = useState(false);
  const [printsOpen, setPrintsOpen] = useState(false);
  const [historyOpen, setHistoryOpen] = useState(false);
  const canSettle = canPay && canFinance;
  const linesView = useUiStore((state) => state.orderLines);
  const setLinesView = useUiStore((state) => state.setOrderLines);

  const store = (updated: OrderDetail) => queryClient.setQueryData(qk.order(updated.id), updated);

  const send = useMutation({
    mutationFn: () => ordersApi.addItems(order.id, cart.toInput()),
    onSuccess: ({ order: updated, addedItemIds }) => {
      cart.clear();
      store(updated);
      invalidateScopes('board', 'counters', 'orders', 'stock');
      toast.success(t('Позиции отправлены'));
      if (settings?.autoPrintKitchenTicket)
        printKitchenTickets(updated, settings, addedItemIds, { completedBy: me?.fullName });
    },
    onError: (error) => {
      toast.error(getErrorMessage(error));
      invalidateScopes('menu', 'orders');
    },
  });

  const activeItems = order.items.filter((item) => item.status === 'ACTIVE');
  const back = backPath(order.type);
  const hasCart = cart.lines.length > 0;
  const transferTarget = (mode: TransferTarget['mode']): TransferTarget => ({
    id: order.id,
    number: order.number,
    type: order.type,
    tableId: order.table?.id ?? null,
    waiterId: order.waiter?.id ?? null,
    title: orderTitle(order),
    mode,
  });

  // The bottom ⋮: what is done with the order (SardorPOS-style, «Скидка» included).
  const orderActions = (
    <DropdownMenu
      anchor="top start"
      trigger={
        <IconButton
          label={t('Действия с заказом')}
          icon={<MoreVertical />}
          variant="outline"
          size="lg"
        />
      }
      items={[
        {
          label: t('Скидка'),
          icon: <Percent />,
          onClick: () => setDiscountOpen(true),
          hidden: !canDiscount,
        },
        {
          label: t('Изменить стол'),
          icon: <ArrowLeftRight />,
          onClick: () => setTransfer(transferTarget('table')),
          hidden: !(canMoveTable && active),
        },
        {
          label: t('Изменить официанта'),
          icon: <UserRound />,
          onClick: () => setTransfer(transferTarget('waiter')),
          hidden: !(canManageAll && active),
        },
        {
          label: t('Сменить тип заказа'),
          icon: <Repeat />,
          onClick: () => setTypeOpen(true),
          hidden: !canChangeType,
        },
        {
          label: t('Данные заказа'),
          icon: <ClipboardEdit />,
          onClick: () => setInfoOpen(true),
          hidden: !editable,
        },
        {
          label: t('Печать чека'),
          icon: <Printer />,
          onClick: () => precheck.mutate(order.id),
          separatorBefore: true,
          hidden: !canPrint || !active || activeItems.length === 0,
        },
        {
          label: t('Печать для кухни'),
          icon: <ChefHat />,
          onClick: () =>
            printKitchenTickets(order, settings, undefined, { completedBy: me?.fullName }),
          hidden: activeItems.length === 0,
        },
        {
          // The boss / an employee ate here: closed as «Расходы», not paid.
          label: t('Списать на расход'),
          icon: <HandCoins />,
          onClick: () => setSettling(true),
          separatorBefore: true,
          hidden: !canSettle || activeItems.length === 0 || hasCart || !shift,
        },
        {
          label: t('Отменить заказ'),
          icon: <Ban />,
          onClick: () => setCancelOrder(true),
          danger: true,
          separatorBefore: true,
          hidden: !canCancel,
        },
      ]}
    />
  );

  return (
    <div className="flex flex-col gap-4 lg:h-[calc(100dvh-108px)]">
      <ShiftBanner />
      <div className="flex min-h-0 flex-1 flex-col gap-4 lg:flex-row">
        {editable ? (
          <MenuPane
            categories={menu.data}
            loading={menu.isLoading}
            cartQuantities={cart.quantities}
            allowNegative={settings?.allowNegativeStock ?? false}
            onPick={cart.pick}
          />
        ) : (
          <section className="border-ink-150/80 shadow-card flex flex-1 items-center justify-center rounded-2xl border bg-white">
            {lockedOut ? (
              <EmptyState
                icon={<LockKeyhole />}
                title={t('Стол заблокирован')}
                description={lock.state.status === 'locked' ? lock.state.message : undefined}
                action={
                  canUnlock && (
                    <Button
                      variant="secondary"
                      leftIcon={<LockKeyhole className="size-4" />}
                      loading={lock.takeOver.isPending}
                      onClick={() => lock.takeOver.mutate()}
                    >
                      {t('Снять блокировку')}
                    </Button>
                  )
                }
              />
            ) : (
              <EmptyState
                icon={<ChefHat />}
                title={t('Только просмотр')}
                description={
                  !canModify
                    ? t('Это заказ другого официанта.')
                    : t('У вашей роли нет права изменять заказы («Заказы»).')
                }
              />
            )}
          </section>
        )}

        <PanelShell>
          <PanelHeader
            back={back}
            title={orderTitle(order)}
            subtitle={
              <>
                <span className="text-ink-700 font-semibold">#{formatOrderNumber(order.number)}</span> ·{' '}
                {formatShortDateTime(order.createdAt)} · {formatDuration(order.createdAt)}
                {order.table?.hall ? ` · ${order.table.hall.name}` : ''}
              </>
            }
            right={
              <div className="flex items-center gap-2">
                {editable && EAT_IN.includes(order.type) && (
                  <TakeawayModeButton on={cart.takeawayMode} onChange={cart.setTakeawayMode} />
                )}
                <OrderViewMenu
                  view={linesView}
                  onView={setLinesView}
                  onPrints={() => setPrintsOpen(true)}
                  onHistory={() => setHistoryOpen(true)}
                />
              </div>
            }
          />

          <div className="border-ink-100 flex flex-wrap items-center gap-2 border-b px-5 py-2.5 text-xs">
            <Badge tone="brand" size="sm">
              {order.waiter ? order.waiter.fullName : t('Без официанта')}
            </Badge>
            {order.guests ? (
              <Badge size="sm">{t('Гостей: {count}', { count: order.guests })}</Badge>
            ) : null}
            {order.precheckAt && (
              <Badge tone="warning" size="sm" dot>
                {t('Счёт выдан {time}', { time: formatShortDateTime(order.precheckAt) })}
              </Badge>
            )}
            {lockedOut && order.lock && (
              <Badge tone="warning" size="sm">
                <LockKeyhole className="size-3" />{' '}
                {t('Открыт: {name}', { name: order.lock.user.fullName })}
              </Badge>
            )}
            {order.customerPhone && <Badge size="sm">{order.customerPhone}</Badge>}
            {order.deliveryAddress && (
              <span className="text-ink-500 w-full truncate">
                {t('Адрес: {address}', { address: order.deliveryAddress })}
              </span>
            )}
            {order.comment && (
              <span className="text-ink-500 w-full truncate italic">«{order.comment}»</span>
            )}
          </div>

          <div className="min-h-0 flex-1 scrollbar-thin overflow-y-auto px-5 py-3">
            {activeItems.length === 0 && !hasCart && order.items.length === 0 ? (
              <EmptyCart />
            ) : (
              <SentLines
                items={order.items}
                canCancel={canCancelItems}
                onCancel={setCancelItem}
                view={linesView}
                onViewChange={setLinesView}
              />
            )}
            {hasCart && (
              <div className="mt-4">
                <p className="text-brand-800 mb-2 text-xs font-semibold tracking-[0.06em] uppercase">
                  {t('Новые позиции · не отправлены')}
                </p>
                <CartLines
                  lines={cart.lines}
                  onQuantity={cart.changeQuantity}
                  onEditQuantity={cart.editQuantity}
                  onComment={cart.comment}
                  onRemove={cart.remove}
                  onToggleTakeaway={EAT_IN.includes(order.type) ? cart.toggleTakeaway : undefined}
                />
              </div>
            )}
          </div>

          <div className="border-ink-100 border-t px-5 py-4">
            <TotalsBlock
              rows={[
                { label: t('Сумма позиций'), value: formatMoney(order.subtotal) },
                ...(order.discountAmount > 0
                  ? [
                      {
                        label:
                          order.discountType === 'PERCENT'
                            ? t('Скидка {percent}%', { percent: order.discountValue })
                            : t('Скидка'),
                        value: `−${formatMoney(order.discountAmount)}`,
                        tone: 'danger' as const,
                      },
                    ]
                  : []),
                ...(order.serviceAmount > 0
                  ? [
                      {
                        label: serviceLabel(
                          order.servicePercent,
                          activeItems.some((item) => item.takeaway),
                        ),
                        value: formatMoney(order.serviceAmount),
                      },
                    ]
                  : []),
                ...(order.deliveryFee > 0
                  ? [{ label: t('Доставка'), value: formatMoney(order.deliveryFee) }]
                  : []),
              ]}
              total={order.total}
            />
            <div className="mt-4 flex gap-2.5">
              {orderActions}
              {hasCart ? (
                <Button
                  size="lg"
                  className="flex-1"
                  leftIcon={<Send className="size-[18px]" />}
                  loading={send.isPending}
                  onClick={() => send.mutate()}
                >
                  {t('Отправить · {amount}', { amount: formatMoney(cart.subtotal) })}
                </Button>
              ) : (
                <>
                  {canPrint && (
                    <Button
                      size="lg"
                      variant="secondary"
                      className="flex-1"
                      leftIcon={<Printer className="size-[18px]" />}
                      disabled={activeItems.length === 0 || !active}
                      loading={precheck.isPending}
                      onClick={() => precheck.mutate(order.id)}
                    >
                      {t('Счёт')}
                    </Button>
                  )}
                  {canPay ? (
                    <Button
                      size="lg"
                      className="flex-1"
                      leftIcon={<Wallet className="size-[18px]" />}
                      disabled={activeItems.length === 0 || !shift}
                      onClick={() => setPaying(true)}
                    >
                      {t('Оплата')}
                    </Button>
                  ) : (
                    <Button
                      size="lg"
                      variant="secondary"
                      className="flex-1"
                      onClick={() => navigate(back)}
                    >
                      {t('Готово')}
                    </Button>
                  )}
                </>
              )}
            </div>
          </div>
        </PanelShell>
      </div>

      {cart.quantityModal}
      <CancelItemModal
        orderId={order.id}
        item={cancelItem}
        onClose={() => setCancelItem(null)}
        onCancelled={store}
      />
      <CancelOrderModal
        order={
          cancelOrder
            ? { id: order.id, number: order.number, total: order.total, title: orderTitle(order) }
            : null
        }
        onClose={() => setCancelOrder(false)}
        onCancelled={(cancelled) => {
          store(cancelled);
          cart.clear();
          navigate(back);
        }}
      />
      <DiscountModal
        order={discountOpen ? order : null}
        onClose={() => setDiscountOpen(false)}
        onApplied={store}
      />
      <TransferModal
        order={transfer}
        onClose={() => setTransfer(null)}
        onTransferred={(updated) => {
          store(updated);
          if (updated.id !== order.id) {
            cart.clear();
            navigate(`/pos/order/${updated.id}`, { replace: true });
          }
        }}
      />
      <OrderInfoModal
        order={infoOpen ? order : null}
        onClose={() => setInfoOpen(false)}
        onSaved={store}
      />
      <ChangeTypeModal
        order={typeOpen ? order : null}
        onClose={() => setTypeOpen(false)}
        onChanged={store}
      />
      <SettleExpenseModal
        order={settling ? order : null}
        onClose={() => setSettling(false)}
        onSettled={(settled) => {
          store(settled);
          cart.clear();
          navigate(back);
        }}
      />
      <PrintHistoryModal order={printsOpen ? order : null} onClose={() => setPrintsOpen(false)} />
      <OrderHistoryModal order={historyOpen ? order : null} onClose={() => setHistoryOpen(false)} />
      <PaymentModal
        orderId={paying ? order.id : null}
        onClose={() => setPaying(false)}
        onPaid={(paid) => {
          store(paid);
          cart.clear();
          navigate(back);
        }}
      />
    </div>
  );
}

/**
 * The top ⋮ of an order: how its lines are shown and its histories —
 * «История печати чеков» and «История сервиса».
 */
function OrderViewMenu({
  view,
  onView,
  onPrints,
  onHistory,
}: {
  view?: OrderLinesView;
  onView?: (patch: Partial<OrderLinesView>) => void;
  onPrints: () => void;
  onHistory: () => void;
}) {
  return (
    <DropdownMenu
      trigger={
        <IconButton label={t('Вид и история заказа')} icon={<MoreVertical />} variant="outline" />
      }
      items={[
        ...(view && onView
          ? [
              {
                label: t('Сначала старые'),
                icon: <ArrowDownWideNarrow />,
                checked: view.oldestFirst,
                onClick: () => onView({ oldestFirst: !view.oldestFirst }),
              },
              {
                label: t('Объединить одинаковые'),
                icon: <Layers />,
                checked: view.mergeSame,
                onClick: () => onView({ mergeSame: !view.mergeSame }),
              },
              {
                label: t('Показать удалённые'),
                icon: <Trash2 />,
                checked: view.showCancelled,
                onClick: () => onView({ showCancelled: !view.showCancelled }),
              },
            ]
          : []),
        {
          label: t('История печати чеков'),
          icon: <Printer />,
          onClick: onPrints,
          separatorBefore: Boolean(view),
        },
        { label: t('История сервиса'), icon: <History />, onClick: onHistory },
      ]}
    />
  );
}

function ClosedOrder({ order }: { order: OrderDetail }) {
  const printing = usePrintOrder();
  const me = useAuthStore((state) => state.user);
  const clearCart = useCartStore((state) => state.clear);
  // Unsent lines of an order closed elsewhere can never be sent — drop them.
  useEffect(() => {
    clearCart(cartKeyForOrder(order.id));
  }, [clearCart, order.id]);
  // A meal written off to «Расходы» goes back to its section.
  const back = order.expense ? expensesPath(order.expense.kind) : backPath(order.type);
  const tone =
    order.status === 'PAID' ? 'success' : order.status === 'CANCELLED' ? 'danger' : 'neutral';
  const active = order.items.filter((item) => item.status === 'ACTIVE');
  // A meal written off to «Расходы» is undone there, not restored here.
  const liveExpense = order.expense && !order.expense.cancelled ? order.expense : null;
  const canReopen =
    useCan(Permission.OrdersReopen) &&
    !liveExpense &&
    (order.status === 'PAID' || order.status === 'CANCELLED');
  const canPrint = useCan(Permission.OrdersPrint);
  const { reopen, pendingId } = useReopenOrder();
  const linesView = useUiStore((state) => state.orderLines);
  const setLinesView = useUiStore((state) => state.setOrderLines);
  const [printsOpen, setPrintsOpen] = useState(false);
  const [historyOpen, setHistoryOpen] = useState(false);

  return (
    <div className="mx-auto flex w-full max-w-3xl flex-col gap-4">
      <div className="border-ink-150/80 shadow-card flex flex-wrap items-center gap-3 rounded-2xl border bg-white px-6 py-5">
        <Link
          to={back}
          aria-label={t('Назад')}
          className="text-ink-500 hover:bg-ink-100 hover:text-ink-900 rounded-lg p-1.5"
        >
          <ArrowLeft className="size-[18px]" />
        </Link>
        <div className="min-w-0 flex-1">
          <h1 className="text-ink-900 text-xl font-semibold">
            {t('Заказ #{number} · {title}', {
              number: formatOrderNumber(order.number),
              title:
                order.type === 'TABLE' && order.table
                  ? order.table.name
                  : ORDER_TYPE_LABELS[order.type],
            })}
          </h1>
          <p className="text-ink-500 mt-1 text-[13px]">
            {t('Открыт {time}', { time: formatDateTime(order.createdAt) })}
            {order.closedAt
              ? ` · ${t('закрыт {time}', { time: formatDateTime(order.closedAt) })}`
              : ''}
            {order.cancelledAt
              ? ` · ${t('отменён {time}', { time: formatDateTime(order.cancelledAt) })}`
              : ''}
          </p>
        </div>
        <Badge tone={tone} dot>
          {ORDER_STATUS_LABELS[order.status]}
        </Badge>
        {liveExpense && liveExpense.kind !== 'STAFF' && (
          <Badge tone="brand">
            {EXPENSE_KIND_LABELS[liveExpense.kind]}
            {liveExpense.employee ? ` · ${liveExpense.employee.fullName}` : ''}
          </Badge>
        )}
        {liveExpense?.kind === 'STAFF' && liveExpense.employee && (
          <Badge tone="brand">{liveExpense.employee.fullName}</Badge>
        )}
        {canReopen && (
          <Button
            variant="secondary"
            leftIcon={<RotateCcw className="size-4" />}
            loading={pendingId === order.id}
            onClick={() => void reopen(order)}
          >
            {t('Восстановить')}
          </Button>
        )}
        {order.status === 'PAID' && canPrint && (
          <Button
            variant="secondary"
            leftIcon={<Printer className="size-4" />}
            onClick={() => void printing.receipt(order, me?.fullName)}
          >
            {t('Печать чека')}
          </Button>
        )}
        <OrderViewMenu
          view={linesView}
          onView={setLinesView}
          onPrints={() => setPrintsOpen(true)}
          onHistory={() => setHistoryOpen(true)}
        />
      </div>

      {order.reopenCount > 0 && order.reopenedAt && (
        <div className="border-warning-200 bg-warning-50 text-warning-700 rounded-2xl border px-5 py-3.5 text-sm">
          <span className="font-semibold">
            {order.reopenCount > 1
              ? t('Возвращался в работу ({count} раза):', { count: order.reopenCount })
              : t('Возвращался в работу:')}
          </span>{' '}
          {formatDateTime(order.reopenedAt)}
          {order.reopenedBy ? ` · ${order.reopenedBy.fullName}` : ''}
          {order.reopenReason ? ` · ${order.reopenReason}` : ''}
        </div>
      )}

      {order.status === 'CANCELLED' && order.cancelReason && (
        <div className="border-danger-200 bg-danger-50 text-danger-700 rounded-2xl border px-5 py-3.5 text-sm">
          <span className="font-semibold">{t('Причина отмены:')}</span> {order.cancelReason}
          {order.cancelledBy ? ` · ${order.cancelledBy.fullName}` : ''}
        </div>
      )}
      {order.status === 'MERGED' && order.mergedIntoId && (
        <div className="border-ink-200 text-ink-700 rounded-2xl border bg-white px-5 py-3.5 text-sm">
          {tRich('Позиции перенесены в {order}.', {
            order: (
              <Link
                to={`/pos/order/${order.mergedIntoId}`}
                className="text-brand-700 hover:text-brand-900 font-semibold"
              >
                {t('заказ #{number}', { number: formatId(order.mergedIntoId) })}
              </Link>
            ),
          })}
        </div>
      )}

      <div className="grid gap-4 md:grid-cols-[1fr_280px]">
        <section className="border-ink-150/80 shadow-card rounded-2xl border bg-white p-5">
          <SentLines
            items={order.items}
            canCancel={false}
            onCancel={() => undefined}
            view={linesView}
            onViewChange={setLinesView}
          />
          {active.length > 0 && (
            <div className="border-ink-100 mt-4 border-t pt-4">
              <TotalsBlock
                rows={[
                  { label: t('Сумма позиций'), value: formatMoney(order.subtotal) },
                  ...(order.discountAmount > 0
                    ? [
                        {
                          label: t('Скидка'),
                          value: `−${formatMoney(order.discountAmount)}`,
                          tone: 'danger' as const,
                        },
                      ]
                    : []),
                  ...(order.serviceAmount > 0
                    ? [
                        {
                          label: t('Обслуживание {percent}%', { percent: order.servicePercent }),
                          value: formatMoney(order.serviceAmount),
                        },
                      ]
                    : []),
                  ...(order.deliveryFee > 0
                    ? [{ label: t('Доставка'), value: formatMoney(order.deliveryFee) }]
                    : []),
                ]}
                total={order.total}
                totalLabel={t('Итого')}
              />
            </div>
          )}
        </section>
        <section className="border-ink-150/80 shadow-card flex flex-col gap-3 rounded-2xl border bg-white p-5 text-sm">
          <Info label={t('Официант')} value={order.waiter?.fullName} />
          <Info label={t('Создал')} value={order.createdBy?.fullName} />
          {order.closedBy && <Info label={t('Кассир')} value={order.closedBy.fullName} />}
          {order.guests ? <Info label={t('Гостей')} value={String(order.guests)} /> : null}
          {order.customerName && <Info label={t('Клиент')} value={order.customerName} />}
          {order.customerPhone && <Info label={t('Телефон')} value={order.customerPhone} />}
          {order.deliveryAddress && <Info label={t('Адрес')} value={order.deliveryAddress} />}
          {order.payments.length > 0 && (
            <div className="border-ink-100 mt-1 border-t pt-3">
              <p className="text-ink-500 mb-2 text-xs font-semibold tracking-[0.06em] uppercase">
                {t('Оплата')}
              </p>
              {order.payments.map((payment) => (
                <div key={payment.id} className="flex justify-between gap-3 py-0.5">
                  <span className={payment.isReversal ? 'text-danger-700' : 'text-ink-600'}>
                    {payment.isReversal
                      ? t('Сторно · {method}', { method: payment.method.name })
                      : payment.method.name}
                  </span>
                  <span
                    className={cn(
                      'tabular font-semibold',
                      payment.isReversal ? 'text-danger-700' : 'text-ink-900',
                    )}
                  >
                    {payment.isReversal
                      ? `−${formatMoney(Math.abs(payment.amount))}`
                      : formatMoney(payment.amount)}
                  </span>
                </div>
              ))}
              {order.changeAmount > 0 && (
                <div className="text-ink-500 flex justify-between py-0.5">
                  <span>{t('Сдача')}</span>
                  <span className="tabular">{formatMoney(order.changeAmount)}</span>
                </div>
              )}
            </div>
          )}
        </section>
      </div>
      <PrintHistoryModal order={printsOpen ? order : null} onClose={() => setPrintsOpen(false)} />
      <OrderHistoryModal order={historyOpen ? order : null} onClose={() => setHistoryOpen(false)} />
    </div>
  );
}

function Info({ label, value }: { label: string; value: string | null | undefined }) {
  return (
    <div className="flex justify-between gap-3">
      <span className="text-ink-500">{label}</span>
      <span className="text-ink-900 text-right font-medium">{value ?? '—'}</span>
    </div>
  );
}
