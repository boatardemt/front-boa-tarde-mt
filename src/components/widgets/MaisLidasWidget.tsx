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
    <div className="rounded-xl border border-border bg-surface p-3">
      <p className="text-[10px] font-black uppercase tracking-widest text-primary mb-2">🔥 Mais Lidas</p>
      <div className="flex flex-col gap-2">
        {top5.map((a, i) => (
          <Link key={a.id} to={`/article/${a.slug}`} className="flex gap-2.5 group">
            <span className={`shrink-0 text-sm font-black leading-tight mt-0.5 ${i < 2 ? 'text-primary' : 'text-[#d9d9d9]'}`}>
              {i + 1}
            </span>
            <span className="text-[10px] font-semibold text-[#313131] line-clamp-2 group-hover:text-primary transition-colors leading-relaxed">
              {a.title}
            </span>
          </Link>
        ))}
      </div>
    </div>
  );
}
