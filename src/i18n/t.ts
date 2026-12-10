import { currentLang } from './lang';
import { latinToCyrillic } from './translit';

/**
 * Russian text → its Uzbek (Latin) translation. The Russian text itself is
 * the key: the code keeps reading as it did, and a missing translation falls
 * back to Russian instead of showing a key.
 */
export type Dict = Record<string, string>;

export type Params = Record<string, string | number>;

let dictionary: Dict = {};
const cyrillic = new Map<string, string>();
const reported = new Set<string>();

/**
 * Loads the dictionary of the page's language. Called once in main.tsx
 * before the app is imported, so even module-level texts are translated.
 */
export async function loadDictionary(): Promise<void> {
  if (currentLang() === 'ru') return;
  dictionary = (await import('./uz')).default;
}

function interpolate(text: string, params: Params): string {
  return text.replace(/\{(\w+)\}/g, (match, name: string) =>
    name in params ? String(params[name]) : match,
  );
}

/**
 * The interface text in the current language.
 *
 *   t('Новый расход')
 *   t('Смена №{id} уже закрыта', { id: shift.id })
 *
 * The key is a literal Russian string with {named} placeholders; values are
 * inserted after the translation and are never translated themselves.
 */
export function t(text: string, params?: Params): string {
  const out = currentLang() === 'ru' ? text : (lookup(text) ?? missing(text));
  return params ? interpolate(out, params) : out;
}

/**
 * A Russian text with two meanings — «Открыт» is an order status and a column
 * of opening times, «Расход» an expense and a recipe's consumption. Its key is
 * `context|text`; in Russian the text itself is shown.
 *
 *   tc('время', 'Открыт')   // dictionary: 'время|Открыт': 'Ochilgan'
 */
export function tc(context: string, text: string, params?: Params): string {
  const out =
    currentLang() === 'ru'
      ? text
      : (lookup(`${context}|${text}`) ?? missing(`${context}|${text}`, text));
  return params ? interpolate(out, params) : out;
}

/** The translation of a key in the page's language, if there is one. */
function lookup(key: string): string | undefined {
  const uz = dictionary[key];
  if (uz === undefined || currentLang() !== 'uz-Cyrl') return uz;
  let cyr = cyrillic.get(key);
  if (cyr === undefined) {
    cyr = latinToCyrillic(uz);
    cyrillic.set(key, cyr);
  }
  return cyr;
}

/** No translation: the Russian text is shown, and development says so once. */
function missing(key: string, fallback = key): string {
  if (import.meta.env.DEV && key.trim() && !reported.has(key)) {
    reported.add(key);
    console.warn(`[i18n] Нет перевода: «${key}»`);
  }
  return fallback;
}

/** Translates a text that may be missing (an optional hint, an API message). */
export const tOptional = (text: string | null | undefined): string | undefined =>
  text ? t(text) : undefined;
