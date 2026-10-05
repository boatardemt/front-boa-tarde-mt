import { useQuery } from '@tanstack/react-query';

export const CONFIG_QUERY_KEY = ['config'] as const;

export async function fetchConfig(): Promise<Record<string, any>> {
  const res = await fetch('/api/config');
  if (!res.ok) throw new Error('config fetch failed');
  const raw = await res.json();
  return raw?.data ?? raw;
}

export function useConfig(live = false) {
  return useQuery({
    queryKey: CONFIG_QUERY_KEY,
    queryFn: fetchConfig,
    staleTime: 5 * 60 * 1000,
    retry: 2,
    refetchInterval: live ? 60_000 : false,
    refetchOnReconnect: live,
  });
}

