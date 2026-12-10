import { useMutation } from '@tanstack/react-query';
import { useEffect, useRef, useState } from 'react';
import { toast } from 'sonner';
import { getErrorCode, getErrorMessage } from '@/api/http';
import { ordersApi } from '@/api/pos.api';
import { t } from '@/i18n';
import { invalidateScopes } from '@/lib/realtime';

/** The server keeps a lock for 90 s without news; the screen renews it every 30 s. */
const HEARTBEAT_MS = 30_000;

/** «Стол заблокирован: заказ сейчас …» → «Заказ сейчас …» (the screen already says it is locked). */
const lockReason = (error: unknown) => {
  // The server's message is in the interface language too: strip its prefix in either.
  const message = getErrorMessage(error);
  const prefix = `${t('Стол заблокирован')}:`;
  const text = (message.startsWith(prefix) ? message.slice(prefix.length) : message)
    .replace(/^Стол заблокирован:\s*/, '')
    .trimStart();
  return text.charAt(0).toUpperCase() + text.slice(1);
};

export type OrderLockState =
  | { status: 'idle' }
  | { status: 'held' }
  /** A colleague has the order open: the screen is read-only until they leave or the lock is taken over. */
  | { status: 'locked'; message: string };

/**
 * «Блокировка стола» for the order screen. While an employee who may change
 * the order has it open, the order is theirs: the lock is taken on entry,
 * renewed by heartbeats and released on leaving. Someone else's lock turns
 * the screen read-only; «Снять блокировку стола» takes it over (`takeOver`).
 */
export function useOrderLock(orderId: number, enabled: boolean) {
  const [state, setState] = useState<OrderLockState>({ status: 'idle' });
  const holding = useRef(false);

  useEffect(() => {
    if (!enabled) return undefined;
    let cancelled = false;

    const acquire = async (renew: boolean) => {
      try {
        await ordersApi.lock(orderId);
        if (cancelled) return;
        if (!holding.current) invalidateScopes('board', 'orders');
        holding.current = true;
        setState({ status: 'held' });
      } catch (error) {
        if (cancelled) return;
        if (getErrorCode(error) === 'ORDER_LOCKED') {
          const message = lockReason(error);
          if (renew && holding.current) {
            toast.warning(t('Блокировку стола сняли — заказ открыт у другого сотрудника'), {
              description: message,
            });
          }
          holding.current = false;
          setState({ status: 'locked', message });
        }
        // Other failures (network, the order was closed meanwhile) are left
        // to the order query itself; the next heartbeat tries again.
      }
    };

    void acquire(false);
    const timer = window.setInterval(() => {
      // The holder renews; a locked screen checks whether the colleague left.
      void acquire(holding.current);
    }, HEARTBEAT_MS);

    return () => {
      cancelled = true;
      window.clearInterval(timer);
      if (holding.current) {
        holding.current = false;
        void ordersApi.unlock(orderId).catch(() => undefined);
      }
    };
  }, [orderId, enabled]);

  const takeOver = useMutation({
    mutationFn: () => ordersApi.lock(orderId, true),
    onSuccess: () => {
      holding.current = true;
      setState({ status: 'held' });
      invalidateScopes('board', 'orders');
      toast.success(t('Блокировка стола снята — заказ открыт у вас'));
    },
    onError: (error) => toast.error(getErrorMessage(error)),
  });

  return { state, takeOver };
}
