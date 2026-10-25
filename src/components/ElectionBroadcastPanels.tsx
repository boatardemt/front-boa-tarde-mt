import { Radio } from 'lucide-react';
import { Flag as BrazilianStateFlag } from 'br-state-flags';
import ElectionCandidatePhoto from './ElectionCandidatePhoto';
import { ElectionResult, ELECTION_STATES, electionCandidateColor } from '../lib/elections';
import { ElectionMapSnapshot, ElectionZoneResult } from '../services/electionService';
const number = new Intl.NumberFormat('pt-BR');
const percent = new Intl.NumberFormat('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const precisePercent = new Intl.NumberFormat('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

export function StateMark({ code }: { code: string }) {
  return <span aria-label={`Bandeira de ${code}`} title={`Bandeira de ${code}`} className="inline-flex aspect-[10/7] w-10 shrink-0 overflow-hidden rounded-md border border-white/20 bg-[#242422] shadow"><BrazilianStateFlag uf={code} locale="pt-BR" width={40} height={28} className="block h-full w-full" /></span>;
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

export function LocalAreaPanel({ stateName, uf, municipalityName, towns, data, zones, zonesLoading, zonesUnavailable, showZones = true }: { stateName: string; uf: string; municipalityName?: string; towns: number; data?: ElectionResult; zones?: ElectionZoneResult[]; zonesLoading: boolean; zonesUnavailable: boolean; showZones?: boolean }) {
  const title = municipalityName || stateName;
  const candidates = data?.candidates?.slice(0, 5) || [];
  const hasResults = candidates.length > 0;
  return <section className="rounded-2xl border border-white/10 bg-[#171715]/95 p-3.5 shadow-xl backdrop-blur-xl" aria-live="polite">
    <div className="flex items-center gap-2.5">{uf !== 'BR' && <StateMark code={uf} />}<div className="min-w-0"><h2 className="truncate text-sm font-semibold text-white">{title}</h2><p className="text-[10px] text-[#aaa9a3]">{municipalityName ? 'Apuração municipal · dados oficiais do TSE' : hasResults ? 'Apuração estadual · dados oficiais do TSE' : `${number.format(towns)} municípios no mapa`}</p></div></div>
    {municipalityName || hasResults ? <div className="mt-3 border-t border-white/10 pt-2.5">
      <div className="mb-2 flex items-center justify-between text-[10px] text-[#aaa9a3]"><span>{municipalityName ? 'Votos por candidato' : 'Resultado estadual por candidato'}</span><span>{data ? `${percent.format(data.percentageCounted)}% apurado` : 'Atualizando'}</span></div>
      {candidates.length ? <div className="space-y-2">{candidates.map(candidate => <div key={candidate.id || candidate.number} className="flex items-center gap-2"><ElectionCandidatePhoto candidate={candidate} className="h-8 w-8" accentColor={electionCandidateColor(candidate)} /><div className="min-w-0 flex-1"><p className="truncate text-[11px] font-semibold text-white">{candidate.name}</p><p className="text-[10px] text-[#aaa9a3]">{candidate.party || `Candidato ${candidate.number}`}</p></div><div className="shrink-0 text-right"><p className="text-[11px] font-semibold tabular-nums text-white">{number.format(candidate.votes)} votos</p><p className="text-[10px] tabular-nums" style={{ color: electionCandidateColor(candidate) }}>{percent.format(candidate.percentage)}%</p></div></div>)}</div> : <p className="text-xs leading-relaxed text-[#bcbab4]">{data?.message || 'Aguardando os votos oficiais deste município.'}</p>}
      {data && <p className="mt-2 border-t border-white/[.07] pt-2 text-[10px] text-[#aaa9a3]">{number.format(data.sectionsCounted)} de {number.format(data.sectionsTotal)} seções totalizadas</p>}
      {showZones && municipalityName && <ElectionZonesPanel zones={zones} isLoading={zonesLoading} unavailable={zonesUnavailable} />}
    </div> : <p className="mt-2 text-xs leading-relaxed text-[#bcbab4]">Selecione um município no mapa para ver a apuração local.</p>}
  </section>;
}

export type ElectionHistoryPoint = { completion: number; candidates: { id: string; number: string; name: string; party: string; percentage: number }[] };

export function ElectionHistoryPanel({ points, title }: { points: ElectionHistoryPoint[]; title: string }) {
  const latest = points.at(-1)?.candidates || [];
  const leaders = latest.slice().sort((a, b) => b.percentage - a.percentage).slice(0, 2);
  const seenValues = points.flatMap(point => point.candidates.filter(item => leaders.some(leader => leader.id === item.id)).map(item => item.percentage));
  const minValue = seenValues.length ? Math.max(0, Math.floor((Math.min(...seenValues) - 2) / 2) * 2) : 0;
  const maxValue = seenValues.length ? Math.min(100, Math.ceil((Math.max(...seenValues) + 2) / 2) * 2) : 100;
  const minCompletion = points.length ? Math.min(99.9, Math.floor(Math.min(...points.map(point => point.completion)) * 10) / 10) : 0;
  const maxCompletion = Math.min(100, Math.max(minCompletion + 0.1, Math.ceil(Math.max(...points.map(point => point.completion), 0) * 10) / 10));
  const x = (completion: number) => 34 + (Math.max(minCompletion, Math.min(maxCompletion, completion)) - minCompletion) / (maxCompletion - minCompletion) * 272;
  const y = (value: number) => 145 - ((value - minValue) / Math.max(1, maxValue - minValue)) * 118;
  return <section className="rounded-2xl border border-white/10 bg-[#171715]/95 p-3.5 shadow-xl backdrop-blur-xl" aria-label={`Ao longo da apuração · ${title}`}>
    <h2 className="mb-3 text-sm font-semibold text-white">Ao longo da apuração</h2>
    <div className="mb-3 grid gap-2">{leaders.map(candidate => <div key={candidate.id} className="flex min-w-0 items-center justify-between gap-3 text-[11px]"><span className="flex min-w-0 items-center gap-2 text-[#c9c7c0]"><span className="h-1.5 w-3 shrink-0 rounded-full" style={{ background: electionCandidateColor(candidate) }} /><span className="break-words">{candidate.name}</span></span><strong className="shrink-0 tabular-nums" style={{ color: electionCandidateColor(candidate) }}>{precisePercent.format(candidate.percentage)}%</strong></div>)}</div>
    {points.length ? <><svg viewBox="0 0 320 170" role="img" aria-label={`Gráfico da evolução dos candidatos na apuração de ${title}`} className="h-40 w-full overflow-visible">
      {[0, 1, 2, 3, 4].map(index => { const value = maxValue - (maxValue - minValue) * index / 4; const yy = y(value); return <g key={index}><line x1="34" y1={yy} x2="306" y2={yy} stroke="#ffffff12" strokeWidth="1" /><text x="28" y={yy + 3} textAnchor="end" fill="#aaa9a3" fontSize="8">{precisePercent.format(value)}%</text></g>; })}
      {[minCompletion, (minCompletion + maxCompletion) / 2, maxCompletion].map(value => <g key={value}><line x1={x(value)} y1="25" x2={x(value)} y2="145" stroke="#ffffff08" strokeWidth="1" /><text x={x(value)} y="160" textAnchor={value === minCompletion ? 'start' : value === maxCompletion ? 'end' : 'middle'} fill="#aaa9a3" fontSize="8">{precisePercent.format(value)}%</text></g>)}
      {leaders.map(candidate => {
        const series = points.flatMap(point => { const item = point.candidates.find(row => row.id === candidate.id); return item ? [{ x: x(point.completion), y: y(item.percentage) }] : []; });
        const color = electionCandidateColor(candidate);
        return <g key={candidate.id}><path d={series.map((point, pointIndex) => `${pointIndex ? 'L' : 'M'}${point.x} ${point.y}`).join(' ')} fill="none" stroke={color} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />{series.length > 0 && <circle cx={series.at(-1)!.x} cy={series.at(-1)!.y} r="3" fill={color} />}</g>;
      })}
    </svg><div className="flex justify-between text-[9px] text-[#999891]"><span>{precisePercent.format(minCompletion)}%</span><span>Seções totalizadas · trecho coletado</span><span>{precisePercent.format(maxCompletion)}%</span></div><p role="status" className="mt-3 border-t border-white/10 pt-2 text-[10px] leading-relaxed text-[#aaa9a3]">{points.length === 1 ? 'Primeira coleta registrada. A curva será formada nas próximas atualizações.' : `${number.format(points.length)} coletas registradas neste navegador.`}<span className="mt-1 block">Última coleta: {precisePercent.format(points.at(-1)!.completion)}% das seções apuradas.</span></p></> : <div className="flex h-36 items-center justify-center px-3 text-center text-xs text-[#aaa9a3]">A curva começa após a divulgação do primeiro resultado oficial.</div>}
  </section>;
}

export function LatestUpdatesPanel({ snapshot, uf }: { snapshot?: ElectionMapSnapshot; uf: string }) {
  const stateName = (code: string) => ELECTION_STATES.find(([ufCode]) => ufCode === code)?.[1] || code;
  const latest = [...(snapshot?.areas || [])].filter(area => area.updatedAt && area.candidates.some(candidate => candidate.votes > 0)).sort((a, b) => (b.updatedAt || '').localeCompare(a.updatedAt || '')).slice(0, 6);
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
