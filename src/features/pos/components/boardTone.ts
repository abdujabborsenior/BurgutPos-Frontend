import { CircleMinus, Printer, Users, type LucideIcon } from 'lucide-react';
import { t } from '@/i18n';

/**
 * The colour of an order tile on the boards. An order eaten here (стол / зал)
 * is coloured by what happened to it — green while simply open, fire once the
 * bill is printed, red once anything was taken off it; an order that leaves
 * the venue keeps the orange of its channel. Yellow is not a tile colour but
 * work in progress: an order being put together (`DRAFT_BAR`) or a table a
 * colleague holds open.
 */
export type OrderTone = 'open' | 'printed' | 'removed' | 'togo';

export interface ToneView {
  /** Header and footer bars: the colour read from across the room. */
  bar: string;
  ring: string;
  /** The legend's swatch. */
  swatch: string;
  /** The mark next to the table name — the state without relying on colour. */
  icon: LucideIcon | null;
  label: string;
}

export const TONES: Record<OrderTone, ToneView> = {
  open: {
    bar: 'bg-occupied-500 text-white',
    ring: 'ring-occupied-500',
    swatch: 'bg-occupied-500',
    icon: Users,
    label: t('Занят'),
  },
  printed: {
    bar: 'bg-fire-500 text-white',
    ring: 'ring-fire-500',
    swatch: 'bg-fire-500',
    icon: Printer,
    label: t('Счёт выдан'),
  },
  removed: {
    // The deep red: as dark as the green and the fire, not the button red.
    bar: 'bg-danger-700 text-white',
    ring: 'ring-danger-700',
    swatch: 'bg-danger-700',
    icon: CircleMinus,
    label: t('Есть отмены'),
  },
  togo: {
    bar: 'bg-togo-500 text-white',
    ring: 'ring-togo-500',
    swatch: 'bg-togo-500',
    icon: null,
    label: t('С собой'),
  },
};

/** Red wins: a line taken off is what a manager must notice first. */
export function eatInTone(order: { precheckAt: string | null; removedCount: number }): OrderTone {
  if (order.removedCount > 0) return 'removed';
  return order.precheckAt ? 'printed' : 'open';
}

/** Being put together, not sent yet: yellow, striped like work in progress. */
export const DRAFT_BAR =
  'bg-[repeating-linear-gradient(135deg,var(--color-busy-400)_0_12px,var(--color-busy-500)_12px_24px)] text-ink-950';
