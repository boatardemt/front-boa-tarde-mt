import { useEffect } from 'react';
import { useQueryClient } from '@tanstack/react-query';

const rawApiUrl = import.meta.env.VITE_API_URL ?? '';
// Garante URL absoluta — se não tiver protocolo, trata como relativo
const SSE_URL = rawApiUrl.startsWith('http')
  ? `${rawApiUrl}/api/events`
  : '/api/events';

export function useContentVersion() {
  const queryClient = useQueryClient();

  useEffect(() => {
    let es: EventSource;
    let retryTimeout: ReturnType<typeof setTimeout>;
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
          }
        } catch {}
      };

      es.onerror = () => {
        es.close();
        retryTimeout = setTimeout(connect, 5000);
      };
    }

    connect();
    return () => {
      es?.close();
      clearTimeout(retryTimeout);
    };
  }, [queryClient]);
}
