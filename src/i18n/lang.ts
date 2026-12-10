/**
 * The interface language, kept per device. Switching reloads the page: every
 * text — module-level labels and validation messages included — is then
 * read once more in the new language, and nothing is left half-translated.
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
  try {
    localStorage.setItem(STORAGE_KEY, lang);
  } catch {
    // No storage on this device: a reload would come back in the old language.
    return;
  }
  window.location.reload();
}

/** `lang` attribute of the document: screen readers and hyphenation. */
export const htmlLang = (lang: Lang) => (lang === 'uz-Cyrl' ? 'uz-Cyrl' : lang);
