import {
  BarChart3,
  CalendarClock,
  ChefHat,
  LayoutDashboard,
  MapPin,
  Package,
  Settings,
  Users,
  Wallet,
} from 'lucide-react';
import type { ReactNode } from 'react';
import { t, tc } from '@/i18n';
import { CONFLICT_READERS, Permission, SHIFT_READERS } from '@/lib/permissions';

export interface NavLeaf {
  label: string;
  to: string;
  permission: Permission | Permission[];
  /**
   * Query keys carried over when moving between the pages of one section —
   * the shift reports keep the picked shift and its filters.
   */
  keepSearch?: string[];
}

/** Section of the sidebar the link belongs to: "/shifts/reports/orders" → "/shifts/reports". */
const sectionOf = (path: string) => path.slice(0, path.lastIndexOf('/'));

/**
 * The link's target, keeping the query the current page carries when both
 * pages belong to the same section.
 */
export function withKeptSearch(leaf: NavLeaf, pathname: string, search: string): string {
  if (!leaf.keepSearch?.length || !search || sectionOf(pathname) !== sectionOf(leaf.to)) return leaf.to;
  const current = new URLSearchParams(search);
  const kept = new URLSearchParams();
  for (const key of leaf.keepSearch) {
    const value = current.get(key);
    if (value !== null) kept.set(key, value);
  }
  const query = kept.toString();
  return query ? `${leaf.to}?${query}` : leaf.to;
}

export interface NavGroup {
  key: string;
  label: string;
  icon: ReactNode;
  to?: string;
  permission?: Permission | Permission[];
  children?: NavLeaf[];
}

/** Sidebar structure — mirrors the reference layout. */
export const NAVIGATION: NavGroup[] = [
  {
    key: 'dashboard',
    label: t('Дашборд'),
    icon: <LayoutDashboard />,
    to: '/dashboard',
    permission: Permission.DashboardView,
  },
  {
    key: 'menu',
    label: t('Меню'),
    icon: <ChefHat />,
    children: [
      { label: t('Блюда'), to: '/menu/dishes', permission: Permission.AdminManage },
      { label: t('Категории'), to: '/menu/categories', permission: Permission.AdminManage },
    ],
  },
  {
    key: 'stock',
    label: t('Склад'),
    icon: <Package />,
    children: [
      { label: t('Остаток'), to: '/inventory/balance', permission: Permission.StockManage },
      { label: t('Приход'), to: '/inventory/receipts', permission: Permission.StockManage },
      { label: t('Ингредиенты'), to: '/inventory/ingredients', permission: Permission.StockManage },
      { label: t('История'), to: '/inventory/history', permission: Permission.StockManage },
      { label: t('Управление остатками'), to: '/inventory/quantities', permission: Permission.StockQuantities },
    ],
  },
  {
    key: 'reports',
    label: t('Отчет'),
    icon: <BarChart3 />,
    children: [
      { label: t('Итоговый'), to: '/reports/summary', permission: Permission.ReportsView },
      { label: t('По заказам'), to: '/reports/orders', permission: Permission.ReportsView },
      { label: t('По столам'), to: '/reports/tables', permission: Permission.ReportsView },
      { label: t('По сотрудникам'), to: '/reports/employees', permission: Permission.ReportsView },
      { label: t('По кассирам'), to: '/reports/cashiers', permission: Permission.ReportsView },
      { label: t('По сменам'), to: '/reports/shifts', permission: Permission.ReportsView },
      { label: t('По блюдам'), to: '/reports/dishes', permission: Permission.ReportsView },
      { label: t('По категориям'), to: '/reports/categories', permission: Permission.ReportsView },
      { label: t('По отменам'), to: '/reports/cancellations', permission: Permission.ReportsView },
    ],
  },
  {
    key: 'shifts',
    // The page title keeps the full «Smenalar boʻyicha hisobot»; the sidebar has less room.
    label: tc('меню', 'Отчёт по сменам'),
    icon: <CalendarClock />,
    children: [
      { label: t('Смены'), to: '/shifts', permission: SHIFT_READERS },
      {
        label: t('Итоговый'),
        to: '/shifts/reports/summary',
        permission: Permission.ReportsView,
        keepSearch: ['shift', 'from', 'to', 'cashier', 'time'],
      },
      {
        label: t('По заказам'),
        to: '/shifts/reports/orders',
        permission: Permission.ReportsView,
        keepSearch: ['shift', 'from', 'to', 'cashier', 'time'],
      },
      {
        label: t('По столам'),
        to: '/shifts/reports/tables',
        permission: Permission.ReportsView,
        keepSearch: ['shift', 'from', 'to', 'cashier', 'time'],
      },
      {
        label: t('По сотрудникам'),
        to: '/shifts/reports/employees',
        permission: Permission.ReportsView,
        keepSearch: ['shift', 'from', 'to', 'cashier', 'time'],
      },
      {
        label: t('По блюдам'),
        to: '/shifts/reports/dishes',
        permission: Permission.ReportsView,
        keepSearch: ['shift', 'from', 'to', 'cashier', 'time'],
      },
      {
        label: t('По категориям'),
        to: '/shifts/reports/categories',
        permission: Permission.ReportsView,
        keepSearch: ['shift', 'from', 'to', 'cashier', 'time'],
      },
      {
        label: t('По отменам'),
        to: '/shifts/reports/cancellations',
        permission: Permission.ReportsView,
        keepSearch: ['shift', 'from', 'to', 'cashier', 'time'],
      },
    ],
  },
  {
    key: 'finance',
    label: t('Финансы'),
    icon: <Wallet />,
    children: [
      { label: t('Кассовые операции'), to: '/finance/operations', permission: Permission.FinanceManage },
      { label: t('Расходы'), to: '/pos/expenses', permission: Permission.FinanceManage },
    ],
  },
  {
    key: 'team',
    label: t('Команда'),
    icon: <Users />,
    children: [
      { label: t('Сотрудники'), to: '/team/employees', permission: Permission.AdminManage },
      { label: t('Роли'), to: '/team/roles', permission: Permission.RolesManage },
      { label: t('История входа'), to: '/team/login-history', permission: Permission.AuditView },
      { label: t('Журнал событий'), to: '/team/audit', permission: Permission.AuditView },
    ],
  },
  {
    key: 'halls',
    label: t('Столы и залы'),
    icon: <MapPin />,
    children: [
      { label: t('Залы'), to: '/halls/halls', permission: Permission.AdminManage },
      { label: t('Столы'), to: '/halls/tables', permission: Permission.AdminManage },
    ],
  },
  {
    key: 'settings',
    label: t('Настройки'),
    icon: <Settings />,
    children: [
      { label: t('Общие'), to: '/settings/general', permission: Permission.SettingsManage },
      { label: t('Способ оплаты'), to: '/settings/payment-methods', permission: Permission.SettingsManage },
      { label: t('Настройка принтеров'), to: '/settings/printers', permission: Permission.AdminManage },
      { label: t('Чек стола'), to: '/settings/order-check', permission: Permission.SettingsManage },
      { label: t('Чек блюда'), to: '/settings/dish-check', permission: Permission.SettingsManage },
      { label: t('Компьютеры'), to: '/settings/computers', permission: Permission.SettingsManage },
      { label: t('Расхождения'), to: '/settings/conflicts', permission: CONFLICT_READERS },
    ],
  },
];
