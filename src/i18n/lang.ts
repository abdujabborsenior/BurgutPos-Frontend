import { desktopLanguage, onDesktopLanguage, setDesktopLanguage } from '@/lib/desktop';

/**
 * The interface language, kept per device. Switching reloads the page: every
 * text — module-level labels and validation messages included — is then
 * read once more in the new language, and nothing is left half-translated.
 *
 * Inside the BurgutPOS desktop program the program keeps the language: its
 * own windows (settings, tray, dialogs) and this page always speak the same
 * one, whichever side it was switched on.
 */
export const LANGUAGES = [
  { code: 'ru', label: 'Русский', short: 'RU' },
  { code: 'uz', label: 'Oʻzbekcha', short: 'UZ' },
  { code: 'uz-Cyrl', label: 'Ўзбекча', short: 'ЎЗ' },
] as const;

export type Lang = (typeof LANGUAGES)[number]['code'];

const STORAGE_KEY = 'bp-lang';

export const isLang = (value: unknown): value is Lang =>
  LANGUAGES.some((language) => language.code === value);

function readStored(): Lang {
  const program = desktopLanguage();
  if (isLang(program)) return program;
  try {
    const value = localStorage.getItem(STORAGE_KEY);
    return isLang(value) ? value : 'ru';
  } catch {
    return 'ru';
  }
}

const current: Lang = readStored();

/** The language this page was loaded in. */
export const currentLang = (): Lang => current;

/** Remembers the choice and reloads the page in it. */
export function switchLang(lang: Lang): void {
  if (lang === current) return;
  let stored = true;
  try {
    localStorage.setItem(STORAGE_KEY, lang);
  } catch {
    stored = false;
  }
  if (desktopLanguage() === null) {
    // No storage on this device: a reload would come back in the old language.
    if (stored) window.location.reload();
    return;
  }
  // The program keeps the language: the page reloads once it has it.
  void setDesktopLanguage(lang).then((kept) => kept && window.location.reload());
}

// Switched in the program's settings: this page follows.
onDesktopLanguage((lang) => {
  if (lang !== current) window.location.reload();
});

/** `lang` attribute of the document: screen readers and hyphenation. */
export const htmlLang = (lang: Lang) => (lang === 'uz-Cyrl' ? 'uz-Cyrl' : lang);
