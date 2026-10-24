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
  const selection = { uf: config.defaultUF, office: [1, 3].includes(config.defaultOffice) ? config.defaultOffice : 1, round: 2, municipality: '' };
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
  const href = `/eleicoes-2026/segundo-turno?${new URLSearchParams({ uf: selection.uf, office: String(selection.office), round: String(selection.round) })}`;

  return <section aria-label="Resumo da apuração eleitoral" className="election-ticker overflow-hidden rounded-xl border border-border bg-surface font-sans">
    <div className="flex flex-wrap items-center lg:flex-nowrap">
      <div className="min-w-0 flex-1 px-3 py-2 lg:w-52 lg:flex-none lg:border-r lg:border-border lg:px-4 lg:py-3">
        <h2 className="text-xs font-bold leading-tight lg:text-sm"><span className="lg:hidden">Eleições 2026</span><span className="hidden lg:inline">{config.title}</span></h2>
        <p className="mt-0.5 text-[11px] text-secondary lg:mt-1">{office} · {selection.uf === 'BR' ? 'Brasil' : selection.uf} · {selection.round}º turno</p>
        <p className="mt-1 hidden items-center gap-1.5 text-[10px] text-secondary lg:flex" role="status"><span className={`h-1.5 w-1.5 rounded-full ${data?.state === 'live' && !old ? 'bg-primary' : 'bg-secondary/50'}`} />{label}{data?.fetchedAt && ` · ${percent.format(data.percentageCounted)}% totalizado`}</p>
      </div>
      <div className="election-ticker-viewport order-3 w-full min-w-0 overflow-hidden border-t border-border lg:order-none lg:flex-1 lg:border-t-0" title={`${office} · ${state}`}>
        {candidates.length ? <div className={`election-ticker-track flex w-max ${paused ? 'election-ticker-paused' : ''}`}>
          {[0, 1].map(copy => <div key={copy} aria-hidden={copy === 1 || undefined} className={`flex shrink-0 items-center gap-3 p-3 lg:gap-6 lg:py-3 lg:pl-4 lg:pr-6 ${copy === 1 ? 'election-ticker-copy' : ''}`}>
            {candidates.map(candidate => <div key={candidate.id || candidate.number} className="election-ticker-candidate flex w-[280px] shrink-0 items-center gap-3 rounded-lg bg-primary/[0.03] p-3 lg:w-auto lg:gap-2.5 lg:rounded-none lg:bg-transparent lg:p-0">
              <ElectionCandidatePhoto candidate={candidate} className="h-14 w-14 lg:h-9 lg:w-9" />
              <div className="min-w-0 flex-1 lg:flex-none"><p className="line-clamp-2 text-sm font-semibold leading-tight lg:max-w-36 lg:truncate lg:text-xs">{candidate.name}</p><p className="mt-1 text-xs text-secondary lg:mt-0 lg:text-[10px]">{candidate.party} · {candidate.number}</p>{(candidate.elected || candidate.status) && <p className={`mt-1 flex items-center gap-1 text-xs lg:mt-0.5 lg:text-[10px] ${candidate.elected ? 'font-semibold text-success' : 'text-secondary'}`}>{candidate.elected && <CheckCircle2 className="h-3 w-3 shrink-0" />}{candidate.status || 'Eleito'}</p>}</div>
              <div className="shrink-0 text-right"><strong className="text-base font-bold tabular-nums text-primary lg:text-sm">{percent.format(candidate.percentage)}%</strong><p className="mt-0.5 text-xs tabular-nums text-secondary lg:text-[10px]">{number.format(candidate.votes)}<span className="block lg:inline"> votos</span></p></div>
            </div>)}
          </div>)}
        </div> : <p className="px-4 py-4 text-xs text-secondary">{results.isLoading ? 'Consultando os resultados…' : failed ? 'Consulta indisponível. Tentaremos novamente.' : 'Aguardando divulgação oficial do TSE.'}</p>}
      </div>
      <div className="flex shrink-0 items-center gap-1 px-3 py-2 lg:border-l lg:border-border lg:py-3">
        {!!candidates.length && <button type="button" onClick={() => setPaused(!paused)} aria-label={paused ? 'Continuar passagem dos resultados' : 'Pausar passagem dos resultados'} className="hidden rounded-md p-2 text-secondary transition hover:bg-primary/5 focus-visible:outline-2 focus-visible:outline-primary lg:inline-flex">{paused ? <Play className="h-3.5 w-3.5" /> : <Pause className="h-3.5 w-3.5" />}</button>}
        <Link to={href} aria-label="Apuração completa" className="inline-flex items-center gap-1.5 rounded-md px-1 py-2 text-xs font-semibold text-primary transition hover:bg-primary/5 lg:bg-primary lg:px-3 lg:text-[11px] lg:text-white lg:hover:bg-primary-light"><span className="lg:hidden">Ver completa</span><span className="hidden lg:inline">Apuração completa</span><ArrowUpRight className="h-3.5 w-3.5" /></Link>
      </div>
    </div>
    <p className="border-t border-border px-3 py-1.5 text-[10px] text-secondary lg:hidden" role="status">{label}{data?.fetchedAt && ` · ${percent.format(data.percentageCounted)}% totalizado`}{!!candidates.length && <span className="float-right">Deslize para ver mais →</span>}</p>
  </section>;
}
