import { useEffect, useMemo } from 'react';
import { toast } from 'sonner';
import { create } from 'zustand';
import { getErrorCode, getErrorMessage } from '@/api/http';
import { posApi, type HoldTableInput } from '@/api/pos.api';
import { t } from '@/i18n';
import { Permission } from '@/lib/permissions';
import { invalidateScopes } from '@/lib/realtime';
import { useCan } from '@/stores/auth.store';
import {
  serviceableSubtotal,
  tableIdOfCartKey,
  useCartStore,
  type CartLine,
} from '@/stores/cart.store';

/** The server keeps a draft for 90 s without news; it is renewed every 30 s. */
const HEARTBEAT_MS = 30_000;
/** Tapping several dishes in a row is one update for the board, not five. */
const DEBOUNCE_MS = 400;

const TAKEN_CODES = ['TABLE_DRAFT', 'TABLE_HAS_ORDER'] as const;
type TakenCode = (typeof TAKEN_CODES)[number];

export type TableDraftStatus =
  /** This tab holds the table: the board shows it as taken by me. */
  | { kind: 'held' }
  /** A colleague is placing an order here (or one is already open). */
  | { kind: 'taken'; code: TakenCode; message: string };

interface TableDraftsState {
  /** New-order screens open in this tab, by table (a count, not a flag). */
  open: Record<number, number>;
  status: Record<number, TableDraftStatus>;
  enter: (tableId: number) => void;
  leave: (tableId: number) => void;
  setStatus: (tableId: number, status: TableDraftStatus | null) => void;
}

const useTableDraftsStore = create<TableDraftsState>()((set) => ({
  open: {},
  status: {},
  enter: (tableId) =>
    set((state) => ({ open: { ...state.open, [tableId]: (state.open[tableId] ?? 0) + 1 } })),
  leave: (tableId) =>
    set((state) => {
      const count = (state.open[tableId] ?? 0) - 1;
      const { [tableId]: _gone, ...rest } = state.open;
      return { open: count > 0 ? { ...rest, [tableId]: count } : rest };
    }),
  setStatus: (tableId, status) =>
    set((state) => {
      const { [tableId]: _gone, ...rest } = state.status;
      return { status: status ? { ...rest, [tableId]: status } : rest };
    }),
}));

const round2 = (value: number) => Math.round(value * 100) / 100;

/** What the board is told about one table's unsent order. */
function summarise(lines: CartLine[]): HoldTableInput {
  return {
    itemsCount: lines.length,
    subtotal: round2(lines.reduce((sum, line) => sum + line.price * line.quantity, 0)),
    serviceableSubtotal: round2(serviceableSubtotal(lines)),
  };
}

const EMPTY: HoldTableInput = { itemsCount: 0, subtotal: 0, serviceableSubtotal: 0 };

/** The tables this tab wants right now — a reply that comes late is checked against it. */
let latestWanted = new Map<number, HoldTableInput>();

function takenFrom(error: unknown): Extract<TableDraftStatus, { kind: 'taken' }> | null {
  const code = getErrorCode(error);
  if (!code || !(TAKEN_CODES as readonly string[]).includes(code)) return null;
  return { kind: 'taken', code: code as TakenCode, message: getErrorMessage(error) };
}

/**
 * «Стол занят — оформляется заказ». A table is held while its new-order
 * screen is open or its unsent lines exist in this tab — also after going
 * back to the board, so the hall sees the table as taken. Mounted once in the
 * layout: it renews the holds and frees what is no longer wanted; a closed
 * tab's tables free themselves once the heartbeats stop.
 */
export function TableDraftsSync() {
  const canCreate = useCan(Permission.OrdersCreate);
  const carts = useCartStore((state) => state.carts);
  const open = useTableDraftsStore((state) => state.open);

  const wanted = useMemo(() => {
    const map = new Map<number, HoldTableInput>();
    if (!canCreate) return map;
    for (const [key, lines] of Object.entries(carts)) {
      const tableId = tableIdOfCartKey(key);
      if (tableId !== null && lines.length > 0) map.set(tableId, summarise(lines));
    }
    for (const id of Object.keys(open)) {
      if (!map.has(Number(id))) map.set(Number(id), EMPTY);
    }
    return map;
  }, [carts, open, canCreate]);

  useEffect(() => {
    const store = useTableDraftsStore.getState;
    latestWanted = wanted;

    const hold = async (tableId: number, input: HoldTableInput) => {
      try {
        await posApi.holdTable(tableId, input);
        if (!latestWanted.has(tableId)) {
          // Left the table while the request was on its way: give it back now.
          void posApi.releaseTable(tableId).catch(() => undefined);
          return;
        }
        store().setStatus(tableId, { kind: 'held' });
      } catch (error) {
        const taken = latestWanted.has(tableId) ? takenFrom(error) : null;
        // Anything else (network, a closed shift): the next heartbeat tries again.
        if (!taken) return;
        if (store().status[tableId]?.kind === 'held' && taken.code === 'TABLE_DRAFT') {
          toast.warning(t('Блокировку стола сняли — заказ оформляет другой сотрудник'), {
            description: taken.message,
          });
        }
        store().setStatus(tableId, taken);
        if (taken.code === 'TABLE_HAS_ORDER') invalidateScopes('board');
      }
    };

    const flush = () => {
      for (const [tableId, input] of wanted) void hold(tableId, input);
    };

    // Holds nobody wants any more (lines sent or cleared, screen left) go back.
    for (const [id, status] of Object.entries(store().status)) {
      const tableId = Number(id);
      if (wanted.has(tableId)) continue;
      store().setStatus(tableId, null);
      if (status.kind === 'held') void posApi.releaseTable(tableId).catch(() => undefined);
    }

    // A screen just entered is held at once; changes to the lines wait a moment.
    const fresh = [...wanted.keys()].some((tableId) => !store().status[tableId]);
    const debounce = window.setTimeout(() => flush(), fresh ? 0 : DEBOUNCE_MS);
    const timer = window.setInterval(() => flush(), HEARTBEAT_MS);
    // Nothing is released when the tab goes away: a reload must keep the
    // table without a gap a colleague could fall into, and a closed tab frees
    // it by itself once its heartbeats stop (90 s).
    const onVisible = () => {
      if (document.visibilityState === 'visible') flush();
    };
    // Back from the bfcache: hold again what the tab still wants.
    const onShow = (event: PageTransitionEvent) => {
      if (event.persisted) flush();
    };
    document.addEventListener('visibilitychange', onVisible);
    window.addEventListener('pageshow', onShow);

    return () => {
      window.clearTimeout(debounce);
      window.clearInterval(timer);
      document.removeEventListener('visibilitychange', onVisible);
      window.removeEventListener('pageshow', onShow);
    };
  }, [wanted]);

  return null;
}

/** The new-order screen of a table: holds it for as long as it is open. */
export function useTableDraftPresence(tableId: number | null) {
  useEffect(() => {
    if (tableId === null) return undefined;
    const { enter, leave } = useTableDraftsStore.getState();
    enter(tableId);
    return () => leave(tableId);
  }, [tableId]);
}

export function useTableDraftStatus(tableId: number | null): TableDraftStatus | undefined {
  return useTableDraftsStore((state) => (tableId === null ? undefined : state.status[tableId]));
}

/** «Снять блокировку стола»: the table becomes mine, the colleague's screen is told. */
export async function takeOverTable(tableId: number, lines: CartLine[]): Promise<void> {
  await posApi.holdTable(tableId, { ...summarise(lines), force: true });
  useTableDraftsStore.getState().setStatus(tableId, { kind: 'held' });
  invalidateScopes('board');
}
