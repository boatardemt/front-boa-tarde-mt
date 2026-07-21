import { useInfiniteQuery } from '@tanstack/react-query';
import { useCallback, useRef } from 'react';
import NewsCard from '../components/NewsCard';
import SEO from '../components/SEO';
import { listArticles } from '../services/articleService';
import { normalizeArticles } from '../lib/articleAdapter';
import { useIsMobile } from '../hooks/useMediaQuery';

const PAGE_SIZE = 20;
const SITE_URL = import.meta.env.VITE_SITE_URL || 'https://www.boatardemt.com';

export default function AllNewsPage() {
  const isMobile = useIsMobile();
  const {
    data,
    fetchNextPage,
    hasNextPage,
    isFetchingNextPage,
    isLoading,
  } = useInfiniteQuery({
    queryKey: ['articles', 'infinite'],
    queryFn: ({ pageParam }) => listArticles(pageParam as number, PAGE_SIZE, 'published'),
    initialPageParam: 1,
    getNextPageParam: (lastPage: any[], allPages) =>
      lastPage.length === PAGE_SIZE ? allPages.length + 1 : undefined,
  });

  const articles = normalizeArticles(data?.pages.flat() || []).sort(
    (a, b) => b.publishedAt.getTime() - a.publishedAt.getTime()
  );

  const observerRef = useRef<IntersectionObserver | null>(null);
  const lastArticleRef = useCallback(
    (node: HTMLDivElement | null) => {
      if (isFetchingNextPage) return;
      if (observerRef.current) observerRef.current.disconnect();
      observerRef.current = new IntersectionObserver((entries) => {
        if (entries[0].isIntersecting && hasNextPage) {
          fetchNextPage();
        }
      });
      if (node) observerRef.current.observe(node);
    },
    [isFetchingNextPage, hasNextPage, fetchNextPage]
  );

  if (isLoading) {
    return (
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 animate-pulse">
        {[1, 2, 3, 4, 5, 6].map((i) => (
          <div key={i} className="aspect-[4/5] bg-surface-container rounded" />
        ))}
      </div>
    );
  }

  const allNewsUrl = `${SITE_URL}/all`;
  const breadcrumbSchema = {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: [
      { '@type': 'ListItem', position: 1, name: 'Início', item: `${SITE_URL}/` },
      { '@type': 'ListItem', position: 2, name: 'Todas as Notícias', item: allNewsUrl },
    ],
  };
  const collectionSchema = {
    '@context': 'https://schema.org',
    '@type': 'CollectionPage',
    name: 'Todas as Notícias',
    description: 'Confira todas as nossas notícias em um só lugar.',
    url: allNewsUrl,
    inLanguage: 'pt-BR',
    mainEntity: {
      '@type': 'ItemList',
      itemListElement: articles.slice(0, 20).map((a, i) => ({
        '@type': 'ListItem',
        position: i + 1,
        url: `${SITE_URL}/article/${a.slug}`,
        name: a.title,
      })),
    },
  };

  return (
    <div className="flex flex-col gap-10">
      <SEO
        title="Todas as Notícias"
        description="Confira todas as nossas notícias em um só lugar."
        url="/all"
        structuredData={[breadcrumbSchema, collectionSchema]}
      />
      <header className="border-b border-border pb-6">
        <h1 className={`font-black leading-tight ${isMobile ? 'text-xl' : 'text-2xl sm:text-3xl md:text-4xl'}`}>Todas as Notícias</h1>
        <p className="mt-2 text-secondary">
          Confira nosso acervo completo de artigos em todas as categorias.
        </p>
      </header>

      <div className={`grid gap-4 md:gap-6 ${isMobile ? 'grid-cols-1' : 'grid-cols-1 md:grid-cols-2 lg:grid-cols-3'}`}>
        {articles.map((article, idx) => (
          <div
            key={article.id}
            ref={idx === articles.length - 1 ? lastArticleRef : null}
          >
            <NewsCard
              article={{
                id: article.id,
                title: article.title,
                slug: article.slug,
                excerpt: article.excerpt,
                content: article.content,
                image: article.image,
                category: article.primaryCategory.name,
                date: article.formattedDate,
                author: article.author,
                categories: article.categories,
              }}
            />
          </div>
        ))}
      </div>

      {isFetchingNextPage && (
        <div className="flex justify-center py-8">
          <div className="h-8 w-8 animate-spin rounded-full border-4 border-primary border-t-transparent" />
        </div>
      )}

      {!hasNextPage && articles.length > 0 && (
        <p className="text-center text-secondary py-4">
          Você chegou ao fim das notícias!
        </p>
      )}
    </div>
  );
}
