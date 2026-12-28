import { useState } from 'react';
import { useArticles } from '../lib/store';
import { Link } from 'react-router-dom';
import SEO from '../components/SEO';
import { normalizeArticles } from '../lib/articleAdapter';
import { useIsMobile } from '../hooks/useMediaQuery';

export default function LatestPage() {
  const isMobile = useIsMobile();
  const [visibleCount, setVisibleCount] = useState(9);
  const { articles: rawArticles } = useArticles();
  
  const latestArticles = normalizeArticles(rawArticles).sort((a,b) => b.publishedAt.getTime() - a.publishedAt.getTime());

  const day = (date: Date) => date.toLocaleDateString('pt-BR', {timeZone:'America/Cuiaba', day:'numeric', month:'long', year:'numeric'});
  const handleLoadMore = () => {
    setVisibleCount(prev => prev + 3);
  };

  return (
    <div className="flex flex-col gap-5">
      <SEO
        title="Recentes"
        description="Horário de Cuiabá"
        url="/latest"
      />
      <header className="border-b border-border pb-6">
        <h1 className={`font-semibold leading-tight ${isMobile ? 'text-xl' : 'text-2xl sm:text-3xl md:text-4xl'}`}>Últimas notícias</h1>
        <p className="mt-2 text-secondary">
          Horário de Cuiabá
        </p>
      </header>

      <div className="flex flex-col gap-6">
        {latestArticles.slice(0, visibleCount).map((article, index) => (
          <section key={article.id}>
            {(!index || day(latestArticles[index-1].publishedAt) !== day(article.publishedAt)) &&
              <h2 className="mb-4 text-lg font-semibold">{day(article.publishedAt)}</h2>}
          <div className={`flex gap-4 sm:gap-6 border-b border-border pb-6 last:border-0 last:pb-0 ${isMobile ? 'flex-col' : 'flex-col sm:flex-row'}`}>
             <Link to={`/article/${article.slug}`} className={`group flex flex-col justify-center bg-surface-container rounded-lg items-center text-secondary aspect-video border border-border shrink-0 ${isMobile ? 'w-full' : 'w-full sm:w-1/3'}`}>
                {article.image ? (
                  <img src={article.image} alt={article.title} className="w-full h-full rounded-lg object-cover shadow-sm transition-transform" />
                ) : (
                  <span className="font-semibold text-xs">{article.primaryCategory.name}</span>
                )}
             </Link>
             <div className="flex flex-col justify-center flex-1">
                <div className="mb-2 flex items-center gap-2 text-xs text-secondary">
                  <Link to={`/category/${article.primaryCategory.slug || 'mundo'}`} className="font-semibold text-primary hover:underline">{article.primaryCategory.name}</Link>
                  <span>•</span>
                  <span>{article.publishedAt.toLocaleTimeString('pt-BR',{timeZone:'America/Cuiaba',hour:'2-digit',minute:'2-digit'})}</span>
                </div>
                <h3 className="mb-2 text-2xl font-semibold hover:text-primary transition-colors cursor-pointer">
                  <Link to={`/article/${article.slug}`}>{article.title}</Link>
                </h3>
                <p className="line-clamp-3 text-secondary">{article.excerpt}</p>
             </div>
          </div>
          </section>
        ))}
      </div>
      
      {visibleCount < latestArticles.length && (
        <div className="flex justify-center py-6">
          <button 
            className="flex items-center gap-2 rounded bg-surface-container-low border border-border px-8 py-3 font-semibold transition-colors hover:bg-surface-container"
            onClick={handleLoadMore}
          >
            Carregar Mais
          </button>
        </div>
      )}
    </div>
  );
}
