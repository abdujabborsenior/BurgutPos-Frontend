import { create } from 'zustand';
import { refreshRealtime } from './realtime';

/**
 * The page came from a desktop computer that keeps a copy of the data and
 * goes on by itself when the internet is gone — either in the program's own
 * window or on a phone that works through that computer. Such a computer
 * marks the page and tells where the work is done now; on the site itself
 * there is nothing to ask.
 *
 * The contract: BurgutPos-desktop/src/shared/terminal.ts — change both together.
 */
export interface TerminalStatus {
  version: number;
  /** online — with the server; offline — on the restaurant's computers; sending — the work is on the way to the server. */
  state: 'online' | 'offline' | 'sending';
  /** Offline, but the computers of the restaurant see each other and work as one. */
  together: boolean;
  deviceNo: number | null;
  /** The computer can go on without the server. */
  ready: boolean;
  /** Somebody who may change the settings has to sign in there once. */
  needsOwner: boolean;
  /** Actions the server does not have yet. */
  pending: number;
  trouble: string | null;
  syncedAt: string | null;
  /** That computer's clock minus the server's, ms. */
  clockSkewMs: number;
}

export const useTerminalStore = create<{ status: TerminalStatus | null }>()(() => ({
  status: null,
}));

/** The work is done in the restaurant now, without the server. */
export const useWorksHere = (): boolean =>
  useTerminalStore(({ status }) => status !== null && status.state !== 'online');

const onTerminal = (): boolean => document.querySelector('meta[name="burgut-terminal"]') !== null;
const pause = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

/** Follows the computer's status for as long as the page lives. Called once, in main.tsx. */
export async function followTerminal(): Promise<void> {
  if (!onTerminal()) return;
  let after = 0;
  for (;;) {
    try {
      const response = await fetch(`/terminal/status?after=${after}`, {
        cache: 'no-store',
        // The answer comes with the next change or after some seconds.
        signal: AbortSignal.timeout(60_000),
      });
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      const status = (await response.json()) as TerminalStatus;
      const before = useTerminalStore.getState().status;
      after = status.version;
      useTerminalStore.setState({ status });
      // Another database answers from now on: everything on the screen is asked again.
      const moved =
        before &&
        ((before.state === 'online') !== (status.state === 'online') ||
          before.together !== status.together);
      if (moved) refreshRealtime();
    } catch {
      // The program was restarted: its versions start anew.
      after = 0;
      await pause(2_000);
    }
  }
}
