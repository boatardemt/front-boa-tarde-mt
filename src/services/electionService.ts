import { ElectionResult } from '../lib/elections';

const rawApiUrl = (import.meta.env.VITE_API_URL ?? '').replace(/\/+$/, '');
const API_BASE = rawApiUrl.startsWith('http') ? `${rawApiUrl}/api` : '/api';

export interface ElectionSelection { uf: string; office: number; round: number; municipality: string }
export interface ElectionMunicipality { code: string; name: string }

async function getJSON<T>(path: string, selection: ElectionSelection, signal?: AbortSignal): Promise<T> {
  const params = new URLSearchParams({ uf: selection.uf, office: String(selection.office), round: String(selection.round) });
  if (selection.municipality) params.set('municipality', selection.municipality);
  const response = await fetch(`${API_BASE}/elections/${path}?${params}`, { signal, cache: 'no-store' });
  if (!response.ok) throw new Error('Não foi possível consultar a apuração.');
  return response.json();
}

export function fetchElectionResults(selection: ElectionSelection, signal?: AbortSignal) {
  return getJSON<ElectionResult>('results', selection, signal);
}

export function fetchElectionMunicipalities(selection: ElectionSelection, signal?: AbortSignal) {
  return getJSON<{ data: ElectionMunicipality[]; state: string }>('municipalities', { ...selection, municipality: '' }, signal);
}
