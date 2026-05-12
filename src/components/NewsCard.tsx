import { Link } from 'react-router-dom';

export interface NewsCardArticle {
  id: number | string;
  slug: string;
  title: string;
  excerpt?: string;
  image?: string;
  category?: string;
  date?: string;
  content?: string;
  author?: {
    name: string;
    avatar?: string;
  };
  categories?: any[];
}

interface NewsCardProps {
  article: NewsCardArticle;
  variant?: 'hero' | 'standard' | 'compact' | 'horizontal';
}

export default function NewsCard({ article, variant = 'standard' }: NewsCardProps) {
  if (variant === 'hero') {
    return (
      <Link to={`/article/${article.slug || article.id}`} className="group relative block w-full overflow-hidden rounded-lg shadow-sm border border-border">
        <div className="aspect-[16/10] w-full overflow-hidden bg-surface-container">
          {article.image ? (
            <img
              src={article.image}
              alt={article.title}
              className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
            />
          ) : (
            <div className="h-full w-full flex items-center justify-center text-secondary font-medium tracking-wide">
              {article.category}
            </div>
          )}
        </div>
        <div className="absolute inset-x-0 bottom-0 p-6 text-white">
          <span className="mb-2 inline-block rounded bg-primary px-2 py-0.5 text-xs font-bold uppercase text-white transition-transform group-hover:-translate-y-1 shadow-md">
            {article.category}
          </span>
          <h2 
            className="text-3xl font-black text-black leading-tight md:text-4xl transition-colors group-hover:text-primary-light"
            style={{ textShadow: '2px 2px 4px rgba(255,255,255,0.8), -1px -1px 0 #fff, 1px -1px 0 #fff, -1px 1px 0 #fff, 1px 1px 0 #fff' }}
          >
            {article.title}
          </h2>
        </div>
      </Link>
    );
  }

  if (variant === 'compact') {
    return (
      <Link to={`/article/${article.slug || article.id}`} className="group flex items-start gap-4 border-b border-border py-4 transition-colors last:border-0 hover:bg-surface-container/50 px-2 rounded-lg">
        <div>
          <h4 className="line-clamp-2 text-sm font-semibold transition-colors group-hover:text-primary">
            {article.title}
          </h4>
          <span className="mt-1 text-[11px] text-secondary">
            {article.category} • {article.date}
          </span>
        </div>
      </Link>
    );
  }

  return (
    <Link to={`/article/${article.slug || article.id}`} className="group flex flex-col h-full overflow-hidden rounded-lg border border-border bg-surface transition-all hover:shadow-md">
      <div className="aspect-[16/9] w-full overflow-hidden border-b border-border bg-surface-container">
        {article.image ? (
          <img
            src={article.image}
            alt={article.title}
            loading="lazy"
            className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
          />
        ) : (
          <div className="h-full w-full flex items-center justify-center text-secondary font-medium tracking-wide">
            {article.category}
          </div>
        )}
      </div>
      <div className="flex flex-1 flex-col p-4">
        <span className="mb-1 text-xs font-bold uppercase tracking-wider text-primary">
          {article.category}
        </span>
        <h3 className="mb-2 line-clamp-2 text-lg font-semibold transition-colors group-hover:text-primary">
          {article.title}
        </h3>
        <p className="line-clamp-3 flex-1 text-sm text-secondary">
          {article.excerpt}
        </p>
      </div>
    </Link>
  );
}
