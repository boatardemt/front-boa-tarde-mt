import type { ElectionResult } from './elections';
import type { ElectionMapSnapshot, ElectionMapArea } from '../services/electionService';
import type { ElectionHistoryPoint } from '../components/ElectionBroadcastPanels';

export const BROADCAST_PATH = '/eleicoes-2026/segundo-turno/obs/';
export const SCREENS = {
  placar: 'Placar nacional', mapa: 'Mapa do Brasil', estados: 'Apuração por estado',
  atualizacoes: 'Últimas atualizações · TSE', capitais: 'Capitais do Brasil',
  'mato-grosso': 'Mato Grosso', regioes: 'Resultados por região',
  disputas: 'Disputas mais apertadas', governadores: 'Governadores · 2º turno', evolucao: 'Ao longo da apuração',
} as const;
export type Screen = keyof typeof SCREENS;
export const ROTATION = Object.keys(SCREENS).filter(key => key !== 'atualizacoes') as Screen[];
export const REGIONS = [
  { name: 'Norte', codes: ['AC', 'AP', 'AM', 'PA', 'RO', 'RR', 'TO'] },
  { name: 'Nordeste', codes: ['AL', 'BA', 'CE', 'MA', 'PB', 'PE', 'PI', 'RN', 'SE'] },
  { name: 'Centro-Oeste', codes: ['DF', 'GO', 'MT', 'MS'] },
  { name: 'Sudeste', codes: ['ES', 'MG', 'RJ', 'SP'] }, { name: 'Sul', codes: ['PR', 'RS', 'SC'] },
];
export const CAPITALS = [
  ['AC', 'Rio Branco'], ['AL', 'Maceió'], ['AP', 'Macapá'], ['AM', 'Manaus'], ['BA', 'Salvador'],
  ['CE', 'Fortaleza'], ['DF', 'Brasília'], ['ES', 'Vitória'], ['GO', 'Goiânia'], ['MA', 'São Luís'],
  ['MT', 'Cuiabá'], ['MS', 'Campo Grande'], ['MG', 'Belo Horizonte'], ['PA', 'Belém'],
  ['PB', 'João Pessoa'], ['PR', 'Curitiba'], ['PE', 'Recife'], ['PI', 'Teresina'], ['RJ', 'Rio de Janeiro'],
  ['RN', 'Natal'], ['RS', 'Porto Alegre'], ['RO', 'Porto Velho'], ['RR', 'Boa Vista'], ['SC', 'Florianópolis'],
  ['SP', 'São Paulo'], ['SE', 'Aracaju'], ['TO', 'Palmas'],
].sort((a, b) => a[1].localeCompare(b[1], 'pt-BR'));
export const normalizePlace = (name: string) => name.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toUpperCase();
export interface BroadcastSelection { uf: string; office: number; municipality: string; municipalityName?: string; region?: string }
export const resultKey = (s: BroadcastSelection) => `${s.uf}:${s.office}:${s.municipality}`;
export interface BroadcastSnapshot {
  local: true; collectedAt?: string; error?: string; paused: boolean; current: Screen; rehearsal?: boolean;
  selections: Partial<Record<Screen, BroadcastSelection>>;
  national?: ElectionResult; map?: ElectionMapSnapshot; governors?: ElectionMapSnapshot;
  results: Record<string, ElectionResult>; history: ElectionHistoryPoint[];
  updates: ElectionMapArea[];
}
export const isRunoff = (data?: ElectionResult) => Boolean(data && data.round === 2 && [1, 3].includes(data.office));
export const hasVotes = (data?: ElectionResult) => Boolean(isRunoff(data) && data!.candidates.some(c => c.votes > 0));
export function runoffMap(snapshot?: ElectionMapSnapshot, office = 1) {
  return snapshot?.round === 2 && snapshot.office === office ? snapshot : undefined;
}
export function aggregateRegion(snapshot: ElectionMapSnapshot | undefined, codes: string[]): ElectionResult | undefined {
  const areas = runoffMap(snapshot)?.areas.filter(a => codes.includes(a.uf) && a.available);
  if (!areas?.length) return;
  const candidates = new Map<string, ElectionResult['candidates'][number]>();
  for (const area of areas) for (const candidate of area.candidates) {
    // TSE IDs can be scoped by UF; the ballot number identifies a presidential candidate nationally.
    const key = candidate.number || candidate.id;
    const previous = candidates.get(key);
    candidates.set(key, { ...candidate, votes: (previous?.votes || 0) + candidate.votes });
  }
  const votes = [...candidates.values()].reduce((total, c) => total + c.votes, 0);
  const sectionsCounted = areas.reduce((n, a) => n + a.sectionsCounted, 0);
  const sectionsTotal = areas.reduce((n, a) => n + a.sectionsTotal, 0);
  const finished = areas.length === codes.length && areas.every(a => a.state === 'finished');
  return {
    uf: 'BR', office: 1, round: 2, municipality: '', source: 'TSE', sourceUrl: 'https://resultados.tse.jus.br',
    state: finished ? 'finished' : sectionsCounted ? 'live' : 'pending', finished,
    stale: areas.some(a => a.stale), updatedAt: snapshot?.updatedAt, sectionsTotal, sectionsCounted,
    percentageCounted: sectionsTotal ? sectionsCounted / sectionsTotal * 100 : 0,
    validVotes: areas.reduce((n, a) => n + a.validVotes, 0),
    blankVotes: areas.reduce((n, a) => n + a.blankVotes, 0), nullVotes: areas.reduce((n, a) => n + a.nullVotes, 0),
    candidates: [...candidates.values()].map(c => ({ ...c, percentage: votes ? c.votes / votes * 100 : 0 })).sort((a, b) => b.votes - a.votes),
  };
}
export function closeRaces(snapshot?: ElectionMapSnapshot) {
  return (runoffMap(snapshot)?.areas || []).filter(a => a.available && a.candidates.filter(c => c.votes > 0).length >= 2)
    .map(area => { const candidates = [...area.candidates].sort((a, b) => b.votes - a.votes); return { ...area, candidates, margin: Math.abs(candidates[0].percentage - candidates[1].percentage) }; })
    .sort((a, b) => a.margin - b.margin || a.name.localeCompare(b.name, 'pt-BR')).slice(0, 8);
}
export function appendHistory(previous: ElectionHistoryPoint[], data?: ElectionResult): ElectionHistoryPoint[] {
  if (!hasVotes(data) || data!.stale) return previous;
  const point = { completion: data!.percentageCounted, candidates: data!.candidates.map(c => ({ id: c.number || c.id, number: c.number, name: c.name, party: c.party, percentage: c.percentage })) };
  const last = previous.at(-1);
  if (last && JSON.stringify(last) === JSON.stringify(point)) return previous;
  return [...previous, point].slice(-1440);
}
