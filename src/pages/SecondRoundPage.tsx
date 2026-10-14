import { useEffect, useMemo, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { ExternalLink, Flag, Radio } from 'lucide-react';
import { Flag as BrazilianStateFlag } from 'br-state-flags';
import toast from 'react-hot-toast';
import SEO from '../components/SEO';
import ElectionMap, { createElectionMapShareImage } from '../components/ElectionMap';
import ElectionRaceDashboard from '../components/ElectionRaceDashboard';
import ElectionCandidatePhoto from '../components/ElectionCandidatePhoto';
import ElectionHeader from '../components/ElectionHeader';
import { ElectionResult, ELECTION_STATES } from '../lib/elections';
import { ElectionMapSnapshot, ElectionMapArea, ExteriorPlace, fetchElectionMap, fetchElectionMunicipalities, fetchElectionResults, fetchExteriorPlaces, pingElectionPresence } from '../services/electionService';

const number = new Intl.NumberFormat('pt-BR');
const percent = new Intl.NumberFormat('pt-BR', { maximumFractionDigits: 1 });
const precisePercent = new Intl.NumberFormat('pt-BR', { maximumFractionDigits: 2 });
const OFFICES = [{ code: 1, name: 'Presidente' }, { code: 3, name: 'Governadores' }, { code: 5, name: 'Senado' }, { code: 6, name: 'Deputados' }];
// UFs em que o TSE confirmou disputa para governador no 2º turno de 2026.
const GOVERNOR_RUNOFF_UFS = ['AC', 'AM', 'DF', 'ES', 'RN', 'TO'] as const;
const CONFIRMED_RUNOFF_FINALISTS: Record<string, ElectionResult['candidates']> = {
  'BR:1': [
    { id: 'flavio-bolsonaro', number: '22', name: 'Flávio Bolsonaro', party: 'PL', photoUrl: '', votes: 0, percentage: 0, status: '2º turno', voteDestination: '', elected: false },
    { id: 'lula', number: '13', name: 'Lula', party: 'PT', photoUrl: '', votes: 0, percentage: 0, status: '2º turno', voteDestination: '', elected: false },
  ],
};
const REGIONS = [
  { name: 'Norte', codes: ['AC', 'AP', 'AM', 'PA', 'RO', 'RR', 'TO'] },
  { name: 'Nordeste', codes: ['AL', 'BA', 'CE', 'MA', 'PB', 'PE', 'PI', 'RN', 'SE'] },
  { name: 'Centro-Oeste', codes: ['DF', 'GO', 'MT', 'MS'] },
  { name: 'Sudeste', codes: ['ES', 'MG', 'RJ', 'SP'] },
  { name: 'Sul', codes: ['PR', 'RS', 'SC'] },
];
const COLORS = ['#5278f5', '#f0444d', '#27b69b', '#e8b34d'];

function countryFlag(code: string) {
  const normalized = code.toUpperCase();
  if (!/^[A-Z]{2}$/.test(normalized)) return '🌐';
  return String.fromCodePoint(...[...normalized].map(letter => 127397 + letter.charCodeAt(0)));
}

function StateMark({ code }: { code: string }) {
  return <span aria-label={`Bandeira de ${code}`} title={`Bandeira de ${code}`} className="inline-flex aspect-[10/7] w-10 shrink-0 overflow-hidden rounded-md border border-white/20 bg-[#242422] shadow"><BrazilianStateFlag uf={code} locale="pt-BR" width={40} height={28} className="block h-full w-full" /></span>;
}

function GovernorRunoffStatesPanel({ selectedUF, onSelect }: { selectedUF: string; onSelect: (uf: string) => void }) {
  const states = GOVERNOR_RUNOFF_UFS.map(code => ELECTION_STATES.find(([stateCode]) => stateCode === code)).filter((state): state is (typeof ELECTION_STATES)[number] => Boolean(state));
  return <section className="rounded-xl border border-white/10 bg-[#171715]/90 p-3 shadow-xl backdrop-blur-xl">
    <div className="mb-2 flex items-center justify-between gap-2"><h2 className="text-sm font-semibold text-white">Governador · 2º turno</h2><span className="text-[11px] text-[#aaa9a3]">{states.length} estados</span></div>
    <p className="mb-3 text-xs text-[#aaa9a3]">A disputa para governador acontece nestas UFs. Selecione uma para ver o mapa e a apuração.</p>
    <div className="grid grid-cols-1 gap-1.5 sm:grid-cols-2 lg:grid-cols-1">
      {states.map(([code, name]) => <button key={code} type="button" aria-pressed={selectedUF === code} onClick={() => onSelect(code)} className={`flex min-w-0 items-center gap-2 rounded-lg border px-2 py-2 text-left text-xs font-semibold transition ${selectedUF === code ? 'border-[#b696ff]/60 bg-[#342a46] text-white' : 'border-white/10 bg-black/15 text-[#d1d0ca] hover:border-white/25 hover:bg-white/5'}`}><StateMark code={code} /><span className="min-w-0 flex-1 whitespace-normal">{name}</span></button>)}
    </div>
    <div className="mt-3 flex items-center gap-2 border-t border-white/[.07] pt-3">
      <StateMark code="RJ" />
      <div className="min-w-0 flex-1"><p className="text-xs font-semibold text-white">Rio de Janeiro · eleito no 1º turno</p><p className="text-[10px] text-[#aaa9a3]">Douglas Ruas · 50,88% após retotalização</p></div>
      <a href="https://www.tre-rj.jus.br/comunicacao/noticias/2026/Outubro/retotalizacao-de-votos-aponta-douglas-ruas-como-vencedor-no-primeiro-turno-para-o-governo-do-rj" target="_blank" rel="noreferrer" aria-label="Ver confirmação do TRE-RJ" className="shrink-0 text-[10px] font-semibold text-[#c5afff] hover:text-white">TRE-RJ ↗</a>
    </div>
  </section>;
}

function LocalAreaPanel({ stateName, uf, municipalityName, towns, data }: { stateName: string; uf: string; municipalityName?: string; towns: number; data?: ElectionResult }) {
  const title = municipalityName || stateName;
  const candidates = data?.candidates?.slice(0, 5) || [];
  const hasResults = candidates.length > 0;
  return <section className="rounded-2xl border border-white/10 bg-[#171715]/95 p-3.5 shadow-xl backdrop-blur-xl" aria-live="polite">
    <div className="flex items-center gap-2.5">{uf !== 'BR' && <StateMark code={uf} />}<div className="min-w-0"><h2 className="truncate text-sm font-semibold text-white">{title}</h2><p className="text-[10px] text-[#aaa9a3]">{municipalityName ? 'Apuração municipal · dados oficiais do TSE' : hasResults ? 'Apuração estadual · dados oficiais do TSE' : `${number.format(towns)} municípios no mapa`}</p></div></div>
    {municipalityName || hasResults ? <div className="mt-3 border-t border-white/10 pt-2.5">
      <div className="mb-2 flex items-center justify-between text-[10px] text-[#aaa9a3]"><span>{municipalityName ? 'Votos por candidato' : 'Resultado estadual por candidato'}</span><span>{data ? `${percent.format(data.percentageCounted)}% apurado` : 'Atualizando'}</span></div>
      {candidates.length ? <div className="space-y-2">{candidates.map((candidate, index) => <div key={candidate.id || candidate.number} className="flex items-center gap-2"><ElectionCandidatePhoto candidate={candidate} className="h-8 w-8" /><div className="min-w-0 flex-1"><p className="truncate text-[11px] font-semibold text-white">{candidate.name}</p><p className="text-[10px] text-[#aaa9a3]">{candidate.party || `Candidato ${candidate.number}`}</p></div><div className="shrink-0 text-right"><p className="text-[11px] font-semibold tabular-nums text-white">{number.format(candidate.votes)} votos</p><p className="text-[10px] tabular-nums" style={{ color: COLORS[index % COLORS.length] }}>{percent.format(candidate.percentage)}%</p></div></div>)}</div> : <p className="text-xs leading-relaxed text-[#bcbab4]">{data?.message || 'Aguardando os votos oficiais deste município.'}</p>}
      {data && <p className="mt-2 border-t border-white/[.07] pt-2 text-[10px] text-[#aaa9a3]">{number.format(data.sectionsCounted)} de {number.format(data.sectionsTotal)} seções totalizadas</p>}
    </div> : <p className="mt-2 text-xs leading-relaxed text-[#bcbab4]">Selecione um município no mapa para ver a apuração local.</p>}
  </section>;
}

function MapDetailsPanel({ snapshot }: { snapshot?: ElectionMapSnapshot }) {
  if (!snapshot?.areas.length) return null;
  const candidates = useMemo(() => {
    const unique = new Map<string, ElectionMapArea['candidates'][number]>();
    snapshot?.areas.forEach(area => area.candidates.forEach(candidate => unique.set(candidate.id || candidate.number, candidate)));
    return [...unique.values()].slice(0, 4);
  }, [snapshot]);
  const coverage = snapshot?.total ? Math.round(snapshot.completed / snapshot.total * 100) : 0;
  return <section className="rounded-2xl border border-white/10 bg-[#171715] p-3.5" aria-live="polite">
    <h2 className="text-sm font-semibold text-white">Legenda e cobertura</h2>
    <p className="mt-1 text-[11px] text-[#aaa9a3]">{snapshot?.state === 'loading' ? `${number.format(snapshot.completed)} de ${number.format(snapshot.total)} áreas consultadas` : snapshot?.state === 'ready' ? `${number.format(snapshot.completed)} áreas consultadas` : 'Aguardando arquivos oficiais do TSE'}</p>
    {snapshot?.total ? <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-white/10"><div className="h-full rounded-full bg-[#a581ff] transition-[width]" style={{ width: `${coverage}%` }} /></div> : null}
    <div className="mt-3 space-y-2">{candidates.length ? candidates.map((candidate, index) => <div key={candidate.id || candidate.number} className="flex items-center gap-2 text-xs text-[#deddd7]"><span className="h-3 w-3 shrink-0 rounded-sm" style={{ background: COLORS[index % COLORS.length] }} /><span className="min-w-0 truncate">{candidate.name}</span></div>) : <p className="text-xs leading-relaxed text-[#aaa9a3]">A legenda aparece quando houver dados oficiais.</p>}</div>
    <p className="mt-3 border-t border-white/10 pt-2 text-[11px] leading-relaxed text-[#aaa9a3]">Áreas sem resultado recebido permanecem em cinza.</p>
  </section>;
}

function MobileCandidatePreview({ data, municipalityName }: { data?: ElectionResult; municipalityName?: string }) {
  if (!municipalityName) return null;
  return <section className="mb-3 rounded-xl border border-white/10 bg-[#171715] p-3 sm:hidden" aria-label={`Candidatos em ${municipalityName}`}>
    <div className="mb-2 flex items-center justify-between gap-2"><h2 className="text-sm font-semibold text-white">Candidatos · {municipalityName}</h2><span className="text-[10px] text-[#aaa9a3]">Apuração oficial</span></div>
    {data?.candidates.length ? <div className="flex gap-3 overflow-x-auto pb-1">{data.candidates.slice(0, 5).map(candidate => <div key={candidate.id || candidate.number} className="flex w-[92px] shrink-0 flex-col items-center text-center"><ElectionCandidatePhoto candidate={candidate} className="h-12 w-12" /><span className="mt-1.5 w-full truncate text-[11px] font-semibold text-white">{candidate.name}</span><span className="text-[11px] font-medium text-[#c6afff]">{percent.format(candidate.percentage)}%</span><span className="w-full truncate text-[10px] text-[#aaa9a3]">{number.format(candidate.votes)} votos</span></div>)}</div> : <p role="status" className="text-xs text-[#aaa9a3]">Carregando candidatos e fotos do município…</p>}
  </section>;
}

type ElectionHistoryPoint = { completion: number; candidates: { id: string; name: string; percentage: number }[] };

function ElectionHistoryPanel({ points, title }: { points: ElectionHistoryPoint[]; title: string }) {
  const latest = points.at(-1)?.candidates || [];
  const leaders = latest.slice().sort((a, b) => b.percentage - a.percentage).slice(0, 2);
  const palette = ['#f0444d', '#5278f5'];
  const seenValues = points.flatMap(point => point.candidates.filter(item => leaders.some(leader => leader.id === item.id)).map(item => item.percentage));
  const minValue = seenValues.length ? Math.max(0, Math.floor((Math.min(...seenValues) - 2) / 2) * 2) : 0;
  const maxValue = seenValues.length ? Math.min(100, Math.ceil((Math.max(...seenValues) + 2) / 2) * 2) : 100;
  const x = (completion: number) => 34 + Math.max(0, Math.min(100, completion)) * 2.72;
  const y = (value: number) => 145 - ((value - minValue) / Math.max(1, maxValue - minValue)) * 118;
  return <section className="rounded-2xl border border-white/10 bg-[#171715]/95 p-3.5 shadow-xl backdrop-blur-xl" aria-label={`Ao longo da apuração · ${title}`}>
    <div className="mb-2 flex flex-wrap items-center justify-between gap-2"><h2 className="text-sm font-semibold text-white">Ao longo da apuração</h2><div className="flex min-w-0 gap-3">{leaders.map((candidate, index) => <span key={candidate.id} className="inline-flex max-w-32 items-center gap-1.5 truncate text-[10px] text-[#c9c7c0]"><span className="h-1.5 w-3 shrink-0 rounded-full" style={{ background: palette[index] }} />{candidate.name}</span>)}</div></div>
    {points.length ? <><svg viewBox="0 0 320 170" role="img" aria-label={`Gráfico da evolução dos candidatos na apuração de ${title}`} className="h-40 w-full overflow-visible">
      {[0, 1, 2, 3, 4].map(index => { const value = maxValue - (maxValue - minValue) * index / 4; const yy = y(value); return <g key={index}><line x1="34" y1={yy} x2="306" y2={yy} stroke="#ffffff12" strokeWidth="1" /><text x="28" y={yy + 3} textAnchor="end" fill="#aaa9a3" fontSize="8">{precisePercent.format(value)}%</text></g>; })}
      {[0, 50, 100].map(value => <g key={value}><line x1={x(value)} y1="25" x2={x(value)} y2="145" stroke="#ffffff08" strokeWidth="1" /><text x={x(value)} y="160" textAnchor={value === 0 ? 'start' : value === 100 ? 'end' : 'middle'} fill="#aaa9a3" fontSize="8">{value}%</text></g>)}
      {leaders.map((candidate, index) => {
        const series = points.flatMap(point => { const item = point.candidates.find(row => row.id === candidate.id); return item ? [{ x: x(point.completion), y: y(item.percentage) }] : []; });
        return <g key={candidate.id}><path d={series.map((point, pointIndex) => `${pointIndex ? 'L' : 'M'}${point.x} ${point.y}`).join(' ')} fill="none" stroke={palette[index]} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />{series.length > 0 && <circle cx={series.at(-1)!.x} cy={series.at(-1)!.y} r="3" fill={palette[index]} />}</g>;
      })}
    </svg><div className="flex justify-between text-[9px] text-[#999891]"><span>0% das seções</span><span>Seções totalizadas</span><span>100%</span></div></> : <div className="flex h-36 items-center justify-center px-3 text-center text-xs text-[#aaa9a3]">A curva começa após a divulgação do primeiro resultado oficial.</div>}
  </section>;
}

function ElectionStartingPanel({ candidates, officeName, scope, round, unavailable }: { candidates: ElectionResult['candidates']; officeName: string; scope: string; round: number; unavailable: boolean }) {
  const target = round === 1 ? new Date('2026-10-04T17:00:00-03:00').getTime() : new Date('2026-10-25T17:00:00-03:00').getTime();
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => { const timer = window.setInterval(() => setNow(Date.now()), 30_000); return () => window.clearInterval(timer); }, []);
  const remaining = Math.max(0, Math.floor((target - now) / 1000));
  const days = Math.floor(remaining / 86400);
  const hours = Math.floor((remaining % 86400) / 3600);
  const minutes = Math.floor((remaining % 3600) / 60);
  const visible = candidates.slice(0, 12);
  const dateText = round === 1 ? '4 de outubro' : '25 de outubro';
  const dateShort = round === 1 ? '04 OUT' : '25 OUT';
  return <section className="rounded-2xl border border-white/10 bg-[#171715]/95 p-3.5 shadow-xl backdrop-blur-xl" aria-live="polite">
    <p className="text-[10px] font-semibold text-[#aaa9a3]">{officeName} · {scope}</p>
    {remaining > 0 ? <div className="mt-2 flex items-center gap-3 rounded-lg border border-white/[.07] bg-black/15 px-3 py-2"><span className="rounded-md bg-white/10 px-2 py-1 text-[10px] font-bold tracking-wide text-[#e5e3dc]">{dateShort}</span><div><h2 className="font-serif text-lg leading-tight text-white">2º turno em {days ? `${days} ${days === 1 ? 'dia' : 'dias'}` : `${hours}h ${minutes}min`}</h2><p className="mt-0.5 text-[10px] text-[#aaa9a3]">Apuração prevista após as 17h, horário de Brasília.</p></div></div> : <><h2 className="mt-2 font-serif text-[19px] leading-tight text-white">{round === 1 ? '1º turno realizado' : 'Dia do 2º turno'}</h2><p className="mt-1 text-xs leading-relaxed text-[#aaa9a3]">{unavailable ? 'Aguardando a publicação dos dados oficiais do TSE.' : round === 1 ? `Votação realizada em ${dateText}.` : `Votação em ${dateText}. A apuração começa após o fechamento das urnas.`}</p></>}
    {!!visible.length && <p className="mb-2 mt-3 border-t border-white/[.07] pt-2 text-[10px] font-semibold text-[#aaa9a3]">{round === 2 ? 'Candidatos confirmados para o 2º turno' : 'Candidaturas'}</p>}
    <div className={`grid gap-x-2 gap-y-3 ${visible.length <= 2 ? 'max-w-[220px] grid-cols-2' : 'grid-cols-4'}`}>{visible.map(candidate => <div key={candidate.id || candidate.number} className="min-w-0 text-center"><ElectionCandidatePhoto candidate={candidate} className="mx-auto h-10 w-10 sm:h-12 sm:w-12" /><p className="mt-1 truncate text-[9px] font-semibold text-white sm:text-[10px]">{candidate.name}</p><p className="truncate text-[9px] font-medium text-[#b6a0f2]">{candidate.party} {candidate.number}</p></div>)}</div>
    {!visible.length && <p role="status" className="mt-3 rounded-lg border border-white/[.07] bg-black/10 p-3 text-xs leading-relaxed text-[#aaa9a3]">Aguardando a lista oficial de candidaturas do TSE.</p>}
    {!!visible.length && candidates.length > visible.length && <p className="mt-2 text-right text-[10px] text-[#aaa9a3]">{number.format(candidates.length)} candidaturas · mostrando as 12 primeiras</p>}
    {unavailable && <p className="mt-2 border-t border-white/[.07] pt-2 text-[10px] text-amber-100/80">Não foi possível atualizar a conexão com o TSE.</p>}
  </section>;
}

function aggregateStateResults(snapshot?: ElectionMapSnapshot): ElectionResult | undefined {
  const areas = (snapshot?.areas || []).filter(area => area.available && area.candidates.length);
  if (!areas.length) return undefined;
  const candidateRows = new Map<string, { candidate: ElectionMapArea['candidates'][number]; votes: number }>();
  for (const area of areas) for (const candidate of area.candidates) {
    const key = candidate.id || candidate.number;
    const current = candidateRows.get(key);
    candidateRows.set(key, { candidate: current?.candidate || candidate, votes: (current?.votes || 0) + candidate.votes });
  }
  const totalCandidateVotes = [...candidateRows.values()].reduce((sum, row) => sum + row.votes, 0);
  const sectionsTotal = areas.reduce((sum, area) => sum + area.sectionsTotal, 0);
  const sectionsCounted = areas.reduce((sum, area) => sum + area.sectionsCounted, 0);
  const finished = areas.every(area => area.state === 'finished');
  const stale = areas.some(area => area.stale);
  const candidates = [...candidateRows.values()].map(({ candidate, votes }) => ({
    ...candidate, votes, percentage: totalCandidateVotes ? votes / totalCandidateVotes * 100 : 0,
  })).sort((a, b) => b.votes - a.votes);
  return {
    state: finished ? 'finished' : 'live', message: '', uf: 'BR', office: snapshot?.office || 1, round: snapshot?.round || 1,
    municipality: '', source: 'TSE', sourceUrl: 'https://resultados.tse.jus.br/oficial/app/index.html',
    updatedAt: snapshot?.updatedAt, fetchedAt: snapshot?.updatedAt, stale, finished,
    sectionsTotal, sectionsCounted, percentageCounted: sectionsTotal ? sectionsCounted / sectionsTotal * 100 : 0,
    validVotes: areas.reduce((sum, area) => sum + area.validVotes, 0),
    blankVotes: areas.reduce((sum, area) => sum + area.blankVotes, 0),
    nullVotes: areas.reduce((sum, area) => sum + area.nullVotes, 0), candidates,
  };
}

function RegionPanel({ snapshot, title, mode }: { snapshot?: ElectionMapSnapshot; title: string; mode: 'leaders' | 'coverage' }) {
  const regions = useMemo(() => {
    const candidatePalette = [...new Map((snapshot?.areas || []).flatMap(area => area.candidates).map(candidate => [candidate.id || candidate.number, candidate])).values()];
    return REGIONS.map(region => {
      const areas = (snapshot?.areas || []).filter(area => region.codes.includes(area.uf) && area.available);
      const votes = new Map<string, { candidate: ElectionMapArea['candidates'][number]; votes: number }>();
      for (const area of areas) for (const candidate of area.candidates) {
        const key = candidate.id || `${candidate.number}-${candidate.name}`;
        const current = votes.get(key);
        votes.set(key, { candidate, votes: (current?.votes || 0) + candidate.votes });
      }
      const ranked = [...votes.values()].sort((a, b) => b.votes - a.votes);
      const total = ranked.reduce((sum, row) => sum + row.votes, 0);
      const leader = ranked[0];
      const paletteIndex = leader ? Math.max(0, candidatePalette.findIndex(candidate => candidate.id === leader.candidate.id || candidate.number === leader.candidate.number)) : 0;
      const counted = areas.reduce((sum, area) => sum + area.sectionsCounted, 0);
      const sections = areas.reduce((sum, area) => sum + area.sectionsTotal, 0);
      return { ...region, areas, leader, share: total ? (leader?.votes || 0) / total * 100 : 0, leaderColor: COLORS[paletteIndex % COLORS.length], coverage: sections ? counted / sections * 100 : 0 };
    });
  }, [snapshot]);
  return <section className="rounded-2xl border border-white/10 bg-[#171715] p-3.5">
    <div className="mb-3 flex items-baseline justify-between gap-2"><h2 className="text-sm font-semibold text-white">Por região</h2><span className="text-[10px] text-[#aaa9a3]">{mode === 'leaders' ? `Liderança · ${title}` : 'Cobertura da apuração'}</span></div>
    <div className="space-y-2">{regions.map(region => <div key={region.name} className="border-b border-white/[.07] pb-2 last:border-0 last:pb-0">
      <div className="flex items-center justify-between gap-2"><span className="text-[12px] font-medium text-[#e0dfd9]">{region.name}</span>{mode === 'leaders' ? region.leader ? <span className="max-w-[145px] truncate text-[11px] font-semibold" style={{ color: region.leaderColor }}>{region.leader.candidate.name}</span> : <span className="text-[10px] text-[#999891]">Aguardando</span> : <span className="text-[11px] font-semibold tabular-nums text-white">{percent.format(region.coverage)}%</span>}</div>
      {mode === 'leaders' ? region.leader && <><div className="mt-1 flex items-center justify-between gap-2"><span className="text-[10px] text-[#aaa9a3]">{region.areas.length} UFs com dados</span><span className="text-[11px] font-semibold tabular-nums text-white">{percent.format(region.share)}%</span></div><div className="mt-1 h-1 overflow-hidden rounded-full bg-white/10"><div className="h-full rounded-full" style={{ width: `${Math.min(100, region.share)}%`, background: region.leaderColor }} /></div></> : <><div className="mt-1 text-[10px] text-[#aaa9a3]">{region.areas.length} de {region.codes.length} UFs com dados</div><div className="mt-1 h-1 overflow-hidden rounded-full bg-white/10"><div className="h-full rounded-full bg-[#a581ff]" style={{ width: `${Math.min(100, region.coverage)}%` }} /></div></>}
    </div>)}</div>
    {!regions.some(region => region.areas.length) && <p className="mt-3 text-[10px] leading-relaxed text-[#aaa9a3]">O painel aparece quando os arquivos por estado chegarem do TSE.</p>}
  </section>;
}

function LatestUpdatesPanel({ snapshot, uf }: { snapshot?: ElectionMapSnapshot; uf: string }) {
  const stateName = (code: string) => ELECTION_STATES.find(([ufCode]) => ufCode === code)?.[1] || code;
  const latest = [...(snapshot?.areas || [])].filter(area => area.updatedAt).sort((a, b) => (b.updatedAt || '').localeCompare(a.updatedAt || '')).slice(0, 6);
  return <section className="rounded-2xl border border-white/10 bg-[#171715] p-3.5">
    <div className="mb-1 flex items-center justify-between gap-2"><h2 className="text-sm font-semibold text-white">Últimas atualizações</h2><span className="flex items-center gap-1.5 text-[10px] text-emerald-300"><Radio className="h-3 w-3" />TSE</span></div>
    <p className="mb-1 text-[10px] text-[#999891]">Áreas com arquivo oficial mais recente</p>
    {latest.length ? <ul className="divide-y divide-white/[.07]">{latest.map((area, index) => {
      const leader = area.candidates[0];
      const time = area.updatedAt ? new Date(area.updatedAt).toLocaleTimeString('pt-BR', { timeZone: 'America/Cuiaba', hour: '2-digit', minute: '2-digit' }) : '—';
      return <li key={`${area.uf}-${area.code}`} className="flex items-start gap-2.5 py-2.5"><span className="mt-0.5 w-10 shrink-0 text-[10px] tabular-nums text-[#aaa9a3]">{time}</span><span className={`mt-1 h-2.5 w-2.5 shrink-0 rounded-full ${leader ? '' : 'border border-white/30'}`} style={{ background: leader ? COLORS[index % COLORS.length] : undefined }} /><div className="min-w-0 flex-1"><p className="text-[11px] font-medium leading-snug text-[#e1e0da]">{uf === 'BR' ? stateName(area.uf) : area.name}: {leader ? <><strong>{leader.name}</strong> lidera com {percent.format(leader.percentage)}%</> : area.state === 'pending' ? 'aguardando divulgação do resultado' : 'sem arquivo de resultado disponível'}</p><p className="mt-0.5 text-[10px] text-[#999891]">{number.format(area.sectionsCounted)} de {number.format(area.sectionsTotal)} seções · {percent.format(area.percentageCounted)}% totalizadas</p></div></li>;
    })}</ul> : <div className="rounded-lg border border-white/[.07] bg-black/10 p-3 text-xs leading-relaxed text-[#aaa9a3]">{snapshot?.state === 'loading' ? 'Recebendo os arquivos oficiais do TSE…' : 'Aguardando a primeira atualização oficial do TSE.'}</div>}
    {snapshot?.state === 'loading' && <div className="mt-1.5 flex items-center justify-between text-[10px] text-[#aaa9a3]"><span>Áreas consultadas</span><span className="tabular-nums">{number.format(snapshot.completed)} / {number.format(snapshot.total || 0)}</span></div>}
  </section>;
}

function ExteriorSummaryPanel({ snapshot }: { snapshot?: ElectionMapSnapshot }) {
  const [showAll, setShowAll] = useState(false);
  const places = useQuery({ queryKey: ['election-exterior-places'], queryFn: ({ signal }) => fetchExteriorPlaces(signal), staleTime: Infinity, retry: 1 });
  const candidateOrder = useMemo(() => {
    const totals = new Map<string, number>();
    for (const area of snapshot?.areas || []) for (const candidate of area.candidates) {
      const key = candidate.id || candidate.number;
      totals.set(key, (totals.get(key) || 0) + candidate.votes);
    }
    return [...totals.entries()].sort((a, b) => b[1] - a[1]).map(([key]) => key);
  }, [snapshot?.areas]);
  const countries = useMemo(() => {
    const groups = new Map<string, { places: number; votes: Map<string, { candidate: ElectionMapArea['candidates'][number]; votes: number }> }>();
    for (const place of Object.values(places.data || {}) as ExteriorPlace[]) {
      if (!groups.has(place.countryCode)) groups.set(place.countryCode, { places: 0, votes: new Map() });
    }
    for (const area of snapshot?.areas || []) {
      const place = places.data?.[area.code];
      if (!place) continue;
      const group = groups.get(place.countryCode) || { places: 0, votes: new Map() };
      group.places++;
      for (const candidate of area.candidates) {
        const key = candidate.id || candidate.number;
        const previous = group.votes.get(key);
        group.votes.set(key, { candidate, votes: (previous?.votes || 0) + candidate.votes });
      }
      groups.set(place.countryCode, group);
    }
    return [...groups.entries()].map(([code, group]) => {
      const candidates = [...group.votes.values()].sort((a, b) => b.votes - a.votes);
      const totalVotes = candidates.reduce((sum, candidate) => sum + candidate.votes, 0);
      return { code, name: new Intl.DisplayNames(['pt-BR'], { type: 'region' }).of(code) || code, places: group.places, candidates, totalVotes };
    }).sort((a, b) => b.totalVotes - a.totalVotes || a.name.localeCompare(b.name, 'pt-BR'));
  }, [candidateOrder, places.data, snapshot?.areas]);
  const countryCount = places.data ? new Set(Object.values(places.data).map(place => place.countryCode)).size : 0;
  const visible = showAll ? countries : countries.slice(0, 8);
  return <section className="rounded-2xl border border-white/10 bg-[#171715]/95 p-3.5" aria-live="polite">
    <div className="mb-1 flex items-baseline justify-between gap-2"><h2 className="text-sm font-semibold text-white">Resumo por país</h2><span className="text-[10px] text-[#aaa9a3]">{countryCount || '—'} países</span></div>
    <p className="mb-2 text-[10px] text-[#999891]">Resultados oficiais somados por localidade de votação.</p>
    {snapshot?.state === 'loading' && <p className="mb-2 text-[10px] text-[#b8b6af]">Atualizando localidades · {number.format(snapshot.completed)} de {number.format(snapshot.total)}</p>}
    {visible.length ? <div className="max-h-[48dvh] space-y-1 overflow-y-auto pr-1 [scrollbar-width:thin]">{visible.map(country => {
      const leader = country.candidates[0];
      const share = country.totalVotes && leader ? leader.votes / country.totalVotes * 100 : 0;
      const paletteIndex = leader ? Math.max(0, candidateOrder.indexOf(leader.candidate.id || leader.candidate.number)) : 0;
      const color = COLORS[paletteIndex % COLORS.length];
      return <div key={country.code} className="border-b border-white/[.07] py-2 last:border-0">
        <div className="flex items-center justify-between gap-2"><span className="flex min-w-0 items-center gap-1.5 truncate text-[12px] font-medium text-[#e0dfd9]"><span className="text-base leading-none" aria-hidden="true">{countryFlag(country.code)}</span><span className="truncate">{country.name}</span></span>{leader ? <span className="shrink-0 text-[11px] font-semibold tabular-nums" style={{ color }}>{percent.format(share)}%</span> : <span className="shrink-0 text-[10px] text-[#999891]">Aguardando</span>}</div>
        {leader ? <><div className="mt-1 flex items-center gap-2"><ElectionCandidatePhoto candidate={leader.candidate} className="h-6 w-6" /><span className="min-w-0 flex-1 truncate text-[10px] text-[#c8c6c0]">{leader.candidate.name} · {number.format(leader.votes)} votos</span><span className="text-[9px] text-[#999891]">{country.places} locais</span></div><div className="mt-1.5 h-1 overflow-hidden rounded-full bg-white/10"><div className="h-full rounded-full" style={{ width: `${share}%`, background: color }} /></div></> : <p className="mt-1 text-[10px] text-[#999891]">{country.places ? `${country.places} localidades, sem resultado recebido` : 'Sem localidades totalizadas'}</p>}
      </div>;
    })}</div> : <div className="rounded-lg border border-white/[.07] bg-black/10 p-3 text-xs leading-relaxed text-[#aaa9a3]">{snapshot?.state === 'loading' ? 'Recebendo os resultados do Exterior pelo TSE…' : 'Aguardando a primeira atualização oficial do TSE.'}</div>}
    {countries.length > 8 && <button type="button" onClick={() => setShowAll(value => !value)} className="mt-2 rounded-md px-2 py-1 text-[11px] font-semibold text-[#c5afff] hover:bg-white/5">{showAll ? 'Mostrar menos' : `Ver todos os ${countries.length} países`}</button>}
    <p className="mt-2 border-t border-white/10 pt-2 text-[10px] leading-relaxed text-[#999891]">A apuração do Exterior é exclusiva para Presidente.</p>
  </section>;
}

export default function SecondRoundPage() {
  const [params, setParams] = useSearchParams();
  const [fullscreen, setFullscreen] = useState(false);
  const [viewerCount, setViewerCount] = useState<number | null>(null);
  const [historyPoints, setHistoryPoints] = useState<ElectionHistoryPoint[]>([]);
  const historyScope = useRef('');
  const pageRef = useRef<HTMLDivElement>(null);
  const requestedUF = params.get('uf') || 'BR';
  const uf = requestedUF === 'EX' || ELECTION_STATES.some(([code]) => code === requestedUF) ? requestedUF : 'BR';
  const requestedOffice = Number(params.get('office'));
  const requestedRound = Number(params.get('round'));
  const round = requestedRound === 1 || (requestedRound === 2 && requestedOffice === 3 && requestedUF === 'RJ') ? 1 : 2;
  const office = (round === 1 ? [1, 3, 5, 6] : [1, 3]).includes(requestedOffice) ? requestedOffice : 1;
  const municipality = uf !== 'BR' && /^\d{5}$/.test(params.get('municipality') || '') ? params.get('municipality')! : '';
  const municipalityId = uf !== 'BR' && /^\d{7}$/.test(params.get('municipalityId') || '') ? params.get('municipalityId')! : '';
  const requestedMunicipalityName = params.get('municipalityName') || '';
  const municipalityNameFromURL = municipalityId && requestedMunicipalityName.length <= 80 ? requestedMunicipalityName : '';
  const selection = { uf, office, round, municipality };
  const towns = useQuery({
    queryKey: ['election-municipalities', uf, office, round],
    queryFn: ({ signal }) => fetchElectionMunicipalities(selection, signal),
    enabled: uf !== 'BR' && uf !== 'EX', staleTime: 10 * 60_000, retry: 1, refetchOnWindowFocus: false,
  });
  const results = useQuery({
    queryKey: ['election-results', uf, office, round, municipality, municipalityId],
    queryFn: ({ signal }) => fetchElectionResults(selection, signal),
    enabled: uf !== 'EX' && (uf !== 'BR' || office === 1) && !(municipalityId && !municipality), staleTime: 0, refetchInterval: 30_000,
    refetchIntervalInBackground: false, refetchOnWindowFocus: true, refetchOnReconnect: true, retry: 1,
  });
  const firstRoundFinalistsQuery = useQuery({
    queryKey: ['election-runoff-finalists', uf, office],
    queryFn: ({ signal }) => fetchElectionResults({ uf, office, round: 1, municipality: '' }, signal),
    enabled: round === 2 && ((office === 1 && uf === 'BR') || (office === 3 && uf !== 'BR' && uf !== 'EX')),
    staleTime: 5 * 60_000, refetchOnWindowFocus: false, retry: 1,
  });
  const map = useQuery({
    queryKey: ['election-map', uf, office, round],
    queryFn: ({ signal }) => fetchElectionMap({ uf, office, round }, signal),
    refetchInterval: query => query.state.data?.state === 'loading' ? 2_500 : 60_000,
    enabled: uf !== 'EX' || office === 1, refetchIntervalInBackground: false, refetchOnWindowFocus: true, refetchOnReconnect: true, retry: 1,
  });
  const stateName = uf === 'EX' ? 'Exterior' : ELECTION_STATES.find(([code]) => code === uf)?.[1] || 'Brasil';
  const availableStates = round === 2 && office === 3
    ? ELECTION_STATES.filter(([code]) => code === 'BR' || GOVERNOR_RUNOFF_UFS.includes(code as typeof GOVERNOR_RUNOFF_UFS[number]))
    : ELECTION_STATES;
  const municipalityName = useMemo(() => towns.data?.data.find(town => town.code === municipality)?.name || municipalityNameFromURL, [towns.data, municipality, municipalityNameFromURL]);
  const officeName = OFFICES.find(item => item.code === office)?.name || 'Presidente';
  const officeSingular = office === 3 ? 'Governador' : office === 5 ? 'Senador' : office === 6 ? 'Deputado' : 'Presidente';
  const title = `${officeSingular} · ${municipalityName || stateName}`;
  const aggregateResults = useMemo(() => uf === 'BR' && office !== 1 ? aggregateStateResults(map.data) : undefined, [uf, office, map.data]);
  const dashboardData = uf === 'BR' && office !== 1 && office !== 3 ? aggregateResults : results.data;
  const dashboardLoading = uf === 'BR' && office !== 1 && office !== 3 ? map.isLoading || (map.data?.state === 'loading' && !aggregateResults) : results.isLoading;
  const dashboardUnavailable = uf === 'BR' && office !== 1 && office !== 3 ? map.isError || map.data?.state === 'unavailable' : results.isError;
  const firstRoundFinalists = useMemo(() => {
    const firstRound = firstRoundFinalistsQuery.data;
    if (!firstRound?.candidates.length) return [];
    const marked = firstRound.candidates.filter(candidate => /2\s*[ºo°]?\s*turno|segundo turno/i.test(`${candidate.status} ${candidate.voteDestination}`));
    if (marked.length >= 2) return marked.sort((a, b) => b.votes - a.votes).slice(0, 2);
    if (firstRound.finished || firstRound.percentageCounted >= 100) return [...firstRound.candidates].sort((a, b) => b.votes - a.votes).slice(0, 2);
    return [];
  }, [firstRoundFinalistsQuery.data]);
  const lineupCandidates = useMemo(() => {
    if (uf === 'BR' && office === 3) return [];
    if (round === 2 && firstRoundFinalists.length >= 2) return firstRoundFinalists;
    const candidates = [
      ...(results.data?.candidates || []),
      ...(map.data?.areas || []).flatMap(area => area.candidates),
    ];
    const unique = new Map<string, ElectionResult['candidates'][number]>();
    for (const candidate of candidates) {
      const key = candidate.id || candidate.number;
      const previous = unique.get(key);
      unique.set(key, previous?.photoUrl ? previous : candidate);
    }
    const ranked = [...unique.values()].sort((a, b) => (b.votes || 0) - (a.votes || 0) || Number(a.number) - Number(b.number));
    return ranked.length ? ranked : round === 2 ? CONFIRMED_RUNOFF_FINALISTS[`${uf}:${office}`] || [] : [];
  }, [uf, office, round, firstRoundFinalists, results.data?.candidates, map.data?.areas]);
  const hasCountedVotes = Boolean(dashboardData?.percentageCounted || dashboardData?.candidates.some(candidate => candidate.votes > 0));
  const showStartingPanel = uf !== 'EX' && !(uf === 'BR' && office === 3) && !hasCountedVotes;
  const historyData = uf === 'EX' || (uf === 'BR' && office === 3) ? undefined : uf === 'BR' && office !== 1 ? aggregateResults : dashboardData;
  const historyTitle = `${officeSingular} · ${stateName}`;
  const historyKey = `${uf}:${office}:${round}`;
  const activeAreas = (map.data?.areas || []).filter(area => area.available).length;

  useEffect(() => {
    if (historyScope.current !== historyKey) {
      historyScope.current = historyKey;
      setHistoryPoints([]);
      return;
    }
    if (!historyData || historyData.percentageCounted <= 0 || !historyData.candidates.some(candidate => candidate.votes > 0)) return;
    const point: ElectionHistoryPoint = {
      completion: historyData.percentageCounted,
      candidates: historyData.candidates.map(candidate => ({ id: candidate.id || candidate.number, name: candidate.name, percentage: candidate.percentage })),
    };
    setHistoryPoints(previous => {
      const last = previous.at(-1);
      const unchanged = last && Math.abs(last.completion - point.completion) < 0.01 && point.candidates.every(candidate => Math.abs((last.candidates.find(old => old.id === candidate.id)?.percentage ?? -1) - candidate.percentage) < 0.01);
      if (unchanged) return previous;
      return [...previous, point].slice(-120);
    });
  }, [historyKey, historyData]);

  useEffect(() => {
    const updateFullscreen = () => setFullscreen(Boolean(document.fullscreenElement));
    document.addEventListener('fullscreenchange', updateFullscreen);
    return () => document.removeEventListener('fullscreenchange', updateFullscreen);
  }, []);

  useEffect(() => {
    let alive = true;
    let sessionId = '';
    try {
      sessionId = sessionStorage.getItem('election-presence-session') || '';
      if (!sessionId) {
        sessionId = crypto.randomUUID();
        sessionStorage.setItem('election-presence-session', sessionId);
      }
    } catch { sessionId = crypto.randomUUID(); }
    const ping = async () => {
      try { const count = await pingElectionPresence(sessionId); if (alive) setViewerCount(count); }
      catch { if (alive) setViewerCount(null); }
    };
    void ping();
    const interval = window.setInterval(ping, 25_000);
    return () => { alive = false; window.clearInterval(interval); };
  }, []);

  const changeSelection = (nextUF: string, nextRound = round, nextOffice = office, nextMunicipality = '', nextMunicipalityId = '', nextMunicipalityName = '') => {
    const validOffice = nextRound === 1 ? ([1, 3, 5, 6].includes(nextOffice) ? nextOffice : 1) : ([1, 3].includes(nextOffice) ? nextOffice : 1);
    setParams({ uf: nextUF, office: String(validOffice), round: String(nextRound), ...(nextMunicipality ? { municipality: nextMunicipality } : {}), ...(nextMunicipalityId ? { municipalityId: nextMunicipalityId } : {}), ...(nextMunicipalityName ? { municipalityName: nextMunicipalityName } : {}) }, { replace: true });
  };
  useEffect(() => {
    if (requestedUF === 'RJ' && requestedOffice === 3 && requestedRound === 2) {
      setParams({ uf: 'RJ', office: '3', round: '1' }, { replace: true });
    }
  }, [requestedUF, requestedOffice, requestedRound, setParams]);
  const toggleFullscreen = async () => {
    try {
      if (document.fullscreenElement) await document.exitFullscreen();
      else await pageRef.current?.requestFullscreen();
    } catch { toast.error('Não foi possível abrir em tela cheia neste navegador.'); }
  };
  const shareView = async () => {
    const url = window.location.href;
    try {
      const image = await createElectionMapShareImage();
      const text = `Acompanhe a apuração oficial: ${title}\n${url}`;
      if (image && navigator.canShare?.({ files: [image] })) await navigator.share({ title: 'Apuração 2026 · Boa Tarde MT', text, files: [image] });
      else if (navigator.share) await navigator.share({ title: 'Apuração 2026 · Boa Tarde MT', text, url });
      else { await navigator.clipboard.writeText(url); toast.success('Link da apuração copiado.'); }
    } catch (error) { if (error instanceof Error && error.name !== 'AbortError') toast.error('Não foi possível compartilhar este link.'); }
  };

  return <div ref={pageRef} className="relative min-h-[100dvh] overflow-x-hidden bg-[#10100f] font-sans text-white lg:h-[100dvh] lg:min-h-0 lg:overflow-hidden">
    <SEO title={`Apuração ${round}º turno 2026 · ${officeName}`} description="Acompanhe a apuração oficial das Eleições 2026, com mapa interativo, filtros por turno, cargo e estado." url="/eleicoes-2026/segundo-turno" />
    <ElectionHeader uf={uf} office={office} round={round} states={availableStates} viewerCount={viewerCount} fullscreen={fullscreen} onOffice={nextOffice => changeSelection(uf === 'EX' && nextOffice !== 1 ? 'BR' : uf, nextOffice === 5 || nextOffice === 6 ? 1 : round, nextOffice)} onUF={nextUF => changeSelection(nextUF, round, nextUF === 'EX' ? 1 : office)} onRound={nextRound => changeSelection(uf, nextRound, nextRound === 2 && office !== 1 && office !== 3 ? 1 : office)} onShare={shareView} onFullscreen={toggleFullscreen} />

    {uf === 'BR' && <div className="mx-3 mt-[136px] space-y-3 lg:mt-3 lg:hidden">
      <MobileCandidatePreview data={dashboardData} municipalityName={municipalityName} />
      {office === 3 && round === 2 && <GovernorRunoffStatesPanel selectedUF={uf} onSelect={nextUF => changeSelection(nextUF)} />}
      {!(office === 3 && uf === 'BR') && (showStartingPanel ? <ElectionStartingPanel candidates={lineupCandidates} officeName={officeName} scope={stateName} round={round} unavailable={dashboardUnavailable && lineupCandidates.length === 0} /> : <ElectionRaceDashboard data={dashboardData} title={title} loading={dashboardLoading} unavailable={dashboardUnavailable} refreshing={results.isFetching || map.isFetching} onRefresh={() => uf === 'BR' && office !== 1 && office !== 3 ? map.refetch() : results.refetch()} />)}
      {uf === 'BR' && office !== 3 && <ElectionHistoryPanel points={historyPoints} title={historyTitle} />}
    </div>}

    <ElectionMap uf={uf} office={office} round={round} allowedStateUFs={office === 3 && round === 2 ? GOVERNOR_RUNOFF_UFS : undefined} selectedMunicipality={municipality} selectedMunicipalityId={municipalityId} selectedMunicipalityName={municipalityName} municipalityResult={results.data} result={map.data} towns={towns.data?.data || []} onSelectUF={nextUF => changeSelection(nextUF)} onSelectMunicipality={(code, mapId, name) => changeSelection(uf, round, office, code, mapId, name)} />

    <div className="mx-3 mb-8 mt-4 space-y-3 lg:hidden">
      {uf === 'BR' && <RegionPanel snapshot={map.data} title={officeSingular.toLowerCase()} mode={office === 1 ? 'leaders' : 'coverage'} />}
      {uf === 'EX' && <ExteriorSummaryPanel snapshot={map.data} />}
      {uf === 'BR' && <LatestUpdatesPanel snapshot={map.data} uf={uf} />}
      {uf !== 'BR' && uf !== 'EX' && <LocalAreaPanel stateName={stateName} uf={uf} municipalityName={municipalityName} towns={towns.data?.data.length || 0} data={results.data} />}
      {uf !== 'BR' && uf !== 'EX' && <ElectionHistoryPanel points={historyPoints} title={historyTitle} />}
      {uf === 'BR' && <MapDetailsPanel snapshot={map.data} />}
    </div>

    <div className="pointer-events-none absolute inset-0 z-10">
      <div className="pointer-events-auto absolute left-4 top-[70px] z-20 hidden max-h-[calc(100dvh-86px)] w-[290px] flex-col gap-3 overflow-y-auto [scrollbar-width:thin] lg:flex">
        <div className="flex items-center justify-between gap-2 rounded-xl border border-white/10 bg-[#171715]/90 px-3 py-2 shadow-xl backdrop-blur-xl"><span className="inline-flex items-center gap-1.5 text-[11px] font-bold tracking-wide text-[#d0cfc9]"><Flag className="h-3.5 w-3.5 text-[#b696ff]" />{round}º turno · {title}</span><a href="https://resultados.tse.jus.br/oficial/app/index.html" target="_blank" rel="noopener noreferrer" aria-label="Fonte oficial TSE" className="text-[#aaa9a3] hover:text-white"><ExternalLink className="h-3.5 w-3.5" /></a></div>
        {uf !== 'EX' && !(office === 3 && uf === 'BR') && (showStartingPanel ? <ElectionStartingPanel candidates={lineupCandidates} officeName={officeName} scope={stateName} round={round} unavailable={dashboardUnavailable && lineupCandidates.length === 0} /> : <ElectionRaceDashboard data={dashboardData} title={title} loading={dashboardLoading} unavailable={dashboardUnavailable} refreshing={results.isFetching || map.isFetching} onRefresh={() => uf === 'BR' && office !== 1 && office !== 3 ? map.refetch() : results.refetch()} />)}
        {uf !== 'EX' && !(uf === 'BR' && office === 3) && <ElectionHistoryPanel points={historyPoints} title={historyTitle} />}
      </div>
      <div className="pointer-events-auto absolute right-4 top-[70px] z-20 hidden max-h-[calc(100dvh-86px)] w-[285px] flex-col gap-3 overflow-y-auto [scrollbar-width:thin] lg:flex">
        {uf === 'BR' && office === 3 && round === 2 && <GovernorRunoffStatesPanel selectedUF={uf} onSelect={nextUF => changeSelection(nextUF)} />}
        {uf === 'BR' && <RegionPanel snapshot={map.data} title={officeSingular.toLowerCase()} mode={office === 1 ? 'leaders' : 'coverage'} />}
        {uf === 'EX' && <ExteriorSummaryPanel snapshot={map.data} />}
        {uf === 'BR' && <LatestUpdatesPanel snapshot={map.data} uf={uf} />}
        {uf !== 'BR' && uf !== 'EX' && <LocalAreaPanel stateName={stateName} uf={uf} municipalityName={municipalityName} towns={towns.data?.data.length || 0} data={results.data} />}
        {uf === 'BR' && <MapDetailsPanel snapshot={map.data} />}
      </div>
    </div>
  </div>;
}
