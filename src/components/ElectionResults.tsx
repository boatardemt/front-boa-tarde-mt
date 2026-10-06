import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Link, useSearchParams } from 'react-router-dom';
import { RefreshCw, Search, CheckCircle2, ExternalLink, MapPin, Vote, Clock3 } from 'lucide-react';
import { ElectionConfig, ELECTION_STATES, electionOffices, validOffice } from '../lib/elections';
import { fetchElectionMunicipalities, fetchElectionResults } from '../services/electionService';
import ElectionCandidatePhoto from './ElectionCandidatePhoto';
import { candidatePath } from '../lib/electionLinks';

const number = new Intl.NumberFormat('pt-BR');
const percent = new Intl.NumberFormat('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const field = 'w-full rounded-lg border border-border bg-surface px-3 py-2.5 text-sm text-[#313131] focus:outline-none focus:ring-2 focus:ring-primary/30';

export default function ElectionResults({ config }: { config: ElectionConfig }) {
  const [params, setParams] = useSearchParams();
  const uf = ELECTION_STATES.some(([code]) => code === params.get('uf')) ? params.get('uf')! : config.defaultUF;
  const requestedRound = Number(params.get('round'));
  const round = requestedRound === 1 || requestedRound === 2 ? requestedRound : config.defaultRound;
  const office = validOffice(uf, round, Number(params.get('office') || config.defaultOffice));
  const municipality = uf !== 'BR' && /^\d{5}$/.test(params.get('municipality') || '') ? params.get('municipality')! : '';
  const [search, setSearch] = useState('');
  const [showAll, setShowAll] = useState(false);
  const selection = { uf, office, round, municipality };
  const offices = electionOffices(uf, round);
  const officeName = offices.find(o => o.code === office)?.name;

  const towns = useQuery({
    queryKey: ['election-municipalities', uf, office, round],
    queryFn: ({ signal }) => fetchElectionMunicipalities(selection, signal),
    enabled: config.enabled && uf !== 'BR', staleTime: 10 * 60_000, retry: 1, refetchOnWindowFocus: false,
  });
  const results = useQuery({
    queryKey: ['election-results', uf, office, round, municipality],
    queryFn: ({ signal }) => fetchElectionResults(selection, signal),
    enabled: config.enabled, staleTime: 0, refetchInterval: 30_000,
    refetchIntervalInBackground: false, refetchOnWindowFocus: true, refetchOnReconnect: true, retry: 1,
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
  const changeScope = (nextUF: string, nextRound: number, nextOffice: number, nextMunicipality = '') => {
    setParams({ uf: nextUF, office: String(validOffice(nextUF, nextRound, nextOffice)), round: String(nextRound), ...(nextMunicipality ? { municipality: nextMunicipality } : {}) }, { replace: true });
    setSearch(''); setShowAll(false);
  };

  return <section aria-labelledby="election-heading" className="font-sans">
    <header className="mb-6 flex flex-wrap items-start justify-between gap-4">
      <div>
        <p className="mb-2 flex items-center gap-2 text-xs font-semibold text-primary"><Vote className="h-4 w-4" />RESULTADOS OFICIAIS · TSE</p>
        <h1 id="election-heading" className="text-3xl font-black tracking-tight md:text-4xl">Apuração das Eleições 2026</h1>
        <p className="mt-2 text-sm leading-relaxed text-secondary">Acompanhe a apuração e os resultados oficiais de todo o Brasil.</p>
      </div>
      <span className="inline-flex items-center gap-2 rounded-full border border-primary/15 bg-primary/5 px-3 py-2 text-xs font-semibold text-primary" role="status"><span className={`h-1.5 w-1.5 rounded-full bg-primary ${data?.state === 'live' && !old ? 'animate-pulse' : ''}`} />{label}</span>
    </header>

    <div className="rounded-xl border border-border bg-surface">
      <div className="grid gap-3 border-b border-border p-4 sm:grid-cols-3 md:p-5">
        <label className="text-[11px] font-semibold text-secondary">Estado ou Brasil
          <select aria-label="Abrangência da apuração" value={uf} onChange={e => changeScope(e.target.value, round, office)} className={`${field} mt-1.5`}>
            {ELECTION_STATES.map(([code, name]) => <option key={code} value={code}>{name}</option>)}
          </select>
        </label>
        <label className="text-[11px] font-semibold text-secondary">Município
          <select aria-label="Município da apuração" value={municipality} disabled={uf === 'BR' || towns.isLoading || towns.data?.state !== 'ready'} onChange={e => changeScope(uf, round, office, e.target.value)} className={`${field} mt-1.5 disabled:opacity-60`}>
            <option value="">{uf === 'BR' ? 'Todo o Brasil' : 'Todo o estado'}</option>
            {(towns.data?.data || []).map(t => <option key={t.code} value={t.code}>{t.name}</option>)}
          </select>
        </label>
        <label className="text-[11px] font-semibold text-secondary">Turno
          <select aria-label="Turno da eleição" value={round} onChange={e => changeScope(uf, Number(e.target.value), office)} className={`${field} mt-1.5`}><option value={1}>1º turno</option><option value={2}>2º turno</option></select>
        </label>
      </div>
      <div className="flex gap-1 overflow-x-auto p-2" role="group" aria-label="Cargo em disputa">
        {offices.map(o => <button key={o.code} type="button" aria-pressed={office === o.code} onClick={() => changeScope(uf, round, o.code)} className={`shrink-0 rounded-lg px-4 py-2.5 text-xs font-semibold transition focus-visible:outline-2 focus-visible:outline-primary ${office === o.code ? 'bg-primary text-white' : 'text-secondary hover:bg-primary/5 hover:text-primary'}`}>{o.name}</button>)}
      </div>
    </div>
    {uf === 'BR' && <p className="mt-2 text-xs text-secondary">A disputa nacional é para presidente. Escolha um estado para acompanhar os demais cargos.</p>}
    {uf !== 'BR' && (towns.isError || towns.data?.state === 'unavailable') && <p className="mt-2 text-xs text-secondary">A lista de municípios está indisponível no momento. Os resultados do estado continuam disponíveis.</p>}

    <div className="mt-5 rounded-xl border border-primary/15 bg-primary/5 p-5 md:p-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div><p className="mb-1 flex items-center gap-1.5 text-xs text-secondary"><MapPin className="h-3.5 w-3.5" />{scopeName} · {round}º turno</p><h2 className="text-xl font-bold">{officeName}</h2></div>
        <div className="text-right"><strong className="text-3xl font-black tabular-nums text-primary">{hasSnapshot ? percent.format(data.percentageCounted) + '%' : '—'}</strong><p className="text-[11px] text-secondary">das seções totalizadas</p></div>
      </div>
      <div className="mt-4 h-1.5 overflow-hidden rounded-full bg-primary/10" role="progressbar" aria-label="Seções totalizadas" aria-valuenow={data?.percentageCounted || 0} aria-valuemin={0} aria-valuemax={100}><div className="h-full rounded-full bg-primary transition-all" style={{ width: `${Math.min(100, Math.max(0, data?.percentageCounted || 0))}%` }} /></div>
      <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-[11px] text-secondary"><span>{hasSnapshot ? `${number.format(data.sectionsCounted)} de ${number.format(data.sectionsTotal)} seções` : 'Aguardando os primeiros números do TSE'}</span><button type="button" disabled={results.isFetching} onClick={() => results.refetch()} className="inline-flex items-center gap-1.5 rounded-md text-xs font-semibold text-primary disabled:opacity-50"><RefreshCw className={`h-3.5 w-3.5 ${results.isFetching ? 'animate-spin' : ''}`} />Atualizar</button></div>
    </div>

    {results.isLoading && <div role="status" className="py-10 text-center text-sm text-secondary">Consultando os resultados oficiais…</div>}
    {!results.isLoading && failed && <p role="alert" className="mt-4 rounded-lg bg-amber-50 p-3 text-sm text-amber-900">{hasSnapshot ? 'Não foi possível atualizar. Exibindo a última consulta disponível.' : 'Não foi possível consultar o TSE agora. Tentaremos novamente automaticamente.'}</p>}
    {data?.stale && !results.isError && <p role="status" className="mt-4 rounded-lg bg-amber-50 p-3 text-sm text-amber-900">A atualização do TSE está em espera. Exibindo a última consulta disponível.</p>}
    {!results.isLoading && !failed && data?.state === 'pending' && <p className="mt-4 rounded-lg border border-border bg-surface p-5 text-sm text-secondary">{data.message || 'A apuração ainda não começou para esta seleção. Aguarde a divulgação oficial do TSE.'}</p>}

    <div className="mt-7 grid items-start gap-6 xl:grid-cols-[minmax(0,1fr)_240px]">
      <div className="min-w-0">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3"><h2 className="text-lg font-bold">Candidatos <span className="ml-1 text-xs font-normal text-secondary">{data?.candidates.length ? `(${number.format(data.candidates.length)})` : ''}</span></h2>{!!data?.candidates.length && <label className="relative w-full sm:w-64"><span className="sr-only">Buscar candidato, número ou partido</span><Search className="absolute left-3 top-3 h-4 w-4 text-secondary" /><input value={search} onChange={e => setSearch(e.target.value)} placeholder="Nome, número ou partido" className={`${field} pl-9 text-xs`} /></label>}</div>
        <div className="grid gap-3 sm:grid-cols-2">
          {visible.map(candidate => <article key={candidate.id || candidate.number} className="rounded-xl border border-border bg-surface p-4 transition hover:border-primary/30">
            <Link to={`${candidatePath(candidate)}?${new URLSearchParams({ uf, office: String(office), round: String(round), ...(municipality ? { municipality } : {}) })}`} aria-label={`Ver detalhes de ${candidate.name}`} className="block rounded-lg focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-primary">
            <div className="flex items-center gap-3"><ElectionCandidatePhoto candidate={candidate} /><div className="min-w-0 flex-1"><h3 className="text-sm font-bold leading-snug">{candidate.name}</h3><p className="mt-1 text-[11px] text-secondary">{candidate.party} <span className="mx-1 text-border">/</span> {candidate.number}</p></div></div>
            <div className="mt-4 flex flex-wrap items-baseline justify-between gap-1"><strong className="text-2xl font-bold tabular-nums text-primary">{percent.format(candidate.percentage)}<span className="ml-0.5 text-sm">%</span></strong><span className="text-xs tabular-nums text-secondary">{number.format(candidate.votes)} votos</span></div>
            <div className="mt-2 h-1 overflow-hidden rounded-full bg-primary/10"><div className="h-full rounded-full bg-primary" style={{ width: `${Math.min(100, Math.max(0, candidate.percentage))}%` }} /></div>
            {candidate.status && <p className={`mt-3 flex items-center gap-1 text-[11px] ${candidate.elected ? 'font-semibold text-success' : 'text-secondary'}`}>{candidate.elected && <CheckCircle2 className="h-3.5 w-3.5" />}{candidate.status}</p>}
            {candidate.voteDestination && candidate.voteDestination !== 'Válido' && <p className="mt-1 text-[11px] text-secondary">Votos: {candidate.voteDestination}</p>}
            <p className="mt-3 text-xs font-semibold text-primary">Ver detalhes do candidato →</p>
            </Link>
          </article>)}
        </div>
        {!!data?.candidates.length && !visible.length && <p className="py-8 text-center text-sm text-secondary">Nenhum candidato encontrado.</p>}
        {!search && candidates.length > 6 && <button type="button" onClick={() => setShowAll(!showAll)} className="mt-4 w-full rounded-lg border border-border bg-surface py-3 text-xs font-semibold text-primary transition hover:bg-primary/5">{showAll ? 'Mostrar principais candidatos' : `Ver todos os ${number.format(candidates.length)} candidatos`}</button>}
        {office >= 6 && <p className="mt-3 text-[11px] leading-relaxed text-secondary">A ordem de votação não determina quem foi eleito. A situação de cada candidatura é informada pelo TSE.</p>}
        {office === 5 && <p className="mt-3 text-[11px] leading-relaxed text-secondary">Para senador, os percentuais se referem aos votos, não ao número de eleitores.</p>}
      </div>
      <aside className="rounded-xl border border-border bg-surface p-5" aria-label="Panorama da votação">
        <h2 className="mb-5 text-sm font-bold">Panorama da votação</h2>
        <dl className="space-y-4">
          {([['Votos válidos', data?.validVotes], ['Brancos', data?.blankVotes], ['Nulos', data?.nullVotes]] as const).map(([title, value]) => <div key={title} className="flex items-baseline justify-between gap-2 border-b border-border/60 pb-3"><dt className="text-xs text-secondary">{title}</dt><dd className="text-sm font-bold tabular-nums">{hasSnapshot ? number.format(value || 0) : '—'}</dd></div>)}
        </dl>
        <p className="mt-5 flex items-center gap-1.5 text-[11px] font-semibold"><Clock3 className="h-3.5 w-3.5 text-primary" />Última atualização do TSE</p>
        <p className="mt-2 text-xs leading-relaxed text-secondary">{data?.updatedAt ? new Date(data.updatedAt).toLocaleString('pt-BR', { timeZone: 'America/Cuiaba' }) + ' (Cuiabá)' : 'Aguardando divulgação'}</p>
        <p className="mt-3 text-[11px] leading-relaxed text-secondary">Atualização automática a cada 30 segundos. Os números acompanham a divulgação oficial.</p>
        <a href="https://resultados.tse.jus.br/oficial/app/index.html" target="_blank" rel="noopener noreferrer" className="mt-5 inline-flex items-center gap-1.5 text-xs font-semibold text-primary">Fonte: TSE<ExternalLink className="h-3.5 w-3.5" /></a>
      </aside>
    </div>
  </section>;
}
