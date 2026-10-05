export interface ElectionConfig {
  enabled: boolean;
  title: string;
  defaultUF: string;
  defaultOffice: number;
  defaultRound: number;
  position: 'before_hero' | 'after_hero';
}

export const DEFAULT_ELECTION_CONFIG: ElectionConfig = {
  enabled: false, title: 'Eleições 2026 · Apuração', defaultUF: 'MT',
  defaultOffice: 3, defaultRound: 1, position: 'before_hero',
};

export const ELECTION_STATES = [
  ['BR', 'Brasil'], ['AC', 'Acre'], ['AL', 'Alagoas'], ['AP', 'Amapá'],
  ['AM', 'Amazonas'], ['BA', 'Bahia'], ['CE', 'Ceará'], ['DF', 'Distrito Federal'],
  ['ES', 'Espírito Santo'], ['GO', 'Goiás'], ['MA', 'Maranhão'], ['MT', 'Mato Grosso'],
  ['MS', 'Mato Grosso do Sul'], ['MG', 'Minas Gerais'], ['PA', 'Pará'],
  ['PB', 'Paraíba'], ['PR', 'Paraná'], ['PE', 'Pernambuco'], ['PI', 'Piauí'],
  ['RJ', 'Rio de Janeiro'], ['RN', 'Rio Grande do Norte'], ['RS', 'Rio Grande do Sul'],
  ['RO', 'Rondônia'], ['RR', 'Roraima'], ['SC', 'Santa Catarina'], ['SP', 'São Paulo'],
  ['SE', 'Sergipe'], ['TO', 'Tocantins'],
] as const;

export function electionOffices(uf: string, round: number) {
  const offices = [{ code: 1, name: 'Presidente' }];
  if (uf === 'BR') return offices;
  offices.push({ code: 3, name: 'Governador' });
  if (round === 1) offices.push(
    { code: 5, name: 'Senador' }, { code: 6, name: 'Deputado federal' },
    { code: uf === 'DF' ? 8 : 7, name: uf === 'DF' ? 'Deputado distrital' : 'Deputado estadual' },
  );
  return offices;
}

export function readElectionConfig(raw: unknown): ElectionConfig {
  try {
    if (typeof raw !== 'string' || !raw) return { ...DEFAULT_ELECTION_CONFIG };
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object') return { ...DEFAULT_ELECTION_CONFIG };
    const uf = ELECTION_STATES.some(([code]) => code === parsed.defaultUF) ? parsed.defaultUF : 'MT';
    const round = parsed.defaultRound === 2 ? 2 : 1;
    const office = electionOffices(uf, round).some(o => o.code === parsed.defaultOffice) ? parsed.defaultOffice : 1;
    return {
      enabled: parsed.enabled === true,
      title: typeof parsed.title === 'string' && parsed.title.trim() ? parsed.title.trim().slice(0, 100) : DEFAULT_ELECTION_CONFIG.title,
      defaultUF: uf, defaultOffice: office, defaultRound: round,
      position: parsed.position === 'after_hero' ? 'after_hero' : 'before_hero',
    };
  } catch { return { ...DEFAULT_ELECTION_CONFIG }; }
}

export function validOffice(uf: string, round: number, office: number): number {
  return electionOffices(uf, round).some(o => o.code === office) ? office : 1;
}

export interface ElectionCandidate {
  id: string;
  number: string;
  name: string;
  party: string;
  photoUrl: string;
  votes: number;
  percentage: number;
  status: string;
  voteDestination: string;
  elected: boolean;
}

export interface ElectionResult {
  state: 'pending' | 'live' | 'finished' | 'unavailable';
  message?: string;
  uf: string;
  office: number;
  round: number;
  municipality: string;
  municipalityName?: string;
  source: string;
  sourceUrl: string;
  updatedAt?: string;
  fetchedAt?: string;
  stale: boolean;
  finished: boolean;
  sectionsTotal: number;
  sectionsCounted: number;
  percentageCounted: number;
  validVotes: number;
  blankVotes: number;
  nullVotes: number;
  candidates: ElectionCandidate[];
}
