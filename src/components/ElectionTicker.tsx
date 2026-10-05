import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import { ArrowUpRight, Pause, Play, CheckCircle2 } from 'lucide-react';
import { ElectionConfig, ELECTION_STATES, electionOffices } from '../lib/elections';
import { fetchElectionResults } from '../services/electionService';
import ElectionCandidatePhoto from './ElectionCandidatePhoto';

const percent = new Intl.NumberFormat('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const number = new Intl.NumberFormat('pt-BR');

export default function ElectionTicker({ config }: { config: ElectionConfig }) {
  const [paused, setPaused] = useState(false);
  const selection = { uf: config.defaultUF, office: config.defaultOffice, round: config.defaultRound, municipality: '' };
  const results = useQuery({
    queryKey: ['election-results', selection.uf, selection.office, selection.round, ''],
    queryFn: ({ signal }) => fetchElectionResults(selection, signal),
    enabled: config.enabled, staleTime: 0, refetchInterval: 30_000,
    refetchIntervalInBackground: false, refetchOnWindowFocus: true, refetchOnReconnect: true, retry: 1,
  });
  const data = results.data;
  const old = results.isError || data?.stale;
  const failed = results.isError || data?.state === 'unavailable';
  const candidates = data?.candidates.slice(0, 6) || [];
  const office = electionOffices(selection.uf, selection.round).find(o => o.code === selection.office)?.name;
  const state = ELECTION_STATES.find(([uf]) => uf === selection.uf)?.[1];
  const label = old && candidates.length ? 'Dados anteriores' : failed ? 'Indisponível' : data?.finished ? 'Finalizada' : data?.state === 'live' ? 'Em apuração' : 'Aguardando';
  const href = `/eleicoes-2026?${new URLSearchParams({ uf: selection.uf, office: String(selection.office), round: String(selection.round) })}`;

  return <section aria-label="Resumo da apuração eleitoral" className="election-ticker overflow-hidden rounded-xl border border-border bg-surface font-sans">
    <div className="flex flex-wrap items-center lg:flex-nowrap">
      <div className="min-w-0 flex-1 px-4 py-3 lg:w-52 lg:flex-none lg:border-r lg:border-border">
        <h2 className="text-sm font-bold leading-tight">{config.title}</h2>
        <p className="mt-1 text-[11px] text-secondary">{office} · {selection.uf === 'BR' ? 'Brasil' : selection.uf} · {selection.round}º turno</p>
        <p className="mt-1 flex items-center gap-1.5 text-[10px] text-secondary" role="status"><span className={`h-1.5 w-1.5 rounded-full ${data?.state === 'live' && !old ? 'bg-primary' : 'bg-secondary/50'}`} />{label}{data?.fetchedAt && ` · ${percent.format(data.percentageCounted)}% totalizado`}</p>
      </div>
      <div className="election-ticker-viewport order-3 w-full min-w-0 overflow-hidden border-t border-border lg:order-none lg:flex-1 lg:border-t-0" title={`${office} · ${state}`}>
        {candidates.length ? <div className={`election-ticker-track flex w-max ${paused ? 'election-ticker-paused' : ''}`}>
          {[0, 1].map(copy => <div key={copy} aria-hidden={copy === 1 || undefined} className={`flex shrink-0 items-center gap-6 py-3 pl-4 pr-6 ${copy === 1 ? 'election-ticker-copy' : ''}`}>
            {candidates.map(candidate => <div key={candidate.id || candidate.number} className="flex shrink-0 items-center gap-2.5">
              <ElectionCandidatePhoto candidate={candidate} className="h-9 w-9" />
              <div className="min-w-0"><p className="max-w-36 truncate text-xs font-semibold">{candidate.name}</p><p className="text-[10px] text-secondary">{candidate.party} · {candidate.number}</p>{(candidate.elected || candidate.status) && <p className={`mt-0.5 flex items-center gap-1 text-[10px] ${candidate.elected ? 'font-semibold text-success' : 'text-secondary'}`}>{candidate.elected && <CheckCircle2 className="h-3 w-3" />}{candidate.status || 'Eleito'}</p>}</div>
              <div className="shrink-0 text-right"><strong className="text-sm font-bold tabular-nums text-primary">{percent.format(candidate.percentage)}%</strong><p className="mt-0.5 text-[10px] tabular-nums text-secondary">{number.format(candidate.votes)} votos</p></div>
            </div>)}
          </div>)}
        </div> : <p className="px-4 py-4 text-xs text-secondary">{results.isLoading ? 'Consultando os resultados…' : failed ? 'Consulta indisponível. Tentaremos novamente.' : 'Aguardando divulgação oficial do TSE.'}</p>}
      </div>
      <div className="flex shrink-0 items-center gap-1 px-3 py-3 lg:border-l lg:border-border">
        {!!candidates.length && <button type="button" onClick={() => setPaused(!paused)} aria-label={paused ? 'Continuar passagem dos resultados' : 'Pausar passagem dos resultados'} className="rounded-md p-2 text-secondary transition hover:bg-primary/5 focus-visible:outline-2 focus-visible:outline-primary">{paused ? <Play className="h-3.5 w-3.5" /> : <Pause className="h-3.5 w-3.5" />}</button>}
        <Link to={href} className="inline-flex items-center gap-1.5 rounded-md bg-primary px-3 py-2 text-[11px] font-semibold text-white transition hover:bg-primary-light">Apuração completa<ArrowUpRight className="h-3.5 w-3.5" /></Link>
      </div>
    </div>
  </section>;
}
