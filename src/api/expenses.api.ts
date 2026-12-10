import { download, get, post } from './http';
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
  SalaryBalance,
  SalaryPreview,
} from './types';

export interface ExpenseListParams extends ListParams {
  kind: ExpenseKind;
  employeeId?: number;
  methodId?: number;
  status?: 'active' | 'cancelled';
  /** Расход компании: money or goods from the stock. */
  subject?: 'money' | 'goods';
  /** Расход сотрудника: waiting for a payout, or closed by one. */
  settlement?: 'open' | 'settled';
  from?: string;
  to?: string;
}

/** «Расходы»: расход компании, расход сотрудника, расход шефа. */
export const expensesApi = {
  list: (params: ExpenseListParams) =>
    get<Paginated<ExpenseRow> & { totals: ExpenseTotals }>('/expenses', params),
  createCompany: (input: {
    amount: number;
    methodId: number;
    employeeId: number;
    comment: string;
    /** The days the money covers — both or none. */
    periodFrom?: string;
    periodTo?: string;
  }) => post<ExpenseRow>('/expenses/company', input),
  /** What can be taken from the stock. */
  goodsOptions: () => get<ExpenseGoodsOption[]>('/expenses/goods'),
  /** «Расход компании» товаром. */
  createCompanyGoods: (input: {
    employeeId: number;
    comment: string;
    items: ExpenseGoodsLineInput[];
    /** The days the goods cover — both or none. */
    periodFrom?: string;
    periodTo?: string;
  }) => post<ExpenseRow>('/expenses/company/goods', input),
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
  /** «Зарплата»: what every employee has accumulated since the last payout. */
  salaryBalances: () => get<SalaryBalance[]>('/expenses/salary/balances'),
  /** The signed-in employee's own balance; null for the superadmin. */
  myBalance: () => get<SalaryBalance | null>('/expenses/salary/me'),
  salaryPreview: (params: { employeeId: number; from: string; to: string }) =>
    get<SalaryPreview>('/expenses/salary/preview', params),
  createSalary: (input: {
    employeeId: number;
    periodFrom: string;
    periodTo: string;
    amount: number;
    methodId: number;
    comment?: string;
  }) => post<ExpenseRow>('/expenses/salary', input),
  /** «Скачать Excel» (superadmin): the expenses of the days, day by day. */
  exportDays: (params: { from: string; to: string }) =>
    download('/expenses/export', params, `rashody-${params.from}-${params.to}.xlsx`),
};
