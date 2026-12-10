import type { MenuAction } from '@/components/ui';
import { currentLang, LANGUAGES, switchLang, t } from '@/i18n';

/**
 * The language choice as menu items: in the sign-in switcher and as a
 * captioned group of the user menu (`group`). Each language is named in
 * itself, so whoever cannot read the current one still finds theirs.
 */
export function languageMenuItems(group?: { separatorBefore: boolean }): MenuAction[] {
  const lang = currentLang();
  return LANGUAGES.map((language, index) => ({
    label: language.label,
    checked: language.code === lang,
    onClick: () => switchLang(language.code),
    ...(group &&
      index === 0 && { heading: t('Язык интерфейса'), separatorBefore: group.separatorBefore }),
  }));
}
