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

const ELECTION_PARTY_COLORS: Record<string, string> = {
  PT: '#f52f3b', PL: '#4569e8', MISSAO: '#f0be35', PSTU: '#cf625b', PCB: '#d84b52',
  DC: '#b678d2', PCO: '#f17b2d', NOVO: '#f07b2b', DEMOCRATA: '#7fc66c', PSD: '#83c65a',
  AVANTE: '#149f79', UP: '#aaa9a3', PSOL: '#f0d448', PDT: '#e34d80', MDB: '#0a8f50',
  UNIAO: '#168bd2', 'UNIAO BRASIL': '#168bd2', REPUBLICANOS: '#3283a0', PSDB: '#79d5e6',
  PP: '#1772bd', PSB: '#f2bd4d', PODE: '#b471cf', PODEMOS: '#b471cf', CIDADANIA: '#ee3442',
  SOLIDARIEDADE: '#e6812d', PV: '#7f9d52', PRD: '#159c92', PCDOB: '#9b3146',
};
const CANDIDATE_FALLBACK_COLORS = ['#a581ff', '#28a8a0', '#de9140', '#bd668c', '#6e9bdf', '#a9ad55', '#db6a56', '#62a79b'];

export function electionCandidateColor(candidate: Pick<ElectionCandidate, 'id' | 'number' | 'name' | 'party'>): string {
  const id = candidate.id.toLocaleLowerCase('pt-BR').replace(/[^a-z0-9]/g, '');
  const party = candidate.party.normalize('NFD').replace(/[\u0300-\u036f]/g, '').trim().toLocaleUpperCase('pt-BR');
  if (ELECTION_PARTY_COLORS[party]) return ELECTION_PARTY_COLORS[party];
  if (id.includes('lula') || candidate.name.toLocaleLowerCase('pt-BR').includes('lula')) return ELECTION_PARTY_COLORS.PT;
  if (id.includes('flavio') || candidate.name.toLocaleLowerCase('pt-BR').includes('flávio')) return ELECTION_PARTY_COLORS.PL;
  const key = candidate.id || candidate.number || candidate.name;
  const hash = [...key].reduce((value, character) => (value * 31 + character.charCodeAt(0)) >>> 0, 7);
  return CANDIDATE_FALLBACK_COLORS[hash % CANDIDATE_FALLBACK_COLORS.length];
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
