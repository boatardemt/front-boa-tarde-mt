import { useEffect } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { ArrowLeft, CheckCircle2, ExternalLink, RefreshCw } from 'lucide-react';
import SEO from '../components/SEO';
import ElectionCandidatePhoto from '../components/ElectionCandidatePhoto';
import { ELECTION_STATES, electionOffices, validOffice } from '../lib/elections';
import { fetchElectionResults } from '../services/electionService';
import { candidateKey, candidatePath } from '../lib/electionLinks';

const number = new Intl.NumberFormat('pt-BR');
const percent = new Intl.NumberFormat('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

export default function ElectionCandidatePage() {
  const { candidateId } = useParams();
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const uf = ELECTION_STATES.some(([code]) => code === params.get('uf')) ? params.get('uf')! : 'BR';
  const round = params.get('round') === '2' ? 2 : 1;
  const office = validOffice(uf, round, Number(params.get('office')));
  const municipality = uf !== 'BR' && /^\d{5}$/.test(params.get('municipality') || '') ? params.get('municipality')! : '';
  const selection = { uf, office, round, municipality };
  const query = new URLSearchParams({ uf, office: String(office), round: String(round), ...(municipality ? { municipality } : {}) });
  const back = `/eleicoes-2026/segundo-turno?${query}`;
  const results = useQuery({
    queryKey: ['election-results', uf, office, round, municipality],
    queryFn: ({ signal }) => fetchElectionResults(selection, signal),
    staleTime: 0, refetchInterval: 30_000, refetchIntervalInBackground: false, retry: 1,
  });
  const data = results.data;
  const candidate = data?.candidates.find(c => (c.id || c.number) === candidateKey(candidateId || ''));
  const canonical = candidate ? `${candidatePath(candidate)}?${query}` : `/eleicoes-2026/candidato/${encodeURIComponent(candidateId || '')}?${query}`;
  useEffect(() => {
    if (candidate && window.location.pathname !== candidatePath(candidate)) navigate(canonical, { replace: true });
  }, [candidate, canonical, navigate]);
  const unavailable = results.isError || data?.state === 'unavailable';
  const scope = data?.municipalityName || ELECTION_STATES.find(([code]) => code === uf)?.[1];
  const officeName = electionOffices(uf, round).find(o => o.code === office)?.name;

  return <div className="mx-auto max-w-4xl font-sans">
    <SEO title={candidate ? `${candidate.name} · Eleições 2026` : 'Candidato · Eleições 2026'} description={candidate ? `${candidate.party} · ${officeName} · ${scope} · ${round}º turno. ${number.format(candidate.votes)} votos (${percent.format(candidate.percentage)}%). Dados oficiais do TSE.` : 'Votos e informações da candidatura na divulgação oficial do TSE.'} image={candidate?.photoUrl || undefined} imageAlt={candidate ? `Foto de ${candidate.name}` : undefined} url={canonical} />
    <Link to={back} className="mb-6 inline-flex items-center gap-2 text-xs font-semibold text-secondary hover:text-primary"><ArrowLeft className="h-4 w-4" />Voltar para a apuração</Link>
    <p className="mb-2 text-xs font-semibold text-primary">ELEIÇÕES 2026 · DADOS OFICIAIS DO TSE</p>
    {results.isLoading ? <div role="status" className="rounded-xl border border-border bg-surface p-8 text-sm text-secondary">Consultando a candidatura…</div> : <>
      {(unavailable || data?.stale) && <p role="alert" className="mb-4 rounded-lg bg-amber-50 p-4 text-sm text-amber-900">{candidate ? 'Atualização indisponível. Exibindo a última consulta disponível.' : 'Não foi possível consultar os dados agora. Tentaremos novamente automaticamente.'}</p>}
      {candidate ? <>
        <header className="flex items-center gap-4 rounded-xl border border-border bg-surface p-5 md:gap-6 md:p-8">
          <ElectionCandidatePhoto candidate={candidate} className="h-20 w-20 md:h-28 md:w-28" />
          <div className="min-w-0"><h1 className="break-words text-2xl font-black md:text-3xl">{candidate.name}</h1><p className="mt-2 text-sm text-secondary">{candidate.party} · Número {candidate.number}</p><p className="mt-1 text-sm text-secondary">{officeName} · {round}º turno</p>
            <p className={`mt-3 flex items-center gap-1.5 text-sm ${candidate.elected ? 'font-semibold text-success' : 'text-secondary'}`}>{candidate.elected && <CheckCircle2 className="h-4 w-4 shrink-0" />}{candidate.status || (candidate.elected ? 'Eleito' : 'Situação ainda não informada pelo TSE')}</p>
          </div>
        </header>
        <div className="mt-5 grid gap-4 sm:grid-cols-2">
          <div className="rounded-xl border border-primary/15 bg-primary/5 p-6"><p className="text-sm text-secondary">Votos em {scope}</p><strong className="mt-2 block text-4xl font-black tabular-nums text-primary">{number.format(candidate.votes)}</strong></div>
          <div className="rounded-xl border border-border bg-surface p-6"><p className="text-sm text-secondary">Percentual de votos</p><strong className="mt-2 block text-4xl font-black tabular-nums text-primary">{percent.format(candidate.percentage)}%</strong></div>
        </div>
        <section className="mt-5 rounded-xl border border-border bg-surface p-5 md:p-6" aria-labelledby="candidate-details">
          <h2 id="candidate-details" className="text-lg font-bold">Informações da candidatura</h2>
          <dl className="mt-4 grid gap-4 sm:grid-cols-2">{[['Nome na urna', candidate.name], ['Partido', candidate.party], ['Número', candidate.number], ['Cargo', officeName], ['Abrangência dos votos', scope], ['Turno', `${round}º turno`], ['Situação dos votos', candidate.voteDestination || 'Não informada'], ['Seções totalizadas', `${percent.format(data!.percentageCounted)}%`]].map(([label, value]) => <div key={label} className="border-b border-border/60 pb-3"><dt className="text-xs text-secondary">{label}</dt><dd className="mt-1 break-words text-sm font-semibold">{value}</dd></div>)}</dl>
          <p className="mt-5 text-xs leading-relaxed text-secondary">Os votos correspondem à abrangência e ao turno selecionados. A situação eleitoral é informada pelo TSE.</p>
        </section>
      </> : !unavailable && <section className="rounded-xl border border-border bg-surface p-6"><h1 className="text-xl font-bold">{data?.state === 'pending' ? 'Aguardando divulgação da candidatura' : 'Candidato não encontrado nesta seleção'}</h1><p className="mt-2 text-sm text-secondary">Volte à apuração para escolher um candidato nesta abrangência e turno.</p></section>}
      <footer className="mt-5 flex flex-wrap items-center justify-between gap-4 text-xs text-secondary">
        <p>Atualização do TSE: {data?.updatedAt ? new Date(data.updatedAt).toLocaleString('pt-BR', { timeZone: 'America/Cuiaba' }) + ' (Cuiabá)' : 'Aguardando divulgação'}<span className="mt-1 block">Consulta automática a cada 30 segundos.</span></p>
        <button type="button" disabled={results.isFetching} onClick={() => results.refetch()} className="inline-flex items-center gap-1.5 font-semibold text-primary disabled:opacity-50"><RefreshCw className={`h-4 w-4 ${results.isFetching ? 'animate-spin' : ''}`} />Atualizar</button>
        <a href="https://resultados.tse.jus.br/oficial/app/index.html" target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1.5 font-semibold text-primary">Fonte: TSE<ExternalLink className="h-4 w-4" /></a>
      </footer>
    </>}
  </div>;
}
