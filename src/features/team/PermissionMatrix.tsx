import type { PermissionInfo } from '@/api/types';
import { Switch } from '@/components/ui';
import { t } from '@/i18n';
import { cn } from '@/lib/cn';
import type { Permission } from '@/lib/permissions';
import { catalogKeys, effectivePermissions, impliedPermissions, regularKeys } from './permissions';

/**
 * Role permission editor — one framed list of switches, as in the reference:
 * «Выбрать все» on top, then every permission with its hint. `value` is the
 * explicit selection; permissions it implies (any order action → «Столы») are
 * shown on and locked, exactly as the server stores them. The two exclusive
 * permissions are chosen on their own: switching one on clears everything
 * else, switching anything else on clears them.
 */
export function PermissionMatrix({
  catalog,
  value,
  onChange,
}: {
  catalog: PermissionInfo[];
  value: Permission[];
  onChange: (value: Permission[]) => void;
}) {
  const selected = new Set(value);
  const implied = impliedPermissions(selected);
  const effective = effectivePermissions(selected);
  const labels = new Map(catalog.map((item) => [item.key, item.label] as const));
  const exclusive = new Set(catalog.filter((item) => item.exclusive).map((item) => item.key));
  const regular = regularKeys(catalog);
  const allRegular = regular.every((key) => effective.has(key));

  const commit = (next: Set<Permission>) => onChange(catalogKeys(catalog).filter((key) => next.has(key)));

  const toggle = (item: PermissionInfo, checked: boolean) => {
    if (!checked) {
      const next = new Set(selected);
      next.delete(item.key);
      commit(next);
      return;
    }
    if (item.exclusive) {
      commit(new Set([item.key]));
      return;
    }
    const next = new Set([...selected].filter((key) => !exclusive.has(key)));
    next.add(item.key);
    commit(next);
  };

  const toggleAll = (checked: boolean) => commit(new Set(checked ? regular : []));

  return (
    <div className="flex flex-col gap-3">
      <div className="rounded-xl border border-ink-150 bg-white px-4 py-3">
        <Switch
          checked={allRegular}
          onChange={toggleAll}
          label={
            <span className="flex flex-wrap items-baseline gap-x-2.5 gap-y-0.5">
              <span className="text-[15px] font-semibold text-ink-900">{t('Выбрать все')}</span>
              <span className="text-xs font-medium text-ink-600 tabular">
                {t('Выбрано {count} из {total}', { count: effective.size, total: catalog.length })}
              </span>
            </span>
          }
        />
      </div>

      <ul className="divide-y divide-ink-100 overflow-hidden rounded-xl border border-ink-150 bg-white">
        {catalog.map((item) => {
          const requiredBy = implied.get(item.key);
          const locked = Boolean(requiredBy);
          return (
            <li
              key={item.key}
              title={
                requiredBy
                  ? t('Включено автоматически — требуется для: {permissions}', {
                      permissions: requiredBy.map((key) => `«${labels.get(key) ?? key}»`).join(', '),
                    })
                  : undefined
              }
            >
              <Switch
                className={cn('px-4 py-3 transition-colors', !locked && 'hover:bg-ink-50')}
                checked={effective.has(item.key)}
                disabled={locked}
                onChange={(checked) => toggle(item, checked)}
                label={<span className="text-[14.5px] font-medium text-ink-900">{item.label}</span>}
                description={
                  <>
                    <span className="block text-[12.5px] leading-snug text-ink-600">{item.description}</span>
                    {item.exclusive && (
                      <span className="mt-1 block text-[12.5px] leading-snug font-medium text-warning-600">
                        {t('Несовместимо с другими правами — выбирается отдельно')}
                      </span>
                    )}
                    {locked && (
                      <span className="mt-1 block text-[12px] font-medium text-brand-700">{t('включено автоматически')}</span>
                    )}
                  </>
                }
              />
            </li>
          );
        })}
      </ul>
    </div>
  );
}
