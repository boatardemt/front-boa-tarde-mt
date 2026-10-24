import { useState } from 'react';
import { CheckCircle2, Clock3, ExternalLink, RefreshCw, Vote } from 'lucide-react';
import { ElectionResult, electionCandidateColor } from '../lib/elections';
import ElectionCandidatePhoto from './ElectionCandidatePhoto';

const number = new Intl.NumberFormat('pt-BR');
const percent = new Intl.NumberFormat('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

export default function ElectionRaceDashboard({
  data, title, loading, unavailable, onRefresh, refreshing, readOnly = false,
}: {
  data?: ElectionResult; title: string; loading: boolean; unavailable: boolean; onRefresh: () => void; refreshing: boolean; readOnly?: boolean;
}) {
  const [showAll, setShowAll] = useState(false);
  const candidates = data?.candidates || [];
  const visibleCandidates = showAll ? candidates : candidates.slice(0, 4);
  const first = candidates[0];
  const second = candidates[1];
  const margin = first && second ? Math.abs(first.percentage - second.percentage) : 0;
  const stateLabel = unavailable || data?.state === 'unavailable' ? 'Atualização indisponível' : data?.stale ? 'Dado anterior' : data?.finished ? 'Totalização finalizada' : data?.state === 'live' ? 'Em apuração' : 'Aguardando apuração';

  if (!candidates.length) return <section aria-labelledby="race-title" className="rounded-2xl border border-white/10 bg-[#171715]/95 p-3.5 shadow-xl backdrop-blur-xl">
    <p className="flex items-center gap-1.5 text-[10px] font-bold tracking-[.08em] text-[#aaa9a3]"><Vote className="h-3.5 w-3.5 text-[#bd9aff]" />RESULTADO OFICIAL · TSE</p>
    <h2 id="race-title" className="mt-1 text-base font-semibold text-white">{title}</h2>
    <div className="mt-2 flex items-center justify-between gap-2"><p role="status" className="text-xs leading-relaxed text-[#bcbab4]">{loading ? 'Consultando os dados oficiais…' : unavailable ? 'Consulta temporariamente indisponível.' : 'Aguardando a divulgação dos votos oficiais.'}</p><button hidden={readOnly} type="button" disabled={refreshing} onClick={onRefresh} aria-label="Atualizar apuração" className="shrink-0 rounded-full border border-white/10 p-2 text-[#d2c1ff] hover:bg-white/5 disabled:opacity-50"><RefreshCw className={`h-3.5 w-3.5 ${refreshing ? 'animate-spin' : ''}`} /></button></div>
  </section>;

  return <section aria-labelledby="race-title" className="overflow-hidden rounded-2xl border border-white/10 bg-[#171715] shadow-[0_18px_70px_rgba(0,0,0,.16)]">
    <div className="border-b border-white/10 p-3.5 md:p-4">
      <div className="flex flex-wrap items-start justify-between gap-2"><div><p className="mb-1 flex items-center gap-1.5 text-[11px] font-bold tracking-[.1em] text-[#aaa9a3]"><Vote className="h-3.5 w-3.5 text-[#bd9aff]" />RESULTADO OFICIAL · TSE</p><h2 id="race-title" className="text-base font-semibold tracking-tight text-white">{title}</h2></div><span role="status" className="inline-flex items-center gap-1.5 rounded-full border border-white/10 bg-black/20 px-2.5 py-1.5 text-[11px] font-medium text-[#d0cfc9]"><span className={`h-1.5 w-1.5 rounded-full ${data?.state === 'live' && !data.stale ? 'animate-pulse bg-emerald-400' : 'bg-white/35'}`} />{stateLabel}</span></div>
      <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-xs text-[#b0afa8]"><span>{data ? `${number.format(data.sectionsCounted)} de ${number.format(data.sectionsTotal)} seções · ${percent.format(data.percentageCounted)}%` : 'Aguardando o primeiro arquivo oficial'}</span><button hidden={readOnly} type="button" disabled={refreshing} onClick={onRefresh} className="inline-flex items-center gap-1.5 rounded-md px-2 py-1 font-semibold text-[#d2c1ff] transition hover:bg-white/5 disabled:opacity-50"><RefreshCw className={`h-3.5 w-3.5 ${refreshing ? 'animate-spin' : ''}`} />Atualizar</button></div>
      <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-white/10" role="progressbar" aria-label="Seções totalizadas" aria-valuenow={Math.min(100, data?.percentageCounted || 0)} aria-valuemin={0} aria-valuemax={100}><div className="h-full rounded-full bg-[#a581ff] transition-[width] duration-500 motion-reduce:transition-none" style={{ width: `${Math.min(100, Math.max(0, data?.percentageCounted || 0))}%` }} /></div>
    </div>

    {loading && !data && <div role="status" className="p-6 text-center text-sm text-[#c0bfb8]">Consultando os dados oficiais…</div>}
    {unavailable && <p role="alert" className="m-3 rounded-lg border border-amber-200/15 bg-amber-200/5 p-3 text-xs leading-relaxed text-amber-100">O TSE está temporariamente indisponível. Tentaremos novamente.</p>}
    {data?.state === 'pending' && !candidates.length && <p role="status" className="m-3 rounded-lg border border-white/10 bg-black/15 p-3 text-xs leading-relaxed text-[#c5c4bd]">O TSE ainda não disponibilizou resultados oficiais para esta disputa.</p>}
    {data?.stale && <p role="status" className="mx-3 mt-3 rounded-lg border border-amber-200/10 bg-amber-200/5 p-2.5 text-xs text-amber-100">Exibindo a última resposta válida enquanto aguardamos nova atualização.</p>}

    {!!visibleCandidates.length && <div className="divide-y divide-white/[.07] px-3.5">{visibleCandidates.map((candidate) => <article key={candidate.id || candidate.number} className="flex min-w-0 items-center gap-2.5 py-2.5"><ElectionCandidatePhoto candidate={candidate} className="h-9 w-9" /><div className="min-w-0 flex-1"><div className="flex items-baseline justify-between gap-2"><h3 className="truncate text-[13px] font-semibold text-white">{candidate.name}</h3><strong className="shrink-0 text-sm font-semibold tabular-nums" style={{ color: electionCandidateColor(candidate) }}>{percent.format(candidate.percentage)}%</strong></div><div className="mt-0.5 flex items-center justify-between gap-2"><p className="truncate text-[11px] text-[#aaa9a3]">{candidate.party} · {candidate.number}</p><p className="shrink-0 text-[11px] tabular-nums text-[#c5c4bd]">{number.format(candidate.votes)} votos</p></div><div className="mt-1.5 h-1 overflow-hidden rounded-full bg-white/[.08]"><div className="h-full rounded-full transition-[width] duration-500 motion-reduce:transition-none" style={{ width: `${Math.min(100, Math.max(0, candidate.percentage))}%`, background: electionCandidateColor(candidate) }} /></div>{candidate.status && <p className={`mt-1 flex items-center gap-1 text-[11px] ${candidate.elected ? 'font-semibold text-emerald-300' : 'text-[#aaa9a3]'}`}>{candidate.elected && <CheckCircle2 className="h-3 w-3" />}{candidate.status}</p>}</div></article>)}</div>}
    {candidates.length > 4 && <button hidden={readOnly} type="button" onClick={() => setShowAll(value => !value)} className="mx-3.5 my-2 rounded-md px-2 py-1.5 text-[11px] font-semibold text-[#d2c1ff] hover:bg-white/5">{showAll ? 'Mostrar menos' : `Ver todos os ${number.format(candidates.length)} candidatos`}</button>}

    <dl className="grid grid-cols-3 border-t border-white/10 text-center"><div className="px-2 py-2.5"><dt className="text-[11px] text-[#aaa9a3]">Votos válidos</dt><dd className="mt-0.5 text-[13px] font-semibold tabular-nums text-white">{data ? number.format(data.validVotes) : '—'}</dd></div><div className="border-x border-white/10 px-2 py-2.5"><dt className="text-[11px] text-[#aaa9a3]">Brancos</dt><dd className="mt-0.5 text-[13px] font-semibold tabular-nums text-white">{data ? number.format(data.blankVotes) : '—'}</dd></div><div className="px-2 py-2.5"><dt className="text-[11px] text-[#aaa9a3]">Nulos</dt><dd className="mt-0.5 text-[13px] font-semibold tabular-nums text-white">{data ? number.format(data.nullVotes) : '—'}</dd></div></dl>

    <footer className="flex flex-wrap items-center justify-between gap-1.5 border-t border-white/10 px-3.5 py-2.5 text-[11px] text-[#aaa9a3]"><span className="inline-flex items-center gap-1.5"><Clock3 className="h-3 w-3 text-[#b696ff]" />{data?.updatedAt ? `${new Date(data.updatedAt).toLocaleString('pt-BR', { timeZone: 'America/Cuiaba' })} (Cuiabá)` : 'Horário do TSE aguardando divulgação'}{first && second ? ` · diferença ${percent.format(margin)} p.p.` : ''}</span><a href="https://resultados.tse.jus.br/oficial/app/index.html" target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 font-semibold text-[#d2c1ff] hover:text-white">Fonte TSE <ExternalLink className="h-3 w-3" /></a></footer>
  </section>;
}
