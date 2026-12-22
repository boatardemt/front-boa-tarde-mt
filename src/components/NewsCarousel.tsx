import { NewsCardArticle } from './NewsCard';
import NewsCard from './NewsCard';
import { useRef } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { Link } from 'react-router-dom';

interface ViewAllLinkItem {
  label: string;
  href: string;
}

interface NewsCarouselProps {
  title: string;
  articles: NewsCardArticle[];
  viewAllLink?: string;
  viewAllText?: string;
  viewAllLinks?: ViewAllLinkItem[];
}

export default function NewsCarousel({ title, articles, viewAllLink, viewAllLinks }: NewsCarouselProps) {
  const scrollRef = useRef<HTMLDivElement>(null);

  const scrollLeft = () => scrollRef.current?.scrollBy({ left: -300, behavior: 'smooth' });
  const scrollRight = () => scrollRef.current?.scrollBy({ left: 300, behavior: 'smooth' });

  if (!articles || articles.length === 0) return null;

  return (
    <section className="relative">
      <div className="mb-4 flex flex-wrap items-center gap-3 justify-between border-b border-border pb-3">
        <h2 className="text-xl sm:text-2xl font-semibold">{title}</h2>
        {viewAllLinks && viewAllLinks.length > 0 ? (
          <div className="flex flex-wrap items-center gap-3 shrink-0">
            {viewAllLinks.map(l => (
              <Link key={l.href} to={l.href}
                className="text-sm font-semibold text-primary hover:opacity-80 transition-opacity">
                {l.label} →
              </Link>
            ))}
          </div>
        ) : viewAllLink ? (
          <Link aria-label={`Ver todas em ${title}`} to={viewAllLink}
            className="text-sm font-semibold text-primary hover:opacity-80 transition-opacity shrink-0 self-start sm:self-auto">
            Ver todas →
          </Link>
        ) : null}
      </div>

      {/* Named group: NewsCard below has its own unnamed `group` for the
          per-card image zoom. A plain `group` here would leak — Tailwind's
          `.group:hover .group-hover:x` matches ANY group-hover descendant of
          ANY hovered ancestor group, not just the nearest one, so hovering
          one card would zoom every card's image in the row. */}
      <div className="relative group/carousel">
        {/* Left arrow */}
        <button
          onClick={scrollLeft}
          aria-label="Rolar para esquerda"
          className="absolute left-2 top-[90px] -translate-y-1/2 z-10 hidden md:flex items-center justify-center h-10 w-10 rounded-full bg-surface shadow-md text-secondary transition-colors opacity-0 group-hover/carousel:opacity-100 focus-visible:opacity-100 hover:bg-primary hover:text-white"
        >
          <ChevronLeft className="h-6 w-6" />
        </button>

        <div
          ref={scrollRef}
          className="flex gap-6 overflow-x-auto snap-x snap-mandatory pb-4 pt-2 overscroll-x-contain"
          style={{ scrollbarWidth: 'none', msOverflowStyle: 'none' }}
        >
          {articles.map((article) => (
            <div key={article.id} className="min-w-[280px] md:min-w-[320px] max-w-[320px] snap-start flex-none">
              <NewsCard article={article} />
            </div>
          ))}
        </div>

        {/* Right arrow */}
        <button
          onClick={scrollRight}
          aria-label="Rolar para direita"
          className="absolute right-2 top-[90px] -translate-y-1/2 z-10 hidden md:flex items-center justify-center h-10 w-10 rounded-full bg-surface shadow-md text-secondary transition-colors opacity-0 group-hover/carousel:opacity-100 focus-visible:opacity-100 hover:bg-primary hover:text-white"
        >
          <ChevronRight className="h-6 w-6" />
        </button>
      </div>

      <style>{`.scrollbar-hide::-webkit-scrollbar{display:none}`}</style>
    </section>
  );
}
