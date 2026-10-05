import { useEffect } from 'react';
import { useQueryClient } from '@tanstack/react-query';

const rawApiUrl = (import.meta.env.VITE_API_URL ?? '').replace(/\/+$/, '');
const SSE_URL = rawApiUrl.startsWith('http')
  ? `${rawApiUrl}/api/events`
  : '/api/events';

export function useContentVersion() {
  const queryClient = useQueryClient();

  useEffect(() => {
    let es: EventSource;
    let retryTimeout: ReturnType<typeof setTimeout>;
    let startTimeout: ReturnType<typeof setTimeout>;
    let lastVersion: number | null = null;

    function connect() {
      es = new EventSource(SSE_URL);

      es.onmessage = (event) => {
        try {
          const data = JSON.parse(event.data);
          const version = data.version ?? data;
          if (lastVersion === null) {
            lastVersion = version;
            return;
          }
          if (version !== lastVersion) {
            lastVersion = version;
            queryClient.invalidateQueries({ queryKey: ['feed'] });
            queryClient.invalidateQueries({ queryKey: ['articles'] });
            queryClient.invalidateQueries({ queryKey: ['categories'] });
            queryClient.invalidateQueries({ queryKey: ['config'] });
          }
        } catch {}
      };

      es.onerror = () => {
        es.close();
        retryTimeout = setTimeout(connect, 5000);
      };
    }

    // Delay SSE connection so it doesn't block LCP on initial page load
    startTimeout = setTimeout(connect, 3000);

    return () => {
      clearTimeout(startTimeout);
      es?.close();
      clearTimeout(retryTimeout);
    };
  }, [queryClient]);
}

