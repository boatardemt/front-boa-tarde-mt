import { useFeed } from '../hooks/useFeed';
import { useCategories, useArticles } from '../lib/store';
import NewsCard from '../components/NewsCard';
import { Link } from 'react-router-dom';
import SEO from '../components/SEO';
import NewsCarousel from '../components/NewsCarousel';
import { normalizeArticle } from '../lib/articleAdapter';
import { Calendar } from 'lucide-react';
import { useEffect, useState } from 'react';

export interface HomeSectionConfig {
  id: string;
  type: 'single' | 'double';
  category1: string;
  category2?: string;
  customTitle?: string;
}

export interface HomeLayoutConfig {
  sections: HomeSectionConfig[];
}

export default function Home() {
  const { feed, loading, error } = useFeed();
  const { categories } = useCategories();
  const { articles } = useArticles();
  
  const [homeConfig, setHomeConfig] = useState<HomeLayoutConfig | null>(null);

  useEffect(() => {
    const saved = localStorage.getItem('btmt_home_layout');
    if (saved) {
      try {
        const parsed = JSON.parse(saved);
        if (parsed.sections) {
          setHomeConfig(parsed);
        } else {
          // Migrate legacy
          const migrated: HomeSectionConfig[] = [];
          if (parsed.section1) {
            migrated.push({ id: '1', type: 'single', category1: parsed.section1 });
          }
          if (parsed.section2) {
            migrated.push({ id: '2', type: 'single', category1: parsed.section2 });
          }
          setHomeConfig({ sections: migrated });
        }
      } catch (e) {}
    }
  }, []);

  if (loading && !feed) {
    return (
      <div className="flex flex-col gap-12 animate-pulse mt-8">
        <section className="grid grid-cols-1 gap-8 lg:grid-cols-3">
          <div className="lg:col-span-2 flex flex-col gap-4">
            <div className="aspect-[16/10] w-full rounded-lg bg-surface-container"></div>
            <div className="h-6 w-3/4 rounded bg-surface-container"></div>
            <div className="h-4 w-1/2 rounded bg-surface-container"></div>
          </div>
          <div className="flex flex-col gap-4 rounded-lg border border-border bg-surface-container-low p-6">
            <div className="h-6 w-1/3 rounded bg-surface-container"></div>
            {[1, 2, 3, 4].map((i) => (
              <div key={i} className="flex gap-4 border-b border-border py-4 last:border-0">
                <div className="flex-1 flex flex-col gap-2">
                  <div className="h-4 w-full rounded bg-surface-container"></div>
                  <div className="h-3 w-1/3 rounded bg-surface-container"></div>
                </div>
              </div>
            ))}
          </div>
        </section>
        
        {/* Carousels Skeleton */}
        {[1, 2, 3].map((i) => (
          <div key={i} className="flex flex-col gap-4 mb-4">
            <div className="flex justify-between border-b border-border pb-2">
              <div className="h-6 w-1/4 rounded bg-surface-container"></div>
              <div className="h-4 w-24 rounded bg-surface-container"></div>
            </div>
            <div className="grid grid-cols-1 gap-6 md:grid-cols-3 lg:grid-cols-4 overflow-hidden">
              {[1, 2, 3, 4].map(j => (
                <div key={j} className="flex flex-col gap-2 min-w-[280px]">
                  <div className="aspect-[16/9] w-full rounded-lg bg-surface-container"></div>
                  <div className="h-4 w-3/4 rounded bg-surface-container mt-2"></div>
                  <div className="h-4 w-1/2 rounded bg-surface-container"></div>
                </div>
              ))}
            </div>
          </div>
        ))}
      </div>
    );
  }

  if (error && !feed) {
    return <div className="p-12 text-center text-secondary border border-dashed border-border rounded-xl mt-8">{error}</div>;
  }

  if (!feed) return null;

  const { heroArticle, breakingNews, carousels } = feed;

  // Format backend item to NewsCardArticle
  const formatArticle = (a: any) => ({
    id: a.id,
    title: a.title,
    slug: a.slug,
    excerpt: a.excerpt,
    content: '',
    status: 'published' as const,
    featured: false,
    date: new Date(a.publishedAt || new Date()).toLocaleDateString('pt-BR'),
    category: a.categories?.[0]?.name || 'Notícias',
    image: a.coverImage || a.image || '',
    author: a.author,
    categories: a.categories || [],
    publishedAt: a.publishedAt,
  });

  const getSectionTitle = (slug: string) => categories.find(c => c.slug === slug)?.name || slug;
  
  const getSectionArticles = (slug: string) => {
    const fromArticles = articles.filter(a => a.categories?.some(c => c.slug === slug));
    const flatFeed = breakingNews.concat(carousels.mundoPolitica || [], carousels.cienciaCultura || [], carousels.tecnologiaNegocios || []);
    // merge and dedup by id
    const all = [...fromArticles, ...flatFeed].filter(a => a?.categories?.some((c:any) => c.slug === slug));
    const unique = Array.from(new Map(all.map(item => [item.id, item])).values());
    return unique.slice(0, 10);
  };

  const allArticlesList = Array.from(new Map([...articles, ...(breakingNews as any || [])].filter(Boolean).map((a: any) => [a.id, a])).values());
  const actualHero = heroArticle || allArticlesList[0];
  const heroDisplay = actualHero ? formatArticle(actualHero) : null;
  
  let displayBreakingNews: any[] = breakingNews;
  if (!displayBreakingNews || displayBreakingNews.length === 0) {
    const listToUse = actualHero ? allArticlesList.filter(a => a.id !== actualHero.id) : allArticlesList;
    displayBreakingNews = listToUse.slice(0, 5);
  }

  const renderAuthor = (author: any) => {
    if (!author) return null;
    const authorName = typeof author === 'object' ? author.name : author;
    const authorImg = (typeof author === 'object' && (author.avatarBase64 || author.avatar)) || author.avatarImage;
    
    return (
      <div className="flex items-center gap-2">
        {authorImg ? (
          <img src={authorImg} alt={authorName} className="w-5 h-5 rounded-full object-cover border border-border" />
        ) : (
          <div className="w-5 h-5 rounded-full bg-primary/10 flex items-center justify-center text-[10px] text-primary font-bold">
            {authorName?.[0]?.toUpperCase()}
          </div>
        )}
        <span className="text-sm font-medium text-heading">Por {authorName}</span>
      </div>
    );
  };

  return (
    <div className="flex flex-col gap-12 pt-4">
      <SEO />
      
      {/* Top Section: Hero + Sidebar Recentes */}
      <section className="grid grid-cols-1 gap-10 lg:grid-cols-3">
        <div className="lg:col-span-2">
          {heroDisplay ? (
            <div className="flex flex-col gap-6">
              <NewsCard article={heroDisplay} variant="hero" />
              <div className="flex flex-col gap-4">
                <p className="text-xl leading-relaxed text-secondary font-medium pl-1">
                  {heroDisplay.excerpt}
                </p>
                <div className="flex items-center gap-4 text-sm text-secondary border-t border-border/40 pt-4">
                  {renderAuthor(heroDisplay.author)}
                  <span className="opacity-30">|</span>
                  <div className="flex items-center gap-1.5">
                    <Calendar className="w-3.5 h-3.5 opacity-60" />
                    {heroDisplay.date}
                  </div>
                </div>
              </div>
            </div>
          ) : (
            <div className="bg-surface-container-low aspect-video rounded-2xl flex items-center justify-center border border-border">
              <p className="text-secondary font-medium">Nenhum destaque hoje.</p>
            </div>
          )}
        </div>

        <div className="flex flex-col gap-6 bg-surface-container-low/30 p-6 rounded-2xl border border-border/50">
          <div className="flex items-center gap-2 px-1">
            <div className="w-2 h-2 rounded-full bg-red-600 animate-pulse" />
            <h2 className="text-xl font-black uppercase tracking-tight">Recentes</h2>
          </div>
          <div className="flex flex-col gap-5">
            {displayBreakingNews.map((article: any) => (
              <NewsCard key={article.id} article={formatArticle(article)} variant="compact" />
            ))}
            {displayBreakingNews.length === 0 && <p className="text-secondary text-sm italic">Nenhuma notícia recente.</p>}
          </div>
        </div>
      </section>

      {/* Carousels Sections */}
      {homeConfig?.sections && homeConfig.sections.length > 0 ? (
        homeConfig.sections.map((section) => {
          if (section.type === 'single') {
            const items = getSectionArticles(section.category1);
            if (items.length === 0) return null;
            return (
              <NewsCarousel 
                key={section.id}
                title={section.customTitle || getSectionTitle(section.category1)}
                articles={items.map(formatArticle)} 
                viewAllLink={`/category/${section.category1}`}
              />
            );
          } else {
            // double type
            const items1 = getSectionArticles(section.category1);
            const items2 = section.category2 ? getSectionArticles(section.category2) : [];
            const merged = Array.from(new Map([...items1, ...items2].map(item => [item.id, item])).values())
              // keep only 10 total maybe, or interleave
              .slice(0, 10);
            
            if (merged.length === 0) return null;
            
            const defaultTitle = [getSectionTitle(section.category1), section.category2 ? getSectionTitle(section.category2) : ''].filter(Boolean).join(' & ');
            
            return (
              <NewsCarousel 
                key={section.id}
                title={section.customTitle || defaultTitle}
                articles={merged.map(formatArticle)} 
                viewAllLink={`/category/${section.category1}`}
              />
            );
          }
        })
      ) : (
        <>
          {carousels.mundoPolitica?.length > 0 && (
            <NewsCarousel 
              title="Mundo & Política" 
              articles={carousels.mundoPolitica.map(formatArticle)} 
              viewAllLink="/category/mundo"
            />
          )}

          {carousels.cienciaCultura?.length > 0 && (
            <NewsCarousel 
              title="Ciência & Cultura" 
              articles={carousels.cienciaCultura.map(formatArticle)} 
              viewAllLink="/category/ciencia"
            />
          )}

          {carousels.tecnologiaNegocios?.length > 0 && (
            <NewsCarousel 
              title="Tecnologia & Negócios" 
              articles={carousels.tecnologiaNegocios.map(formatArticle)} 
              viewAllLink="/category/tecnologia"
            />
          )}
        </>
      )}
    </div>
  );
}
