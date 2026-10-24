import { Link } from 'react-router-dom';
import { Globe2, House, Maximize2, Minimize2, Share2, Users } from 'lucide-react';

const ALL_OFFICES = [{ code: 1, name: 'Presidente' }, { code: 3, name: 'Governadores' }, { code: 5, name: 'Senado' }, { code: 6, name: 'Deputados' }];
const number = new Intl.NumberFormat('pt-BR');

export default function ElectionHeader({
  uf, office, round, states: _states, viewerCount, fullscreen, onOffice, onUF, onRound, onShare, onFullscreen,
}: {
  uf: string;
  office: number;
  round: number;
  states: readonly (readonly [string, string])[];
  viewerCount: number | null;
  fullscreen: boolean;
  onOffice: (office: number) => void;
  onUF: (uf: string) => void;
  onRound: (round: number) => void;
  onShare: () => void;
  onFullscreen: () => void;
}) {
  const offices = round === 2 ? ALL_OFFICES.filter(item => item.code === 1 || item.code === 3) : ALL_OFFICES;
  const rounds = <div className="flex shrink-0 items-center rounded-full border border-white/10 bg-[#20201f] p-0.5" role="group" aria-label="Turno da eleição">{[1, 2].map(value => <button key={value} type="button" aria-pressed={round === value} onClick={() => onRound(value)} className={`rounded-full px-2.5 py-1.5 text-[11px] font-semibold transition ${round === value ? 'bg-[#3b3937] text-white' : 'text-[#aaa9a3] hover:text-white'}`}>{value}º turno</button>)}</div>;
  const officeTabs = <nav className="flex min-w-0 items-center gap-0.5 overflow-x-auto rounded-full border border-white/10 bg-[#20201f] p-0.5 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden" aria-label="Cargo em disputa">{offices.map(item => <button key={item.code} type="button" aria-pressed={office === item.code} onClick={() => onOffice(item.code)} className={`min-w-0 flex-1 whitespace-nowrap rounded-full px-2 py-1.5 text-center text-[11px] font-semibold transition lg:flex-none lg:shrink-0 lg:px-3 ${office === item.code ? 'bg-[#3b3937] text-white' : 'text-[#aaa9a3] hover:text-white'}`}>{item.name}</button>)}</nav>;
  const exterior = <button type="button" onClick={() => onUF(uf === 'EX' ? 'BR' : 'EX')} aria-pressed={uf === 'EX'} className={`inline-flex shrink-0 items-center gap-1.5 rounded-full border px-3 py-1.5 text-[11px] font-semibold transition ${uf === 'EX' ? 'border-[#b696ff]/70 bg-[#342a46] text-white' : 'border-white/10 bg-[#20201f] text-[#d1d0ca] hover:bg-white/10'}`}><Globe2 className="h-3.5 w-3.5" />Exterior</button>;
  const actions = <div className="flex shrink-0 items-center gap-1.5"><span className="hidden items-center gap-1 text-[11px] text-[#bdbbb5] xl:inline-flex"><Users className="h-3.5 w-3.5" />{viewerCount === null ? '—' : number.format(viewerCount)} online</span><Link to="/" aria-label="Voltar para a página inicial do Boa Tarde MT" title="Página inicial do Boa Tarde MT" className="inline-flex items-center gap-1.5 rounded-full border border-white/10 bg-[#20201f] p-2 text-[#d1d0ca] transition hover:bg-white/10 focus-visible:outline-2 focus-visible:outline-[#b696ff]"><House className="h-4 w-4" /><span className="hidden xl:inline">Início</span></Link><button type="button" onClick={onShare} aria-label="Compartilhar esta apuração" className="rounded-full border border-white/10 bg-[#20201f] p-2 text-[#d1d0ca] transition hover:bg-white/10 focus-visible:outline-2 focus-visible:outline-[#b696ff]"><Share2 className="h-4 w-4" /></button><button type="button" onClick={onFullscreen} aria-label={fullscreen ? 'Sair da tela cheia' : 'Abrir em tela cheia'} className="rounded-full border border-white/10 bg-[#20201f] p-2 text-[#d1d0ca] transition hover:bg-white/10 focus-visible:outline-2 focus-visible:outline-[#b696ff]">{fullscreen ? <Minimize2 className="h-4 w-4" /> : <Maximize2 className="h-4 w-4" />}</button></div>;

  return <header className="absolute inset-x-0 top-0 z-30 border-b border-white/10 bg-[#111110]/95 px-3 py-2 shadow-lg backdrop-blur-xl lg:px-4">
    <div className="flex min-h-9 items-center gap-2 lg:gap-3">
      <Link to="/eleicoes-2026/segundo-turno" className="shrink-0 text-[16px] font-semibold tracking-tight text-white lg:text-lg">Apuração 2026</Link>
      <span className="hidden border-l border-white/10 pl-2 text-[10px] text-[#aaa9a3] md:inline">Boa Tarde MT</span>
      <div className="hidden items-center gap-2 lg:flex">{officeTabs}{rounds}{exterior}</div>
      <div className="ml-auto flex items-center gap-1.5">{actions}</div>
    </div>
    <div className="mt-2 flex min-w-0 flex-col gap-2 lg:hidden">
      {officeTabs}
      <div className="flex items-center justify-between gap-2">{rounds}{exterior}</div>
    </div>
  </header>;
}
