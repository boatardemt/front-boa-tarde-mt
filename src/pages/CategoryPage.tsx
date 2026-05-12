import { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import * as Icons from 'lucide-react';
import NewsCard from '../components/NewsCard';
import SEO from '../components/SEO';
import { getCategoryBySlug } from '../services/categoryService';
import { listArticles } from '../services/articleService';
import { normalizeArticles } from '../lib/articleAdapter';
import { Category } from '../types';
import toast from 'react-hot-toast';

const ARTICLES_PER_PAGE = 12;

export default function CategoryPage() {
  const { slug } = useParams<{ slug: string }>();
  const navigate = useNavigate();
  const decodedSlug = slug ? decodeURIComponent(slug) : '';
  const [visibleCount, setVisibleCount] = useState(ARTICLES_PER_PAGE);

  // Buscar dados da categoria
  const { data: category, isLoading: loadingCategory, error: categoryError } = useQuery<Category>({
    queryKey: ['category', decodedSlug],
    queryFn: () => getCategoryBySlug(decodedSlug),
    enabled: !!decodedSlug,
    retry: 1,
  });

  // Buscar artigos
  const { data: allArticles = [], isLoading: loadingArticles } = useQuery({
    queryKey: ['articles', 'category', decodedSlug],
    queryFn: () => listArticles(1, 100, 'published'),
    enabled: !!decodedSlug,
  });

  // Filtrar artigos pela categoria
  const categoryArticles = normalizeArticles(allArticles).filter((a) =>
    a.categories.some(
      (c) =>
        c.slug === decodedSlug ||
        c.id === category?.id ||
        (c.name && c.name.toLowerCase() === decodedSlug.toLowerCase())
    )
  );

  useEffect(() => {
    if (categoryError) {
      toast.error('Categoria não encontrada');
      navigate('/');
    }
  }, [categoryError, navigate]);

  if (loadingCategory || loadingArticles) {
    return (
      <div className="flex flex-col gap-6 animate-pulse">
        <div className="h-12 bg-surface-container rounded w-1/3" />
        <div className="h-6 bg-surface-container rounded w-2/3" />
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mt-6">
          {[1, 2, 3, 4, 5, 6].map((i) => (
            <div key={i} className="aspect-[4/5] bg-surface-container rounded" />
          ))}
        </div>
      </div>
    );
  }

  if (!category) {
    return (
      <div className="py-12 text-center text-lg text-secondary">
        Categoria não encontrada
      </div>
    );
  }

  const categoryName = category?.name || '';
  const categoryDescription =
    category?.description ||
    `Notícias, análises e atualizações da editoria de ${categoryName.toLowerCase()}.`;

  const formattedIcon = (category.icon || '')
    .split('-')
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
    .join('');
  const CategoryIcon = (Icons as any)[formattedIcon] || null;

  const handleLoadMore = () => setVisibleCount((prev) => prev + ARTICLES_PER_PAGE);

  return (
    <div className="flex flex-col gap-10">
      <SEO
        title={`${categoryName} - Boa Tarde MT`}
        description={categoryDescription}
      />

      <header className="border-b border-border pb-6">
        <h1 className="text-4xl font-black flex items-center gap-3">
          {CategoryIcon && <CategoryIcon className="w-8 h-8 text-primary" />}
          {categoryName}
        </h1>
        <p className="mt-2 max-w-2xl text-secondary">{categoryDescription}</p>
        <p className="mt-2 text-sm text-secondary">
          {categoryArticles.length} {categoryArticles.length === 1 ? 'artigo' : 'artigos'}
        </p>
      </header>

      {categoryArticles.length > 0 ? (
        <div className="grid grid-cols-1 gap-8 md:grid-cols-3">
          {categoryArticles.slice(0, visibleCount).map((article, idx) => (
            <div key={article.id} className={idx === 0 ? 'md:col-span-2' : ''}>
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
            className="flex items-center gap-2 rounded bg-surface-container-low border border-border px-8 py-3 font-bold transition-all hover:bg-surface-container active:scale-95"
            onClick={handleLoadMore}
          >
            Carregar Mais
          </button>
        </div>
      )}
    </div>
  );
}
