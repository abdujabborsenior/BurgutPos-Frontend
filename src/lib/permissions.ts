/** Mirrors the API permission keys (server is the source of truth). */
export const Permission = {
  PosAccess: 'pos.access',
  OrdersCreate: 'orders.create',
  OrdersManageAll: 'orders.manage_all',
  OrdersPreview: 'orders.preview',
  TablesUnlock: 'tables.unlock',
  OrdersTransfer: 'orders.transfer',
  OrdersCancel: 'orders.cancel',
  OrdersChangeType: 'orders.change_type',
  OrdersPrint: 'orders.print',
  OrdersPay: 'orders.pay',
  OrdersReopen: 'orders.reopen',
  OrdersDiscount: 'orders.discount',
  OrdersCancelItems: 'orders.cancel_items',
  OrdersEdit: 'orders.edit',
  AdminManage: 'admin.manage',
  DashboardView: 'dashboard.view',
  ReportsView: 'reports.view',
  ShiftsManage: 'shifts.manage',
  AuditView: 'audit.view',
  SettingsManage: 'settings.manage',
  FinanceManage: 'finance.manage',
  StockManage: 'stock.manage',
  RolesManage: 'roles.manage',
  ManagementAccess: 'management.access',
  WaiterEarnings: 'waiter.earnings',
  StockQuantities: 'stock.quantities',
  DashboardOnly: 'dashboard.only',
} as const;

export type Permission = (typeof Permission)[keyof typeof Permission];

/** Who can be the waiter of an order: whoever may open one (server: WAITER_PERMISSION). */
export const WAITER_PERMISSION: Permission = Permission.OrdersCreate;

/** «Расходы»: «Финансы» sees every section, an order-taker books his own meals. */
export const EXPENSE_READERS: Permission[] = [Permission.FinanceManage, Permission.OrdersCreate];

/** Whoever settles what two computers did differently without the internet (as the server lists them). */
export const CONFLICT_READERS: Permission[] = [
  Permission.SettingsManage,
  Permission.ShiftsManage,
  Permission.AuditView,
];

/** Whoever may look at the shifts page: runs shifts, handles cash or reads reports. */
export const SHIFT_READERS: Permission[] = [Permission.ShiftsManage, Permission.FinanceManage, Permission.ReportsView];
