import type { Permission } from '@/lib/permissions';
import type { ReceiptLayout } from '@/lib/receipt/layout';

// ─────────────────────────────── Common ───────────────────────────────

export interface Paginated<T> {
  items: T[];
  total: number;
  page: number;
  limit: number;
}

export interface StatusCounts {
  active: number;
  archived: number;
}

export interface UserRef {
  id: number;
  fullName: string;
}

export type ArchiveStatus = 'active' | 'archived' | 'all';
export type SortOrder = 'ASC' | 'DESC';

export interface ListParams {
  page?: number;
  limit?: number;
  search?: string;
  sortBy?: string;
  sortOrder?: SortOrder;
}

export interface ApiErrorBody {
  statusCode: number;
  message: string;
  errors?: string[];
  code?: string;
}

// ─────────────────────────────── Enums ───────────────────────────────

export type OrderType = 'TABLE' | 'TAKEAWAY' | 'DELIVERY' | 'HALL';
export type OrderStatus = 'OPEN' | 'PAID' | 'CANCELLED' | 'MERGED' | 'EXPENSE';
export type OrderItemStatus = 'ACTIVE' | 'CANCELLED';
export type DiscountType = 'PERCENT' | 'AMOUNT';
export type DishUnit = 'PCS' | 'PORTION' | 'KG' | 'L';
export type IngredientUnit = 'KG' | 'G' | 'L' | 'ML' | 'PCS';
export type PaymentMethodType = 'CASH' | 'CARD' | 'ONLINE' | 'OTHER';
export type StockItemType = 'DISH' | 'INGREDIENT';
export type StockLocation = 'SALE' | 'WAREHOUSE';
/** «Заменить» / «Добавить» / «Убрать» in the stock windows. */
export type StockAdjustMode = 'set' | 'add' | 'remove';
export type StockMovementType =
  | 'RECEIPT'
  | 'RECEIPT_CANCEL'
  | 'SALE'
  | 'SALE_RETURN'
  | 'TRANSFER'
  | 'WRITE_OFF'
  | 'ADJUSTMENT'
  /** «Расход компании» товаром and its cancellation. */
  | 'EXPENSE'
  | 'EXPENSE_RETURN';
export type ShiftStatus = 'OPEN' | 'CLOSED';

/** A line of the login log. */
export type LoginEventType = 'IN' | 'OUT';
export type CashOperationType = 'IN' | 'OUT';

// ─────────────────────────────── Auth & team ───────────────────────────────

export interface Profile {
  id: number;
  fullName: string;
  login: string;
  isSuperadmin: boolean;
  role: { id: number; name: string } | null;
  permissions: Permission[];
}

export interface AuthResponse {
  accessToken: string;
  user: Profile;
}

export interface UserView {
  id: number;
  fullName: string;
  login: string;
  phone: string | null;
  /** `permissionsCount` is what the role grants, implied permissions included. */
  role: { id: number; name: string; permissionsCount: number } | null;
  /** The waiter's share, % of dine-in sales without the service charge. */
  waiterPercent: number;
  /** Pay terms (the superadmin sets them): how often and the fixed pay for one period. */
  paySchedule: PaySchedule;
  payPeriodDays: number | null;
  payRate: number;
  /** YYYY-MM-DD: pay is counted from this day until the first payout. */
  paySince: string;
  isActive: boolean;
  lastLoginAt: string | null;
  createdAt: string;
  createdBy?: UserRef | null;
  updatedAt: string;
}

/** What the login log shows: who signed in or out, when and from what. */
export interface LoginEventView {
  id: number;
  type: LoginEventType;
  createdAt: string;
  user: { id: number; fullName: string; login: string } | null;
  /** "Android · Chrome"; "—" when the device could not be told. */
  device: string;
  userAgent: string | null;
  ip: string | null;
}

export interface UserOption {
  id: number;
  fullName: string;
  roleName: string | null;
}

export interface RoleView {
  id: number;
  name: string;
  description: string | null;
  permissions: Permission[];
  usersCount: number;
  createdAt: string;
  createdBy: UserRef | null;
  updatedAt: string;
}

/** One switch of the role editor. */
export interface PermissionInfo {
  key: Permission;
  label: string;
  description: string;
  /** «Несовместимо с другими правами — выбирается отдельно». */
  exclusive: boolean;
}

export interface PresenceUser {
  id: number;
  fullName: string;
  roleName: string | null;
  connectedAt: string;
  /** Address of the device the person is working at (null behind an unknown proxy). */
  ip: string | null;
  devices: number;
}

// ─────────────────────────────── Halls & tables ───────────────────────────────

export interface HallView {
  id: number;
  name: string;
  /** Service charge of the hall; null means "as in the settings". */
  servicePercent: number | null;
  sortOrder: number;
  isActive: boolean;
  tablesCount: number;
  openOrdersCount: number;
  createdAt: string;
  createdBy: UserRef | null;
}

export interface TableView {
  id: number;
  name: string;
  seats: number | null;
  sortOrder: number;
  isActive: boolean;
  hall: { id: number; name: string; isActive: boolean };
  createdAt: string;
  createdBy: UserRef | null;
}

export interface Option {
  id: number;
  name: string;
}

export interface TableOption {
  id: number;
  name: string;
  hallId: number;
  hallName: string;
}

// ─────────────────────────────── Settings & catalogs ───────────────────────────────

/** How a printer is reached from the venue's print server. */
export type PrinterConnection = 'LAN' | 'USB';

export interface PrinterView {
  id: number;
  name: string;
  description: string | null;
  connection: PrinterConnection;
  /** Address of a network printer; null for a USB one. */
  host: string | null;
  port: number | null;
  isDefault: boolean;
  sortOrder: number;
  isActive: boolean;
  dishesCount: number;
  createdAt: string;
  updatedAt: string;
}

export interface PaymentMethodView {
  id: number;
  name: string;
  type: PaymentMethodType;
  sortOrder: number;
  isActive: boolean;
  paymentsCount: number;
  createdAt: string;
  updatedAt: string;
}

export interface PaymentMethodOption {
  id: number;
  name: string;
  type: PaymentMethodType;
}

export interface Settings {
  restaurantName: string;
  address: string | null;
  phone: string | null;
  /** Logo printed on the guest bill. */
  logoUrl: string | null;
  /** What the guest bill and the kitchen ticket show, and how. */
  orderCheck: ReceiptLayout;
  dishCheck: ReceiptLayout;
  receiptHeader: string | null;
  receiptFooter: string | null;
  serviceChargePercent: number;
  serviceChargeOrderTypes: OrderType[];
  allowNegativeStock: boolean;
  autoPrintKitchenTicket: boolean;
  autoPrintReceipt: boolean;
  updatedAt: string;
}

/** Printed documents the designer configures. */
export type {
  ReceiptKind,
  ReceiptLayout,
  ReceiptLineSpec,
  ReceiptLineStyle,
} from '@/lib/receipt/layout';

// ─────────────────────────────── Menu ───────────────────────────────

export interface CategoryView {
  id: number;
  name: string;
  sortOrder: number;
  isActive: boolean;
  dishesCount: number;
  createdAt: string;
  createdBy: UserRef | null;
}

export interface DishView {
  id: number;
  name: string;
  category: { id: number; name: string; isActive: boolean };
  printer: { id: number; name: string } | null;
  price: number;
  costPrice: number;
  unit: DishUnit;
  sortOrder: number;
  isAvailable: boolean;
  trackStock: boolean;
  saleQty: number;
  warehouseQty: number;
  imageUrl: string | null;
  isActive: boolean;
  ingredientsCount: number;
  createdAt: string;
  updatedAt: string;
  createdBy: UserRef | null;
}

export interface RecipeLine {
  ingredientId: number;
  name: string;
  unit: IngredientUnit;
  isActive: boolean;
  quantity: number;
  costPrice: number;
}

export interface DishDetail extends DishView {
  ingredients: RecipeLine[];
  recipeCost: number;
}

export interface PosDish {
  id: number;
  name: string;
  price: number;
  unit: DishUnit;
  imageUrl: string | null;
  isAvailable: boolean;
  trackStock: boolean;
  saleQty: number;
}

export interface PosMenuCategory {
  id: number;
  name: string;
  dishes: PosDish[];
}

// ─────────────────────────────── Stock ───────────────────────────────

export interface IngredientView {
  id: number;
  name: string;
  unit: IngredientUnit;
  quantity: number;
  minQuantity: number;
  costPrice: number;
  isLow: boolean;
  isActive: boolean;
  dishesCount: number;
  createdAt: string;
  createdBy: UserRef | null;
}

export interface IngredientOption {
  id: number;
  name: string;
  unit: IngredientUnit;
  costPrice: number;
}

export interface BalanceRow {
  id: number;
  name: string;
  unit: DishUnit;
  category: { id: number; name: string };
  trackStock: boolean;
  isAvailable: boolean;
  saleQty: number;
  warehouseQty: number;
  totalQty: number;
}

export interface StockItemRef {
  id: number;
  name: string;
  unit: DishUnit | IngredientUnit;
}

export interface ReceiptView {
  id: number;
  itemType: StockItemType;
  item: StockItemRef | null;
  location: StockLocation | null;
  quantity: number;
  purchasePrice: number;
  salePrice: number | null;
  total: number;
  comment: string | null;
  createdAt: string;
  createdBy: UserRef | null;
  isArchived: boolean;
  archivedAt: string | null;
  archivedBy: UserRef | null;
  archiveReason: string | null;
}

export interface MovementView {
  id: string;
  createdAt: string;
  itemType: StockItemType;
  item: StockItemRef | null;
  type: StockMovementType;
  location: StockLocation | null;
  quantity: number;
  balanceAfter: number;
  orderId: number | null;
  /** Daily number of that order (#412). */
  orderNumber: number | null;
  receiptId: number | null;
  comment: string | null;
  createdBy: UserRef | null;
}

// ─────────────────────────────── Shifts ───────────────────────────────

export interface ShiftStatusView {
  id: number;
  openedAt: string;
  openedBy: UserRef | null;
}

export interface MethodAmount {
  methodId: number;
  name: string;
  type: PaymentMethodType;
  amount: number;
}

export interface ShiftDetail {
  id: number;
  status: ShiftStatus;
  openedAt: string;
  closedAt: string | null;
  openedBy: UserRef | null;
  closedBy: UserRef | null;
  openComment: string | null;
  closeComment: string | null;
  summary: {
    ordersCount: number;
    revenue: number;
    averageCheck: number;
    guests: number;
    discounts: number;
    service: number;
    deliveryFees: number;
    openOrders: { count: number; total: number };
    cancelledOrders: { count: number; total: number };
    payments: MethodAmount[];
    byType: { type: OrderType; count: number; total: number }[];
    /** Live «Расходы» of the shift by kind. */
    expenses: { kind: ExpenseKind; count: number; amount: number }[];
  };
  cash: {
    opening: number;
    payments: number;
    in: number;
    out: number;
    /** «Расходы» paid out of the drawer: расход компании in cash and расход шефа. */
    expenses: number;
    expected: number;
    counted: number | null;
    difference: number | null;
  };
  cashOperations: {
    id: number;
    type: CashOperationType;
    amount: number;
    comment: string;
    createdAt: string;
    createdBy: UserRef | null;
  }[];
}

export interface ShiftListRow {
  id: number;
  status: ShiftStatus;
  openedAt: string;
  closedAt: string | null;
  openedBy: UserRef | null;
  closedBy: UserRef | null;
  openingCash: number;
  closingCash: number | null;
  expectedCash: number | null;
  cashDifference: number | null;
  revenue: number;
  ordersCount: number;
}

// ─────────────────────────────── Orders ───────────────────────────────

/** «Блокировка стола»: who has the order open for editing right now (live locks only). */
export interface OrderLock {
  user: UserRef;
  lockedAt: string;
}

export interface BoardOrder {
  id: number;
  /** Daily order number shown to people (#412). */
  number: number;
  createdAt: string;
  /** null — a colleague's table: who holds it is shown, the sum is not. */
  total: number | null;
  guests: number | null;
  itemsCount: number;
  /** Lines taken off the order (cancelled): the table turns red. */
  removedCount: number;
  precheckAt: string | null;
  /** How many times the bill was printed for this order. */
  precheckCount: number;
  waiter: UserRef | null;
  lock: OrderLock | null;
}

/**
 * «Стол занят — оформляется заказ»: someone is putting a new order together
 * for the table and has not sent it yet.
 */
export interface TableDraft {
  user: UserRef;
  itemsCount: number;
  /** What the order would come to, service charge included; null — a colleague's. */
  total: number | null;
  startedAt: string;
}

export interface BoardTable {
  id: number;
  name: string;
  seats: number | null;
  order: BoardOrder | null;
  /** Orders other computers opened at the same table while they had no internet. */
  otherOrders?: BoardOrder[];
  /** Only while the table has no order. */
  draft: TableDraft | null;
}

export interface BoardHall {
  id: number;
  name: string;
  /** The hall's own service charge; null — the general setting applies. */
  servicePercent: number | null;
  tables: BoardTable[];
}

export type Counters = Record<OrderType, number>;

/**
 * The sums of an order. The API sends them only to the employee the order
 * belongs to and to the superadmin; a colleague gets null in their place.
 */
export interface OrderMoney {
  subtotal: number;
  discountAmount: number;
  serviceAmount: number;
  deliveryFee: number;
  total: number;
}

/** An order without its sums. */
interface OrderRow {
  id: number;
  /** Daily order number shown to people (#412); restarts every business day. */
  number: number;
  /** Business day (YYYY-MM-DD) the number belongs to. */
  businessDate: string;
  shiftId: number;
  type: OrderType;
  status: OrderStatus;
  table: { id: number; name: string; hall: { id: number; name: string } | null } | null;
  waiter: UserRef | null;
  createdBy: UserRef | null;
  closedBy: UserRef | null;
  guests: number | null;
  customerName: string | null;
  customerPhone: string | null;
  deliveryAddress: string | null;
  comment: string | null;
  itemsCount: number;
  /** Lines taken off the order (cancelled). */
  removedCount: number;
  precheckAt: string | null;
  /** How many times the bill was printed for this order. */
  precheckCount: number;
  /** How many times the paid order was returned to work. */
  reopenCount: number;
  /** Open orders only: who is editing it right now. */
  lock: OrderLock | null;
  createdAt: string;
  closedAt: string | null;
}

export type OrderListItem = OrderRow & { [K in keyof OrderMoney]: number | null };

export interface OrderItemView {
  id: number;
  dishId: number;
  name: string;
  categoryName: string | null;
  printerId: number | null;
  printerName: string | null;
  unit: DishUnit;
  price: number;
  quantity: number;
  total: number;
  comment: string | null;
  /** Added in «С собой» mode: no service charge, packed by the kitchen. */
  takeaway: boolean;
  status: OrderItemStatus;
  createdAt: string;
  createdBy: UserRef | null;
  cancelledAt: string | null;
  cancelledBy: UserRef | null;
  cancelReason: string | null;
  stockReturned: boolean | null;
}

export interface PaymentView {
  id: number;
  method: PaymentMethodOption;
  /** Negative for a storno row written when the paid order was returned to work. */
  amount: number;
  isReversal: boolean;
  createdAt: string;
  cashier: UserRef | null;
}

/** PRECHECK — the bill before payment, RECEIPT — the receipt after it. */
export type OrderPrintKind = 'PRECHECK' | 'RECEIPT';

/** One line of the order's print history ("История печати чеков"). */
export interface OrderPrintView {
  id: number;
  kind: OrderPrintKind;
  /** Copied when printed, so it survives renaming the printer. */
  printerName: string | null;
  printedBy: UserRef | null;
  createdAt: string;
}

/** A line of «Просмотр заказа»: without the price for a colleague. */
export type OrderPreviewLine = Omit<OrderItemView, 'price' | 'total'> & {
  price: number | null;
  total: number | null;
};

/** «Просмотр заказа»: the contents; the sums only of one's own order. */
export type OrderPreview = OrderListItem & {
  servicePercent: number;
  items: OrderPreviewLine[];
};

/** The whole order, for whoever works with it or reports on it. */
export interface OrderDetail extends OrderRow, OrderMoney {
  discountType: DiscountType | null;
  discountValue: number;
  servicePercent: number;
  paidAmount: number;
  receivedAmount: number;
  changeAmount: number;
  cancelledAt: string | null;
  cancelledBy: UserRef | null;
  cancelReason: string | null;
  mergedIntoId: number | null;
  reopenedAt: string | null;
  reopenedBy: UserRef | null;
  reopenReason: string | null;
  updatedAt: string;
  /** The «Расход» the order was written off to (staff / boss meal). */
  expense: OrderExpenseLink | null;
  items: OrderItemView[];
  payments: PaymentView[];
  prints: OrderPrintView[];
}

/** «История сервиса»: what happened to an order, oldest first. */
export type OrderHistoryKind =
  | 'opened'
  | 'added'
  | 'removed'
  | 'precheck'
  | 'receipt'
  | 'payment'
  | 'reversal'
  | 'discount'
  | 'moved'
  | 'merged'
  | 'merged_into'
  | 'waiter'
  | 'type'
  | 'unlocked'
  | 'cancelled'
  | 'reopened'
  | 'expense'
  | 'expense_cancelled';

export interface OrderHistoryEvent {
  at: string;
  kind: OrderHistoryKind;
  title: string;
  detail: string | null;
  /** Dishes the event is about: added, removed, on a cancelled bill. */
  lines: {
    name: string;
    quantity: number;
    unit: DishUnit;
    takeaway: boolean;
    comment: string | null;
  }[];
  /** Money the event moved; negative is taken off the bill or returned. */
  amount: number | null;
  actor: string | null;
}

export interface OrderMutationResult {
  order: OrderDetail;
  addedItemIds: number[];
}

export interface OrderLineInput {
  dishId: number;
  quantity: number;
  comment?: string;
  /** «С собой»: no service charge on the line, the kitchen packs it. */
  takeaway?: boolean;
}

// ─────────────────────────────── Dashboard ───────────────────────────────

export interface DashboardExpenseFigure {
  count: number;
  amount: number;
  /** The part paid out of the drawer in cash. */
  cash: number;
  /** Goods taken from the stock (at cost). */
  goods: number;
}

export interface DashboardSummary {
  date: string;
  paymentMethods: {
    id: number;
    name: string;
    type: PaymentMethodType;
    amount: number;
    /** The boss's meals booked to this (cash) method — part of `amount`. */
    ownerMeals: number;
  }[];
  total: number;
  expenses: {
    company: DashboardExpenseFigure;
    staff: DashboardExpenseFigure;
    owner: DashboardExpenseFigure;
    salary: DashboardExpenseFigure;
  };
  pending: { count: number; total: number };
  ordersCount: number;
  averageCheck: number;
  guests: number;
  cancelled: { count: number; total: number };
}

export interface DashboardRevenue {
  from: string;
  to: string;
  days: number;
  total: number;
  items: { date: string; amount: number; orders: number }[];
}

export interface TopDish {
  position: number;
  dishId: number;
  name: string;
  quantity: number;
  amount: number;
}

export interface DashboardWaiters {
  date: string;
  totalCommission: number;
  items: {
    userId: number;
    fullName: string;
    /** The employee's percent today; each paid order keeps the one it was paid at. */
    percent: number;
    ordersCount: number;
    sales: number;
    revenue: number;
    commission: number;
  }[];
}

// ───────────────────────────── Журнал событий ─────────────────────────────

export interface AuditEventView {
  id: number;
  createdAt: string;
  action: string;
  actionLabel: string;
  actor: UserRef | null;
  actorName: string;
  entityType: string | null;
  entityId: number | null;
  summary: string;
}

export interface AuditFilters {
  actions: { value: string; label: string }[];
  actors: UserRef[];
}

// ─────────────────────────── Финансы: кассовые операции ───────────────────────────

export interface CashOperationRow {
  id: number;
  shiftId: number;
  type: CashOperationType;
  amount: number;
  comment: string;
  createdAt: string;
  createdBy: UserRef | null;
}

export interface CashOperationTotals {
  in: number;
  out: number;
  inCount: number;
  outCount: number;
  balance: number;
}

// ─────────────────────────────── Страница «Я» ───────────────────────────────

export interface MeStats {
  from: string;
  to: string;
  /** The employee's own waiter percent, of dine-in sales. */
  percent: number;
  canSeeEarnings: boolean;
  ordersCount: number;
  revenue: number;
  averageCheck: number;
  base: number;
  /** null — the role does not show earnings. */
  earnings: number | null;
  /** Own «Расход сотрудника» (meals) of the period. */
  expenses: { count: number; amount: number };
  /** The share left after the meals; null — the role does not show earnings. */
  payout: number | null;
  pending: { ordersCount: number; revenue: number; earnings: number | null };
}

// ─────────────────────────────── «Расходы» ───────────────────────────────

/**
 * COMPANY — money out (cash / card); STAFF — an employee's meal; OWNER — the
 * boss's meal; SALARY — an employee's pay for a period (closes their meals).
 */
export type ExpenseKind = 'COMPANY' | 'STAFF' | 'OWNER' | 'SALARY';
export type MealKind = 'STAFF' | 'OWNER';

/** Every day (waiters), every N days, once a month. */
export type PaySchedule = 'DAILY' | 'DAYS' | 'MONTHLY';

export interface OrderExpenseLink {
  id: number;
  kind: ExpenseKind;
  employee: UserRef | null;
  cancelled: boolean;
}

export interface ExpenseLine {
  name: string;
  quantity: number;
  /** A dish unit for meals; for goods also an ingredient unit (G, ML…). */
  unit: DishUnit | IngredientUnit;
  total: number;
}

/** Something «Расход компании» can take from the stock. */
export interface ExpenseGoodsOption {
  itemType: StockItemType;
  itemId: number;
  name: string;
  unit: DishUnit | IngredientUnit;
  unitCost: number;
  /** Ingredients: what is on stock. */
  quantity: number | null;
  /** Goods of the menu: in sale and in the warehouse. */
  saleQty: number | null;
  warehouseQty: number | null;
}

export interface ExpenseGoodsLineInput {
  itemType: StockItemType;
  itemId: number;
  location?: StockLocation;
  quantity: number;
}

export interface ExpenseRow {
  id: number;
  kind: ExpenseKind;
  shiftId: number;
  /** Its shift is still open — the only time it can be cancelled. */
  shiftOpen: boolean;
  amount: number;
  /** Расход компании товаром: `lines` are the goods taken (valued at cost). */
  isGoods: boolean;
  method: { id: number; name: string; type: PaymentMethodType } | null;
  employee: UserRef | null;
  order: { id: number; number: number; status: OrderStatus } | null;
  lines: ExpenseLine[];
  comment: string | null;
  /** SALARY: the days paid for; COMPANY: the days the money covers (optional). */
  periodFrom: string | null;
  periodTo: string | null;
  /** STAFF: the payout that closed the meal; null — still waiting for one. */
  settledBy: { id: number; periodFrom: string; periodTo: string; createdAt: string } | null;
  /** SALARY: the meals it closed. */
  settled: { count: number; amount: number } | null;
  createdAt: string;
  createdBy: UserRef | null;
  cancelledAt: string | null;
  cancelledBy: UserRef | null;
  cancelReason: string | null;
}

/** One employee in «Зарплата»: what has accumulated since the last payout. */
export interface SalaryBalance {
  employee: { id: number; fullName: string; roleName: string | null };
  /** `rate` is null when the viewer may not see earnings. */
  terms: { schedule: PaySchedule; periodDays: number | null; rate: number | null; since: string };
  lastPayout: {
    id: number;
    periodFrom: string;
    periodTo: string;
    amount: number | null;
    createdAt: string;
  } | null;
  /** The unpaid period: from the day after the last payout to its payday. */
  period: { from: string; payday: string };
  /** Days to the payday: 0 — today, below 0 — overdue. */
  daysLeft: number;
  /** Meals waiting for a payout. */
  meals: { count: number; amount: number };
  /** Earned so far: the fixed pay accrued and the waiter's share; null — hidden. */
  earned: { rate: number; share: number; orders: number; total: number } | null;
  /** Earned minus the meals; null — hidden. */
  balance: number | null;
  /** The days a payout made now covers by default. */
  suggested: { from: string; to: string };
}

/** What a payout for the chosen days would be. */
export interface SalaryPreview {
  employee: { id: number; fullName: string; roleName: string | null };
  terms: {
    schedule: PaySchedule;
    periodDays: number | null;
    rate: number;
    since: string;
    label: string;
  };
  period: { from: string; to: string; days: number };
  /** The fixed pay for these days. */
  rate: number;
  /** The waiter's share for these days. */
  share: { orders: number; share: number };
  earned: number;
  meals: {
    count: number;
    amount: number;
    days: { date: string; count: number; amount: number }[];
    /** Left open from before the period. */
    earlier: { count: number; amount: number };
  };
  /** Earned minus the meals; below 0 — the meals exceed the pay. */
  net: number;
  /** Suggested amount to pay out: the net, whole sums, never below 0. */
  payout: number;
  /** A live payout that already covers some of these days. */
  overlap: { id: number; periodFrom: string; periodTo: string } | null;
}

export interface ExpenseTotals {
  amount: number;
  count: number;
  /** Расход компании товаром (at cost). */
  goods: number;
  cancelled: { amount: number; count: number };
  byMethod: { id: number; name: string; type: PaymentMethodType; amount: number; count: number }[];
  byEmployee: { employee: UserRef | null; amount: number; count: number }[];
}

export interface ExpenseMealResult {
  expense: ExpenseRow;
  order: OrderDetail;
  addedItemIds?: number[];
}
