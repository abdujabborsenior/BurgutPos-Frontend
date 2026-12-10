import { useMemo, useState } from 'react';
import { toast } from 'sonner';
import type { PosDish } from '@/api/types';
import { t } from '@/i18n';
import { FRACTIONAL_DISH_UNITS } from '@/lib/labels';
import { EMPTY_CART, serviceableSubtotal, useCartStore, type CartLine } from '@/stores/cart.store';
import { QuantityModal, type QuantityRequest } from './modals/QuantityModal';
import { usePosMenu } from './usePosData';

const round2 = (value: number) => Math.round(value * 100) / 100;

/**
 * The unsent lines of one cart (`cartKey`) with the stock rules of the menu:
 * picking a dish, changing quantities, the quantity dialog for weighed
 * dishes. Shared by the order screen and «Расходы» (a staff / boss meal).
 */
export function useCart(cartKey: string, allowNegative: boolean) {
  const lines = useCartStore((state) => state.carts[cartKey] ?? EMPTY_CART);
  const add = useCartStore((state) => state.add);
  const setQuantity = useCartStore((state) => state.setQuantity);
  const setComment = useCartStore((state) => state.setComment);
  const remove = useCartStore((state) => state.remove);
  const clear = useCartStore((state) => state.clear);
  const takeawayMode = useCartStore((state) => state.takeawayModes[cartKey] === true);
  const setTakeawayMode = useCartStore((state) => state.setTakeawayMode);
  const toggleTakeaway = useCartStore((state) => state.toggleTakeaway);
  const { data: menu } = usePosMenu();
  const [quantityRequest, setQuantityRequest] = useState<
    (QuantityRequest & { onDone: (qty: number) => void }) | null
  >(null);

  const dishes = useMemo(
    () => new Map((menu ?? []).flatMap((c) => c.dishes).map((dish) => [dish.id, dish])),
    [menu],
  );
  const quantities = useMemo(() => {
    const map = new Map<number, number>();
    for (const line of lines)
      map.set(line.dishId, round2((map.get(line.dishId) ?? 0) + line.quantity));
    return map;
  }, [lines]);
  const subtotal = round2(lines.reduce((sum, line) => sum + line.price * line.quantity, 0));
  const serviceable = round2(serviceableSubtotal(lines));

  const available = (dishId: number, exceptLine?: CartLine) => {
    const dish = dishes.get(dishId);
    if (!dish?.trackStock || allowNegative) return Infinity;
    const inCart = (quantities.get(dishId) ?? 0) - (exceptLine?.quantity ?? 0);
    return round2(dish.saleQty - inCart);
  };

  const pick = (dish: PosDish) => {
    if (FRACTIONAL_DISH_UNITS.includes(dish.unit)) {
      setQuantityRequest({
        title: dish.name,
        unit: dish.unit,
        price: dish.price,
        max: Number.isFinite(available(dish.id)) ? available(dish.id) : undefined,
        onDone: (quantity) =>
          add(
            cartKey,
            { dishId: dish.id, name: dish.name, price: dish.price, unit: dish.unit },
            quantity,
          ),
      });
      return;
    }
    if (available(dish.id) < 1) {
      toast.warning(t('«{name}»: недостаточно остатка', { name: dish.name }));
      return;
    }
    add(cartKey, { dishId: dish.id, name: dish.name, price: dish.price, unit: dish.unit }, 1);
  };

  const changeQuantity = (line: CartLine, quantity: number) => {
    if (quantity > line.quantity && quantity > available(line.dishId, line)) {
      toast.warning(t('«{name}»: недостаточно остатка', { name: line.name }));
      return;
    }
    setQuantity(cartKey, line.key, quantity);
  };

  const editQuantity = (line: CartLine) => {
    const max = available(line.dishId, line);
    setQuantityRequest({
      title: line.name,
      unit: line.unit,
      price: line.price,
      initial: line.quantity,
      max: Number.isFinite(max) ? max : undefined,
      onDone: (quantity) => setQuantity(cartKey, line.key, quantity),
    });
  };

  const quantityModal = (
    <QuantityModal
      request={quantityRequest}
      onClose={() => setQuantityRequest(null)}
      onSubmit={(quantity) => quantityRequest?.onDone(quantity)}
    />
  );

  return {
    lines,
    quantities,
    subtotal,
    /** Lines eaten in the hall — the service charge is counted on them. */
    serviceable,
    takeawayMode,
    setTakeawayMode: (on: boolean) => setTakeawayMode(cartKey, on),
    toggleTakeaway: (line: CartLine) => toggleTakeaway(cartKey, line.key),
    /** The lines as the API takes them. */
    toInput: () =>
      lines.map((line) => ({
        dishId: line.dishId,
        quantity: line.quantity,
        comment: line.comment || undefined,
        takeaway: line.takeaway || undefined,
      })),
    pick,
    changeQuantity,
    editQuantity,
    comment: (line: CartLine, value: string) => setComment(cartKey, line.key, value),
    remove: (line: CartLine) => remove(cartKey, line.key),
    clear: () => clear(cartKey),
    quantityModal,
  };
}
