import { useEffect, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { RefreshCw, Search, UserRound, CheckCircle2, ExternalLink } from 'lucide-react';
import { ElectionCandidate, ElectionConfig, ELECTION_STATES, electionOffices, validOffice } from '../lib/elections';
import { fetchElectionMunicipalities, fetchElectionResults } from '../services/electionService';

const number = new Intl.NumberFormat('pt-BR');
const percent = new Intl.NumberFormat('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const field = 'w-full rounded-lg border border-border bg-surface px-3 py-2.5 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-primary/40';

function CandidatePhoto({ candidate }: { candidate: ElectionCandidate }) {
  const [failed, setFailed] = useState(false);
  useEffect(() => setFailed(false), [candidate.photoUrl]);
  return <div className="h-16 w-16 shrink-0 overflow-hidden rounded-xl bg-primary/5 border border-border flex items-center justify-center">
    {candidate.photoUrl && !failed
      ? <img src={candidate.photoUrl} alt={`Foto de ${candidate.name}`} loading="lazy" referrerPolicy="no-referrer" className="h-full w-full object-cover object-top" onError={() => setFailed(true)} />
      : <UserRound className="h-7 w-7 text-secondary" aria-label="Foto não disponível" />}
  </div>;
}

export default function ElectionResults({ config }: { config: ElectionConfig }) {
  const [uf, setUF] = useState(config.defaultUF);
  const [office, setOffice] = useState(config.defaultOffice);
  const [round, setRound] = useState(config.defaultRound);
  const [municipality, setMunicipality] = useState('');
  const [search, setSearch] = useState('');
  const [showAll, setShowAll] = useState(false);
  const selection = { uf, office, round, municipality };
  const offices = electionOffices(uf, round);

  const towns = useQuery({
    queryKey: ['election-municipalities', uf, office, round],
    queryFn: ({ signal }) => fetchElectionMunicipalities(selection, signal),
    enabled: config.enabled && uf !== 'BR', staleTime: 10 * 60_000,
    retry: 1, refetchOnWindowFocus: false,
  });
  const results = useQuery({
    queryKey: ['election-results', uf, office, round, municipality],
    queryFn: ({ signal }) => fetchElectionResults(selection, signal),
    enabled: config.enabled, staleTime: 0, refetchInterval: 30_000,
    refetchIntervalInBackground: false, refetchOnWindowFocus: true, refetchOnReconnect: true,
    retry: 1,
  });
  const data = results.data;
  const failed = results.isError || data?.state === 'unavailable';
  const old = data?.stale || results.isError;
  const hasSnapshot = !!data?.fetchedAt;
  const label = failed ? 'Indisponível' : old ? 'Atualização em espera' : data?.finished ? 'Totalização finalizada' : data?.state === 'live' ? 'Em apuração' : 'Aguardando apuração';
  const normalize = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
  const candidates = (data?.candidates || []).filter(c => normalize(`${c.name} ${c.party} ${c.number}`).includes(normalize(search)));
  const visible = showAll || search ? candidates : candidates.slice(0, 6);
  const scopeName = data?.municipalityName || ELECTION_STATES.find(([code]) => code === uf)?.[1] || uf;

  const changeScope = (nextUF: string, nextRound: number, nextOffice: number) => {
    setUF(nextUF); setRound(nextRound); setOffice(validOffice(nextUF, nextRound, nextOffice));
    setMunicipality(''); setSearch(''); setShowAll(false);
  };

  return <section aria-labelledby="election-heading" className="overflow-hidden rounded-2xl border border-border bg-surface shadow-sm">
    <div className="bg-[#251343] px-5 py-5 text-white md:px-7">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="mb-1 text-[10px] font-bold uppercase tracking-[0.2em] text-[#cbe6df]">Seu voto, o futuro do Brasil</p>
          <h2 id="election-heading" className="text-xl font-black text-white md:text-2xl">{config.title}</h2>
          <p className="mt-1 text-xs text-white/75">Resultados oficiais do TSE · {round}º turno · {scopeName}</p>
        </div>
        <span className="flex items-center gap-2 rounded-full bg-white/10 px-3 py-1.5 text-xs font-bold" role="status">
          <span className={`h-2 w-2 rounded-full ${data?.state === 'live' && !old ? 'bg-[#ffdd65]' : 'bg-white/60'}`} />{label}
        </span>
      </div>
    </div>

    <div className="p-5 md:p-7">
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <label className="text-xs font-bold text-secondary">Abrangência
          <select aria-label="Abrangência da apuração" value={uf} onChange={e => changeScope(e.target.value, round, office)} className={`${field} mt-1`}>
            {ELECTION_STATES.map(([code, name]) => <option key={code} value={code}>{name}</option>)}
          </select>
        </label>
        <label className="text-xs font-bold text-secondary">Cargo
          <select aria-label="Cargo em disputa" value={office} onChange={e => changeScope(uf, round, Number(e.target.value))} className={`${field} mt-1`}>
            {offices.map(o => <option key={o.code} value={o.code}>{o.name}</option>)}
          </select>
        </label>
        <label className="text-xs font-bold text-secondary">Turno
          <select aria-label="Turno da eleição" value={round} onChange={e => changeScope(uf, Number(e.target.value), office)} className={`${field} mt-1`}>
            <option value={1}>1º turno</option><option value={2}>2º turno</option>
          </select>
        </label>
        <label className="text-xs font-bold text-secondary">Município
          <select aria-label="Município da apuração" value={municipality} disabled={uf === 'BR' || towns.isLoading || towns.data?.state !== 'ready'} onChange={e => { setMunicipality(e.target.value); setShowAll(false); }} className={`${field} mt-1 disabled:opacity-60`}>
            <option value="">{uf === 'BR' ? 'Todo o Brasil' : 'Todo o estado'}</option>
            {(towns.data?.data || []).map(t => <option key={t.code} value={t.code}>{t.name}</option>)}
          </select>
        </label>
      </div>
      {uf === 'BR' && <p className="mt-2 text-xs text-secondary">A disputa nacional é para presidente. Selecione um estado para os demais cargos.</p>}
      {uf !== 'BR' && (towns.isError || towns.data?.state === 'unavailable') && <p className="mt-2 text-xs text-secondary">A lista de municípios está temporariamente indisponível. Você pode acompanhar o estado.</p>}

      <div className="mt-5 flex flex-wrap items-center justify-between gap-2 border-t border-border pt-4">
        <div className="flex items-baseline gap-2"><strong className="text-2xl font-black tabular-nums text-foreground">{hasSnapshot ? percent.format(data.percentageCounted) + '%' : '—'}</strong><span className="text-xs text-secondary">das seções totalizadas</span></div>
        <button type="button" disabled={results.isFetching} onClick={() => results.refetch()} className="flex items-center gap-1.5 rounded-lg px-3 py-2 text-xs font-bold text-primary hover:bg-primary/5 disabled:opacity-50"><RefreshCw className={`h-3.5 w-3.5 ${results.isFetching ? 'animate-spin' : ''}`} />Atualizar</button>
      </div>
      <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-primary/10" role="progressbar" aria-label="Seções totalizadas" aria-valuenow={data?.percentageCounted || 0} aria-valuemin={0} aria-valuemax={100}>
        <div className="h-full rounded-full bg-primary transition-all" style={{ width: `${Math.min(100, Math.max(0, data?.percentageCounted || 0))}%` }} />
      </div>
      <p className="mt-2 text-xs text-secondary">{hasSnapshot ? `${number.format(data.sectionsCounted)} de ${number.format(data.sectionsTotal)} seções` : 'Os números serão exibidos assim que o TSE disponibilizar os dados.'}</p>

      {results.isLoading && <div role="status" className="py-10 text-center text-sm text-secondary">Consultando os resultados oficiais…</div>}
      {!results.isLoading && failed && <p role="alert" className="mt-4 rounded-lg bg-amber-50 p-3 text-sm text-amber-900">{hasSnapshot ? 'Não foi possível atualizar. Os números abaixo são da última consulta disponível.' : 'Não foi possível consultar o TSE agora. Tentaremos novamente automaticamente.'}</p>}
      {data?.stale && !results.isError && <p role="status" className="mt-4 rounded-lg bg-amber-50 p-3 text-sm text-amber-900">A atualização do TSE está em espera. Exibindo a última consulta disponível.</p>}
      {!results.isLoading && !failed && data?.state === 'pending' && <p className="mt-4 rounded-lg bg-primary/5 p-4 text-sm text-secondary">{data.message || 'A apuração ainda não começou para esta seleção. Aguarde a divulgação oficial do TSE.'}</p>}

      {!!data?.candidates.length && <>
        <label className="relative mt-5 block"><span className="sr-only">Buscar candidato, número ou partido</span><Search className="absolute left-3 top-3 h-4 w-4 text-secondary" /><input value={search} onChange={e => setSearch(e.target.value)} placeholder="Buscar candidato, número ou partido" className={`${field} pl-9`} /></label>
        <div className="mt-4 grid gap-3 xl:grid-cols-2">
          {visible.map(candidate => <article key={candidate.id || candidate.number} className="flex gap-3 rounded-xl border border-border p-3">
            <CandidatePhoto candidate={candidate} />
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap justify-between gap-x-2 gap-y-1"><h3 className="text-sm font-bold text-foreground">{candidate.name}</h3><strong className="text-base font-black tabular-nums text-primary">{percent.format(candidate.percentage)}%</strong></div>
              <div className="mt-1 flex flex-wrap justify-between gap-1 text-xs text-secondary"><span>{candidate.party} · {candidate.number}</span><span className="tabular-nums">{number.format(candidate.votes)} votos</span></div>
              <div className="mt-2 h-1 overflow-hidden rounded-full bg-primary/10"><div className="h-full bg-primary" style={{ width: `${Math.min(100, Math.max(0, candidate.percentage))}%` }} /></div>
              {candidate.status && <p className={`mt-1.5 flex items-center gap-1 text-[11px] ${candidate.elected ? 'font-bold text-emerald-700' : 'text-secondary'}`}>{candidate.elected && <CheckCircle2 className="h-3 w-3" />}{candidate.status}</p>}
              {candidate.voteDestination && candidate.voteDestination !== 'Válido' && <p className="mt-1 text-[11px] text-secondary">Votos: {candidate.voteDestination}</p>}
            </div>
          </article>)}
        </div>
        {!visible.length && <p className="py-5 text-center text-sm text-secondary">Nenhum candidato encontrado.</p>}
        {!search && candidates.length > 6 && <button type="button" onClick={() => setShowAll(!showAll)} className="mt-4 w-full rounded-lg border border-border py-2.5 text-sm font-bold text-primary">{showAll ? 'Mostrar principais candidatos' : `Ver todos os ${number.format(candidates.length)} candidatos`}</button>}
      </>}

      <div className="mt-5 flex flex-wrap gap-x-5 gap-y-1 border-t border-border pt-4 text-xs text-secondary">
        <span>Votos válidos: {hasSnapshot ? number.format(data.validVotes) : '—'}</span><span>Brancos: {hasSnapshot ? number.format(data.blankVotes) : '—'}</span><span>Nulos: {hasSnapshot ? number.format(data.nullVotes) : '—'}</span>
      </div>
      <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-[11px] text-secondary">
        <span>{data?.updatedAt ? `Atualização do TSE: ${new Date(data.updatedAt).toLocaleString('pt-BR', { timeZone: 'America/Cuiaba' })} (Cuiabá)` : 'Aguardando atualização oficial'} · Consulta automática a cada 30s</span>
        <a href="https://resultados.tse.jus.br/oficial/app/index.html" target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 font-bold text-primary">Fonte: TSE<ExternalLink className="h-3 w-3" /></a>
      </div>
      {office >= 6 && <p className="mt-2 text-[11px] text-secondary">A ordem de votação não determina quem foi eleito. A situação de cada candidatura é informada pelo TSE.</p>}
      {office === 5 && <p className="mt-2 text-[11px] text-secondary">Para senador, os percentuais se referem aos votos, não ao número de eleitores.</p>}
    </div>
  </section>;
}
