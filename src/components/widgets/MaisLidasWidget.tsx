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
  const { data: top5 = [] } = useQuery({
    queryKey: ['articles-popular'],
    queryFn: fetchPopular,
    staleTime: 5 * 60 * 1000,
    retry: 1,
  });

  if (top5.length === 0) return null;

  return (
    <div className="border-t-2 border-primary pt-3">
      <p className="text-[9px] font-black uppercase tracking-[0.18em] text-secondary mb-3">Mais lidas</p>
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
