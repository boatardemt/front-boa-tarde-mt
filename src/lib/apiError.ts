import { AxiosError } from 'axios';

export function extractApiError(err: unknown, fallback = 'Erro desconhecido'): string {
  const e = err as AxiosError<any>;
  const d = e?.response?.data;
  if (typeof d === 'string') return d || fallback;
  return d?.error || d?.message || e?.message || fallback;
}

export function getStatus(err: unknown): number | undefined {
  return (err as AxiosError)?.response?.status;
}

export function isSessionInvalidatedMessage(msg: string): boolean {
  const m = msg.toLowerCase();
  return m.includes('sessão invalidada') || m.includes('sessao invalidada');
}
