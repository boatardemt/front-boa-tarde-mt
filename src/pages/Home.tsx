import { useFeed } from '../hooks/useFeed';
import { useCategories, useArticles } from '../lib/store';
import NewsCard from '../components/NewsCard';
import { Link } from 'react-router-dom';
import SEO from '../components/SEO';
import NewsCarousel from '../components/NewsCarousel';
import { Calendar } from 'lucide-react';
import { useEffect, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { listArticles } from '../services/articleService';
import { Article } from '../types';

const WMO_EMOJI: Record<number, string> = {
  0:'☀️',1:'🌤️',2:'⛅',3:'☁️',45:'🌫️',48:'🌫️',
  51:'🌦️',53:'🌦️',55:'🌧️',61:'🌧️',63:'🌧️',65:'🌧️',
  80:'🌦️',81:'🌦️',82:'⛈️',95:'⛈️',96:'⛈️',99:'⛈️',
};

async function fetchClimaHome() {
  const res = await fetch(
    'https://api.open-meteo.com/v1/forecast?latitude=-15.5989&longitude=-56.0949&current=temperature_2m,weathercode,relativehumidity_2m&timezone=America%2FCuiaba'
  );
  return res.json();
}

function MobileWidgetsStrip({ articles }: { articles: Article[] }) {
  const { data: clima } = useQuery({
    queryKey: ['clima'],
    queryFn: fetchClimaHome,
    staleTime: 10 * 60 * 1000,
  });

  const top3 = [...articles]
    .filter(a => (a.viewCount ?? 0) > 0)
    .sort((a, b) => (b.viewCount ?? 0) - (a.viewCount ?? 0))
    .slice(0, 3);

  const hasMaisLidas = top3.length > 0;
  const hasClima = !!clima?.current;

  if (!hasClima && !hasMaisLidas) return null;

  return (
    <div className="xl:hidden flex flex-col sm:flex-row gap-4 border border-border rounded-xl bg-surface p-4">
      {hasClima && (
        <div className="flex items-center gap-3 sm:border-r sm:border-border sm:pr-4 shrink-0">
          <span className="text-2xl">{WMO_EMOJI[clima.current.weathercode] ?? '🌡️'}</span>
          <div>
            <div className="text-xl font-black text-[#313131]">
              {Math.round(clima.current.temperature_2m)}°C
            </div>
            <div className="text-[10px] text-secondary font-semibold">Cuiabá, MT · {clima.current.relativehumidity_2m}% 💧</div>
          </div>
        </div>
      )}

      {hasMaisLidas && (
        <div className="flex-1 min-w-0">
          <p className="text-[10px] font-black uppercase tracking-widest text-primary mb-2">🔥 Mais Lidas</p>
          <div className="flex flex-col gap-1.5">
            {top3.map((a, i) => (
              <Link key={a.id} to={`/article/${a.slug}`} className="flex gap-2 group">
                <span className={`shrink-0 text-sm font-black ${i < 2 ? 'text-primary' : 'text-[#d9d9d9]'}`}>{i + 1}</span>
                <span className="text-xs font-semibold text-[#313131] line-clamp-1 group-hover:text-primary transition-colors">
                  {a.title}
                </span>
              </Link>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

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

function SectionCarousel({
  section,
  formatArticle,
  getSectionTitle,
}: {
  section: HomeSectionConfig;
  formatArticle: (a: any) => any;
  getSectionTitle: (slug: string) => string;
}) {
  const isDouble = section.type === 'double' && !!section.category2;

  const q1 = useQuery({
    queryKey: ['articles', 'section', section.category1],
    queryFn: () => listArticles(1, 20, 'published', false, section.category1),
    enabled: !!section.category1,
    staleTime: Infinity,
  });

  const q2 = useQuery({
    queryKey: ['articles', 'section', section.category2 ?? '__none__'],
    queryFn: () => listArticles(1, 20, 'published', false, section.category2!),
    enabled: isDouble,
    staleTime: Infinity,
  });

  const loading = q1.isLoading || (isDouble && q2.isLoading);

  const allItems = Array.from(
    new Map(
      [...(q1.data || []), ...(isDouble ? q2.data || [] : [])].map((a: any) => [a.id, a])
    ).values()
  ).slice(0, 10);

  const title = section.customTitle ||
    (isDouble && section.category2
      ? `${getSectionTitle(section.category1)} & ${getSectionTitle(section.category2)}`
      : getSectionTitle(section.category1));

  if (loading && allItems.length === 0) {
    return (
      <div className="flex flex-col gap-4">
        <div className="h-6 w-1/4 rounded bg-[#e8e8e8] animate-pulse" />
        <div className="flex gap-6 overflow-hidden">
          {[1, 2, 3].map(i => (
            <div key={i} className="min-w-[280px] aspect-[4/3] rounded-lg bg-[#e8e8e8] animate-pulse flex-none" />
          ))}
        </div>
      </div>
    );
  }

  if (allItems.length === 0) return null;

  return (
    <NewsCarousel
      title={title}
      articles={allItems.map(formatArticle)}
      viewAllLink={`/category/${section.category1}`}
    />
  );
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
          const migrated: HomeSectionConfig[] = [];
          if (parsed.section1) migrated.push({ id: '1', type: 'single', category1: parsed.section1 });
          if (parsed.section2) migrated.push({ id: '2', type: 'single', category1: parsed.section2 });
          setHomeConfig({ sections: migrated });
        }
      } catch {}
    }
  }, []);

  if (loading && !feed) {
    return (
      <div className="flex flex-col gap-12 animate-pulse mt-8">
        <section className="grid grid-cols-1 gap-8 lg:grid-cols-3">
          <div className="lg:col-span-2 flex flex-col gap-4">
            <div className="aspect-[16/10] w-full rounded-lg bg-[#e8e8e8]" />
            <div className="h-6 w-3/4 rounded bg-[#e8e8e8]" />
            <div className="h-4 w-1/2 rounded bg-[#e8e8e8]" />
          </div>
          <div className="flex flex-col gap-4 rounded-lg border border-border bg-[#f5f5f5] p-6">
            <div className="h-6 w-1/3 rounded bg-[#e8e8e8]" />
            {[1, 2, 3, 4].map(i => (
              <div key={i} className="flex gap-4 border-b border-border py-4 last:border-0">
                <div className="flex-1 flex flex-col gap-2">
                  <div className="h-4 w-full rounded bg-[#e8e8e8]" />
                  <div className="h-3 w-1/3 rounded bg-[#e8e8e8]" />
                </div>
              </div>
            ))}
          </div>
        </section>
        {[1, 2, 3].map(i => (
          <div key={i} className="flex flex-col gap-4">
            <div className="flex justify-between border-b border-border pb-2">
              <div className="h-6 w-1/4 rounded bg-[#e8e8e8]" />
              <div className="h-4 w-24 rounded bg-[#e8e8e8]" />
            </div>
            <div className="flex gap-6 overflow-hidden">
              {[1, 2, 3, 4].map(j => (
                <div key={j} className="flex flex-col gap-2 min-w-[280px]">
                  <div className="aspect-[16/9] w-full rounded-lg bg-[#e8e8e8]" />
                  <div className="h-4 w-3/4 rounded bg-[#e8e8e8] mt-2" />
                  <div className="h-4 w-1/2 rounded bg-[#e8e8e8]" />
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

  const allArticlesList = Array.from(
    new Map([...articles, ...(breakingNews as any || [])].filter(Boolean).map((a: any) => [a.id, a])).values()
  );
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
    const authorImg = typeof author === 'object' ? (author.avatarBase64 || author.avatar || author.avatarImage) : null;
    return (
      <div className="flex items-center gap-2">
        {authorImg ? (
          <img src={authorImg} alt={authorName} className="w-5 h-5 rounded-full object-cover border border-border" />
        ) : (
          <div className="w-5 h-5 rounded-full bg-primary/10 flex items-center justify-center text-[10px] text-primary font-bold">
            {authorName?.[0]?.toUpperCase()}
          </div>
        )}
        <span className="text-sm font-medium text-[#313131]">Por {authorName}</span>
      </div>
    );
  };

  return (
    <div className="flex flex-col gap-12 pt-4">
      <SEO />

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
            <div className="bg-background aspect-video rounded-2xl flex items-center justify-center border border-border">
              <p className="text-secondary font-medium">Nenhum destaque hoje.</p>
            </div>
          )}
        </div>

        <div className="flex flex-col gap-6 bg-surface p-6 rounded-2xl border border-border">
          <div className="flex items-center gap-2 px-1">
            <div className="w-2 h-2 rounded-full bg-red-600 animate-pulse" />
            <h2 className="text-xl font-black uppercase tracking-tight">Recentes</h2>
          </div>
          <div className="flex flex-col gap-5">
            {displayBreakingNews.map((article: any) => (
              <NewsCard key={article.id} article={formatArticle(article)} variant="compact" />
            ))}
            {displayBreakingNews.length === 0 && (
              <p className="text-secondary text-sm italic">Nenhuma notícia recente.</p>
            )}
          </div>
        </div>
      </section>

      {/* Clima + Mais Lidas compacto — só mobile/tablet (oculto em xl onde RightSidebar aparece) */}
      <MobileWidgetsStrip articles={articles} />

      {/* Carousels */}
      {homeConfig?.sections && homeConfig.sections.length > 0 ? (
        homeConfig.sections.map(section => (
          <SectionCarousel
            key={section.id}
            section={section}
            formatArticle={formatArticle}
            getSectionTitle={getSectionTitle}
          />
        ))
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
