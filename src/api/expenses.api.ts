import { get, post } from './http';
import type {
  ExpenseGoodsLineInput,
  ExpenseGoodsOption,
  ExpenseKind,
  ExpenseMealResult,
  ExpenseRow,
  ExpenseTotals,
  ListParams,
  MealKind,
  OrderLineInput,
  Paginated,
} from './types';

export interface ExpenseListParams extends ListParams {
  kind: ExpenseKind;
  employeeId?: number;
  methodId?: number;
  status?: 'active' | 'cancelled';
  /** Расход компании: money or goods from the stock. */
  subject?: 'money' | 'goods';
  from?: string;
  to?: string;
}

/** «Расходы»: расход компании, расход сотрудника, расход шефа. */
export const expensesApi = {
  list: (params: ExpenseListParams) =>
    get<Paginated<ExpenseRow> & { totals: ExpenseTotals }>('/expenses', params),
  createCompany: (input: { amount: number; methodId: number; employeeId: number; comment: string }) =>
    post<ExpenseRow>('/expenses/company', input),
  /** What can be taken from the stock. */
  goodsOptions: () => get<ExpenseGoodsOption[]>('/expenses/goods'),
  /** «Расход компании» товаром. */
  createCompanyGoods: (input: { employeeId: number; comment: string; items: ExpenseGoodsLineInput[] }) =>
    post<ExpenseRow>('/expenses/company/goods', input),
  createMeal: (input: {
    kind: MealKind;
    employeeId?: number;
    items: OrderLineInput[];
    comment?: string;
  }) => post<ExpenseMealResult>('/expenses/meals', input),
  /** «Списать на расход»: an open order is closed as a staff / boss meal. */
  settleOrder: (orderId: number, input: { kind: MealKind; employeeId?: number; comment?: string }) =>
    post<ExpenseMealResult>(`/expenses/orders/${orderId}`, input),
  cancel: (id: number, input: { reason: string; returnToStock?: boolean }) =>
    post<ExpenseRow>(`/expenses/${id}/cancel`, input),
};
