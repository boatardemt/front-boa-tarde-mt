import { useState } from 'react';
import { useArticles } from '../lib/store';
import { Link } from 'react-router-dom';
import SEO from '../components/SEO';
import { normalizeArticles } from '../lib/articleAdapter';
import { useIsMobile } from '../hooks/useMediaQuery';

export default function LatestPage() {
  const isMobile = useIsMobile();
  const [visibleCount, setVisibleCount] = useState(3);
  const { articles: rawArticles } = useArticles();
  
  const latestArticles = normalizeArticles(rawArticles).sort((a,b) => b.publishedAt.getTime() - a.publishedAt.getTime());

  const handleLoadMore = () => {
    setVisibleCount(prev => prev + 3);
  };

  return (
    <div className="flex flex-col gap-10">
      <SEO
        title="Recentes"
        description="Acompanhe as atualizações mais recentes e importantes de todas as nossas editorias, em tempo real."
        url="/latest"
      />
      <header className="border-b border-border pb-6">
        <h1 className={`font-black leading-tight ${isMobile ? 'text-xl' : 'text-2xl sm:text-3xl md:text-4xl'}`}>Recentes</h1>
        <p className="mt-2 text-secondary">
          Acompanhe as atualizações mais recentes e importantes de todas as nossas editorias, em tempo real.
        </p>
      </header>

      <div className="flex flex-col gap-6">
        {latestArticles.slice(0, visibleCount).map((article) => (
          <div key={article.id} className={`flex gap-4 sm:gap-6 border-b border-border pb-6 last:border-0 last:pb-0 ${isMobile ? 'flex-col' : 'flex-col sm:flex-row'}`}>
             <Link to={`/article/${article.slug}`} className={`group flex flex-col justify-center bg-surface-container rounded-lg items-center text-secondary aspect-video border border-border shrink-0 ${isMobile ? 'w-full' : 'w-full sm:w-1/3'}`}>
                {article.image ? (
                  <img src={article.image} alt={article.title} className="w-full h-full rounded-lg object-cover shadow-sm transition-transform group-hover:scale-[1.02]" />
                ) : (
                  <span className="font-bold tracking-wider uppercase text-xs">{article.primaryCategory.name}</span>
                )}
             </Link>
             <div className="flex flex-col justify-center flex-1">
                <div className="mb-2 flex items-center gap-2 text-xs text-secondary">
                  <Link to={`/category/${article.primaryCategory.slug || 'mundo'}`} className="font-bold uppercase tracking-wider text-primary hover:underline">{article.primaryCategory.name}</Link>
                  <span>•</span>
                  <span>{article.formattedDate}</span>
                </div>
                <h3 className="mb-2 text-2xl font-bold hover:text-primary transition-colors cursor-pointer">
                  <Link to={`/article/${article.slug}`}>{article.title}</Link>
                </h3>
                <p className="line-clamp-3 text-secondary">{article.excerpt}</p>
             </div>
          </div>
        ))}
      </div>
      
      {visibleCount < latestArticles.length && (
        <div className="flex justify-center py-6">
          <button 
            className="flex items-center gap-2 rounded bg-surface-container-low border border-border px-8 py-3 font-bold transition-all hover:bg-surface-container active:scale-95"
            onClick={handleLoadMore}
          >
            Carregar Mais
          </button>
        </div>
      )}
    </div>
  );
}
