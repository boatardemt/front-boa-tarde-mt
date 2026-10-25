import { RefreshCw } from 'lucide-react';
import { ElectionResult, electionCandidateColor } from '../lib/elections';
import ElectionCandidatePhoto from './ElectionCandidatePhoto';
import ElectionRaceDashboard from './ElectionRaceDashboard';

const number = new Intl.NumberFormat('pt-BR');
const percent = new Intl.NumberFormat('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const shortName = (name: string) => /lula/i.test(name) ? 'Lula' : /flavio|flávio/i.test(name) ? 'Flávio' : name;

export default function ElectionVerticalScore({ data, loading, unavailable, refreshing, onRefresh }: {
  data?: ElectionResult; loading: boolean; unavailable: boolean; refreshing: boolean; onRefresh: () => void;
}) {
  const candidates = [...(data?.candidates || [])].sort((a, b) => b.votes - a.votes).slice(0, 2);
  if (!data || candidates.length < 2) return <ElectionRaceDashboard data={data} title="Presidente · Brasil" loading={loading} unavailable={unavailable} refreshing={refreshing} onRefresh={onRefresh} />;
  const [first, second] = candidates;
  const gap = first.votes - second.votes;
  const total = first.votes + second.votes;
  const share = total ? first.votes / total * 100 : 50;
  const status = unavailable || data.stale ? 'Último dado disponível' : data.finished ? 'Apuração finalizada' : data.state === 'pending' ? 'Aguardando apuração' : 'Em apuração';
  return <section aria-label="Placar nacional vertical" className="overflow-hidden rounded-2xl border border-white/10 bg-[#171715]/95 shadow-xl backdrop-blur-xl">
    <header className="flex items-center justify-between gap-2 border-b border-white/10 px-4 py-3">
      <div><h2 className="text-sm font-bold text-white">Presidente · Brasil</h2><p role="status" className="mt-1 text-[10px] text-[#aaa9a3]">{status}</p></div>
      <button type="button" onClick={onRefresh} disabled={refreshing} aria-label="Atualizar placar nacional" className="rounded-full p-2 text-[#aaa9a3] hover:bg-white/10 hover:text-white disabled:opacity-50"><RefreshCw className={`h-3.5 w-3.5 ${refreshing ? 'animate-spin' : ''}`} /></button>
    </header>
    <div className="px-4 py-4">
      <p className="font-serif text-xl leading-tight text-white">{total ? gap ? <><span style={{ color: electionCandidateColor(first) }}>{shortName(first.name)}</span> lidera por <strong className="font-semibold">{number.format(gap)}</strong> votos</> : 'Empate na apuração' : 'Aguardando os primeiros votos'}</p>
      <div className="mt-4 space-y-4">{candidates.map(candidate => <article key={candidate.id || candidate.number}>
        <div className="flex items-center gap-3"><ElectionCandidatePhoto candidate={candidate} className="h-14 w-14" accentColor={electionCandidateColor(candidate)} /><div className="min-w-0"><h3 className="text-lg font-bold text-white">{shortName(candidate.name)}</h3><p className="text-[11px] font-semibold" style={{ color: electionCandidateColor(candidate) }}>{candidate.party} · {candidate.number}</p></div></div>
        <div className="mt-2 flex items-baseline justify-between gap-2"><strong className="text-[32px] leading-tight tabular-nums" style={{ color: electionCandidateColor(candidate) }}>{percent.format(candidate.percentage)}<span className="text-lg">%</span></strong><span className="text-[11px] tabular-nums text-[#c5c4bd]">{number.format(candidate.votes)} votos</span></div>
        <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-white/10"><div className="h-full rounded-full transition-[width] duration-500 motion-reduce:transition-none" style={{ width: `${Math.min(100, Math.max(0, candidate.percentage))}%`, background: electionCandidateColor(candidate) }} /></div>
      </article>)}</div>
      <div className="relative mt-5 pb-4"><div className="flex h-3 overflow-hidden rounded-full bg-white/10" aria-label="Comparação dos votos válidos"><div style={{ width: `${share}%`, background: electionCandidateColor(first) }} /><div style={{ width: `${100 - share}%`, background: electionCandidateColor(second) }} /></div><span className="absolute left-1/2 top-0 h-4 -translate-x-1/2 border-l border-white" /><span className="absolute left-1/2 top-4 -translate-x-1/2 text-[9px] text-[#aaa9a3]">50%</span></div>
    </div>
    <footer className="border-t border-white/10 px-4 py-3"><p className="text-xs text-[#aaa9a3]"><strong className="text-emerald-400">{percent.format(data.percentageCounted)}%</strong> apurado</p><div className="mt-2 h-1 overflow-hidden rounded-full bg-white/10"><div className="h-full bg-emerald-400 transition-[width] duration-500 motion-reduce:transition-none" style={{ width: `${Math.min(100, Math.max(0, data.percentageCounted))}%` }} /></div><p className="mt-2 text-[10px] tabular-nums text-[#aaa9a3]">{number.format(data.sectionsCounted)} de {number.format(data.sectionsTotal)} seções</p></footer>
  </section>;
}
