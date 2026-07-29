import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';

const API_BASE = (() => {
  const raw = (import.meta.env.VITE_API_URL ?? '').replace(/\/+$/, '');
  return raw.startsWith('http') ? `${raw}/api` : '/api';
})();

async function fetchPopular() {
  const res = await fetch(`${API_BASE}/articles/popular?limit=5`);
  if (!res.ok) throw new Error('fetch failed');
  return res.json() as Promise<any[]>;
}

export default function MaisLidasWidget() {
  const { data: top5 = [], isLoading, isError } = useQuery({
    queryKey: ['articles-popular'],
    queryFn: fetchPopular,
    staleTime: 5 * 60 * 1000,
    retry: 1,
  });

  // isError shows a distinct message instead of falling into the same
  // "empty" branch as loading — otherwise a genuine fetch failure pulses
  // the skeleton forever, indistinguishable from "still loading".
  if (isError) return (
    <div className="border-t-2 border-primary pt-3">
      <h2 className="text-[9px] font-black uppercase tracking-[0.18em] text-secondary mb-3">Mais lidas</h2>
      <p className="text-xs text-secondary">Não foi possível carregar as mais lidas agora.</p>
    </div>
  );

  if (isLoading || top5.length === 0) return (
    <div className="border-t-2 border-primary pt-3">
      <div className="h-2.5 w-14 bg-[#e8e8e8] rounded animate-pulse mb-3" />
      {[...Array(5)].map((_, i) => (
        <div key={i} className="py-2.5 border-b border-border/60 last:border-0 flex gap-3">
          <div className="w-5 h-5 bg-[#e8e8e8] rounded animate-pulse shrink-0" />
          <div className="flex-1 flex flex-col gap-1.5">
            <div className="h-3 w-full bg-[#e8e8e8] rounded animate-pulse" />
            <div className="h-3 w-2/3 bg-[#e8e8e8] rounded animate-pulse" />
          </div>
        </div>
      ))}
    </div>
  );

  return (
    <div className="border-t-2 border-primary pt-3">
      <h2 className="text-[9px] font-black uppercase tracking-[0.18em] text-secondary mb-3">Mais lidas</h2>
      <div className="flex flex-col">
        {top5.map((a, i) => (
          <Link
            key={a.id}
            to={`/article/${a.slug}`}
            className="group flex gap-3 py-2.5 border-b border-border/60 last:border-0"
          >
            <span className={`shrink-0 text-xl font-black leading-none mt-0.5 tabular-nums ${
              i === 0 ? 'text-primary' : 'text-border'
            }`}>
              {i + 1}
            </span>
            <div className="min-w-0">
              <p className="text-[12px] font-bold leading-snug text-foreground group-hover:text-primary transition-colors line-clamp-2">
                {a.title}
              </p>
              {a.categories?.[0] && (
                <p className="text-[10px] text-secondary mt-0.5">{a.categories[0].name}</p>
              )}
            </div>
          </Link>
        ))}
      </div>
    </div>
  );
}
