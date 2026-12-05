import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';
import type { DishUnit, OrderType } from '@/api/types';

export interface CartLine {
  key: string;
  dishId: number;
  name: string;
  price: number;
  unit: DishUnit;
  quantity: number;
  comment: string;
  /**
   * «С собой»: the guest takes it away — no service charge, the kitchen packs
   * it. Optional: lines saved before the mode existed have no flag.
   */
  takeaway?: boolean;
}

interface CartState {
  carts: Record<string, CartLine[]>;
  /** «Режим «С собой»» per cart: lines added while it is on are taken away. */
  takeawayModes: Record<string, boolean>;
  add: (cartKey: string, dish: Pick<CartLine, 'dishId' | 'name' | 'price' | 'unit'>, quantity?: number) => void;
  setTakeawayMode: (cartKey: string, on: boolean) => void;
  toggleTakeaway: (cartKey: string, lineKey: string) => void;
  setQuantity: (cartKey: string, lineKey: string, quantity: number) => void;
  setComment: (cartKey: string, lineKey: string, comment: string) => void;
  remove: (cartKey: string, lineKey: string) => void;
  clear: (cartKey: string) => void;
  /** Moves a draft cart to another key (new order → created order). */
  rename: (from: string, to: string) => void;
}

const round3 = (value: number) => Math.round(value * 1000) / 1000;

/** Unsent order lines per order context. Survives a page reload (session storage). */
export const useCartStore = create<CartState>()(
  persist(
    (set) => ({
      carts: {},
      takeawayModes: {},
      add: (cartKey, dish, quantity = 1) =>
        set((state) => {
          const lines = state.carts[cartKey] ?? [];
          const takeaway = state.takeawayModes[cartKey] === true;
          const existing = lines.find(
            (line) => line.dishId === dish.dishId && !line.comment && (line.takeaway === true) === takeaway,
          );
          const next = existing
            ? lines.map((line) =>
                line.key === existing.key ? { ...line, quantity: round3(line.quantity + quantity) } : line,
              )
            : [...lines, { ...dish, key: crypto.randomUUID(), quantity, comment: '', takeaway }];
          return { carts: { ...state.carts, [cartKey]: next } };
        }),
      setTakeawayMode: (cartKey, on) =>
        set((state) => ({ takeawayModes: { ...state.takeawayModes, [cartKey]: on } })),
      toggleTakeaway: (cartKey, lineKey) =>
        set((state) => ({
          carts: {
            ...state.carts,
            [cartKey]: (state.carts[cartKey] ?? []).map((line) =>
              line.key === lineKey ? { ...line, takeaway: line.takeaway !== true } : line,
            ),
          },
        })),
      setQuantity: (cartKey, lineKey, quantity) =>
        set((state) => {
          const lines = state.carts[cartKey] ?? [];
          const next =
            quantity <= 0
              ? lines.filter((line) => line.key !== lineKey)
              : lines.map((line) => (line.key === lineKey ? { ...line, quantity: round3(quantity) } : line));
          return { carts: { ...state.carts, [cartKey]: next } };
        }),
      setComment: (cartKey, lineKey, comment) =>
        set((state) => ({
          carts: {
            ...state.carts,
            [cartKey]: (state.carts[cartKey] ?? []).map((line) =>
              line.key === lineKey ? { ...line, comment } : line,
            ),
          },
        })),
      remove: (cartKey, lineKey) =>
        set((state) => ({
          carts: {
            ...state.carts,
            [cartKey]: (state.carts[cartKey] ?? []).filter((line) => line.key !== lineKey),
          },
        })),
      // The mode ends with the lines it was for: the next round starts eaten in.
      clear: (cartKey) =>
        set((state) => {
          const { [cartKey]: _removed, ...rest } = state.carts;
          const { [cartKey]: _mode, ...modes } = state.takeawayModes;
          return { carts: rest, takeawayModes: modes };
        }),
      rename: (from, to) =>
        set((state) => {
          const { [from]: lines, ...rest } = state.carts;
          const { [from]: mode, ...modes } = state.takeawayModes;
          return lines
            ? { carts: { ...rest, [to]: lines }, takeawayModes: mode ? { ...modes, [to]: mode } : modes }
            : state;
        }),
    }),
    { name: 'bp-carts', storage: createJSONStorage(() => sessionStorage) },
  ),
);

export const EMPTY_CART: CartLine[] = [];

export const cartKeyForOrder = (orderId: number) => `order:${orderId}`;
export const cartKeyForNew = (type: OrderType, tableId?: number | null) =>
  type === 'TABLE' ? `new:TABLE:${tableId}` : `new:${type}`;

/** The table a new-order cart belongs to (`new:TABLE:5` → 5). */
export const tableIdOfCartKey = (cartKey: string): number | null => {
  const match = /^new:TABLE:(\d+)$/.exec(cartKey);
  return match ? Number(match[1]) : null;
};

/** Lines eaten in the hall: the service charge is counted on them only. */
export const serviceableSubtotal = (lines: CartLine[]) =>
  lines.reduce((sum, line) => (line.takeaway ? sum : sum + line.price * line.quantity), 0);
