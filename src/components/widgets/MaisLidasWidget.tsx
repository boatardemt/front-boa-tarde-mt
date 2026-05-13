import { Link } from 'react-router-dom';
import { useArticles } from '../../lib/store';

export default function MaisLidasWidget() {
  const { articles } = useArticles();

  const top5 = [...articles]
    .filter(a => (a.viewCount ?? 0) > 0)
    .sort((a, b) => (b.viewCount ?? 0) - (a.viewCount ?? 0))
    .slice(0, 5);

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
