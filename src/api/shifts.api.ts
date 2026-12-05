import { get, post } from './http';
import type {
  CashOperationRow,
  CashOperationTotals,
  CashOperationType,
  MeStats,
  ListParams,
  Paginated,
  ShiftDetail,
  ShiftListRow,
  ShiftStatus,
  ShiftStatusView,
} from './types';

export interface ShiftListParams extends ListParams {
  status?: ShiftStatus;
  from?: string;
  to?: string;
}

export const shiftsApi = {
  status: () => get<ShiftStatusView | null>('/shifts/current/status'),
  current: () => get<ShiftDetail | null>('/shifts/current'),
  open: (openingCash: number, comment?: string) => post<ShiftDetail>('/shifts/open', { openingCash, comment }),
  close: (closingCash: number, comment?: string) =>
    post<ShiftDetail>('/shifts/current/close', { closingCash, comment }),
  cashOperation: (input: { type: CashOperationType; amount: number; comment: string }) =>
    post<ShiftDetail>('/shifts/current/cash-operations', input),
  list: (params: ShiftListParams) => get<Paginated<ShiftListRow>>('/shifts', params),
  get: (id: number) => get<ShiftDetail>(`/shifts/${id}`),
};

export interface CashOperationParams extends ListParams {
  type?: CashOperationType;
  userId?: number;
  from?: string;
  to?: string;
}

/** «Финансы»: кассовые операции за период. */
export const financeApi = {
  operations: (params: CashOperationParams) =>
    get<Paginated<CashOperationRow> & { totals: CashOperationTotals }>('/finance/operations', params),
};

/** Страница «Я»: the signed-in employee's own figures. */
export const meApi = {
  stats: (params: { from?: string; to?: string }) => get<MeStats>('/me/stats', params),
};
