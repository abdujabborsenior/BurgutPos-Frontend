import { del, get, patch, post } from './http';
import type {
  ArchiveStatus,
  ListParams,
  AuditEventView,
  AuditFilters,
  LoginEventType,
  LoginEventView,
  Paginated,
  PaySchedule,
  PermissionInfo,
  RoleView,
  StatusCounts,
  UserOption,
  UserView,
} from './types';

export interface UserListParams extends ListParams {
  status?: ArchiveStatus;
  roleId?: number;
}

export interface UserInput {
  fullName: string;
  login: string;
  password?: string;
  phone?: string | null;
  roleId: number;
  isActive?: boolean;
  /** Superadmin only; the server refuses a change from anyone else. */
  waiterPercent?: number;
  /** Pay terms — superadmin only, like the percent. */
  paySchedule?: PaySchedule;
  /** «Раз в N дней»: N; null for the other schedules. */
  payPeriodDays?: number | null;
  payRate?: number;
  /** YYYY-MM-DD: pay and expenses are counted from it until the first payout. */
  paySince?: string;
}

export interface RoleInput {
  name: string;
  description?: string | null;
  permissions: string[];
}

export interface LoginEventParams extends ListParams {
  type?: LoginEventType;
  userId?: number;
  /** Period bounds: "YYYY-MM-DD" or local "YYYY-MM-DDTHH:mm". */
  from?: string;
  to?: string;
  sortBy?: 'createdAt' | 'user';
}

export const usersApi = {
  list: (params: UserListParams) =>
    get<Paginated<UserView> & { counts: StatusCounts; permissionsTotal: number }>('/users', params),
  options: (permission?: string) => get<UserOption[]>('/users/options', { permission }),
  get: (id: number) => get<UserView>(`/users/${id}`),
  create: (input: UserInput) => post<UserView>('/users', input),
  update: (id: number, input: Partial<UserInput>) => patch<UserView>(`/users/${id}`, input),
  remove: (id: number) => del(`/users/${id}`),
};

export const rolesApi = {
  /** Every role: roles are not archived (one in use is kept, an unused one is deleted). */
  list: () => get<{ items: RoleView[] }>('/roles'),
  permissions: () => get<{ items: PermissionInfo[] }>('/roles/permissions').then((data) => data.items),
  create: (input: RoleInput) => post<RoleView>('/roles', input),
  update: (id: number, input: Partial<RoleInput>) => patch<RoleView>(`/roles/${id}`, input),
  remove: (id: number) => del(`/roles/${id}`),
};

export interface AuditParams extends ListParams {
  action?: string;
  actorId?: number;
  from?: string;
  to?: string;
}

/** Журнал событий. */
export const auditApi = {
  list: (params: AuditParams) => get<Paginated<AuditEventView>>('/audit', params),
  filters: () => get<AuditFilters>('/audit/filters'),
};

/** История входа. */
export const loginEventsApi = {
  list: (params: LoginEventParams) => get<Paginated<LoginEventView>>('/login-events', params),
};
