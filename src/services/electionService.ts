import { ElectionResult } from '../lib/elections';

const rawApiUrl = (import.meta.env.VITE_API_URL ?? '').replace(/\/+$/, '');
const API_BASE = rawApiUrl.startsWith('http') ? `${rawApiUrl}/api` : '/api';

export interface ElectionSelection { uf: string; office: number; round: number; municipality: string }
export interface ElectionMunicipality { code: string; name: string }
export interface ElectionZoneResult extends ElectionResult { code: string }
export interface ElectionZonesResponse { state: string; zones: ElectionZoneResult[] }
export interface ElectionMapArea {
  code: string; name: string; uf: string; available: boolean; state: ElectionResult['state']; updatedAt?: string; stale: boolean;
  sectionsTotal: number; sectionsCounted: number; percentageCounted: number; candidates: ElectionResult['candidates'];
  validVotes: number; blankVotes: number; nullVotes: number;
}
export interface ElectionMapSnapshot {
  uf: string; office: number; round: number; scope: 'states' | 'municipalities'; state: 'loading' | 'ready' | 'unavailable';
  completed: number; total: number; updatedAt?: string; areas: ElectionMapArea[];
}
export interface ExteriorPlace { city: string; countryCode: string; lat: number; lon: number }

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

export function fetchElectionZones(selection: ElectionSelection, signal?: AbortSignal) {
  return getJSON<ElectionZonesResponse>('zones', selection, signal);
}

export function fetchElectionMunicipalities(selection: ElectionSelection, signal?: AbortSignal) {
  return getJSON<{ data: ElectionMunicipality[]; state: string }>('municipalities', { ...selection, municipality: '' }, signal);
}

export function fetchElectionMap(selection: Pick<ElectionSelection, 'uf' | 'office' | 'round'>, signal?: AbortSignal) {
  const params = new URLSearchParams({ uf: selection.uf, office: String(selection.office), round: String(selection.round) });
  return fetch(`${API_BASE}/elections/map?${params}`, { signal, cache: 'no-store' }).then(async response => {
    if (!response.ok) throw new Error('Não foi possível consultar o mapa da apuração.');
    return response.json() as Promise<ElectionMapSnapshot>;
  });
}

export function fetchExteriorPlaces(signal?: AbortSignal) {
  return fetch('/maps/exterior-cities-countries.json', { signal }).then(async response => {
    if (!response.ok) throw new Error('Não foi possível carregar as localidades do Exterior.');
    return response.json() as Promise<Record<string, ExteriorPlace>>;
  });
}

export async function pingElectionPresence(sessionId: string, signal?: AbortSignal): Promise<number> {
  const response = await fetch(`${API_BASE}/elections/presence`, {
    method: 'POST', signal, cache: 'no-store', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ sessionId }),
  });
  if (!response.ok) throw new Error('Contagem de espectadores indisponível.');
  const result = await response.json() as { count: number };
  return Math.max(0, Number(result.count) || 0);
}
