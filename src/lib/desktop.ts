/**
 * The BurgutPOS desktop application (Electron). Inside it the page gets
 * `window.burgutDesktop` from the program's preload script; in a browser the
 * object is absent and every function here falls back to the web behaviour.
 *
 * The shapes below are the contract with the desktop program
 * (BurgutPos-desktop/src/shared/bridge.ts) — change both together.
 */

type DesktopLang = 'ru' | 'uz' | 'uz-Cyrl';

type Result<T> = { ok: true; value: T } | { ok: false; error: string };

export interface DesktopInfo {
  version: string;
  platform: string;
  mode: 'server' | 'client' | null;
  language: DesktopLang;
  /** Network printers get their paper from this computer. */
  networkPrinting: boolean;
  /** A system printer is chosen: browser paper goes there without a dialog. */
  systemPrinting: boolean;
}

export interface DesktopPrintResult {
  ok: boolean;
  cancelled?: boolean;
  error?: string;
}

interface DesktopBridge {
  readonly language: DesktopLang | null;
  setLanguage(lang: DesktopLang): Promise<Result<void>>;
  onLanguage(listener: (lang: DesktopLang) => void): () => void;
  info(): Promise<Result<DesktopInfo>>;
  printHtml(input: {
    html: string;
    title: string;
    dialog?: boolean;
  }): Promise<Result<DesktopPrintResult>>;
  printNetwork(input: {
    printer: { name: string; host: string; port: number };
    pages: Uint8Array[];
  }): Promise<Result<{ pages: number }>>;
  openSettings(): Promise<Result<void>>;
}

declare global {
  interface Window {
    burgutDesktop?: DesktopBridge;
  }
}

const bridge = (): DesktopBridge | null =>
  typeof window !== 'undefined' ? (window.burgutDesktop ?? null) : null;

/** The page runs inside the BurgutPOS desktop program. */
export const isDesktop = (): boolean => bridge() !== null;

/**
 * The program's language. Inside the program it is the page's language too:
 * a switch on either side moves both (null in a browser).
 */
export const desktopLanguage = (): DesktopLang | null => bridge()?.language ?? null;

/** Hands the person's choice to the program. False when the program did not take it. */
export async function setDesktopLanguage(lang: DesktopLang): Promise<boolean> {
  const api = bridge();
  if (!api) return false;
  try {
    const result = await api.setLanguage(lang);
    if (!result.ok) console.error('BurgutPOS: the program refused the language', result.error);
    return result.ok;
  } catch (error) {
    console.error('BurgutPOS: the program refused the language', error);
    return false;
  }
}

/** The language was switched in the program's own windows (settings). */
export function onDesktopLanguage(listener: (lang: DesktopLang) => void): () => void {
  return bridge()?.onLanguage(listener) ?? (() => undefined);
}

let info: Promise<DesktopInfo | null> | null = null;

/**
 * What the program offers this page. Read fresh after a while: printing
 * settings may change in the program's settings window.
 */
export function desktopInfo(): Promise<DesktopInfo | null> {
  const api = bridge();
  if (!api) return Promise.resolve(null);
  if (!info) {
    info = api
      .info()
      .then((result) => (result.ok ? result.value : null))
      .catch(() => null);
    setTimeout(() => (info = null), 15_000);
  }
  return info;
}

async function unwrap<T>(pending: Promise<Result<T>>): Promise<T> {
  const result = await pending;
  if (!result.ok) throw new Error(result.error);
  return result.value;
}

/** Prints a complete HTML document on the program's system printer. */
export async function desktopPrintHtml(html: string, title: string): Promise<DesktopPrintResult> {
  const api = bridge();
  if (!api) return { ok: false, error: 'not-desktop' };
  return unwrap(api.printHtml({ html, title }));
}

/** Sends PNG pages straight from this computer to a network printer. */
export async function desktopPrintNetwork(
  printer: { name: string; host: string; port: number },
  pages: Blob[],
): Promise<void> {
  const api = bridge();
  if (!api) throw new Error('not-desktop');
  const bytes = await Promise.all(
    pages.map(async (page) => new Uint8Array(await page.arrayBuffer())),
  );
  await unwrap(api.printNetwork({ printer, pages: bytes }));
}

/** Opens the program's settings window (printers, connection, backups). */
export function openDesktopSettings(): void {
  void bridge()?.openSettings();
}
