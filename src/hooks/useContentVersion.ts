import { useEffect, useRef } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import apiClient from '../services/api';

const POLL_INTERVAL = 30_000; // 30 segundos

async function fetchVersion(): Promise<number> {
  const res = await apiClient.get<{ version: number }>('/content-version');
  return res.data.version;
}

export function useContentVersion() {
  const queryClient = useQueryClient();
  const lastVersion = useRef<number | null>(null);

  useEffect(() => {
    async function check() {
      try {
        const version = await fetchVersion();

        // Primeira vez: só salva, não invalida
        if (lastVersion.current === null) {
          lastVersion.current = version;
          return;
        }

        // Versão mudou → invalida cache dos dados
        if (version !== lastVersion.current) {
          lastVersion.current = version;
          queryClient.invalidateQueries({ queryKey: ['feed'] });
          queryClient.invalidateQueries({ queryKey: ['articles'] });
          queryClient.invalidateQueries({ queryKey: ['categories'] });
        }
      } catch {
        // Silencioso — não quebra a UI se falhar
      }
    }

    check(); // Roda imediatamente ao montar
    const id = setInterval(check, POLL_INTERVAL);
    return () => clearInterval(id);
  }, [queryClient]);
}
