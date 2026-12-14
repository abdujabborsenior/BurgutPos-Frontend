import { QueryClient } from '@tanstack/react-query';
import { isAxiosError } from '@/api/http';

export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      // The desktop program answers on this very computer when the router is
      // off; the browser calls that «offline» and would not even ask.
      networkMode: 'always',
      staleTime: 30_000,
      gcTime: 10 * 60_000,
      refetchOnWindowFocus: true,
      retry: (failureCount, error) => {
        if (isAxiosError(error) && error.response && error.response.status < 500) return false;
        return failureCount < 2;
      },
    },
    mutations: { retry: false, networkMode: 'always' },
  },
});
