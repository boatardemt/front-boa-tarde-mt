import { ElectionCandidate } from './elections';

export function candidateKey(segment: string) {
  return /(?:^|-)(\d+)$/.exec(segment)?.[1] || segment;
}

export function candidatePath(candidate: Pick<ElectionCandidate, 'name' | 'id' | 'number'>) {
  const name = candidate.name.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'candidato';
  return `/eleicoes-2026/candidato/${name}-${encodeURIComponent(candidate.id || candidate.number)}`;
}
