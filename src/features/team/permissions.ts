import type { PermissionInfo } from '@/api/types';
import { Permission } from '@/lib/permissions';

/** Every order action happens on the POS: each one switches «Столы» on. */
const ORDER_PERMISSIONS: Permission[] = [
  Permission.OrdersCreate,
  Permission.OrdersManageAll,
  Permission.OrdersPreview,
  Permission.TablesUnlock,
  Permission.OrdersTransfer,
  Permission.OrdersCancel,
  Permission.OrdersChangeType,
  Permission.OrdersPrint,
  Permission.OrdersPay,
  Permission.OrdersReopen,
  Permission.OrdersDiscount,
  Permission.OrdersCancelItems,
  Permission.OrdersEdit,
];

/** Mirrors the server's normalizePermissions(). Pairs are [granted, implied]. */
const IMPLIED: readonly (readonly [Permission, Permission])[] = ORDER_PERMISSIONS.map(
  (permission) => [permission, Permission.PosAccess] as const,
);

/** Permissions switched on by the selection → the selected permissions that require them. */
export function impliedPermissions(selected: ReadonlySet<Permission>): Map<Permission, Permission[]> {
  const implied = new Map<Permission, Permission[]>();
  for (const [source, target] of IMPLIED) {
    if (selected.has(source)) implied.set(target, [...(implied.get(target) ?? []), source]);
  }
  return implied;
}

/** The selection plus everything it implies — exactly what the server stores. */
export function effectivePermissions(selected: Iterable<Permission>): Set<Permission> {
  const result = new Set(selected);
  for (const permission of impliedPermissions(result).keys()) result.add(permission);
  return result;
}

/** Every permission of the catalog, in catalog (UI) order. */
export function catalogKeys(catalog: readonly PermissionInfo[]): Permission[] {
  return catalog.map((item) => item.key);
}

/** The permissions that can be combined — what «Выбрать все» switches on. */
export function regularKeys(catalog: readonly PermissionInfo[]): Permission[] {
  return catalog.filter((item) => !item.exclusive).map((item) => item.key);
}
