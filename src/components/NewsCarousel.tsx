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

export default function NewsCarousel({ title, articles, viewAllLink, viewAllText = "Ver tudo →", viewAllLinks }: NewsCarouselProps) {
  const scrollRef = useRef<HTMLDivElement>(null);

  const scrollLeft = () => {
    if (scrollRef.current) {
      scrollRef.current.scrollBy({ left: -300, behavior: 'smooth' });
    }
  };

  const scrollRight = () => {
    if (scrollRef.current) {
      scrollRef.current.scrollBy({ left: 300, behavior: 'smooth' });
    }
  };

  if (!articles || articles.length === 0) return null;

  return (
    <section className="relative">
      <div className="mb-6 flex items-end justify-between border-b border-border pb-2">
        <div className="flex items-center gap-2 px-1">
          <div className="w-2 h-2 rounded-full bg-red-600 animate-pulse" />
          <h2 className="text-2xl font-black uppercase tracking-tight">{title}</h2>
        </div>
        {viewAllLinks && viewAllLinks.length > 0 ? (
          <div className="flex items-center gap-3">
            {viewAllLinks.map(l => (
              <Link key={l.href} to={l.href} className="text-sm font-medium text-primary hover:underline">
                {l.label} →
              </Link>
            ))}
          </div>
        ) : viewAllLink ? (
          <Link to={viewAllLink} className="text-sm font-medium text-primary hover:underline">
            {viewAllText}
          </Link>
        ) : null}
      </div>
      
      <div className="relative group">
        <button 
          onClick={scrollLeft}
          className="absolute left-0 top-1/2 -translate-y-1/2 -ml-4 z-10 hidden md:flex items-center justify-center h-10 w-10 rounded-full bg-surface shadow-md border border-border text-foreground hover:text-primary hover:border-primary transition-all opacity-0 group-hover:opacity-100"
        >
          <ChevronLeft className="h-6 w-6" />
        </button>

        <div 
          ref={scrollRef}
          className="flex gap-6 overflow-x-auto snap-x snap-mandatory scrollbar-hide pb-4 pt-2 -mx-4 px-4 md:mx-0 md:px-0"
          style={{ scrollbarWidth: 'none', msOverflowStyle: 'none' }}
        >
          {articles.map((article) => (
            <div key={article.id} className="min-w-[280px] md:min-w-[320px] max-w-[320px] snap-start flex-none">
              <NewsCard article={article} />
            </div>
          ))}
        </div>

        <button 
          onClick={scrollRight}
          className="absolute right-0 top-1/2 -translate-y-1/2 -mr-4 z-10 hidden md:flex items-center justify-center h-10 w-10 rounded-full bg-surface shadow-md border border-border text-foreground hover:text-primary hover:border-primary transition-all opacity-0 group-hover:opacity-100"
        >
          <ChevronRight className="h-6 w-6" />
        </button>
      </div>
      <style>{`
        .scrollbar-hide::-webkit-scrollbar {
            display: none;
        }
      `}</style>
    </section>
  );
}
