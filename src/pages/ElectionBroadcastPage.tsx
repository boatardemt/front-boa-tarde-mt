import { useEffect, useRef, useState, type ReactNode } from 'react';
import { useParams, useSearchParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import SEO from '../components/SEO';
import ElectionMap from '../components/ElectionMap';
import ElectionRaceDashboard from '../components/ElectionRaceDashboard';
import { ElectionHistoryPanel, LatestUpdatesPanel, LocalAreaPanel, StateMark } from '../components/ElectionBroadcastPanels';
import { ELECTION_STATES, electionCandidateColor } from '../lib/elections';
import { SCREENS, REGIONS, aggregateRegion, closeRaces, appendHistory, resultKey, runoffMap, isRunoff, hasVotes, type Screen, type BroadcastSnapshot, type BroadcastSelection } from '../lib/electionBroadcast';
import { fetchElectionMap, fetchElectionResults } from '../services/electionService';

const local = Boolean((window as Window & { __BROADCAST_LOCAL__?: boolean }).__BROADCAST_LOCAL__);
const number = new Intl.NumberFormat('pt-BR');
const percent = new Intl.NumberFormat('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

// Fit the original panels to the canvas without changing their CSS or typography.
function PanelStage({ children, width = 600 }: { children: ReactNode; width?: number }) {
  const host = useRef<HTMLDivElement>(null);
  const panel = useRef<HTMLDivElement>(null);
  const [scale, setScale] = useState(1);
  useEffect(() => {
    const observer = new ResizeObserver(() => {
      if (host.current && panel.current) setScale(Math.min(host.current.clientWidth / width, host.current.clientHeight / Math.max(1, panel.current.offsetHeight), 4));
    });
    if (host.current) observer.observe(host.current);
    if (panel.current) observer.observe(panel.current);
    return () => observer.disconnect();
  }, [width]);
  return <div ref={host} className="relative flex h-full min-h-0 w-full items-center justify-center overflow-hidden"><div ref={panel} style={{ width, flexShrink: 0, transform: `scale(${scale})` }} className="pointer-events-none">{children}</div></div>;
}

export default function ElectionBroadcastPage() {
  const { screen: rawScreen } = useParams();
  const [params] = useSearchParams();
  const validScreen = Object.hasOwn(SCREENS, rawScreen || '');
  const screen = (validScreen ? rawScreen : 'placar') as Screen;
  const controller = useQuery({ queryKey: ['broadcast-controller'], enabled: local,
    queryFn: async ({ signal }) => { const r = await fetch('/broadcast/snapshot', { signal, cache: 'no-store' }); if (!r.ok) throw new Error('Controlador indisponível'); return r.json() as Promise<BroadcastSnapshot>; },
    refetchInterval: 1000, refetchIntervalInBackground: true, retry: 1,
  });
  const fallbackUF = screen === 'mato-grosso' ? 'MT' : ['capitais', 'estados'].includes(screen) ? 'MT' : screen === 'governadores' ? 'AC' : 'BR';
  const requestedUF = params.get('uf') || fallbackUF;
  const selection: BroadcastSelection = controller.data?.selections[screen] || {
    uf: ELECTION_STATES.some(([code]) => code === requestedUF) ? requestedUF : fallbackUF,
    office: screen === 'governadores' ? 3 : 1, municipality: /^\d{5}$/.test(params.get('municipality') || '') ? params.get('municipality')! : screen === 'capitais' ? '90670' : '',
    municipalityName: params.get('municipalityName')?.slice(0, 80) || (screen === 'capitais' ? 'Cuiabá' : undefined), region: params.get('regiao') || 'Centro-Oeste',
  };
  const selectionKey = resultKey(selection);
  const results = useQuery({ queryKey: ['broadcast-results', selectionKey], enabled: !local && !['mapa', 'atualizacoes', 'regioes', 'disputas'].includes(screen),
    queryFn: ({ signal }) => fetchElectionResults({ ...selection, round: 2 }, signal), refetchInterval: 30_000, refetchIntervalInBackground: true, retry: 1,
  });
  const mapQuery = useQuery({ queryKey: ['broadcast-map'], enabled: !local && ['mapa', 'atualizacoes', 'regioes', 'disputas'].includes(screen),
    queryFn: ({ signal }) => fetchElectionMap({ uf: 'BR', office: 1, round: 2 }, signal), refetchInterval: 60_000, refetchIntervalInBackground: true, retry: 1,
  });
  const rawResult = local ? controller.data?.results[selectionKey] || (selection.uf === 'BR' && selection.office === 1 ? controller.data?.national : undefined) : results.data;
  const data = isRunoff(rawResult) && rawResult?.uf === selection.uf && rawResult.office === selection.office && rawResult.municipality === selection.municipality ? rawResult : undefined;
  const map = runoffMap(local ? controller.data?.map : mapQuery.data);
  const [history, setHistory] = useState<BroadcastSnapshot['history']>([]);
  useEffect(() => { if (!local && screen === 'evolucao') setHistory(old => appendHistory(old, data)); }, [data, screen]);
  const stateName = ELECTION_STATES.find(([code]) => code === selection.uf)?.[1] || selection.uf;
  const title = `${selection.office === 3 ? 'Governador' : 'Presidente'} · ${selection.municipalityName || stateName}`;
  const failed = local ? controller.isError || Boolean(controller.data?.error) : results.isError || mapQuery.isError;
  const countedAreas = map?.areas.filter(area => area.available && area.candidates.some(candidate => candidate.votes > 0)) || [];
  const updated = hasVotes(data) ? data?.updatedAt : countedAreas.length ? countedAreas.map(area => area.updatedAt).filter(Boolean).sort().at(-1) || map?.updatedAt : undefined;
  const race = (result = data, label = title) => <ElectionRaceDashboard readOnly data={result} title={label} loading={!local && results.isLoading} unavailable={failed} refreshing={false} onRefresh={() => {}} />;
  let content: ReactNode;
  if (!validScreen) content = <PanelStage><p role="alert">Tela não encontrada.</p></PanelStage>;
  else if (screen === 'mapa') content = <div className="relative h-full w-full"><ElectionMap broadcast uf="BR" office={1} round={2} result={map} selectedMunicipality="" selectedMunicipalityId="" towns={[]} onSelectUF={() => {}} onSelectMunicipality={() => {}} /><div className="pointer-events-none absolute bottom-2 left-4 flex gap-5 rounded-xl border border-white/10 bg-[#171715]/95 p-3 text-lg">{[['PL', 'Flávio Bolsonaro'], ['PT', 'Lula']].map(([party, name]) => <span key={party} className="flex items-center gap-2"><span className="h-3 w-3 rounded-full" style={{ background: electionCandidateColor({ id: party, party, number: '', name }) }} />{name}</span>)}<span className="text-[#aaa9a3]">Cinza: sem votos ou empate</span></div></div>;
  else if (screen === 'atualizacoes') {
    const snapshot = local && controller.data?.updates.length ? { ...map!, uf: 'BR', office: 1, round: 2, state: 'ready' as const, completed: controller.data.updates.length, total: controller.data.updates.length, scope: 'states' as const, areas: controller.data.updates } : map;
    content = <PanelStage width={560}><LatestUpdatesPanel snapshot={snapshot} uf="BR" /></PanelStage>;
  } else if (screen === 'evolucao') content = <PanelStage><ElectionHistoryPanel points={local ? controller.data?.history || [] : history} title="Presidente · Brasil · 2º turno" /></PanelStage>;
  else if (screen === 'regioes') {
    const region = REGIONS.find(r => r.name === selection.region) || REGIONS[0];
    const aggregate = aggregateRegion(map, region.codes);
    const coverage = map?.areas.filter(a => region.codes.includes(a.uf) && a.available).length || 0;
    content = <PanelStage>{race(aggregate, `Presidente · ${region.name}`)}<p className="mt-3 text-xs text-[#aaa9a3]">{coverage} de {region.codes.length} UFs com dados · {coverage < region.codes.length ? 'cobertura parcial' : 'cobertura completa'}</p></PanelStage>;
  } else if (screen === 'disputas') content = <PanelStage width={680}><section className="rounded-2xl border border-white/10 bg-[#171715]/95 p-3.5 shadow-xl"><h2 className="text-sm font-semibold">Estados com menor diferença</h2><p className="mb-3 text-[10px] text-[#aaa9a3]">Apuração parcial · diferença em %</p>{closeRaces(map).map(area => <div key={area.uf} className="flex items-center gap-3 border-t border-white/10 py-2"><StateMark code={area.uf} /><div className="min-w-0 flex-1"><p className="text-xs font-semibold">{area.name}</p><p className="text-[10px]" style={{ color: electionCandidateColor(area.candidates[0]) }}>{area.margin === 0 ? 'Empate' : `${area.candidates[0].name} lidera`}</p></div><div className="text-right text-xs tabular-nums"><strong>{percent.format(area.margin)}%</strong><p className="text-[10px] text-[#aaa9a3]">{percent.format(area.percentageCounted)}% apurado</p></div></div>)}{!closeRaces(map).length && <p className="py-4 text-xs text-[#aaa9a3]">Aguardando votos oficiais do segundo turno.</p>}</section></PanelStage>;
  else if (['estados', 'capitais', 'mato-grosso'].includes(screen)) content = <PanelStage><LocalAreaPanel uf={selection.uf} stateName={stateName} municipalityName={selection.municipalityName} data={data} towns={0} showZones={false} zonesLoading={false} zonesUnavailable={false} /></PanelStage>;
  else content = <PanelStage>{race()}<p className="mt-3 text-xs text-[#aaa9a3]">{data?.candidates.length >= 2 ? `Diferença: ${number.format(Math.abs(data.candidates[0].votes - data.candidates[1].votes))} votos` : 'Aguardando divulgação oficial'}</p></PanelStage>;
  return <div className="flex h-screen w-screen flex-col overflow-hidden bg-[#10100f] font-sans text-white">
    <SEO title={`${SCREENS[screen]} · 2º turno 2026`} noindex />
    <header className="flex shrink-0 items-center justify-between border-b border-white/10 bg-[#171715]/95 px-8 py-4"><div><h1 className="text-2xl font-semibold text-white">{SCREENS[screen]}</h1><p className="text-sm text-[#aaa9a3]">{controller.data?.rehearsal ? 'ENSAIO DE CENAS · DADOS REAIS · NÃO INDICA INÍCIO DA APURAÇÃO' : 'Eleições 2026 · 2º turno · Boa Tarde MT'}</p></div><span className="text-lg text-[#aaa9a3]">Dados oficiais · TSE</span></header>
    <main className="min-h-0 flex-1 overflow-hidden p-6">{content}</main>
    <footer className="flex shrink-0 justify-between border-t border-white/10 px-8 py-3 text-sm text-[#aaa9a3]"><span>{failed ? 'Conexão indisponível · mantendo últimos dados válidos' : data?.stale || map?.areas.some(a => a.stale) ? 'Dados anteriores · aguardando atualização' : 'Acompanhamento da apuração oficial'}</span><span>{updated ? `Arquivo TSE: ${new Date(updated).toLocaleString('pt-BR', { timeZone: 'America/Cuiaba' })} (Cuiabá)` : 'Aguardando publicação dos dados oficiais do segundo turno'}</span></footer>
  </div>;
}
