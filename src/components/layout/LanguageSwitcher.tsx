import { Languages } from 'lucide-react';
import { DropdownMenu } from '@/components/ui';
import { currentLang, LANGUAGES, t } from '@/i18n';
import { cn } from '@/lib/cn';
import { languageMenuItems } from './languageMenu';

/**
 * «RU / UZ / ЎЗ»: the interface language of this device, on the sign-in page.
 * Once signed in, the same choice is in the user menu of the topbar.
 */
export function LanguageSwitcher({ className }: { className?: string }) {
  const lang = currentLang();
  const active = LANGUAGES.find((language) => language.code === lang) ?? LANGUAGES[0];
  return (
    <DropdownMenu
      trigger={
        <button
          type="button"
          aria-label={t('Язык интерфейса')}
          title={t('Язык интерфейса')}
          className={cn(
            'border-ink-150 text-ink-700 hover:border-ink-300 hover:text-ink-900 shadow-card flex h-11 items-center gap-1.5 rounded-full border bg-white px-3 text-[13px] font-semibold transition-colors [&>svg]:size-4',
            className,
          )}
        >
          <Languages aria-hidden />
          {active.short}
        </button>
      }
      items={languageMenuItems()}
    />
  );
}
