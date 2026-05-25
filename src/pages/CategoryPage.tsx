import { useState } from 'react';
import { useParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import * as Icons from 'lucide-react';
import NewsCard from '../components/NewsCard';
import SEO from '../components/SEO';
import { listArticles } from '../services/articleService';
import { listCategories } from '../services/categoryService';
import { normalizeArticles } from '../lib/articleAdapter';
import { Category } from '../types';
import { useIsMobile } from '../hooks/useMediaQuery';
import BannerSlot from '../components/BannerSlot';

const ARTICLES_PER_PAGE = 12;
const SITE_URL = import.meta.env.VITE_SITE_URL || 'https://www.boatardemt.com';

export default function CategoryPage() {
  const isMobile = useIsMobile();
  const { slug } = useParams<{ slug: string }>();
  const decodedSlug = slug ? decodeURIComponent(slug) : '';
  const [visibleCount, setVisibleCount] = useState(ARTICLES_PER_PAGE);

  // Usa cache compartilhado de categorias — sem chamada separada por slug
  const { data: allCategories = [] } = useQuery<Category[]>({
    queryKey: ['categories'],
    queryFn: () => listCategories(),
  });

  const category = allCategories.find(
    c => c.slug === decodedSlug || c.name.toLowerCase() === decodedSlug.toLowerCase()
  ) ?? null;

  // Busca artigos filtrados por categoria diretamente no backend
  const { data: rawArticles = [], isLoading: loadingArticles } = useQuery({
    queryKey: ['articles', 'category', decodedSlug],
    queryFn: () => listArticles(1, 100, 'published', false, decodedSlug),
    enabled: !!decodedSlug,
  });

  const normalize = (s: string) =>
    s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');

  const categoryArticles = normalizeArticles(rawArticles)
    .filter(a =>
      a.categories.some(
        c =>
          c.slug === decodedSlug ||
          normalize(c.name) === normalize(decodedSlug)
      )
    )
    .sort((a, b) => new Date(b.publishedAt || 0).getTime() - new Date(a.publishedAt || 0).getTime());

  const isLoading = loadingArticles;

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

  const categoryName = category?.name || decodedSlug;
  const categoryDescription =
    category?.description ||
    `Notícias, análises e atualizações da editoria de ${categoryName.toLowerCase()}.`;

  const formattedIcon = (category?.icon || '')
    .split('-')
    .map(w => w.charAt(0).toUpperCase() + w.slice(1))
    .join('');
  const CategoryIcon = (Icons as any)[formattedIcon] || null;

  const categoryUrl = `${SITE_URL}/category/${decodedSlug}`;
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
    <div className="flex flex-col gap-10">
      <SEO
        title={categoryName}
        description={categoryDescription}
        url={`/category/${decodedSlug}`}
        structuredData={[breadcrumbSchema, collectionSchema]}
      />

      <header className="border-b border-border pb-6">
        <h1 className={`font-black flex items-center ${isMobile ? 'gap-2 text-xl' : 'gap-2 md:gap-3 text-2xl sm:text-3xl md:text-4xl'} leading-tight`}>
          {CategoryIcon && <CategoryIcon className={`text-primary shrink-0 ${isMobile ? 'w-5 h-5' : 'w-6 h-6 md:w-8 md:h-8'}`} />}
          {categoryName}
        </h1>
        <p className="mt-2 max-w-2xl text-secondary">{categoryDescription}</p>
        <p className="mt-2 text-sm text-secondary">
          {categoryArticles.length} {categoryArticles.length === 1 ? 'artigo' : 'artigos'}
        </p>
      </header>

      <BannerSlot position="category_top" className="mb-6" />

      {categoryArticles.length > 0 ? (
        <div className={`grid gap-4 md:gap-8 ${isMobile ? 'grid-cols-1' : 'grid-cols-1 md:grid-cols-3'}`}>
          {categoryArticles.slice(0, visibleCount).map((article, idx) => (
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
          Nenhum artigo encontrado nesta categoria.
        </div>
      )}

      {visibleCount < categoryArticles.length && (
        <div className="flex justify-center py-8">
          <button
            className="rounded border border-border bg-surface px-8 py-3 font-bold transition-all hover:bg-[#f5f5f5] active:scale-95"
            onClick={() => setVisibleCount(prev => prev + ARTICLES_PER_PAGE)}
          >
            Carregar Mais
          </button>
        </div>
      )}
    </div>
  );
}
