import { authApi } from '@/api/auth.api';
import { refreshSession } from '@/api/http';
import { queryClient } from '@/app/query-client';
import { connectRealtime, disconnectRealtime } from '@/lib/realtime';
import { useAuthStore } from '@/stores/auth.store';

/** Restores the session from the httpOnly refresh cookie on app start. */
export async function bootstrapSession(): Promise<void> {
  for (let attempt = 1; attempt <= 3; attempt += 1) {
    const token = await refreshSession();
    if (token) return connectRealtime();
    // The server said no: the session is over.
    if (useAuthStore.getState().status === 'anonymous') return;
    // No answer — the connection is just moving between the server and this
    // computer, or the server restarts. Nobody has to sign in because of that.
    if (attempt < 3) await new Promise((resolve) => setTimeout(resolve, 1_500));
  }
  useAuthStore.getState().clear();
}

export async function signIn(login: string, password: string): Promise<void> {
  const { accessToken, user } = await authApi.login(login, password);
  queryClient.clear();
  useAuthStore.getState().setSession(accessToken, user);
  connectRealtime();
}

export async function signOut(): Promise<void> {
  try {
    await authApi.logout();
  } catch {
    /* the session is dropped locally regardless */
  }
  disconnectRealtime();
  useAuthStore.getState().clear();
  queryClient.clear();
  sessionStorage.removeItem('bp-carts');
}
