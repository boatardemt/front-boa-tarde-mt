import { Link } from 'react-router-dom';
import { imgSrc, imgSrcSet } from '../lib/imgUtils';
import ShareButton from './ShareButton';
import ImgWithSkeleton from './ImgWithSkeleton';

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
      <article className="group relative h-full">
        <Link to={`/article/${article.slug || article.id}`} className="group relative block w-full overflow-hidden rounded-lg shadow-sm border border-border">
        <div className="aspect-[16/10] w-full overflow-hidden bg-[#e8e8e8]">
          {article.image ? (
            <ImgWithSkeleton
              src={imgSrc(article.image, 800)}
              srcSet={imgSrcSet(article.image, [400, 800, 1200])}
              sizes="(max-width: 1024px) 100vw, 800px"
              alt={article.title}
              width={1280}
              height={800}
              loading="eager"
              fetchPriority="high"
              decoding="async"
              className="h-full w-full object-cover transition-transform duration-500"
            />
          ) : (
            <div className="h-full w-full flex items-center justify-center text-secondary font-medium">
              {article.category}
            </div>
          )}
        </div>
        <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/10 to-transparent" />

        <div className="absolute inset-x-0 bottom-0 p-4 md:p-6">
          <span className="mb-2 inline-block rounded bg-primary px-2 py-0.5 text-xs font-semibold text-white shadow-md">
            {article.category}
          </span>
          <h2 className="text-xl sm:text-2xl md:text-3xl lg:text-4xl font-semibold text-white leading-tight" style={{ textShadow: '0 1px 4px rgba(0,0,0,0.8)' }}>
            {article.title}
          </h2>
          {article.excerpt && (
            <p className="mt-1 text-sm text-white/80 line-clamp-2 hidden sm:block" style={{ textShadow: '0 1px 3px rgba(0,0,0,0.9)' }}>
              {article.excerpt}
            </p>
          )}
        </div>
      </Link>
        <ShareButton
          slug={String(article.slug || article.id)}
          title={article.title}
          excerpt={article.excerpt}
          size="md"
          className="absolute top-3 right-3 md:opacity-0 md:group-hover:opacity-100 focus-visible:opacity-100 shadow-sm"
        />
      </article>
    );
  }

  if (variant === 'compact') {
    return (
      <Link to={`/article/${article.slug || article.id}`} className="group flex items-start gap-3 border-b border-border py-3 transition-colors last:border-0 hover:bg-[#e8e8e8]/50 px-2 rounded-lg">
        {article.image && (
          <div className="w-24 h-[72px] shrink-0 rounded-md overflow-hidden bg-[#e8e8e8]">
            <ImgWithSkeleton
              src={imgSrc(article.image, 128)}
              alt={article.title}
              width={96}
              height={72}
              loading="lazy"
              decoding="async"
              className="w-full h-full object-cover transition-transform duration-300"
            />
          </div>
        )}
        <div className="flex-1 min-w-0">
          <h3 className="line-clamp-3 text-base font-semibold transition-colors group-hover:text-primary leading-snug">
            {article.title}
          </h3>
          <span className="mt-1 text-[13px] text-secondary block">
            {article.category} • {article.date}
          </span>
        </div>
      </Link>
    );
  }

  return (
    <article className="group relative h-full">
    <Link to={`/article/${article.slug || article.id}`} className="group flex flex-col h-full">
      <div className="relative aspect-[16/9] w-full overflow-hidden rounded-lg bg-[#e8e8e8]">
        {article.image ? (
          <ImgWithSkeleton
            src={imgSrc(article.image, 400)}
            srcSet={imgSrcSet(article.image, [200, 320, 480, 640])}
            sizes="(max-width: 640px) 50vw, (max-width: 1024px) 33vw, 320px"
            alt={article.title}
            width={400}
            height={225}
            loading="lazy"
            decoding="async"
            className="h-full w-full object-cover transition-transform duration-500"
          />
        ) : (
          <div className="h-full w-full flex items-center justify-center text-secondary font-medium">
            {article.category}
          </div>
        )}

      </div>
      <div className="flex flex-1 flex-col pt-3">
        <span className="mb-1 text-xs font-semibold text-primary">
          {article.category} {article.date && <span className="text-secondary font-normal"> · {article.date}</span>}
        </span>
        <h3 className="mb-2 line-clamp-3 text-lg font-semibold transition-colors group-hover:text-primary">
          {article.title}
        </h3>
        <p className="line-clamp-3 flex-1 text-sm text-secondary">
          {article.excerpt}
        </p>
      </div>
    </Link>
        <ShareButton
          slug={String(article.slug || article.id)}
          title={article.title}
          excerpt={article.excerpt}
          size="sm"
          className="absolute top-2 right-2 md:opacity-0 md:group-hover:opacity-100 focus-visible:opacity-100 shadow-md"
        />
    </article>
  );
}
