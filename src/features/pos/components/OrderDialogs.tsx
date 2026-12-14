import { useState } from 'react';
import { useNavigate } from 'react-router';
import { toast } from 'sonner';
import type { OrderType, UserRef } from '@/api/types';
import { t } from '@/i18n';
import { Permission } from '@/lib/permissions';
import { hasPermission, useAuthStore } from '@/stores/auth.store';
import { CancelOrderModal } from '../modals/CancelOrderModal';
import { OrderPreviewModal, type PreviewTarget } from '../modals/OrderPreviewModal';
import { PaymentModal } from '../modals/PaymentModal';
import { TransferModal, type TransferTarget } from '../modals/TransferModal';
import { useOrderActions } from '../useOrderActions';

export interface OrderRef {
  id: number;
  number: number;
  type: OrderType;
  /** null — a colleague's order, its sum is not shown. */
  total: number | null;
  title: string;
  tableId: number | null;
  waiterId: number | null;
  /** «Блокировка стола»: who has the order open right now. */
  lockedBy: UserRef | null;
}

/** Board-level dialogs (preview / transfer / cancel / pay / print) driven by order refs. */
export function useOrderDialogs() {
  const navigate = useNavigate();
  const { precheck } = useOrderActions();
  const [transfer, setTransfer] = useState<TransferTarget | null>(null);
  const [cancel, setCancel] = useState<OrderRef | null>(null);
  const [payId, setPayId] = useState<number | null>(null);
  const [preview, setPreview] = useState<PreviewTarget | null>(null);
  const me = useAuthStore((state) => state.user);
  const can = (permission: Permission) => hasPermission(me, permission);

  const actionsFor = (order: OrderRef) => {
    // Same rules as the API: waiters act only on their own orders unless
    // they hold «Управление чужими столами»; nobody acts on an order a
    // colleague has open (the lock) — it can only be looked at.
    const canManageAll = can(Permission.OrdersManageAll);
    const owns = order.waiterId !== null && order.waiterId === me?.id;
    const canModify = canManageAll || owns;
    const lockedByOther = order.lockedBy !== null && order.lockedBy.id !== me?.id;
    const free = canModify && !lockedByOther;
    // An order without a waiter belongs to whoever opened it: the server
    // knows who that is and sends the sum to them (and the superadmin) only.
    const canOpen = canManageAll || owns || (order.waiterId === null && order.total !== null);
    const canPreview = can(Permission.OrdersPreview);
    const openPreview = () => setPreview({ id: order.id, title: order.title });

    return {
      onOpen: canOpen
        ? () => navigate(`/pos/order/${order.id}`)
        : canPreview
          ? openPreview
          : () => toast.warning(t('Это заказ другого официанта')),
      onPreview: canPreview ? openPreview : undefined,
      // Only a table order is moved from the board; changing the waiter of a
      // takeaway / hall order happens inside the order itself.
      onTransfer:
        free && order.type === 'TABLE' && (can(Permission.OrdersTransfer) || canManageAll)
          ? () =>
              setTransfer({
                id: order.id,
                number: order.number,
                type: order.type,
                tableId: order.tableId,
                waiterId: order.waiterId,
                title: order.title,
              })
          : undefined,
      onCancel: free && can(Permission.OrdersCancel) ? () => setCancel(order) : undefined,
      onPay: free && can(Permission.OrdersPay) ? () => setPayId(order.id) : undefined,
      onPrint: free && can(Permission.OrdersPrint) ? () => precheck.mutate(order.id) : undefined,
      printing: precheck.isPending && precheck.variables === order.id,
    };
  };

  /** Name on the tile's lock badge — only when someone else holds the lock. */
  const lockedName = (lockedBy: UserRef | null) =>
    lockedBy && lockedBy.id !== me?.id ? lockedBy.fullName || t('другой сотрудник') : null;

  const dialogs = (
    <>
      <OrderPreviewModal target={preview} onClose={() => setPreview(null)} />
      <TransferModal order={transfer} onClose={() => setTransfer(null)} />
      <CancelOrderModal order={cancel} onClose={() => setCancel(null)} />
      <PaymentModal orderId={payId} onClose={() => setPayId(null)} />
    </>
  );

  return { actionsFor, lockedName, dialogs };
}
