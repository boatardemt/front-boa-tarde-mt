import { topics, storiesFor, minimumStories } from '../lib/topics';
import { useNewsCatalog } from '../hooks/useNewsCatalog';
import NotFoundPage from './NotFoundPage';
import { useState } from 'react';
import { useLocation, useParams, Link } from 'react-router-dom';
import { useQuery, useInfiniteQuery } from '@tanstack/react-query';
import { getCategoryIcon } from '../lib/categoryIcons';
import NewsCard from '../components/NewsCard';
import SEO from '../components/SEO';
import { listArticles } from '../services/articleService';
import { listCategories } from '../services/categoryService';
import { normalizeArticles } from '../lib/articleAdapter';
import { Category } from '../types';
import { useIsMobile } from '../hooks/useMediaQuery';
import BannerSlot from '../components/BannerSlot';


const SITE_URL = import.meta.env.VITE_SITE_URL || 'https://www.boatardemt.com';

export default function CategoryPage({ thematic = false }: { thematic?: boolean }) {
  const { pathname } = useLocation();
  const topic = thematic ? topics.find(t => t.path === pathname) : undefined;
  const catalog = useNewsCatalog(!!topic);
  const [windowSize, setWindowSize] = useState({ path: '', count: 12 });
  const limit = windowSize.path === pathname ? windowSize.count : 12;
  const isMobile = useIsMobile();
  const { slug } = useParams<{ slug: string }>();
  const decodedSlug = slug && !thematic ? decodeURIComponent(slug) : '';


  // Usa cache compartilhado de categorias — sem chamada separada por slug
  const { data: allCategories = [] } = useQuery<Category[]>({
    queryKey: ['categories'], enabled: !thematic,
    queryFn: () => listCategories(),
  });

  const category = allCategories.find(
    c => c.slug === decodedSlug || c.name.toLowerCase() === decodedSlug.toLowerCase()
  ) ?? null;

  // Busca artigos filtrados por categoria diretamente no backend
  const { data: pages, isLoading: loadingArticles, hasNextPage, fetchNextPage, isFetchingNextPage, isError, refetch } = useInfiniteQuery({
    initialPageParam: 1,
    getNextPageParam: (last: unknown[], pages) => last.length === 12 ? pages.length + 1 : undefined,
    queryKey: ['articles', 'paged', 'category', decodedSlug],
    queryFn: ({ pageParam }) => listArticles(pageParam, 12, 'published', false, decodedSlug),
    enabled: !!decodedSlug,
  });

  const normalize = (s: string) =>
    s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');

  const categoryArticles = topic ? normalizeArticles(storiesFor(topic, catalog.data || [])) : normalizeArticles(pages?.pages.flat() ?? [])
    .filter(a =>
      a.categories.some(
        c =>
          c.slug === decodedSlug ||
          normalize(c.name) === normalize(decodedSlug)
      )
    )
    .sort((a, b) => new Date(b.publishedAt || 0).getTime() - new Date(a.publishedAt || 0).getTime());

  if (thematic && !topic) return <NotFoundPage />;
  const isLoading = topic ? catalog.isLoading : loadingArticles;

  if (isLoading) {
    return (
      <div className="flex flex-col gap-6 animate-pulse">
        <div className="h-12 bg-[#e8e8e8] rounded w-1/3" />
        <div className="h-6 bg-[#e8e8e8] rounded w-2/3" />
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mt-6">
          {[1, 2, 3, 4, 5, 6].map(i => (
            <div key={i} className="aspect-[4/5] bg-[#e8e8e8] rounded" />
          ))}
        </div>
      </div>
    );
  }

  const categoryName = topic?.name || category?.name || decodedSlug;
  const categoryDescription =
    topic?.description || category?.description ||
    `Notícias, análises e atualizações da editoria de ${categoryName.toLowerCase()}.`;

  const CategoryIcon = getCategoryIcon(category?.icon, false);

  const categoryUrl = SITE_URL + (topic?.path || `/category/${decodedSlug}`);
  const breadcrumbSchema = {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: [
      { '@type': 'ListItem', position: 1, name: 'Início', item: `${SITE_URL}/` },
      { '@type': 'ListItem', position: 2, name: categoryName, item: categoryUrl },
    ],
  };
  const collectionSchema = {
    '@context': 'https://schema.org',
    '@type': 'CollectionPage',
    name: categoryName,
    description: categoryDescription,
    url: categoryUrl,
    inLanguage: 'pt-BR',
    mainEntity: {
      '@type': 'ItemList',
      itemListElement: categoryArticles.slice(0, 20).map((a, i) => ({
        '@type': 'ListItem',
        position: i + 1,
        url: `${SITE_URL}/article/${a.slug}`,
        name: a.title,
      })),
    },
  };

  return (
    <div className="flex flex-col gap-4 md:gap-6">
      <SEO
        title={categoryName}
        description={categoryDescription}
        url={categoryUrl}
        noindex={!!topic && categoryArticles.length < minimumStories}
        structuredData={[breadcrumbSchema, collectionSchema]}
      />

      <header className="border-b border-border pb-6">
        <h1 className={`font-semibold flex items-center ${isMobile ? 'gap-2 text-xl' : 'gap-2 md:gap-3 text-2xl sm:text-3xl md:text-4xl'} leading-tight`}>
          {CategoryIcon && <CategoryIcon className={`text-primary shrink-0 ${isMobile ? 'w-5 h-5' : 'w-6 h-6 md:w-8 md:h-8'}`} />}
          {categoryName}
        </h1>
        <p className="mt-2 max-w-2xl text-secondary">{categoryDescription}</p>
        <p className="mt-2 text-sm text-secondary">
          {categoryArticles.length} {categoryArticles.length === 1 ? 'artigo nesta lista' : 'artigos nesta lista'}
        </p>
      </header>

      {topic && <nav aria-label="Outros temas" className="flex flex-wrap gap-x-4 gap-y-2 text-sm font-semibold text-primary">
        {topics.filter(t => t !== topic && storiesFor(t, catalog.data || []).length >= minimumStories)
          .map(t => <Link className="hover:underline" key={t.path} to={t.path}>{t.name}</Link>)}
      </nav>}
      <BannerSlot position="category_top" />

      {topic && catalog.isError ? <button className="py-3 text-primary" onClick={() => catalog.refetch()}>Falha ao carregar. Tentar novamente</button> : isError && !pages ? <p role="alert">Não foi possível carregar as notícias.</p> : categoryArticles.length > 0 ? (
        <div className={`grid gap-4 md:gap-8 ${isMobile ? 'grid-cols-1' : 'grid-cols-1 md:grid-cols-3'}`}>
          {(topic ? categoryArticles.slice(0, limit) : categoryArticles).map((article, idx) => (
            <div key={article.id} className={idx === 0 ? 'md:col-span-3 lg:col-span-2' : ''}>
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
                variant={idx === 0 ? 'hero' : 'standard'}
              />
            </div>
          ))}
        </div>
      ) : (
        <div className="py-12 text-center text-lg text-secondary">
          {topic ? 'Sem notícias recentes sobre este tema.' : 'Nenhum artigo encontrado nesta categoria.'}
        </div>
      )}


      {topic && limit < categoryArticles.length && <button className="mx-auto rounded-lg border border-border px-6 py-3 text-primary"
        onClick={() => setWindowSize({ path: pathname, count: limit + 12 })}>Carregar mais</button>}
      {!topic && (hasNextPage || isError) && <div className="text-center mt-6">
        <button className="rounded-lg border border-border bg-white text-primary px-6 py-3" disabled={isFetchingNextPage}
          onClick={() => pages ? fetchNextPage() : refetch()}>{isError ? 'Tentar novamente' : isFetchingNextPage ? 'Carregando…' : 'Carregar mais'}</button>
      </div>}
    </div>
  );
}
