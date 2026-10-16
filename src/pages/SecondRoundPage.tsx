import { useEffect, useMemo, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { ExternalLink, Flag, Radio, RefreshCw } from 'lucide-react';
import { Flag as BrazilianStateFlag } from 'br-state-flags';
import toast from 'react-hot-toast';
import SEO from '../components/SEO';
import ElectionMap, { createElectionMapShareImage } from '../components/ElectionMap';
import ElectionRaceDashboard from '../components/ElectionRaceDashboard';
import ElectionCandidatePhoto from '../components/ElectionCandidatePhoto';
import ElectionHeader from '../components/ElectionHeader';
import { ElectionResult, ELECTION_STATES, electionCandidateColor } from '../lib/elections';
import { ElectionMapSnapshot, ElectionMapArea, ElectionZoneResult, ExteriorPlace, fetchElectionMap, fetchElectionMunicipalities, fetchElectionResults, fetchElectionZones, fetchExteriorPlaces, pingElectionPresence } from '../services/electionService';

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

function ElectionZonesPanel({ zones, isLoading, unavailable }: { zones?: ElectionZoneResult[]; isLoading: boolean; unavailable: boolean }) {
  return <section className="mt-3 border-t border-white/10 pt-2.5" aria-label="Resultados oficiais por zona eleitoral">
    <div className="mb-2 flex items-center justify-between gap-2"><h3 className="text-[11px] font-semibold text-[#d8d6cf]">Votação por zona</h3><span className="text-[10px] text-[#aaa9a3]">{zones?.length ? `${zones.length} ${zones.length === 1 ? 'zona' : 'zonas'}` : 'TSE'}</span></div>
    {isLoading && !zones?.length ? <div className="space-y-2" aria-busy="true" aria-label="Carregando resultados das zonas">{[0, 1].map(item => <div key={item} className="h-20 animate-pulse rounded-lg border border-white/[.07] bg-white/[.03]" />)}</div>
      : unavailable && !zones?.length ? <p className="text-[11px] leading-relaxed text-[#aaa9a3]">Não foi possível consultar as zonas agora. Tentaremos novamente.</p>
        : !zones?.length ? <p className="text-[11px] leading-relaxed text-[#aaa9a3]">Aguardando a lista oficial de zonas deste município.</p>
          : <div className="max-h-[min(44vh,420px)] space-y-2 overflow-y-auto pr-1 [scrollbar-width:thin] [scrollbar-color:#45433f_transparent]">
            {zones.map(zone => <article key={zone.code} className="rounded-lg border border-white/[.08] bg-black/15 p-2.5">
              <div className="mb-2 flex items-center justify-between gap-2"><h4 className="text-[11px] font-semibold text-white">Zona {zone.code}</h4><span className="text-[10px] tabular-nums text-[#aaa9a3]">{zone.state === 'live' || zone.state === 'finished' ? `${percent.format(zone.percentageCounted)}% apurado` : zone.state === 'pending' ? 'Aguardando TSE' : 'Indisponível'}</span></div>
              {zone.candidates.length ? <div className="space-y-1.5">{zone.candidates.slice(0, 3).map(candidate => <div key={candidate.id || candidate.number} className="flex min-w-0 items-center gap-2"><span className="h-2 w-2 shrink-0 rounded-full" style={{ backgroundColor: electionCandidateColor(candidate) }} /><span className="min-w-0 flex-1 truncate text-[10px] font-medium text-[#e3e1da]">{candidate.name}</span><span className="shrink-0 text-[10px] font-semibold tabular-nums text-white">{percent.format(candidate.percentage)}%</span><span className="w-16 shrink-0 text-right text-[9px] tabular-nums text-[#aaa9a3]">{number.format(candidate.votes)}</span></div>)}</div>
                : <p className="text-[10px] leading-relaxed text-[#aaa9a3]">{zone.message || 'Aguardando votos oficiais desta zona.'}</p>}
              <p className="mt-2 text-[9px] text-[#888780]">{number.format(zone.sectionsCounted)} de {number.format(zone.sectionsTotal)} seções · votos</p>
            </article>)}
          </div>}
  </section>;
}

function LocalAreaPanel({ stateName, uf, municipalityName, towns, data, zones, zonesLoading, zonesUnavailable }: { stateName: string; uf: string; municipalityName?: string; towns: number; data?: ElectionResult; zones?: ElectionZoneResult[]; zonesLoading: boolean; zonesUnavailable: boolean }) {
  const title = municipalityName || stateName;
  const candidates = data?.candidates?.slice(0, 5) || [];
  const hasResults = candidates.length > 0;
  return <section className="rounded-2xl border border-white/10 bg-[#171715]/95 p-3.5 shadow-xl backdrop-blur-xl" aria-live="polite">
    <div className="flex items-center gap-2.5">{uf !== 'BR' && <StateMark code={uf} />}<div className="min-w-0"><h2 className="truncate text-sm font-semibold text-white">{title}</h2><p className="text-[10px] text-[#aaa9a3]">{municipalityName ? 'Apuração municipal · dados oficiais do TSE' : hasResults ? 'Apuração estadual · dados oficiais do TSE' : `${number.format(towns)} municípios no mapa`}</p></div></div>
    {municipalityName || hasResults ? <div className="mt-3 border-t border-white/10 pt-2.5">
      <div className="mb-2 flex items-center justify-between text-[10px] text-[#aaa9a3]"><span>{municipalityName ? 'Votos por candidato' : 'Resultado estadual por candidato'}</span><span>{data ? `${percent.format(data.percentageCounted)}% apurado` : 'Atualizando'}</span></div>
      {candidates.length ? <div className="space-y-2">{candidates.map(candidate => <div key={candidate.id || candidate.number} className="flex items-center gap-2"><ElectionCandidatePhoto candidate={candidate} className="h-8 w-8" accentColor={electionCandidateColor(candidate)} /><div className="min-w-0 flex-1"><p className="truncate text-[11px] font-semibold text-white">{candidate.name}</p><p className="text-[10px] text-[#aaa9a3]">{candidate.party || `Candidato ${candidate.number}`}</p></div><div className="shrink-0 text-right"><p className="text-[11px] font-semibold tabular-nums text-white">{number.format(candidate.votes)} votos</p><p className="text-[10px] tabular-nums" style={{ color: electionCandidateColor(candidate) }}>{percent.format(candidate.percentage)}%</p></div></div>)}</div> : <p className="text-xs leading-relaxed text-[#bcbab4]">{data?.message || 'Aguardando os votos oficiais deste município.'}</p>}
      {data && <p className="mt-2 border-t border-white/[.07] pt-2 text-[10px] text-[#aaa9a3]">{number.format(data.sectionsCounted)} de {number.format(data.sectionsTotal)} seções totalizadas</p>}
      {municipalityName && <ElectionZonesPanel zones={zones} isLoading={zonesLoading} unavailable={zonesUnavailable} />}
    </div> : <p className="mt-2 text-xs leading-relaxed text-[#bcbab4]">Selecione um município no mapa para ver a apuração local.</p>}
  </section>;
}

function StateElectionOverview({ uf, stateName, round, president, governor, senate }: { uf: string; stateName: string; round: number; president?: ElectionResult; governor?: ElectionResult; senate?: ElectionResult }) {
  const race = (title: string, data: ElectionResult | undefined, limit: number, electedOnly = false, showElectedStatus = true) => {
    const candidates = data?.candidates || [];
    const visible = electedOnly ? candidates.filter(candidate => candidate.elected).slice(0, limit) : candidates.slice(0, limit);
    return <section className="border-t border-white/10 pt-3">
      <div className="mb-2 flex items-center justify-between gap-2"><h3 className="text-xs font-semibold text-[#d8d6cf]">{title}</h3><span className="text-[10px] text-[#aaa9a3]">{data ? `${percent.format(data.percentageCounted)}% apurado` : 'Carregando'}</span></div>
      {visible.length ? <div className="space-y-2">{visible.map(candidate => <div key={candidate.id || candidate.number} className="flex min-w-0 items-center gap-2"><ElectionCandidatePhoto candidate={candidate} className="h-8 w-8" accentColor={electionCandidateColor(candidate)} /><div className="min-w-0 flex-1"><p className="truncate text-[11px] font-semibold text-white">{candidate.name}</p><p className="text-[10px]" style={{ color: electionCandidateColor(candidate) }}>{candidate.party} {candidate.number}{showElectedStatus && candidate.elected ? ' · Eleito' : ''}</p></div><div className="shrink-0 text-right"><p className="text-[11px] font-semibold tabular-nums text-white">{percent.format(candidate.percentage)}%</p><p className="text-[9px] tabular-nums text-[#aaa9a3]">{number.format(candidate.votes)} votos</p></div></div>)}</div> : <p className="text-[11px] leading-relaxed text-[#aaa9a3]">{data?.message || 'Aguardando resultado oficial do TSE.'}</p>}
      {data && <p className="mt-2 text-[10px] text-[#aaa9a3]">{number.format(data.sectionsCounted)} de {number.format(data.sectionsTotal)} seções</p>}
    </section>;
  };
  const senateCandidates = senate?.candidates || [];
  const senateWinners = senateCandidates.filter(candidate => candidate.elected);
  return <section className="flex min-h-0 flex-col rounded-2xl border border-white/10 bg-[#171715]/95 p-3.5 shadow-xl backdrop-blur-xl lg:h-full lg:flex-1 lg:overflow-y-auto lg:[scrollbar-width:none] lg:[&::-webkit-scrollbar]:hidden" aria-label={`Resumo eleitoral de ${stateName}`}>
    <div className="mb-3 flex items-center gap-2.5"><StateMark code={uf} /><div className="min-w-0"><h2 className="truncate text-sm font-semibold text-white">{stateName}</h2><p className="text-[10px] text-[#aaa9a3]">Resultados oficiais · TSE</p></div></div>
    {race(`Presidente em ${stateName}`, president, 3, false, false)}
    {race('Governador', governor, 2, false, governor?.round !== 2 || governor.state === 'finished')}
    {round === 1 && race(`Senado · ${senateWinners.length ? 'Eleitos' : 'duas vagas'}`, senate, 2, senateWinners.length > 0)}
  </section>;
}

type PartySeatCount = { party: string; seats: number; color: string };

function nationalSeatSummary(snapshot: ElectionMapSnapshot | undefined) {
  const areas = (snapshot?.areas || []).filter(area => area.available);
  const elected = areas.flatMap(area => area.candidates.filter(candidate => candidate.elected).map(candidate => ({ candidate, uf: area.uf, stateName: area.name })));
  const parties = new Map<string, PartySeatCount>();
  elected.forEach(({ candidate }) => {
    const party = candidate.party || 'Sem partido';
    const current = parties.get(party) || { party, seats: 0, color: electionCandidateColor(candidate) };
    current.seats++;
    parties.set(party, current);
  });
  const topCandidatesById = new Map<string, { candidate: ElectionMapArea['candidates'][number]; uf: string; votes: number }>();
  areas.forEach(area => area.candidates.forEach(candidate => {
    if (!candidate.elected) return;
    const key = candidate.id || `${area.uf}-${candidate.number}`;
    const current = topCandidatesById.get(key);
    topCandidatesById.set(key, { candidate: current?.candidate || candidate, uf: current?.uf || area.uf, votes: (current?.votes || 0) + candidate.votes });
  }));
  return {
    areas,
    elected,
    parties: [...parties.values()].sort((a, b) => b.seats - a.seats || a.party.localeCompare(b.party, 'pt-BR')),
    topCandidates: [...topCandidatesById.values()].sort((a, b) => b.votes - a.votes),
  };
}

function ParliamentSummaryPanel({ snapshot, office, loading }: { snapshot?: ElectionMapSnapshot; office: 5 | 6; loading: boolean }) {
  const summary = useMemo(() => nationalSeatSummary(snapshot), [snapshot]);
  const totalSeats = office === 5 ? 54 : 513;
  const senateStateCards = summary.areas.map(area => ({ area, elected: area.candidates.filter(candidate => candidate.elected).sort((a, b) => b.votes - a.votes) }));
  const partySeats = summary.parties;
  const seatsByParty = partySeats.flatMap(party => Array.from({ length: party.seats }, () => party));
  const rowCount = office === 5 ? 5 : 8;
  const weights = Array.from({ length: rowCount }, (_, index) => rowCount - index);
  const weightTotal = weights.reduce((sum, weight) => sum + weight, 0);
  const rows = weights.map((weight, index) => Math.floor(totalSeats * weight / weightTotal) + (index < totalSeats - weights.reduce((sum, rowWeight) => sum + Math.floor(totalSeats * rowWeight / weightTotal), 0) ? 1 : 0));
  let seatIndex = 0;
  const seats = rows.flatMap((count, row) => Array.from({ length: count }, (_, index) => {
    const angle = Math.PI + ((index + 0.5) / count) * Math.PI;
    const radiusRatio = 1 - row * (0.48 / Math.max(1, rowCount - 1));
    const seat = { x: 150 + 136 * radiusRatio * Math.cos(angle), y: 146 + 104 * radiusRatio * Math.sin(angle), party: seatsByParty[seatIndex] };
    seatIndex++;
    return seat;
  }));
  const squareSize = office === 5 ? 7 : 3.6;
  return <section className="rounded-2xl border border-white/10 bg-[#171715]/95 p-3.5 shadow-xl backdrop-blur-xl lg:flex lg:h-full lg:min-h-0 lg:flex-1 lg:flex-col" aria-label={office === 5 ? 'Composição do Senado' : 'Composição da Câmara dos Deputados'}>
    <header className="mb-2 flex items-baseline justify-between gap-2"><div><h2 className="text-sm font-semibold text-white">{office === 5 ? 'Senado' : 'Câmara dos Deputados'}</h2><p className="mt-0.5 text-[10px] text-[#aaa9a3]">{office === 5 ? 'Duas vagas por estado' : 'Deputados federais'}</p></div><span className="shrink-0 text-[10px] tabular-nums text-[#c4c2bb]">{totalSeats} vagas</span></header>
    <div className="flex items-center justify-between text-[10px] text-[#bdbbb4]"><span>Eleitos</span><strong className="text-sm tabular-nums text-white">{number.format(summary.elected.length)} <span className="text-[10px] font-normal text-[#aaa9a3]">de {totalSeats}</span></strong></div>
    <svg viewBox="0 0 300 164" role="img" aria-label={`${summary.elected.length} de ${totalSeats} vagas preenchidas; composição por partido`} className="mt-1 h-[148px] w-full overflow-visible">
      {seats.map((seat, index) => <rect key={index} x={seat.x - squareSize / 2} y={seat.y - squareSize / 2} width={squareSize} height={squareSize} rx={office === 5 ? 1.5 : 0.9} fill={seat.party?.color || '#3b3a37'} />)}
      <text x="150" y="125" textAnchor="middle" fill="white" fontSize="24" fontWeight="600">{summary.elected.length}</text>
      <text x="150" y="139" textAnchor="middle" fill="#aaa9a3" fontSize="9">de {totalSeats} definidas</text>
    </svg>
    <div className="flex flex-wrap gap-x-2.5 gap-y-1 border-b border-white/10 pb-2.5 text-[10px]">
      {partySeats.slice(0, office === 5 ? 6 : 8).map(party => <span key={party.party} className="inline-flex items-center gap-1 whitespace-nowrap text-[#d9d7d1]"><span className="h-2 w-2 rounded-[2px]" style={{ background: party.color }} />{party.party} <strong className="tabular-nums">{party.seats}</strong></span>)}
      {partySeats.length > (office === 5 ? 6 : 8) && <span className="text-[#aaa9a3]">Outros <strong>{partySeats.slice(office === 5 ? 6 : 8).reduce((sum, party) => sum + party.seats, 0)}</strong></span>}
    </div>
    {office === 5 ? <>
      <div className="mt-2 flex items-baseline justify-between"><h3 className="text-[11px] font-semibold text-white">Vagas por estado</h3><span className="text-[9px] text-[#aaa9a3]">2 senadores eleitos</span></div>
      <div className="mt-2 grid grid-cols-6 gap-1.5">{senateStateCards.map(({ area, elected }) => <div key={area.uf} title={`${area.name}: ${elected.map(candidate => candidate.name).join(', ') || 'aguardando'}`} className="flex min-w-0 flex-col items-center gap-1 rounded-md border border-white/[.07] bg-black/15 px-1 py-1.5"><span className="text-[9px] font-bold text-white">{area.uf}</span><div className="flex gap-0.5">{[0, 1].map(index => <span key={index} className="h-1.5 w-1.5 rounded-full" style={{ background: elected[index] ? electionCandidateColor(elected[index]) : '#55534d' }} />)}</div></div>)}</div>
    </> : <>
      <div className="mt-2 flex items-baseline justify-between"><h3 className="text-[11px] font-semibold text-white">Mais votados entre os eleitos</h3><span className="text-[9px] text-[#aaa9a3]">Brasil</span></div>
      <div className="mt-1 divide-y divide-white/[.07]">{summary.topCandidates.slice(0, 5).map(({ candidate, uf, votes }, index) => <div key={candidate.id || `${uf}-${candidate.number}`} className="flex items-center gap-2 py-1.5"><span className="w-3 text-[9px] tabular-nums text-[#aaa9a3]">{index + 1}</span><ElectionCandidatePhoto candidate={candidate} className="h-7 w-7" accentColor={electionCandidateColor(candidate)} /><div className="min-w-0 flex-1"><p className="truncate text-[10px] font-semibold text-white">{candidate.name}</p><p className="text-[9px]" style={{ color: electionCandidateColor(candidate) }}>{candidate.party} · {uf}</p></div><span className="shrink-0 text-[10px] font-semibold tabular-nums text-white">{number.format(votes)}</span></div>)}</div>
    </>}
    {loading && <p role="status" className="mt-2 text-[10px] text-[#aaa9a3]">Atualizando resultados oficiais…</p>}
    {!summary.areas.length && !loading && <p role="status" className="mt-2 text-[10px] text-[#aaa9a3]">Aguardando os dados oficiais do TSE.</p>}
  </section>;
}

function NationalCargoDetailsPanel({ snapshot, office }: { snapshot?: ElectionMapSnapshot; office: 5 | 6 }) {
  const summary = useMemo(() => nationalSeatSummary(snapshot), [snapshot]);
  const stateCards = summary.areas.map(area => ({ area, elected: area.candidates.filter(candidate => candidate.elected).sort((a, b) => b.votes - a.votes) }));
  if (office === 5) return <section className="rounded-2xl border border-white/10 bg-[#171715]/95 p-3.5 lg:flex lg:h-full lg:min-h-0 lg:flex-1 lg:flex-col" aria-label="Senadores eleitos por estado">
    <div className="mb-2 flex items-baseline justify-between gap-2"><h2 className="text-sm font-semibold text-white">Senado por estado</h2><span className="text-[10px] text-[#aaa9a3]">{summary.elected.length} eleitos</span></div>
    <div className="max-h-[calc(100dvh-170px)] space-y-1 overflow-y-auto pr-1 [scrollbar-width:thin]">{stateCards.map(({ area, elected }) => <div key={area.uf} className="border-b border-white/[.07] py-2 last:border-0">
      <div className="mb-1.5 flex items-center gap-2"><StateMark code={area.uf} /><span className="min-w-0 flex-1 truncate text-[11px] font-semibold text-white">{area.name}</span><span className="text-[9px] text-[#aaa9a3]">{elected.length}/2 vagas</span></div>
      {elected.length ? elected.map(candidate => <div key={candidate.id || candidate.number} className="flex items-center gap-2 py-1"><ElectionCandidatePhoto candidate={candidate} className="h-7 w-7" accentColor={electionCandidateColor(candidate)} /><div className="min-w-0 flex-1"><p className="truncate text-[10px] font-semibold text-white">{candidate.name}</p><p className="text-[9px]" style={{ color: electionCandidateColor(candidate) }}>{candidate.party} {candidate.number}</p></div><span className="shrink-0 text-[10px] font-semibold tabular-nums text-white">{number.format(candidate.votes)}</span></div>) : <p className="text-[10px] text-[#aaa9a3]">Aguardando definição das vagas.</p>}
    </div>)}</div>
    {!stateCards.length && <p role="status" className="mt-2 text-[10px] text-[#aaa9a3]">Aguardando os resultados oficiais do Senado.</p>}
  </section>;
  return <section className="rounded-2xl border border-white/10 bg-[#171715]/95 p-3.5 lg:flex lg:h-full lg:min-h-0 lg:flex-1 lg:flex-col" aria-label="Bancada eleita por partido">
    <div className="mb-2 flex items-baseline justify-between gap-2"><h2 className="text-sm font-semibold text-white">Bancadas eleitas</h2><span className="text-[10px] text-[#aaa9a3]">{summary.elected.length}/513 vagas</span></div>
    <div className="space-y-2">{summary.parties.map(party => <div key={party.party}><div className="mb-1 flex items-center justify-between text-[10px]"><span className="flex items-center gap-1.5 font-medium text-[#e1dfd9]"><span className="h-2 w-2 rounded-[2px]" style={{ background: party.color }} />{party.party}</span><strong className="tabular-nums text-white">{party.seats}</strong></div><div className="h-1 overflow-hidden rounded-full bg-white/10"><div className="h-full rounded-full" style={{ width: `${Math.min(100, party.seats / 513 * 100)}%`, background: party.color }} /></div></div>)}</div>
    {!summary.parties.length && <p role="status" className="text-[10px] text-[#aaa9a3]">Aguardando a divulgação dos eleitos.</p>}
    {snapshot?.state === 'loading' && <p className="mt-2 text-[10px] text-[#aaa9a3]">Apuração em andamento · {snapshot.completed} de {snapshot.total} estados</p>}
  </section>;
}

function NationalGovernorsPanel({ snapshot, round }: { snapshot?: ElectionMapSnapshot; round: number }) {
  const areas = (snapshot?.areas || []).filter(area => area.available && area.uf !== 'BR' && (round !== 2 || GOVERNOR_RUNOFF_UFS.includes(area.uf as typeof GOVERNOR_RUNOFF_UFS[number]))).sort((a, b) => a.name.localeCompare(b.name, 'pt-BR'));
  return <section className="flex min-h-0 flex-col rounded-2xl border border-white/10 bg-[#171715]/95 p-3.5 lg:h-full lg:flex-1" aria-label="Governadores por estado">
    <div className="mb-2 flex items-baseline justify-between gap-2"><div><h2 className="text-sm font-semibold text-white">Governadores</h2><p className="text-[10px] text-[#aaa9a3]">{round === 2 ? 'Estados no 2º turno' : 'Resultados por estado'}</p></div><span className="text-[10px] text-[#aaa9a3]">{areas.length} estados</span></div>
    <div className="min-h-0 flex-1 space-y-1 overflow-y-auto pr-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">{areas.map(area => {
      const candidates = area.candidates.slice().sort((a, b) => b.votes - a.votes).slice(0, round === 2 ? 2 : 1);
      const confirmedWinner = area.state === 'finished' ? candidates.find(candidate => candidate.elected) : undefined;
      return <div key={area.uf} className="border-b border-white/[.07] py-2 last:border-0">
        <div className="mb-1 flex items-center gap-2"><StateMark code={area.uf} /><span className="min-w-0 flex-1 truncate text-[11px] font-semibold text-white">{area.name}</span><span className="text-[9px] text-[#aaa9a3]">{percent.format(area.percentageCounted)}%</span></div>
        {candidates.map(candidate => <div key={candidate.id || candidate.number} className="flex items-center gap-2 py-1"><ElectionCandidatePhoto candidate={candidate} className="h-7 w-7" accentColor={electionCandidateColor(candidate)} /><div className="min-w-0 flex-1"><p className="truncate text-[10px] font-semibold text-white">{candidate.name}</p><p className="text-[9px]" style={{ color: electionCandidateColor(candidate) }}>{candidate.party} {candidate.number}{candidate === confirmedWinner ? ' · Eleito' : ''}</p></div><span className="shrink-0 text-[10px] font-semibold tabular-nums text-white">{percent.format(candidate.percentage)}%</span></div>)}
        {!candidates.length && <p className="text-[10px] text-[#aaa9a3]">Aguardando resultado oficial.</p>}
      </div>;
    })}</div>
    {!areas.length && <p role="status" className="text-[10px] text-[#aaa9a3]">{snapshot?.state === 'loading' ? 'Carregando resultados por estado…' : 'Aguardando resultados oficiais para governador.'}</p>}
  </section>;
}

function StateCargoResultsPanel({ stateName, uf, office, round, data, federalDeputies, stateDeputies }: { stateName: string; uf: string; office: number; round: number; data?: ElectionResult; federalDeputies?: ElectionResult; stateDeputies?: ElectionResult }) {
  const [deputyType, setDeputyType] = useState<'federal' | 'state'>('federal');
  const [showAllDeputies, setShowAllDeputies] = useState(false);
  const deputyData = deputyType === 'federal' ? federalDeputies : stateDeputies;
  const activeData = office === 6 ? deputyData || data : data;
  const candidates = activeData?.candidates || [];
  const rankedCandidates = [...candidates].sort((a, b) => Number(b.elected) - Number(a.elected) || b.votes - a.votes);
  const elected = rankedCandidates.filter(candidate => candidate.elected);
  const isRunoff = office === 3 && round === 2 && data?.state !== 'finished';
  const visible = office === 6 ? (showAllDeputies ? rankedCandidates : (elected.length ? elected : rankedCandidates).slice(0, 10)) : candidates.slice(0, office === 5 ? 2 : office === 3 ? 2 : 8);
  const title = office === 5 ? `Senado · ${stateName}` : office === 6 ? `Deputados · ${stateName}` : office === 3 ? `Governador · ${stateName}` : `Presidente · ${stateName}`;
  const description = office === 5 ? 'Duas vagas no Senado' : office === 6 ? `${deputyType === 'federal' ? 'Deputados federais' : 'Deputados estaduais'} · ${elected.length} eleitos` : office === 3 && isRunoff ? 'Candidatos no 2º turno' : office === 3 ? 'Disputa para governador' : 'Apuração presidencial no estado';
  return <section className="flex min-h-0 flex-col rounded-2xl border border-white/10 bg-[#171715]/95 p-3.5 shadow-xl backdrop-blur-xl lg:h-full lg:flex-1" aria-label={title}>
    <header className="mb-2 flex items-center gap-2"><StateMark code={uf} /><div className="min-w-0 flex-1"><h2 className="truncate text-sm font-semibold text-white">{title}</h2><p className="text-[10px] text-[#aaa9a3]">{description} · {activeData ? `${percent.format(activeData.percentageCounted)}% apurado` : 'aguardando dados'}</p></div><span className="text-[9px] text-[#aaa9a3]">{activeData ? `${number.format(activeData.sectionsCounted)} / ${number.format(activeData.sectionsTotal)}` : ''}</span></header>
    {office === 6 && <div className="mb-2 flex gap-1 border-b border-white/10 pb-2" role="group" aria-label="Tipo de deputado"><button type="button" aria-pressed={deputyType === 'federal'} onClick={() => { setDeputyType('federal'); setShowAllDeputies(false); }} className={`rounded-full px-3 py-1.5 text-[11px] font-semibold transition ${deputyType === 'federal' ? 'bg-white/15 text-white' : 'text-[#aaa9a3] hover:bg-white/5'}`}>Federais</button><button type="button" aria-pressed={deputyType === 'state'} onClick={() => { setDeputyType('state'); setShowAllDeputies(false); }} className={`rounded-full px-3 py-1.5 text-[11px] font-semibold transition ${deputyType === 'state' ? 'bg-white/15 text-white' : 'text-[#aaa9a3] hover:bg-white/5'}`}>Estaduais</button></div>}
    <div className={`${office === 6 && showAllDeputies ? 'max-h-[55vh] lg:max-h-none' : 'min-h-0 flex-1'} min-h-0 space-y-1 overflow-y-auto pr-1 [scrollbar-width:thin] [scrollbar-color:#555_transparent]`}>{visible.map((candidate, index) => {
      const showElected = candidate.elected && !isRunoff;
      return <div key={candidate.id || candidate.number} className="flex items-center gap-2 border-b border-white/[.07] py-2 last:border-0"><span className="w-4 shrink-0 text-right text-[9px] tabular-nums text-[#aaa9a3]">{index + 1}</span><ElectionCandidatePhoto candidate={candidate} className="h-8 w-8" accentColor={electionCandidateColor(candidate)} /><div className="min-w-0 flex-1"><p className="truncate text-[11px] font-semibold text-white">{candidate.name}</p><p className="text-[9px]" style={{ color: electionCandidateColor(candidate) }}>{candidate.party} {candidate.number}{showElected ? ' · Eleito' : ''}</p></div><div className="shrink-0 text-right"><p className="text-[11px] font-semibold tabular-nums text-white">{percent.format(candidate.percentage)}%</p><p className="text-[9px] tabular-nums text-[#aaa9a3]">{number.format(candidate.votes)} votos</p></div></div>;
    })}</div>
    {!visible.length && <p role="status" className="flex-1 py-4 text-xs leading-relaxed text-[#aaa9a3]">{activeData?.message || 'Aguardando os resultados oficiais deste cargo.'}</p>}
    {office === 6 && rankedCandidates.length > 10 && <button type="button" onClick={() => setShowAllDeputies(value => !value)} aria-expanded={showAllDeputies} className="mt-2 w-full shrink-0 rounded-lg border border-white/20 px-3 py-2 text-[11px] font-semibold text-white transition hover:border-white/40 hover:bg-white/5">{showAllDeputies ? 'Mostrar só os 10 primeiros' : `Ver todos os ${rankedCandidates.length} candidatos`}</button>}
  </section>;
}

function PresidentialComparisonPanel({ data, title, loading, unavailable, onRefresh, refreshing }: { data?: ElectionResult; title: string; loading: boolean; unavailable: boolean; onRefresh: () => void; refreshing: boolean }) {
  const candidates = (data?.candidates || []).slice().sort((a, b) => b.votes - a.votes).slice(0, 2);
  if (candidates.length < 2) return <ElectionRaceDashboard data={data} title={title} loading={loading} unavailable={unavailable} onRefresh={onRefresh} refreshing={refreshing} />;
  const [first, second] = candidates;
  const total = first.votes + second.votes;
  const margin = Math.abs(first.percentage - second.percentage);
  const candidateColor = (candidate: ElectionResult['candidates'][number]) => electionCandidateColor(candidate);
  return <section className="overflow-hidden rounded-2xl border border-white/10 bg-[#171715]/95 shadow-xl backdrop-blur-xl" aria-label="Comparação dos dois candidatos à Presidência com mais votos">
    <div className="p-3.5">
      <div className="mb-3 flex items-center justify-between gap-2"><p className="text-[10px] font-semibold text-[#aaa9a3]">{title}</p><div className="flex items-center gap-2"><span className="inline-flex items-center gap-1 rounded-full bg-white/[.07] px-2 py-1 text-[9px] font-semibold text-[#deddd7]"><span className={`h-1.5 w-1.5 rounded-full ${data?.state === 'live' ? 'animate-pulse bg-emerald-400' : 'bg-white/35'}`} />{data?.finished ? 'Apuração finalizada' : `${percent.format(data?.percentageCounted || 0)}% apurado`}</span><button type="button" disabled={refreshing} onClick={onRefresh} aria-label="Atualizar apuração" className="rounded-full p-1 text-[#aaa9a3] hover:bg-white/10 hover:text-white disabled:opacity-50"><RefreshCw className={`h-3 w-3 ${refreshing ? 'animate-spin' : ''}`} /></button></div></div>
      <h2 className="mb-3 font-serif text-[20px] leading-tight text-white"><span style={{ color: candidateColor(first) }}>{first.name}</span> e <span style={{ color: candidateColor(second) }}>{second.name}</span></h2>
      <div className="grid grid-cols-2 gap-3">
        {[first, second].map((candidate, index) => <div key={candidate.id || candidate.number} className={`min-w-0 ${index ? 'text-right' : ''}`}>
          <div className={`flex items-center gap-2 ${index ? 'justify-end' : ''}`}>{index === 1 && <div className="min-w-0"><p className="truncate text-[11px] font-semibold text-white">{candidate.name}</p><p className="text-[10px] text-[#aaa9a3]">{candidate.party} {candidate.number}</p></div>}<ElectionCandidatePhoto candidate={candidate} className="h-10 w-10 shrink-0" accentColor={candidateColor(candidate)} />{index === 0 && <div className="min-w-0"><p className="truncate text-[11px] font-semibold text-white">{candidate.name}</p><p className="text-[10px] text-[#aaa9a3]">{candidate.party} {candidate.number}</p></div>}</div>
          <p className="mt-1 font-serif text-[27px] leading-none tabular-nums" style={{ color: candidateColor(candidate) }}>{percent.format(candidate.percentage)}<span className="text-sm">%</span></p>
          <p className="mt-1 text-[10px] tabular-nums text-[#aaa9a3]">{number.format(candidate.votes)} votos</p>
        </div>)}
      </div>
      <div className="mt-3 flex h-1.5 overflow-hidden rounded-full bg-white/10" aria-label={`Comparação de votos entre ${first.name} e ${second.name}`}><div className="transition-[width] duration-700" style={{ width: `${total ? first.votes / total * 100 : 50}%`, background: candidateColor(first) }} /><div className="transition-[width] duration-700" style={{ width: `${total ? second.votes / total * 100 : 50}%`, background: candidateColor(second) }} /></div>
      <div className="mt-2 flex justify-between gap-2 text-[10px] text-[#aaa9a3]"><span>Diferença</span><strong className="text-right font-medium text-[#e0dfd9]">{percent.format(margin)} pontos</strong></div>
    </div>
    <div className="grid grid-cols-3 border-t border-white/10 text-center"><div className="px-1.5 py-2"><p className="text-[9px] text-[#aaa9a3]">Votos válidos</p><p className="mt-0.5 text-[11px] font-semibold tabular-nums text-white">{number.format(data?.validVotes || 0)}</p></div><div className="border-x border-white/10 px-1.5 py-2"><p className="text-[9px] text-[#aaa9a3]">Seções</p><p className="mt-0.5 text-[11px] font-semibold tabular-nums text-white">{percent.format(data?.percentageCounted || 0)}%</p></div><div className="px-1.5 py-2"><p className="text-[9px] text-[#aaa9a3]">Status</p><p className="mt-0.5 text-[11px] font-semibold text-white">{data?.finished ? 'Finalizado' : loading ? 'Atualizando' : unavailable ? 'Indisponível' : 'Ao vivo'}</p></div></div>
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
    <div className="mt-3 space-y-2">{candidates.length ? candidates.map(candidate => <div key={candidate.id || candidate.number} className="flex items-center gap-2 text-xs text-[#deddd7]"><span className="h-3 w-3 shrink-0 rounded-sm" style={{ background: electionCandidateColor(candidate) }} /><span className="min-w-0 truncate">{candidate.name}</span></div>) : <p className="text-xs leading-relaxed text-[#aaa9a3]">A legenda aparece quando houver dados oficiais.</p>}</div>
    <p className="mt-3 border-t border-white/10 pt-2 text-[11px] leading-relaxed text-[#aaa9a3]">Áreas sem resultado recebido permanecem em cinza.</p>
  </section>;
}

function MobileCandidatePreview({ data, municipalityName }: { data?: ElectionResult; municipalityName?: string }) {
  if (!municipalityName) return null;
  return <section className="mb-3 rounded-xl border border-white/10 bg-[#171715] p-3 sm:hidden" aria-label={`Candidatos em ${municipalityName}`}>
    <div className="mb-2 flex items-center justify-between gap-2"><h2 className="text-sm font-semibold text-white">Candidatos · {municipalityName}</h2><span className="text-[10px] text-[#aaa9a3]">Apuração oficial</span></div>
    {data?.candidates.length ? <div className="flex gap-3 overflow-x-auto pb-1">{data.candidates.slice(0, 5).map(candidate => <div key={candidate.id || candidate.number} className="flex w-[92px] shrink-0 flex-col items-center text-center"><ElectionCandidatePhoto candidate={candidate} className="h-12 w-12" accentColor={electionCandidateColor(candidate)} /><span className="mt-1.5 w-full truncate text-[11px] font-semibold text-white">{candidate.name}</span><span className="text-[11px] font-medium" style={{ color: electionCandidateColor(candidate) }}>{percent.format(candidate.percentage)}%</span><span className="w-full truncate text-[10px] text-[#aaa9a3]">{number.format(candidate.votes)} votos</span></div>)}</div> : <p role="status" className="text-xs text-[#aaa9a3]">Carregando candidatos e fotos do município…</p>}
  </section>;
}

type ElectionHistoryPoint = { completion: number; candidates: { id: string; number: string; name: string; party: string; percentage: number }[] };

function ElectionHistoryPanel({ points, title }: { points: ElectionHistoryPoint[]; title: string }) {
  const latest = points.at(-1)?.candidates || [];
  const leaders = latest.slice().sort((a, b) => b.percentage - a.percentage).slice(0, 2);
  const seenValues = points.flatMap(point => point.candidates.filter(item => leaders.some(leader => leader.id === item.id)).map(item => item.percentage));
  const minValue = seenValues.length ? Math.max(0, Math.floor((Math.min(...seenValues) - 2) / 2) * 2) : 0;
  const maxValue = seenValues.length ? Math.min(100, Math.ceil((Math.max(...seenValues) + 2) / 2) * 2) : 100;
  const x = (completion: number) => 34 + Math.max(0, Math.min(100, completion)) * 2.72;
  const y = (value: number) => 145 - ((value - minValue) / Math.max(1, maxValue - minValue)) * 118;
  return <section className="rounded-2xl border border-white/10 bg-[#171715]/95 p-3.5 shadow-xl backdrop-blur-xl" aria-label={`Ao longo da apuração · ${title}`}>
    <div className="mb-2 flex flex-wrap items-center justify-between gap-2"><h2 className="text-sm font-semibold text-white">Ao longo da apuração</h2><div className="flex min-w-0 gap-3">{leaders.map(candidate => <span key={candidate.id} className="inline-flex max-w-32 items-center gap-1.5 truncate text-[10px] text-[#c9c7c0]"><span className="h-1.5 w-3 shrink-0 rounded-full" style={{ background: electionCandidateColor(candidate) }} />{candidate.name}</span>)}</div></div>
    {points.length ? <><svg viewBox="0 0 320 170" role="img" aria-label={`Gráfico da evolução dos candidatos na apuração de ${title}`} className="h-40 w-full overflow-visible">
      {[0, 1, 2, 3, 4].map(index => { const value = maxValue - (maxValue - minValue) * index / 4; const yy = y(value); return <g key={index}><line x1="34" y1={yy} x2="306" y2={yy} stroke="#ffffff12" strokeWidth="1" /><text x="28" y={yy + 3} textAnchor="end" fill="#aaa9a3" fontSize="8">{precisePercent.format(value)}%</text></g>; })}
      {[0, 50, 100].map(value => <g key={value}><line x1={x(value)} y1="25" x2={x(value)} y2="145" stroke="#ffffff08" strokeWidth="1" /><text x={x(value)} y="160" textAnchor={value === 0 ? 'start' : value === 100 ? 'end' : 'middle'} fill="#aaa9a3" fontSize="8">{value}%</text></g>)}
      {leaders.map(candidate => {
        const series = points.flatMap(point => { const item = point.candidates.find(row => row.id === candidate.id); return item ? [{ x: x(point.completion), y: y(item.percentage) }] : []; });
        const color = electionCandidateColor(candidate);
        return <g key={candidate.id}><path d={series.map((point, pointIndex) => `${pointIndex ? 'L' : 'M'}${point.x} ${point.y}`).join(' ')} fill="none" stroke={color} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />{series.length > 0 && <circle cx={series.at(-1)!.x} cy={series.at(-1)!.y} r="3" fill={color} />}</g>;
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
    <div className={`grid gap-x-2 gap-y-3 ${visible.length <= 2 ? 'max-w-[220px] grid-cols-2' : 'grid-cols-4'}`}>{visible.map(candidate => <div key={candidate.id || candidate.number} className="min-w-0 text-center"><ElectionCandidatePhoto candidate={candidate} className="mx-auto h-10 w-10 sm:h-12 sm:w-12" accentColor={electionCandidateColor(candidate)} /><p className="mt-1 truncate text-[9px] font-semibold text-white sm:text-[10px]">{candidate.name}</p><p className="truncate text-[9px] font-medium" style={{ color: electionCandidateColor(candidate) }}>{candidate.party} {candidate.number}</p></div>)}</div>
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
      const counted = areas.reduce((sum, area) => sum + area.sectionsCounted, 0);
      const sections = areas.reduce((sum, area) => sum + area.sectionsTotal, 0);
      return { ...region, areas, leader, share: total ? (leader?.votes || 0) / total * 100 : 0, leaderColor: leader ? electionCandidateColor(leader.candidate) : '#aaa9a3', coverage: sections ? counted / sections * 100 : 0 };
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
    {latest.length ? <ul className="divide-y divide-white/[.07]">{latest.map(area => {
      const leader = area.candidates[0];
      const time = area.updatedAt ? new Date(area.updatedAt).toLocaleTimeString('pt-BR', { timeZone: 'America/Cuiaba', hour: '2-digit', minute: '2-digit' }) : '—';
      return <li key={`${area.uf}-${area.code}`} className="flex items-start gap-2.5 py-2.5"><span className="mt-0.5 w-10 shrink-0 text-[10px] tabular-nums text-[#aaa9a3]">{time}</span><span className={`mt-1 h-2.5 w-2.5 shrink-0 rounded-full ${leader ? '' : 'border border-white/30'}`} style={{ background: leader ? electionCandidateColor(leader) : undefined }} /><div className="min-w-0 flex-1"><p className="text-[11px] font-medium leading-snug text-[#e1e0da]">{uf === 'BR' ? stateName(area.uf) : area.name}: {leader ? <><strong>{leader.name}</strong> lidera com {percent.format(leader.percentage)}%</> : area.state === 'pending' ? 'aguardando divulgação do resultado' : 'sem arquivo de resultado disponível'}</p><p className="mt-0.5 text-[10px] text-[#999891]">{number.format(area.sectionsCounted)} de {number.format(area.sectionsTotal)} seções · {percent.format(area.percentageCounted)}% totalizadas</p></div></li>;
    })}</ul> : <div className="rounded-lg border border-white/[.07] bg-black/10 p-3 text-xs leading-relaxed text-[#aaa9a3]">{snapshot?.state === 'loading' ? 'Recebendo os arquivos oficiais do TSE…' : 'Aguardando a primeira atualização oficial do TSE.'}</div>}
    {snapshot?.state === 'loading' && <div className="mt-1.5 flex items-center justify-between text-[10px] text-[#aaa9a3]"><span>Áreas consultadas</span><span className="tabular-nums">{number.format(snapshot.completed)} / {number.format(snapshot.total || 0)}</span></div>}
  </section>;
}

function ExteriorSummaryPanel({ snapshot }: { snapshot?: ElectionMapSnapshot }) {
  const [showAll, setShowAll] = useState(false);
  const places = useQuery({ queryKey: ['election-exterior-places'], queryFn: ({ signal }) => fetchExteriorPlaces(signal), staleTime: Infinity, retry: 1 });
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
  }, [places.data, snapshot?.areas]);
  const countryCount = places.data ? new Set(Object.values(places.data).map(place => place.countryCode)).size : 0;
  const visible = showAll ? countries : countries.slice(0, 8);
  return <section className="rounded-2xl border border-white/10 bg-[#171715]/95 p-3.5" aria-live="polite">
    <div className="mb-1 flex items-baseline justify-between gap-2"><h2 className="text-sm font-semibold text-white">Resumo por país</h2><span className="text-[10px] text-[#aaa9a3]">{countryCount || '—'} países</span></div>
    <p className="mb-2 text-[10px] text-[#999891]">Resultados oficiais somados por localidade de votação.</p>
    {snapshot?.state === 'loading' && <p className="mb-2 text-[10px] text-[#b8b6af]">Atualizando localidades · {number.format(snapshot.completed)} de {number.format(snapshot.total)}</p>}
    {visible.length ? <div className="max-h-[48dvh] space-y-1 overflow-y-auto pr-1 [scrollbar-width:thin]">{visible.map(country => {
      const leader = country.candidates[0];
      const share = country.totalVotes && leader ? leader.votes / country.totalVotes * 100 : 0;
      const color = leader ? electionCandidateColor(leader.candidate) : '#aaa9a3';
      return <div key={country.code} className="border-b border-white/[.07] py-2 last:border-0">
        <div className="flex items-center justify-between gap-2"><span className="flex min-w-0 items-center gap-1.5 truncate text-[12px] font-medium text-[#e0dfd9]"><span className="text-base leading-none" aria-hidden="true">{countryFlag(country.code)}</span><span className="truncate">{country.name}</span></span>{leader ? <span className="shrink-0 text-[11px] font-semibold tabular-nums" style={{ color }}>{percent.format(share)}%</span> : <span className="shrink-0 text-[10px] text-[#999891]">Aguardando</span>}</div>
        {leader ? <><div className="mt-1 flex items-center gap-2"><ElectionCandidatePhoto candidate={leader.candidate} className="h-6 w-6" accentColor={color} /><span className="min-w-0 flex-1 truncate text-[10px] text-[#c8c6c0]">{leader.candidate.name} · {number.format(leader.votes)} votos</span><span className="text-[9px] text-[#999891]">{country.places} locais</span></div><div className="mt-1.5 h-1 overflow-hidden rounded-full bg-white/10"><div className="h-full rounded-full" style={{ width: `${share}%`, background: color }} /></div></> : <p className="mt-1 text-[10px] text-[#999891]">{country.places ? `${country.places} localidades, sem resultado recebido` : 'Sem localidades totalizadas'}</p>}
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
  const round = requestedRound === 2 && !(requestedOffice === 3 && requestedUF === 'RJ') ? 2 : 1;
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
  const zoneResults = useQuery({
    queryKey: ['election-zones', uf, office, round, municipality],
    queryFn: ({ signal }) => fetchElectionZones(selection, signal),
    enabled: Boolean(municipality) && uf !== 'BR' && uf !== 'EX',
    staleTime: 0, refetchInterval: 30_000, refetchIntervalInBackground: false,
    refetchOnWindowFocus: true, retry: 1,
  });
  const stateOverviewEnabled = uf !== 'BR' && uf !== 'EX' && !municipality && !municipalityId;
  const presidentRound = round;
  const governorRound = round === 2 && GOVERNOR_RUNOFF_UFS.includes(uf as typeof GOVERNOR_RUNOFF_UFS[number]) ? 2 : 1;
  const statePresident = useQuery({
    queryKey: ['election-results', uf, 1, presidentRound, '', ''],
    queryFn: ({ signal }) => fetchElectionResults({ uf, office: 1, round: presidentRound, municipality: '' }, signal),
    enabled: stateOverviewEnabled, staleTime: 0, refetchInterval: 30_000, refetchIntervalInBackground: false, retry: 1,
  });
  const stateGovernor = useQuery({
    queryKey: ['election-results', uf, 3, governorRound, '', ''],
    queryFn: ({ signal }) => fetchElectionResults({ uf, office: 3, round: governorRound, municipality: '' }, signal),
    enabled: stateOverviewEnabled, staleTime: 0, refetchInterval: 30_000, refetchIntervalInBackground: false, retry: 1,
  });
  const stateSenate = useQuery({
    queryKey: ['election-results', uf, 5, 1, '', ''],
    queryFn: ({ signal }) => fetchElectionResults({ uf, office: 5, round: 1, municipality: '' }, signal),
    enabled: stateOverviewEnabled, staleTime: 0, refetchInterval: 30_000, refetchIntervalInBackground: false, retry: 1,
  });
  const stateDeputies = useQuery({
    queryKey: ['election-results', uf, uf === 'DF' ? 8 : 7, 1, '', ''],
    queryFn: ({ signal }) => fetchElectionResults({ uf, office: uf === 'DF' ? 8 : 7, round: 1, municipality: '' }, signal),
    enabled: stateOverviewEnabled && office === 6, staleTime: 0, refetchInterval: 30_000, refetchIntervalInBackground: false, retry: 1,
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
  const exteriorResults = useMemo(() => uf === 'EX' && office === 1 ? aggregateStateResults(map.data) : undefined, [uf, office, map.data]);
  const dashboardData = uf === 'BR' && office !== 1 ? aggregateResults : results.data;
  const dashboardLoading = uf === 'BR' && office !== 1 ? map.isLoading || (map.data?.state === 'loading' && !aggregateResults) : results.isLoading;
  const dashboardUnavailable = uf === 'BR' && office !== 1 ? map.isError || map.data?.state === 'unavailable' : results.isError;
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
  const historyData = uf === 'EX' ? undefined : uf === 'BR' && office !== 1 ? aggregateResults : dashboardData;
  const historyTitle = `${officeSingular} · ${stateName}`;
  const historyKey = `${uf}:${office}:${round}`;
  const activeAreas = (map.data?.areas || []).filter(area => area.available).length;
  const nationalPresident = uf === 'BR' && office === 1;
  const stateOverview = uf !== 'BR' && uf !== 'EX' && !municipality && !municipalityId;
  const stateCargoData = office === 5 ? stateSenate.data : office === 3 ? stateGovernor.data : office === 1 ? statePresident.data : results.data;
  const refreshMainRace = () => uf === 'BR' && office !== 1 ? map.refetch() : results.refetch();
  const exteriorRacePanel = <PresidentialComparisonPanel data={exteriorResults} title="Presidente · Exterior" loading={map.isLoading || map.data?.state === 'loading'} unavailable={map.isError || map.data?.state === 'unavailable'} refreshing={map.isFetching} onRefresh={() => map.refetch()} />;
  const mainRacePanel = showStartingPanel
    ? uf === 'BR' && (office === 5 || office === 6)
      ? <ParliamentSummaryPanel snapshot={map.data} office={office} loading={dashboardLoading || map.data?.state === 'loading'} />
      : <ElectionStartingPanel candidates={lineupCandidates} officeName={officeName} scope={stateName} round={round} unavailable={dashboardUnavailable && lineupCandidates.length === 0} />
    : nationalPresident
      ? <PresidentialComparisonPanel data={dashboardData} title={title} loading={dashboardLoading} unavailable={dashboardUnavailable} refreshing={results.isFetching || map.isFetching} onRefresh={refreshMainRace} />
      : uf === 'BR' && (office === 5 || office === 6)
        ? <ParliamentSummaryPanel snapshot={map.data} office={office} loading={dashboardLoading || map.data?.state === 'loading'} />
        : <ElectionRaceDashboard data={dashboardData} title={title} loading={dashboardLoading} unavailable={dashboardUnavailable} refreshing={results.isFetching || map.isFetching} onRefresh={refreshMainRace} />;

  useEffect(() => {
    if (historyScope.current !== historyKey) {
      historyScope.current = historyKey;
      setHistoryPoints([]);
      return;
    }
    if (!historyData || historyData.percentageCounted <= 0 || !historyData.candidates.some(candidate => candidate.votes > 0)) return;
    const point: ElectionHistoryPoint = {
      completion: historyData.percentageCounted,
      candidates: historyData.candidates.map(candidate => ({ id: candidate.id || candidate.number, number: candidate.number, name: candidate.name, party: candidate.party, percentage: candidate.percentage })),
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
    <ElectionHeader uf={uf} office={office} round={round} states={availableStates} viewerCount={viewerCount} fullscreen={fullscreen} onOffice={nextOffice => { const nextUF = uf === 'EX' && nextOffice !== 1 ? 'BR' : uf; changeSelection(nextUF, nextOffice === 5 || nextOffice === 6 ? 1 : round, nextOffice, nextUF === uf ? municipality : '', nextUF === uf ? municipalityId : '', nextUF === uf ? municipalityName || '' : ''); }} onUF={nextUF => changeSelection(nextUF, nextUF === 'EX' ? 1 : round, nextUF === 'EX' ? 1 : office)} onRound={nextRound => changeSelection(uf, nextRound, nextRound === 2 && office !== 1 && office !== 3 ? 1 : office)} onShare={shareView} onFullscreen={toggleFullscreen} />

    {uf === 'BR' && <div className="mx-3 mt-[136px] space-y-3 lg:mt-3 lg:hidden">
      <MobileCandidatePreview data={dashboardData} municipalityName={municipalityName} />
      {office === 3 && round === 2 && <GovernorRunoffStatesPanel selectedUF={uf} onSelect={nextUF => changeSelection(nextUF)} />}
      {!(office === 3 && uf === 'BR') && mainRacePanel}
      {uf === 'BR' && office === 1 && <ElectionHistoryPanel points={historyPoints} title={historyTitle} />}
    </div>}

    <ElectionMap uf={uf} office={office} round={round} allowedStateUFs={office === 3 && round === 2 ? GOVERNOR_RUNOFF_UFS : undefined} selectedMunicipality={municipality} selectedMunicipalityId={municipalityId} selectedMunicipalityName={municipalityName} municipalityResult={results.data} result={map.data} towns={towns.data?.data || []} onSelectUF={nextUF => changeSelection(nextUF)} onSelectMunicipality={(code, mapId, name) => changeSelection(uf, round, office, code, mapId, name)} />

    <div className="mx-3 mb-8 mt-4 space-y-3 lg:hidden">
      {uf === 'EX' && exteriorRacePanel}
      {uf === 'BR' && (office === 5 || office === 6) && <NationalCargoDetailsPanel snapshot={map.data} office={office} />}
      {uf === 'BR' && office === 3 && <NationalGovernorsPanel snapshot={map.data} round={round} />}
      {uf === 'BR' && office !== 5 && office !== 6 && <RegionPanel snapshot={map.data} title={officeSingular.toLowerCase()} mode={office === 1 ? 'leaders' : 'coverage'} />}
      {uf === 'EX' && <ExteriorSummaryPanel snapshot={map.data} />}
      {uf === 'BR' && office === 1 && <LatestUpdatesPanel snapshot={map.data} uf={uf} />}
      {stateOverview && <StateElectionOverview uf={uf} stateName={stateName} round={round} president={statePresident.data} governor={stateGovernor.data} senate={stateSenate.data} />}
      {stateOverview && <StateCargoResultsPanel stateName={stateName} uf={uf} office={office} round={round} data={stateCargoData} federalDeputies={results.data} stateDeputies={stateDeputies.data} />}
      {uf !== 'BR' && uf !== 'EX' && !stateOverview && <LocalAreaPanel stateName={stateName} uf={uf} municipalityName={municipalityName} towns={towns.data?.data.length || 0} data={results.data} zones={zoneResults.data?.zones} zonesLoading={zoneResults.isLoading} zonesUnavailable={zoneResults.isError || zoneResults.data?.state === 'unavailable'} />}
      {uf !== 'BR' && uf !== 'EX' && office !== 5 && office !== 6 && <ElectionHistoryPanel points={historyPoints} title={historyTitle} />}
      {uf === 'BR' && <MapDetailsPanel snapshot={map.data} />}
    </div>

    <div className="pointer-events-none absolute inset-0 z-10">
      <div className="pointer-events-auto absolute left-4 top-[70px] z-20 hidden h-[calc(100dvh-86px)] max-h-[calc(100dvh-86px)] w-[290px] flex-col gap-3 overflow-y-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden lg:flex">
        <div className="flex items-center justify-between gap-2 rounded-xl border border-white/10 bg-[#171715]/90 px-3 py-2 shadow-xl backdrop-blur-xl"><span className="inline-flex items-center gap-1.5 text-[11px] font-bold tracking-wide text-[#d0cfc9]"><Flag className="h-3.5 w-3.5 text-[#b696ff]" />{round}º turno · {title}</span><a href="https://resultados.tse.jus.br/oficial/app/index.html" target="_blank" rel="noopener noreferrer" aria-label="Fonte oficial TSE" className="text-[#aaa9a3] hover:text-white"><ExternalLink className="h-3.5 w-3.5" /></a></div>
        {uf === 'EX' && exteriorRacePanel}
        {uf !== 'EX' && !(office === 3 && uf === 'BR') && !stateOverview && (uf === 'BR' || municipalityName || municipalityId ? mainRacePanel : null)}
        {stateOverview && <StateElectionOverview uf={uf} stateName={stateName} round={round} president={statePresident.data} governor={stateGovernor.data} senate={stateSenate.data} />}
        {uf !== 'EX' && office !== 5 && office !== 6 && !(uf === 'BR' && office === 3) && !stateOverview && <ElectionHistoryPanel points={historyPoints} title={historyTitle} />}
      </div>
      <div className="pointer-events-auto absolute right-4 top-[70px] z-20 hidden h-[calc(100dvh-86px)] max-h-[calc(100dvh-86px)] w-[285px] flex-col gap-3 overflow-y-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden lg:flex">
        {uf === 'BR' && office === 3 && round === 2 && <GovernorRunoffStatesPanel selectedUF={uf} onSelect={nextUF => changeSelection(nextUF)} />}
        {uf === 'BR' && (office === 5 || office === 6) && <NationalCargoDetailsPanel snapshot={map.data} office={office} />}
        {uf === 'BR' && office === 3 && <NationalGovernorsPanel snapshot={map.data} round={round} />}
        {uf === 'BR' && office === 1 && <RegionPanel snapshot={map.data} title={officeSingular.toLowerCase()} mode="leaders" />}
        {uf === 'EX' && <ExteriorSummaryPanel snapshot={map.data} />}
        {uf === 'BR' && office === 1 && <LatestUpdatesPanel snapshot={map.data} uf={uf} />}
        {stateOverview && <StateCargoResultsPanel stateName={stateName} uf={uf} office={office} round={round} data={stateCargoData} federalDeputies={results.data} stateDeputies={stateDeputies.data} />}
        {uf !== 'BR' && uf !== 'EX' && !stateOverview && <LocalAreaPanel stateName={stateName} uf={uf} municipalityName={municipalityName} towns={towns.data?.data.length || 0} data={results.data} zones={zoneResults.data?.zones} zonesLoading={zoneResults.isLoading} zonesUnavailable={zoneResults.isError || zoneResults.data?.state === 'unavailable'} />}
        {uf === 'BR' && <MapDetailsPanel snapshot={map.data} />}
      </div>
    </div>
  </div>;
}
