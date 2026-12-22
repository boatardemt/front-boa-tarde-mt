import { useFeed } from '../hooks/useFeed';
import { useCategories, useArticles, useListings } from '../lib/store';
import NewsCard from '../components/NewsCard';
import { imgSrc, imgSrcSet } from '../lib/imgUtils';
import { Link } from 'react-router-dom';
import SEO from '../components/SEO';
import NewsCarousel from '../components/NewsCarousel';
import { Calendar, ChevronLeft, ChevronRight, Play, Pause } from 'lucide-react';
import { useEffect, useState, useCallback, useRef } from 'react';
import { useQuery, useQueries } from '@tanstack/react-query';
import { useConfig } from '../lib/configService';
import { listArticles } from '../services/articleService';
import PodcastSection, { PodcastSectionSkeleton } from '../components/PodcastSection';
import BannerSlot from '../components/BannerSlot';
import { useIsMobile } from '../hooks/useMediaQuery';
import ShareButton from '../components/ShareButton';
import ImgWithSkeleton from '../components/ImgWithSkeleton';
import ElectionTicker from '../components/ElectionTicker';
import { readElectionConfig } from '../lib/elections';


export interface HomeSectionConfig {
  id: string;
  type: 'single' | 'double' | 'crime' | 'sales';
  category1: string;
  category2?: string;
  customTitle?: string;
}

export interface HomeLayoutConfig {
  sections: HomeSectionConfig[];
}

const SITE_URL = import.meta.env.VITE_SITE_URL || 'https://www.boatardemt.com';

function fmtDate(raw: string | null | undefined): string {
  if (!raw) return '';
  // truncate fractional seconds to 3 digits (JS Date only handles up to ms)
  const sanitized = String(raw).replace(/(\.\d{3})\d+/, '$1');
  const d = new Date(sanitized);
  if (isNaN(d.getTime())) return String(raw);
  return d.toLocaleString('pt-BR', {
    timeZone: 'America/Cuiaba',
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).replace(',', ' ·');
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

function CrimeSectionBlock({
  items,
  title,
  categorySlug,
}: {
  items: any[];
  title: string;
  categorySlug: string;
}) {
  if (items.length === 0) return null;
  const [featured, ...rest] = items.slice(0, 5);

  return (
    <div className="rounded-xl overflow-hidden bg-surface text-zinc-800 border border-border">
      {/* Header */}
      <div className="flex flex-wrap gap-2 px-4 py-3 border-b border-border items-center justify-between">
        <div className="flex items-center gap-2 min-w-0">
          <h2 className="text-xl font-semibold">{title}</h2>
        </div>
        <Link
          to={`/category/${categorySlug}`}
          className="text-[13px] font-semibold text-zinc-600 hover:text-zinc-900 transition-colors shrink-0"
          aria-label={`Ver tudo em ${title}`}
        >
          Ver todas →
        </Link>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-0">
        {/* Featured */}
        <Link
          to={`/article/${featured.slug || featured.id}`}
          className="group relative block overflow-hidden border-b md:border-b-0 md:border-r border-zinc-300"
        >
          <div className="aspect-[16/10] w-full overflow-hidden bg-zinc-300">
            {featured.image ? (
              <ImgWithSkeleton
                src={imgSrc(featured.image, 600)}
                srcSet={imgSrcSet(featured.image, [400, 600, 800])}
                sizes="(max-width: 768px) 100vw, 500px"
                alt={featured.title}
                width={800}
                height={500}
                loading="lazy"
                decoding="async"
                className="h-full w-full object-cover opacity-80 group-hover:opacity-100 transition-[opacity,transform] duration-500"
              />
            ) : (
              <div className="h-full w-full flex items-center justify-center text-zinc-400 text-sm">Sem imagem</div>
            )}
            <div className="absolute inset-0 bg-gradient-to-t from-zinc-900/80 via-zinc-900/30 to-transparent" />
          </div>
          <div className="absolute bottom-0 left-0 right-0 p-4">
            <span className="inline-block rounded bg-red-600 px-2 py-0.5 text-[13px] font-semibold text-white mb-2">
              {featured.category}
            </span>
            <h3 className="text-lg font-semibold leading-snug text-white line-clamp-3 group-hover:text-red-300 transition-colors">
              {featured.title}
            </h3>
            <p className="mt-1.5 text-[13px] text-white/60">{featured.date}</p>
          </div>
        </Link>

        {/* List */}
        <div className="flex flex-col divide-y divide-zinc-300">
          {rest.map((article: any) => (
            <Link
              key={article.id}
              to={`/article/${article.slug || article.id}`}
              className="group flex gap-3 p-4 hover:bg-zinc-300/50 transition-colors"
            >
              {article.image && (
                <div className="shrink-0 w-16 h-14 rounded overflow-hidden bg-zinc-300">
                  <ImgWithSkeleton src={imgSrc(article.image, 128)} alt={article.title} loading="lazy" className="w-full h-full object-cover opacity-80 group-hover:opacity-100 transition-opacity" />
                </div>
              )}
              <div className="flex-1 min-w-0 flex flex-col justify-center gap-1">
                <h3 className="text-[13px] font-semibold leading-snug text-zinc-800 line-clamp-2 group-hover:text-red-600 transition-colors">
                  {article.title}
                </h3>
                <span className="text-[13px] text-zinc-600">{article.date}</span>
              </div>
              <span className="shrink-0 self-center text-zinc-400 text-xs">›</span>
            </Link>
          ))}
        </div>
      </div>
    </div>
  );
}

function SalesSectionBlock({ title }: { title: string }) {
  const { listings } = useListings();
  const active = listings.filter(l => l.status !== 'draft');
  const scrollRef = useRef<HTMLDivElement>(null);
  const isDragging = useRef(false);
  const startX = useRef(0);
  const startScrollLeft = useRef(0);

  const scrollLeft = () => scrollRef.current?.scrollBy({ left: -280, behavior: 'smooth' });
  const scrollRight = () => scrollRef.current?.scrollBy({ left: 280, behavior: 'smooth' });

  const onMouseDown = (e: React.MouseEvent) => {
    const el = scrollRef.current;
    if (!el) return;
    isDragging.current = true;
    startX.current = e.pageX - el.offsetLeft;
    startScrollLeft.current = el.scrollLeft;
    el.style.cursor = 'grabbing';
    e.preventDefault();
  };
  const onMouseMove = (e: React.MouseEvent) => {
    if (!isDragging.current || !scrollRef.current) return;
    const x = e.pageX - scrollRef.current.offsetLeft;
    scrollRef.current.scrollLeft = startScrollLeft.current - (x - startX.current);
  };
  const onMouseUp = () => {
    isDragging.current = false;
    if (scrollRef.current) scrollRef.current.style.cursor = 'grab';
  };

  if (active.length === 0) return null;

  return (
    <section className="relative">
      <div className="mb-6 flex items-end justify-between pb-2 border-b-2 border-primary">
        <div className="flex items-center gap-2.5 px-1">
          <span className="relative flex h-2.5 w-2.5 shrink-0">
            <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-primary opacity-60" />
            <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-primary" />
          </span>
          <h2 className="text-2xl font-semibold tracking-tight text-primary">{title}</h2>
        </div>
      </div>

      <div className="relative group">
        <button onClick={scrollLeft} aria-label="Rolar para esquerda" className="absolute left-2 top-[84px] -translate-y-1/2 z-10 hidden md:flex items-center justify-center h-10 w-10 rounded-full bg-surface shadow-md text-secondary transition-colors opacity-0 group-hover:opacity-100 focus-visible:opacity-100 hover:bg-primary hover:text-white">
          <ChevronLeft className="h-6 w-6" />
        </button>

        <div
          ref={scrollRef}
          onMouseDown={onMouseDown}
          onMouseMove={onMouseMove}
          onMouseUp={onMouseUp}
          onMouseLeave={onMouseUp}
          className="flex gap-5 overflow-x-auto pb-4 pt-2 select-none overscroll-x-contain"
          style={{ scrollbarWidth: 'none', msOverflowStyle: 'none', cursor: 'grab' }}
        >
          {active.map(listing => {
            const price = listing.price !== null && listing.price !== undefined
              ? new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(listing.price)
              : 'A combinar';
            const sold = listing.status === 'sold';
            return (
              <Link
                key={listing.id}
                to={`/listing/${listing.slug || listing.id}`}
                draggable={false}
                className="group/card shrink-0 w-56 flex flex-col rounded-2xl overflow-hidden bg-surface border border-border shadow-sm hover:shadow-sm hover:border-primary/30 transition-colors duration-300"
              >
                <div className="relative w-full aspect-[4/3] bg-zinc-100 overflow-hidden">
                  {listing.coverImage
                    ? <ImgWithSkeleton
                        src={imgSrc(listing.coverImage, 208)}
                        srcSet={imgSrcSet(listing.coverImage, [208, 320, 416])}
                        sizes="208px"
                        alt={listing.title}
                        width={208}
                        height={160}
                        draggable={false}
                        loading="lazy"
                        decoding="async"
                        className="w-full h-full object-cover transition-transform duration-500"
                      />
                    : <div className="w-full h-full flex items-center justify-center text-zinc-300 text-3xl">🏷️</div>
                  }
                  {/* Gradient for legibility */}
                  <div className="absolute inset-0 bg-gradient-to-t from-black/65 via-black/0 to-transparent" />

                  {listing.category && (
                    <span className="absolute top-2 left-2 rounded bg-white/90 px-2 py-0.5 text-[13px] font-semibold text-primary shadow-sm">
                      {listing.category}
                    </span>
                  )}
                  {listing.videoUrl && (
                    <span className="absolute top-2 right-2 flex h-6 w-6 items-center justify-center rounded-full bg-red-600 text-white shadow-sm">
                      <Play className="h-3 w-3 fill-white ml-0.5" />
                    </span>
                  )}

                  {!sold && (
                    <span className="absolute bottom-2 left-2 text-white text-sm font-semibold drop-shadow">
                      {price}
                    </span>
                  )}
                  {sold && (
                    <div className="absolute inset-0 bg-black/55 flex items-center justify-center">
                      <span className="text-white text-xs font-semibold bg-red-600 px-3 py-1 rounded-full">Vendido</span>
                    </div>
                  )}
                </div>
                <div className="flex flex-col flex-1 px-3 pt-2.5 pb-3 gap-2">
                  <p className="text-sm font-semibold leading-snug line-clamp-2 text-foreground group-hover/card:text-primary transition-colors">
                    {listing.title}
                  </p>
                  <div className="mt-auto flex items-center justify-between">
                    <span className="text-[13px] font-semibold text-secondary group-hover/card:text-primary transition-colors">
                      Ver anúncio
                    </span>
                    <span className="flex h-6 w-6 items-center justify-center rounded-full bg-primary/10 text-primary group-hover/card:bg-primary group-hover/card:text-white transition-colors">
                      <ChevronRight className="h-3.5 w-3.5" />
                    </span>
                  </div>
                </div>
              </Link>
            );
          })}
        </div>

        <button onClick={scrollRight} aria-label="Rolar para direita" className="absolute right-2 top-[84px] -translate-y-1/2 z-10 hidden md:flex items-center justify-center h-10 w-10 rounded-full bg-surface shadow-md text-secondary transition-colors opacity-0 group-hover:opacity-100 focus-visible:opacity-100 hover:bg-primary hover:text-white">
          <ChevronRight className="h-6 w-6" />
        </button>
      </div>
    </section>
  );
}

function SectionCarousel({
  section,
  poolByCategory,
  formatArticle,
  getSectionTitle,
}: {
  section: HomeSectionConfig;
  poolByCategory: Record<string, any[]>;
  formatArticle: (a: any) => any;
  getSectionTitle: (slug: string) => string;
}) {
  if (section.type === 'sales') {
    const title = section.customTitle || 'Anúncios';
    return <SalesSectionBlock title={title} />;
  }

  if (section.type === 'crime') {
    const items = (section.category1 ? poolByCategory[section.category1] || [] : [])
      .slice(0, 5)
      .map(formatArticle);
    const title = section.customTitle || getSectionTitle(section.category1) || 'Policial';
    return <CrimeSectionBlock items={items} title={title} categorySlug={section.category1} />;
  }

  const isDouble = section.type === 'double' && !!section.category2;

  const items1 = section.category1 ? poolByCategory[section.category1] || [] : [];
  const items2 = isDouble && section.category2
    ? poolByCategory[section.category2] || []
    : [];

  const seen = new Set<number>();
  const allItems = (isDouble ? interleave(items1, items2) : items1)
    .filter((a: any) => { if (seen.has(a.id)) return false; seen.add(a.id); return true; })
    .slice(0, 10);

  const title = section.customTitle ||
    (isDouble && section.category2
      ? `${getSectionTitle(section.category1)} & ${getSectionTitle(section.category2)}`
      : getSectionTitle(section.category1));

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
      viewAllText={!links ? `Ver tudo em ${getSectionTitle(section.category1)} →` : undefined}
      viewAllLinks={links}
    />
  );
}

// Carousel hero com setas e dots
function HeroCarousel({ items, renderAuthor, isMobile }: {
  items: any[];
  renderAuthor: (author: any) => React.ReactNode;
  isMobile: boolean;
}) {
  const [current, setCurrent] = useState(0);
  // Softens the hard image/title cut on every arrow click and 6s auto-rotate:
  // drop opacity right as `current` changes, then release it next frame so
  // the swapped-in content fades back in instead of snapping.
  const [revealed, setRevealed] = useState(true);
  // User-controlled pause, independent of the OS-level reduced-motion signal.
  const [focused, setFocused] = useState(false);
  const [paused, setPaused] = useState(false);
  // Content still changing under a `prefers-reduced-motion` user is exactly
  // the kind of non-essential auto-motion that preference exists to stop —
  // matchMedia isn't available during SSR, so this starts false there and
  // syncs once the client mounts.
  const [reducedMotion, setReducedMotion] = useState(false);
  useEffect(() => {
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    setReducedMotion(mq.matches);
    const onChange = () => setReducedMotion(mq.matches);
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);

  const prev = useCallback(() => setCurrent(i => (i - 1 + items.length) % items.length), [items.length]);
  const next = useCallback(() => setCurrent(i => (i + 1) % items.length), [items.length]);

  useEffect(() => {
    if (items.length <= 1 || paused || focused || reducedMotion) return;
    const t = setInterval(next, 6000);
    return () => clearInterval(t);
  }, [next, items.length, paused, focused, reducedMotion]);

  useEffect(() => {
    setRevealed(false);
    const raf = requestAnimationFrame(() => setRevealed(true));
    return () => cancelAnimationFrame(raf);
  }, [current]);

  if (items.length === 0) return null;

  const article = items[current] || items[0];

  return (
    <div className="flex flex-col gap-3" onFocus={() => setFocused(true)} onBlur={e => {
      if (!e.currentTarget.contains(e.relatedTarget)) setFocused(false);
    }}>
      {/* Image + overlay */}
      <div className="relative group overflow-hidden rounded-xl border border-border shadow-sm">
        <Link to={`/article/${article.slug || article.id}`} className={`block transition-opacity duration-300 ease-out ${revealed ? 'opacity-100' : 'opacity-0'}`}>
          <div className="aspect-[5/4] sm:aspect-[16/9] lg:aspect-[16/10] w-full overflow-hidden bg-[#e8e8e8]">
            {article.image ? (
              <img
                src={imgSrc(article.image, 800)}
                srcSet={imgSrcSet(article.image, [400, 600, 800, 1200])}
                sizes="(max-width: 640px) 100vw, (max-width: 1024px) 100vw, 800px"
                alt={article.title}
                width={1280}
                height={720}
                decoding="async"
                className="h-full w-full object-cover outline outline-1 -outline-offset-1 outline-black/10 dark:outline-white/10 transition-transform duration-700"
                fetchPriority="high"
                loading="eager"
              />
            ) : (
              <div className="h-full w-full flex items-center justify-center text-secondary font-medium">{article.category}</div>
            )}
          </div>
          {/* Gradient overlay */}
          <div className="absolute inset-0 bg-gradient-to-t from-black/90 via-black/20 to-transparent" />
          {/* Category badge */}
          <span className="absolute top-3 left-3 rounded bg-primary px-2 py-0.5 text-[13px] font-semibold text-white shadow">
            {article.category}
          </span>
          {/* Title on image bottom */}
          <h2 className={`absolute bottom-4 left-4 right-4 md:bottom-6 md:left-6 md:right-6 text-white font-semibold leading-tight line-clamp-3 ${isMobile ? 'text-[22px] leading-[26px]' : 'text-xl sm:text-2xl md:text-3xl'}`}
            style={{ textShadow: '0 1px 4px rgba(0,0,0,0.8)' }}>
            {article.title}
          </h2>
        </Link>

        {/* Arrows — always visible, over the image */}
        {items.length > 1 && (
          <>
            <button
              onClick={e => { e.preventDefault(); prev(); }}
              className="absolute left-2 top-[36%] sm:top-[42%] -translate-y-1/2 z-10 flex items-center justify-center h-9 w-9 rounded-full bg-black/50 text-white hover:bg-black/70 transition-colors backdrop-blur-sm"
              aria-label="Anterior"
            >
              <ChevronLeft className="h-5 w-5" />
            </button>
            <button
              onClick={e => { e.preventDefault(); next(); }}
              className="absolute right-2 top-[36%] sm:top-[42%] -translate-y-1/2 z-10 flex items-center justify-center h-9 w-9 rounded-full bg-black/50 text-white hover:bg-black/70 transition-colors backdrop-blur-sm"
              aria-label="Próximo"
            >
              <ChevronRight className="h-5 w-5" />
            </button>
          </>
        )}

        {/* Dots + pause toggle */}
        {items.length > 1 && (
          <div className="absolute top-3 right-3 z-10 rounded-lg bg-black/60 flex px-1 py-1 sm:py-0 items-center">
            {!reducedMotion && (
              <button
                onClick={e => { e.preventDefault(); setPaused(p => !p); }}
                className="size-6 sm:size-8 flex items-center justify-center text-white/80 hover:text-white transition-colors"
                aria-label={paused ? 'Retomar rotação automática' : 'Pausar rotação automática'}
                aria-pressed={paused}
              >
                {paused ? <Play className="h-3.5 w-3.5 fill-white ml-0.5" /> : <Pause className="h-3.5 w-3.5 fill-white" />}
              </button>
            )}
            {items.map((_, i) => (
              <button
                key={i}
                onClick={e => { e.preventDefault(); setCurrent(i); }}
                className="size-6 sm:size-8 flex items-center justify-center"
                aria-label={`Slide ${i + 1}`}
              >
                <span className={`block rounded-full transition-colors ${i === current ? 'h-1.5 w-5 bg-white' : 'h-1.5 w-1.5 bg-white/50'}`} />
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Excerpt + author below image */}
      <div className={`flex flex-col gap-3 px-1 transition-opacity duration-300 ease-out ${revealed ? 'opacity-100' : 'opacity-0'}`}>
        <p className="text-base leading-relaxed text-secondary font-normal hidden sm:line-clamp-2">
          {article.excerpt}
        </p>
        <div className="flex flex-wrap items-center gap-2 text-sm text-secondary border-t border-border/40 pt-3">
          {renderAuthor(article.author)}
          <span className="opacity-30">|</span>
          <div className="flex items-center gap-1.5">
            <Calendar className="w-3.5 h-3.5 opacity-60" />
            <span className="text-[13px] tabular-nums">{article.date}</span>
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
  const isMobile = useIsMobile();

  const { data: poolArticles = [], isLoading: poolLoading } = useQuery({
    queryKey: ['articles', 'pool'],
    queryFn: () => listArticles(1, 100, 'published'),
    staleTime: 5 * 60 * 1000,
  });

  const { data: rawConfig } = useConfig(true);
  const electionConfig = readElectionConfig(rawConfig?.electionConfig);
  const electionPanel = electionConfig.enabled
    ? <ElectionTicker key={`${electionConfig.defaultUF}:${electionConfig.defaultOffice}:${electionConfig.defaultRound}`} config={electionConfig} />
    : null;
  const homeConfig: HomeLayoutConfig | null = (() => {
    const raw = rawConfig?.homeLayout;
    if (!raw) return null;
    try {
      const parsed = JSON.parse(raw);
      return parsed.sections ? parsed : null;
    } catch { return null; }
  })();

  // Each configured section's category is fetched on its own — filtering a
  // single shared top-100 pool made sparse categories starve (both sides of
  // a 'double' section drawing from the same capped window), stalling the
  // carousel instead of falling back to the fuller category.
  const sectionCategorySlugs = Array.from(new Set(
    (homeConfig?.sections || []).flatMap(s => [s.category1, s.category2]).filter((s): s is string => !!s)
  ));
  const categoryQueries = useQueries({
    queries: sectionCategorySlugs.map(slug => ({
      queryKey: ['articles', 'byCategory', slug],
      queryFn: () => listArticles(1, 15, 'published', undefined, slug),
      staleTime: 5 * 60 * 1000,
    })),
  });
  const poolByCategory: Record<string, any[]> = {};
  sectionCategorySlugs.forEach((slug, i) => {
    poolByCategory[slug] = categoryQueries[i]?.data || [];
  });

  if (loading && !feed) {
    return (
      <div className="flex flex-col gap-4 md:gap-8 pb-8 md:pb-0 animate-pulse">
        {electionPanel}
        {/* Hero — mirrors HeroCarousel: image + author row */}
        <section className="grid gap-6 grid-cols-1 lg:grid-cols-3">
          <div className="lg:col-span-2 flex flex-col gap-4">
            <div className="aspect-[16/9] lg:aspect-[16/10] w-full rounded-xl border border-border bg-[#e8e8e8]" />
            <div className="flex gap-4 border-t border-border/40 pt-3 px-1">
              <div className="h-4 w-28 rounded bg-[#e8e8e8]" />
              <div className="h-4 w-20 rounded bg-[#e8e8e8]" />
            </div>
          </div>
          <div className="hidden lg:block rounded-2xl border border-border bg-[#f5f5f5]" />
        </section>
        {/* Por Categoria — mirrors the 6-card grid */}
        <section>
          <div className="flex items-center gap-2 mb-3">
            <div className="w-2 h-2 rounded-full bg-[#e8e8e8]" />
            <div className="h-3.5 w-32 rounded bg-[#e8e8e8]" />
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
            {[1, 2, 3, 4, 5, 6].map(i => (
              <div key={i} className="rounded-xl border border-border bg-surface overflow-hidden">
                <div className="aspect-[4/3] bg-[#e8e8e8]" />
                <div className="p-2.5 flex flex-col gap-1">
                  <div className="h-2 w-10 rounded bg-[#e8e8e8]" />
                  <div className="h-3 w-full rounded bg-[#e8e8e8]" />
                  <div className="h-3 w-3/4 rounded bg-[#e8e8e8]" />
                  <div className="h-2.5 w-12 rounded bg-[#e8e8e8]" />
                </div>
              </div>
            ))}
          </div>
        </section>
        {/* Mounting the real <PodcastSection/> here (instead of a skeleton)
            was tried and reverted — on throttled mobile it starts its own
            useConfig()/useQuery fetches earlier, overlapping worse with the
            rest of the page's loading and nearly doubling CLS (0.348→0.607
            measured). The shared skeleton below keeps the original timing
            (PodcastSection mounts for real only once `feed` resolves) while
            still eliminating the drift between two separate hand-copied
            implementations, which was the original bug. */}
        <PodcastSectionSkeleton />
        {/* Carousels (below the fold — approximate) */}
        {[1, 2, 3, 4, 5].map(i => (
          <div key={i} className="flex flex-col gap-4">
            <div className="flex justify-between border-b border-border pb-2">
              <div className="h-6 w-40 rounded bg-[#e8e8e8]" />
              <div className="h-4 w-24 rounded bg-[#e8e8e8]" />
            </div>
            <div className="flex gap-6 overflow-hidden">
              {[1, 2, 3, 4].map(j => (
                <div key={j} className="flex flex-col gap-2 min-w-[280px] md:min-w-[320px]">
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
    return <div className="flex flex-col gap-8">{electionPanel}<div className="p-12 text-center text-secondary border border-dashed border-border rounded-xl mt-8">{error}</div></div>;
  }

  if (!feed) return electionPanel;

  const { heroArticle, breakingNews, carousels } = feed ?? {};
  const safeCarousels = (carousels ?? {}) as Record<string, any[]>;

  const formatArticle = (a: any) => ({
    id: a.id,
    title: a.title,
    slug: a.slug,
    excerpt: a.excerpt,
    content: '',
    status: 'published' as const,
    featured: false,
    date: fmtDate(a.publishedAt || a.createdAt),
    category: a.categories?.[0]?.name || 'Notícias',
    image: a.coverImage || a.image || '',
    author: a.author,
    categories: a.categories || [],
    publishedAt: a.publishedAt,
  });

  const sortByDate = (arr: any[]) =>
    [...arr].sort((a, b) =>
      new Date(b.publishedAt || b.createdAt || 0).getTime() -
      new Date(a.publishedAt || a.createdAt || 0).getTime()
    );

  const getSectionTitle = (slug: string) => categories.find(c => c.slug === slug)?.name || slug;

  const allArticlesList = sortByDate(
    Array.from(new Map([...articles, ...(breakingNews as any || [])].filter(Boolean).map((a: any) => [a.id, a])).values())
  );

  // The lead and next three stories have priority over secondary slides.
  const sortedPool = sortByDate(poolArticles);
  const lead = heroArticle || allArticlesList[0] || sortedPool[0];
  const reserved = new Set<string>();
  const reserve = (item: any) => {
    if (!item || reserved.has(String(item.id))) return false;
    reserved.add(String(item.id));
    return true;
  };
  const heroItems = reserve(lead) ? [formatArticle(lead)] : [];
  const latest = [];
  for (const item of sortedPool) {
    if (reserve(item)) latest.push(formatArticle(item));
    if (latest.length === 3) break;
  }
  const slideCategories = new Set(heroItems.map(item => item.category));
  for (const item of [...allArticlesList, ...sortedPool]) {
    const category = item.categories?.[0]?.name || 'Notícias';
    if (slideCategories.has(category) || !reserve(item)) continue;
    slideCategories.add(category);
    heroItems.push(formatArticle(item));
    if (heroItems.length === 5) break;
  }

  const categoryArticles: any[] = [];
  const seenCats = new Set<string>();
  for (const a of sortedPool) {
    const catName = (a as any).categories?.[0]?.name;
    if (!catName || seenCats.has(catName) || !reserve(a)) continue;
    seenCats.add(catName);
    categoryArticles.push(formatArticle(a));
    if (categoryArticles.length >= 6) break;
  }

  const remainingByCategory = Object.fromEntries(Object.entries(poolByCategory).map(
    ([slug, items]) => [slug, items.filter(item => !reserved.has(String(item.id)))]
  ));

  const renderAuthor = (author: any) => {
    if (!author) return null;
    const authorName = typeof author === 'object' ? author.name : author;
    const authorImg = typeof author === 'object' ? (author.avatar || author.avatarImage) : null;
    return (
      <div className="flex items-center gap-2">
        {authorImg ? (
          <img src={imgSrc(authorImg, 40)} alt={authorName} className="w-5 h-5 rounded-full object-cover border border-border" />
        ) : (
          <div className="w-5 h-5 rounded-full bg-primary/10 flex items-center justify-center text-[13px] text-primary font-semibold">
            {authorName?.[0]?.toUpperCase()}
          </div>
        )}
        <span className="text-[13px] font-medium text-[#313131]">Por {authorName}</span>
      </div>
    );
  };

  const homeSchema = {
    '@context': 'https://schema.org',
    '@type': 'ItemList',
    name: 'Boa Tarde MT — Últimas notícias',
    itemListElement: heroItems
      .slice(0, 10)
      .map((a: any, i: number) => ({
        '@type': 'ListItem',
        position: i + 1,
        url: `${SITE_URL}/article/${a.slug || a.id}`,
        name: a.title,
      })),
  };

  return (
    <div className="flex flex-col gap-4 md:gap-8 pb-8 md:pb-0">
      <SEO url="/" structuredData={homeSchema} />
      <h1 className="sr-only">Boa Tarde MT — Notícias de Mato Grosso</h1>

      <BannerSlot position="home_top" className="w-full" />

      {electionConfig.position === 'before_hero' && electionPanel}

      {/* Top Section: Hero Carousel + Sidebar Categorias */}
      <section className={`grid gap-6 ${!isMobile && (poolLoading || latest.length) ? 'grid-cols-1 lg:grid-cols-3' : 'grid-cols-1'}`}>
        <div className={isMobile || !(poolLoading || latest.length) ? '' : 'lg:col-span-2'}>
          <HeroCarousel items={heroItems} renderAuthor={renderAuthor} isMobile={isMobile} />
        </div>

        {/* poolArticles is a separate query from useFeed()'s `feed` — the page
            already left its top-level loading state once `feed` resolves, so
            without this reserved skeleton this card pops in from nothing the
            moment poolArticles finishes, which was the single biggest CLS
            contributor on this page (grid `stretch` matches its height to
            HeroCarousel automatically, so no fixed height is needed here). */}
        {!isMobile && poolLoading && (
          <div className="rounded-2xl border border-border bg-surface overflow-hidden h-full animate-pulse">
            <div className="flex items-center gap-2 px-4 pt-4 pb-3">
              <div className="h-2 w-2 rounded-full bg-[#e8e8e8]" />
              <div className="h-2.5 w-24 rounded bg-[#e8e8e8]" />
            </div>
            <div className="w-full flex-1 min-h-0 bg-[#e8e8e8]" style={{ minHeight: 160 }} />
            <div className="px-4 py-4 flex flex-col gap-2">
              <div className="h-2 w-16 rounded bg-[#e8e8e8]" />
              <div className="h-4 w-full rounded bg-[#e8e8e8]" />
              <div className="h-4 w-2/3 rounded bg-[#e8e8e8]" />
            </div>
          </div>
        )}

        {!poolLoading && latest.length > 0 && (
          <aside aria-label="Últimas notícias" className="min-w-0">
            <div className="flex items-center justify-between pb-3 border-b border-border">
              <h2 className="text-xl font-semibold">Últimas</h2>
              <Link to="/latest" className="text-sm font-medium text-primary hover:underline">Ver todas →</Link>
            </div>
            <ol className="divide-y divide-border">
              {latest.map(item => (
                <li key={item.id}>
                  <Link to={`/article/${item.slug || item.id}`} className="block py-4 group">
                    <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-[13px] font-medium">
                      <span className="tabular-nums text-secondary">{item.date}</span>
                      <span className="text-primary">{item.category}</span>
                    </div>
                    <h3 className="mt-1 text-lg font-semibold leading-snug group-hover:text-primary">{item.title}</h3>
                  </Link>
                </li>
              ))}
            </ol>
          </aside>
        )}
      </section>

      {/* Por Categoria — faixa horizontal */}
      {electionConfig.position === 'after_hero' && electionPanel}
      {categoryArticles.length > 0 && (
        <section>
          <h2 className="text-xl font-semibold mb-4">Por editoria</h2>
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-x-4 gap-y-6">
            {categoryArticles.map(article => (
              <article key={article.id} className="group relative min-w-0">
                <Link to={`/article/${article.slug || article.id}`} className="block">
                  <div className="relative aspect-[16/10] rounded-lg overflow-hidden bg-background">
                    {article.image && <ImgWithSkeleton src={imgSrc(article.image, 480)} srcSet={imgSrcSet(article.image, [200,400,640])} sizes="(max-width: 640px) 50vw, 320px" alt="" width={480} height={300} loading="lazy" decoding="async" className="w-full h-full object-cover" />}
                  </div>
                  <div className="mt-3 text-[13px] font-medium text-primary">{article.category}</div>
                  <h3 className="mt-1 text-base md:text-lg font-semibold leading-snug group-hover:text-primary">{article.title}</h3>
                  <p className="mt-2 text-[13px] tabular-nums text-secondary">{article.date}</p>
                </Link>
                <ShareButton slug={String(article.slug || article.id)} title={article.title} excerpt={article.excerpt} size="sm" className="absolute top-1 right-1 md:opacity-0 md:group-hover:opacity-100 focus-visible:opacity-100" />
              </article>
            ))}
          </div>
        </section>
      )}

      {/* Podcast + Instagram */}
      <PodcastSection />

      {/* Carousels */}
      {homeConfig?.sections && homeConfig.sections.length > 0 ? (
        homeConfig.sections.map(section => (
          <div key={section.id}>
            <SectionCarousel
              section={section}
              poolByCategory={remainingByCategory}
              formatArticle={formatArticle}
              getSectionTitle={getSectionTitle}
            />
            <BannerSlot position="home_between_sections" afterSectionId={section.id} className="my-4" />
          </div>
        ))
      ) : (
        <>
          {safeCarousels.mundoPolitica?.length > 0 && (
            <NewsCarousel
              title="Mundo & Política"
              articles={safeCarousels.mundoPolitica.filter(item => !reserved.has(String(item.id))).map(formatArticle)}
              viewAllLink="/category/mundo"
              viewAllText="Ver tudo em Mundo & Política →"
            />
          )}
          {safeCarousels.cienciaCultura?.length > 0 && (
            <NewsCarousel
              title="Ciência & Cultura"
              articles={safeCarousels.cienciaCultura.filter(item => !reserved.has(String(item.id))).map(formatArticle)}
              viewAllLink="/category/ciencia"
              viewAllText="Ver tudo em Ciência & Cultura →"
            />
          )}
          {safeCarousels.tecnologiaNegocios?.length > 0 && (
            <NewsCarousel
              title="Tecnologia & Negócios"
              articles={safeCarousels.tecnologiaNegocios.filter(item => !reserved.has(String(item.id))).map(formatArticle)}
              viewAllLink="/category/tecnologia"
              viewAllText="Ver tudo em Tecnologia & Negócios →"
            />
          )}
        </>
      )}
    </div>
  );
}

