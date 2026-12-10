import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';

/**
 * How the sent lines of an order are shown (the order screen's ⋮ menu).
 * Kept per device: a terminal keeps the view its staff is used to.
 */
export interface OrderLinesView {
  /** «Сначала старые»; by default the latest additions are on top. */
  oldestFirst: boolean;
  /** «Объединить одинаковые»: one row per dish, price and comment. */
  mergeSame: boolean;
  /** «Показать удалённые»: cancelled lines are listed too. */
  showCancelled: boolean;
}

interface UiState {
  orderLines: OrderLinesView;
  setOrderLines: (patch: Partial<OrderLinesView>) => void;
  sidebarCollapsed: boolean;
  mobileSidebarOpen: boolean;
  openGroups: string[];
  toggleSidebar: () => void;
  setMobileSidebar: (open: boolean) => void;
  toggleGroup: (key: string) => void;
  openGroup: (key: string) => void;
}

export const useUiStore = create<UiState>()(
  persist(
    (set) => ({
      orderLines: { oldestFirst: false, mergeSame: false, showCancelled: false },
      setOrderLines: (patch) => set((state) => ({ orderLines: { ...state.orderLines, ...patch } })),
      sidebarCollapsed: false,
      mobileSidebarOpen: false,
      openGroups: [],
      toggleSidebar: () => set((state) => ({ sidebarCollapsed: !state.sidebarCollapsed })),
      setMobileSidebar: (open) => set({ mobileSidebarOpen: open }),
      toggleGroup: (key) =>
        set((state) => ({
          openGroups: state.openGroups.includes(key)
            ? state.openGroups.filter((group) => group !== key)
            : [...state.openGroups, key],
        })),
      openGroup: (key) =>
        set((state) =>
          state.openGroups.includes(key) ? state : { openGroups: [...state.openGroups, key] },
        ),
    }),
    {
      name: 'bp-ui',
      storage: createJSONStorage(() => localStorage),
      partialize: (state) => ({
        sidebarCollapsed: state.sidebarCollapsed,
        openGroups: state.openGroups,
        orderLines: state.orderLines,
      }),
    },
  ),
);
