import type { ExpenseKind, MealKind } from '@/api/types';
import { Permission } from '@/lib/permissions';
import { hasPermission, useAuthStore } from '@/stores/auth.store';

/** URL segment of each section: /pos/expenses/company | staff | salary | owner. */
export const EXPENSE_SLUGS: Record<ExpenseKind, string> = {
  COMPANY: 'company',
  STAFF: 'staff',
  SALARY: 'salary',
  OWNER: 'owner',
};

export const kindOfSlug = (slug: string | undefined): ExpenseKind | null =>
  (Object.entries(EXPENSE_SLUGS).find(([, value]) => value === slug)?.[0] as
    ExpenseKind | undefined) ?? null;

export const expensesPath = (kind: ExpenseKind) => `/pos/expenses/${EXPENSE_SLUGS[kind]}`;
export const newMealPath = (kind: MealKind) => `${expensesPath(kind)}/new`;

/**
 * Same rules as the API: расход компании, зарплата and расход шефа need
 * «Финансы»; расход сотрудника — «Финансы» (anyone's) or «Создание заказа»
 * (one's own).
 */
export function useExpenseAccess() {
  const user = useAuthStore((state) => state.user);
  const finance = hasPermission(user, Permission.FinanceManage);
  const orders = hasPermission(user, Permission.OrdersCreate);
  const kinds: ExpenseKind[] = [
    ...(finance ? (['COMPANY'] as const) : []),
    ...(finance || orders ? (['STAFF'] as const) : []),
    ...(finance ? (['SALARY', 'OWNER'] as const) : []),
  ];
  return {
    /** Sees and books everything, cancels. */
    manager: finance,
    /** «Скачать Excel» of the expenses — the superadmin only. */
    canExport: Boolean(user?.isSuperadmin),
    kinds,
    can: (kind: ExpenseKind) => kinds.includes(kind),
  };
}
