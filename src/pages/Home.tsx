import { useFeed } from '../hooks/useFeed';
import { useCategories, useArticles } from '../lib/store';
import NewsCard from '../components/NewsCard';
import { Link } from 'react-router-dom';
import SEO from '../components/SEO';
import NewsCarousel from '../components/NewsCarousel';
import { Calendar, ChevronLeft, ChevronRight } from 'lucide-react';
import { useEffect, useState, useCallback } from 'react';
import { useQuery } from '@tanstack/react-query';
import { listArticles } from '../services/articleService';
import { Article } from '../types';
import PodcastSection from '../components/PodcastSection';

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
            <div className="text-xl font-black text-[#313131]">{Math.round(clima.current.temperature_2m)}°C</div>
            <div className="text-[10px] text-secondary font-semibold">Cuiabá · {clima.current.relativehumidity_2m}% 💧</div>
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
                <span className="text-xs font-semibold text-[#313131] line-clamp-1 group-hover:text-primary transition-colors">{a.title}</span>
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

  const norm = (s: string) => s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');

  function matchesCategory(a: any, slug: string): boolean {
    const cats: any[] = a.categories || a.categoryList || [];
    // No categories field — can't filter client-side, trust API
    if (!cats.length) return true;
    return cats.some((c: any) =>
      c.slug === slug ||
      (c.slug && norm(c.slug) === norm(slug)) ||
      (c.name && norm(c.name) === norm(slug))
    );
  }

  function interleave<T>(a: T[], b: T[]): T[] {
    const out: T[] = [];
    const max = Math.max(a.length, b.length);
    for (let i = 0; i < max; i++) {
      if (i < a.length) out.push(a[i]);
      if (i < b.length) out.push(b[i]);
    }
    return out;
  }

  const items1 = (q1.data || []).filter((a: any) => matchesCategory(a, section.category1));
  const items2 = isDouble && section.category2
    ? (q2.data || []).filter((a: any) => matchesCategory(a, section.category2!))
    : [];

  const seen = new Set<number>();
  const allItems = (isDouble ? interleave(items1, items2) : items1)
    .filter((a: any) => { if (seen.has(a.id)) return false; seen.add(a.id); return true; })
    .slice(0, 10);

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

  const links = isDouble && section.category2
    ? [
        { label: getSectionTitle(section.category1), href: `/category/${section.category1}` },
        { label: getSectionTitle(section.category2), href: `/category/${section.category2}` },
      ]
    : undefined;

  return (
    <NewsCarousel
      title={title}
      articles={allItems.map(formatArticle)}
      viewAllLink={!links ? `/category/${section.category1}` : undefined}
      viewAllLinks={links}
    />
  );
}

// Carousel hero com setas e dots
function HeroCarousel({ items, renderAuthor }: {
  items: any[];
  renderAuthor: (author: any) => React.ReactNode;
}) {
  const [current, setCurrent] = useState(0);

  const prev = useCallback(() => setCurrent(i => (i - 1 + items.length) % items.length), [items.length]);
  const next = useCallback(() => setCurrent(i => (i + 1) % items.length), [items.length]);

  useEffect(() => {
    if (items.length <= 1) return;
    const t = setInterval(next, 6000);
    return () => clearInterval(t);
  }, [next, items.length]);

  if (items.length === 0) return null;

  const article = items[current];

  return (
    <div className="flex flex-col gap-4">
      {/* Image + overlay */}
      <div className="relative group overflow-hidden rounded-xl border border-border shadow-sm">
        <Link to={`/article/${article.slug || article.id}`} className="block">
          <div className="aspect-[16/9] sm:aspect-[16/9] lg:aspect-[16/10] w-full overflow-hidden bg-[#e8e8e8]">
            {article.image ? (
              <img
                src={article.image}
                alt={article.title}
                className="h-full w-full object-cover transition-transform duration-700 group-hover:scale-105"
              />
            ) : (
              <div className="h-full w-full flex items-center justify-center text-secondary font-medium">{article.category}</div>
            )}
          </div>
          {/* Gradient overlay */}
          <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-black/10 to-transparent" />
          {/* Category badge */}
          <span className="absolute top-3 left-3 rounded bg-primary px-2 py-0.5 text-[10px] font-black uppercase tracking-wider text-white shadow">
            {article.category}
          </span>
          {/* Title on image bottom */}
          <h2 className="absolute bottom-3 left-3 right-3 text-white font-black leading-tight text-base sm:text-xl md:text-2xl line-clamp-2"
            style={{ textShadow: '0 1px 4px rgba(0,0,0,0.8)' }}>
            {article.title}
          </h2>
        </Link>

        {/* Arrows — always visible, over the image */}
        {items.length > 1 && (
          <>
            <button
              onClick={e => { e.preventDefault(); prev(); }}
              className="absolute left-2 top-1/2 -translate-y-1/2 z-10 flex items-center justify-center h-9 w-9 rounded-full bg-black/50 text-white hover:bg-black/70 transition-all backdrop-blur-sm"
              aria-label="Anterior"
            >
              <ChevronLeft className="h-5 w-5" />
            </button>
            <button
              onClick={e => { e.preventDefault(); next(); }}
              className="absolute right-2 top-1/2 -translate-y-1/2 z-10 flex items-center justify-center h-9 w-9 rounded-full bg-black/50 text-white hover:bg-black/70 transition-all backdrop-blur-sm"
              aria-label="Próximo"
            >
              <ChevronRight className="h-5 w-5" />
            </button>
          </>
        )}

        {/* Dots */}
        {items.length > 1 && (
          <div className="absolute bottom-3 right-3 flex gap-1">
            {items.map((_, i) => (
              <button
                key={i}
                onClick={e => { e.preventDefault(); setCurrent(i); }}
                className={`h-1.5 rounded-full transition-all ${i === current ? 'w-5 bg-white' : 'w-1.5 bg-white/50'}`}
                aria-label={`Slide ${i + 1}`}
              />
            ))}
          </div>
        )}
      </div>

      {/* Excerpt + author below image */}
      <div className="flex flex-col gap-3 px-1">
        <p className="text-base leading-relaxed text-secondary font-medium line-clamp-2 hidden sm:block">
          {article.excerpt}
        </p>
        <div className="flex items-center gap-4 text-sm text-secondary border-t border-border/40 pt-3">
          {renderAuthor(article.author)}
          <span className="opacity-30">|</span>
          <div className="flex items-center gap-1.5">
            <Calendar className="w-3.5 h-3.5 opacity-60" />
            <span className="text-xs">{article.date}</span>
          </div>
        </div>
      </div>
    </div>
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
            <div className="aspect-[16/10] w-full rounded-xl bg-[#e8e8e8]" />
            <div className="h-5 w-3/4 rounded bg-[#e8e8e8]" />
            <div className="h-4 w-1/2 rounded bg-[#e8e8e8]" />
          </div>
          <div className="flex flex-col gap-3 rounded-xl border border-border bg-[#f5f5f5] p-5">
            <div className="h-5 w-1/3 rounded bg-[#e8e8e8]" />
            {[1, 2, 3, 4, 5].map(i => (
              <div key={i} className="flex gap-3 border-b border-border py-3 last:border-0">
                <div className="w-16 h-14 rounded bg-[#e8e8e8] shrink-0" />
                <div className="flex-1 flex flex-col gap-1.5">
                  <div className="h-3.5 w-full rounded bg-[#e8e8e8]" />
                  <div className="h-3 w-2/3 rounded bg-[#e8e8e8]" />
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
    image: a.coverImageBase64 || a.coverImage || a.image || '',
    author: a.author,
    categories: a.categories || [],
    publishedAt: a.publishedAt,
  });

  const getSectionTitle = (slug: string) => categories.find(c => c.slug === slug)?.name || slug;

  const allArticlesList = Array.from(
    new Map([...articles, ...(breakingNews as any || [])].filter(Boolean).map((a: any) => [a.id, a])).values()
  );

  // Hero carousel: heroArticle + até 4 recentes
  const heroItems = Array.from(
    new Map(
      [heroArticle, ...allArticlesList].filter(Boolean).map((a: any) => [a.id, a])
    ).values()
  ).slice(0, 5).map(formatArticle);

  // Sidebar por categorias: 1 artigo por categoria, até 6 categorias
  const categoryArticles: any[] = [];
  const seenCats = new Set<string>();
  const seenIds = new Set<string | number>();
  for (const a of allArticlesList) {
    const catName = (a as any).categories?.[0]?.name;
    if (!catName || seenCats.has(catName) || seenIds.has((a as any).id)) continue;
    seenCats.add(catName);
    seenIds.add((a as any).id);
    categoryArticles.push(formatArticle(a));
    if (categoryArticles.length >= 6) break;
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
        <span className="text-xs font-medium text-[#313131]">Por {authorName}</span>
      </div>
    );
  };

  return (
    <div className="flex flex-col gap-12 pt-4">
      <SEO />

      {/* Top Section: Hero Carousel + Sidebar Categorias */}
      <section className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <div className="lg:col-span-2">
          <HeroCarousel items={heroItems} renderAuthor={renderAuthor} />
        </div>

        <div className="flex flex-col gap-4 bg-surface p-5 rounded-2xl border border-border">
          <div className="flex items-center gap-2 px-1">
            <div className="w-2 h-2 rounded-full bg-primary" />
            <h2 className="text-sm font-black uppercase tracking-widest">Por Categoria</h2>
          </div>
          <div className="flex flex-col divide-y divide-border">
            {categoryArticles.map(article => (
              <Link
                key={article.id}
                to={`/article/${article.slug || article.id}`}
                className="group flex items-start gap-3 py-3 first:pt-0 last:pb-0 hover:bg-[#fafafa] -mx-2 px-2 rounded-lg transition-colors"
              >
                {article.image && (
                  <div className="shrink-0 w-16 h-14 rounded-md overflow-hidden bg-[#e8e8e8]">
                    <img src={article.image} alt={article.title} className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300" />
                  </div>
                )}
                <div className="flex-1 min-w-0">
                  <span className="inline-block text-[9px] font-black uppercase tracking-widest text-primary mb-0.5">{article.category}</span>
                  <h4 className="text-xs font-semibold text-[#313131] line-clamp-2 leading-snug group-hover:text-primary transition-colors">
                    {article.title}
                  </h4>
                  <span className="text-[10px] text-secondary mt-0.5 block">{article.date}</span>
                </div>
              </Link>
            ))}
            {categoryArticles.length === 0 && (
              <p className="text-secondary text-sm italic py-4">Nenhuma notícia disponível.</p>
            )}
          </div>
        </div>
      </section>

      {/* Clima + Mais Lidas compacto — só mobile/tablet */}
      <MobileWidgetsStrip articles={articles} />

      {/* Podcast + Instagram */}
      <PodcastSection />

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
