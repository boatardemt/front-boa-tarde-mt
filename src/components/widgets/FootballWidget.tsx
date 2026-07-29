import { useQuery } from '@tanstack/react-query';

const COMPETITIONS: Record<string, { name: string; flag: string; clSpots: number; elSpots: number; relSpots: number }> = {
  'bra.1':          { name: 'Série A',         flag: '🇧🇷', clSpots: 6, elSpots: 2, relSpots: 4 },
  'fifa.world':     { name: 'Copa do Mundo',   flag: '🌍', clSpots: 2, elSpots: 0, relSpots: 0 },
  'eng.1':          { name: 'Premier League',  flag: '🏴󠁧󠁢󠁥󠁮󠁧󠁿', clSpots: 4, elSpots: 2, relSpots: 3 },
  'uefa.champions': { name: 'Champions Lg.',   flag: '⭐', clSpots: 8, elSpots: 8, relSpots: 8 },
  'esp.1':          { name: 'La Liga',         flag: '🇪🇸', clSpots: 4, elSpots: 2, relSpots: 3 },
  'ger.1':          { name: 'Bundesliga',      flag: '🇩🇪', clSpots: 4, elSpots: 2, relSpots: 3 },
  'ita.1':          { name: 'Serie A (ITA)',   flag: '🇮🇹', clSpots: 4, elSpots: 2, relSpots: 3 },
};

interface Stat { name: string; value: number; displayValue?: string }
interface StandingEntry {
  team: { displayName: string; logos?: { href: string }[] };
  stats: Stat[];
  note?: { color?: string; abbreviation?: string };
}

function getStat(stats: Stat[], name: string): string {
  const s = stats.find(s => s.name === name);
  return s?.displayValue ?? s?.value?.toString() ?? '-';
}

function parseEntries(data: any): StandingEntry[] {
  if (!data) return [];
  // ESPN structure: data.children[0].standings (dict, not array) → .entries
  const child = Array.isArray(data.children) ? data.children[0] : null;
  if (child) {
    const standings = child.standings;
    // standings can be a dict { entries: [...] } or an array [{ entries: [...] }]
    if (Array.isArray(standings)) return standings[0]?.entries ?? [];
    if (standings?.entries) return standings.entries;
  }
  // Fallback: top-level standings
  const top = data.standings;
  if (Array.isArray(top)) return top[0]?.entries ?? [];
  if (top?.entries) return top.entries;
  return [];
}

export default function FootballWidget({ competitionCode = 'bra.1' }: { competitionCode?: string }) {
  const comp = COMPETITIONS[competitionCode] ?? COMPETITIONS['bra.1'];

  const { data, isLoading, isError } = useQuery({
    queryKey: ['football-standings', competitionCode],
    queryFn: async () => {
      const res = await fetch(`/api/football/${competitionCode}/standings`);
      if (!res.ok) throw new Error('fetch failed');
      return res.json();
    },
    staleTime: 30 * 60 * 1000,
    retry: 1,
  });

  const entries = parseEntries(data);
  const top10 = entries.slice(0, 10);
  const total = entries.length;

  if (isLoading) {
    return (
      <div className="w-full min-w-0 rounded-lg border border-border bg-surface">
        <div className="flex items-center gap-2 px-3 py-2 border-b border-border bg-[#fafafa]">
          <div className="w-5 h-5 rounded bg-[#e8e8e8] animate-pulse shrink-0" />
          <div className="h-3 w-24 bg-[#e8e8e8] rounded animate-pulse" />
        </div>
        <div className="px-2 py-1 border-b border-border bg-[#f5f5f5]">
          <div className="h-2 w-full bg-[#e8e8e8] rounded animate-pulse" />
        </div>
        {[...Array(10)].map((_, i) => (
          <div key={i} className="flex items-center gap-2 px-2 py-1.5 border-b border-border last:border-0">
            <div className="w-3.5 h-3 bg-[#e8e8e8] rounded animate-pulse" />
            <div className="w-2 h-2 bg-[#e8e8e8] rounded-full animate-pulse" />
            <div className="flex-1 h-3 bg-[#e8e8e8] rounded animate-pulse" />
            <div className="w-5 h-3 bg-[#e8e8e8] rounded animate-pulse" />
          </div>
        ))}
      </div>
    );
  }

  if (isError || top10.length === 0) {
    return (
      <div className="rounded-lg border border-border bg-surface p-4 text-center">
        <span className="text-2xl">⚽</span>
        <p className="text-xs font-bold text-[#313131] mt-1">{comp.name}</p>
        <p className="text-[11px] text-secondary mt-1">Classificação indisponível</p>
      </div>
    );
  }

  return (
    <div className="w-full min-w-0 rounded-lg border border-border bg-surface">
      {/* Header */}
      <div className="flex items-center gap-2 px-3 py-2 border-b border-border bg-[#fafafa]">
        <div className="flex items-center justify-center w-5 h-5 rounded bg-green-600 shrink-0">
          <span className="text-[10px] leading-none">⚽</span>
        </div>
        <div className="flex items-center gap-1 min-w-0">
          <span className="shrink-0 text-sm leading-none">{comp.flag}</span>
          <span className="text-[11px] font-black text-[#313131] truncate leading-tight">{comp.name}</span>
        </div>
      </div>

      {/* Column headers */}
      <div className="grid items-center px-2 py-1 text-[9px] font-black uppercase tracking-wider text-secondary border-b border-border bg-[#f5f5f5]"
        style={{ gridTemplateColumns: '14px 1fr 20px 22px 22px' }}>
        <span>#</span>
        <span className="truncate">Time</span>
        <span className="text-center">PJ</span>
        <span className="text-center">SG</span>
        <span className="text-center">Pts</span>
      </div>

      {/* Rows */}
      <div>
      {top10.map((entry, idx) => {
        const pos = Number(getStat(entry.stats, 'rank')) || idx + 1;
        const gp  = getStat(entry.stats, 'gamesPlayed');
        const gd  = getStat(entry.stats, 'pointDifferential');
        const pts = getStat(entry.stats, 'points');

        let posColor: string | undefined;
        let zoneLabel: string | undefined;
        if (pos <= comp.clSpots) { posColor = '#22c55e'; zoneLabel = 'Libertadores/Champions'; }
        else if (pos <= comp.clSpots + comp.elSpots) { posColor = '#f97316'; zoneLabel = 'Sul-Americana/Europa'; }
        else if (total - pos < comp.relSpots) { posColor = '#ef4444'; zoneLabel = 'Rebaixamento'; }

        return (
          <div
            key={idx}
            className="grid items-center px-2 py-1.5 border-b border-border last:border-0 hover:bg-[#f5f5f5] transition-colors"
            style={{ gridTemplateColumns: '14px 1fr 20px 22px 22px' }}
          >
            <span className="text-[10px] font-bold" style={{ color: posColor ?? '#6b7280' }}>
              {pos}
            </span>
            <div className="flex items-center gap-1 min-w-0">
              <span
                className="inline-block w-2 h-2 rounded-full shrink-0"
                style={{ backgroundColor: posColor ?? '#d1d5db' }}
                aria-hidden="true"
              />
              <span className="text-[11px] font-semibold text-[#313131] truncate">
                {entry.team.displayName}
                {zoneLabel && <span className="sr-only"> — {zoneLabel}</span>}
              </span>
            </div>
            <span className="text-[10px] text-secondary text-center tabular-nums">{gp}</span>
            <span className="text-[10px] text-secondary text-center tabular-nums">{gd}</span>
            <span className="text-[10px] font-black text-[#313131] text-center tabular-nums">{pts}</span>
          </div>
        );
      })}
      </div>

      {/* Legend — the dot/number colors above are otherwise the only cue for
          qualification zones, which fails for colorblind users and anyone
          unfamiliar with the convention. */}
      {(comp.clSpots > 0 || comp.elSpots > 0 || comp.relSpots > 0) && (
        <div className="flex flex-wrap gap-x-3 gap-y-1 px-3 py-2 border-t border-border text-[9px] text-secondary">
          {comp.clSpots > 0 && (
            <span className="flex items-center gap-1">
              <span className="inline-block w-2 h-2 rounded-full shrink-0" style={{ backgroundColor: '#22c55e' }} aria-hidden="true" />
              Libertadores/Champions
            </span>
          )}
          {comp.elSpots > 0 && (
            <span className="flex items-center gap-1">
              <span className="inline-block w-2 h-2 rounded-full shrink-0" style={{ backgroundColor: '#f97316' }} aria-hidden="true" />
              Sul-Americana/Europa
            </span>
          )}
          {comp.relSpots > 0 && (
            <span className="flex items-center gap-1">
              <span className="inline-block w-2 h-2 rounded-full shrink-0" style={{ backgroundColor: '#ef4444' }} aria-hidden="true" />
              Rebaixamento
            </span>
          )}
        </div>
      )}
    </div>
  );
}
