import { useParams, Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import NewsCard from '../components/NewsCard';
import SEO from '../components/SEO';
import { listArticles } from '../services/articleService';
import { normalizeArticles } from '../lib/articleAdapter';
import { useIsMobile } from '../hooks/useMediaQuery';
import { imgSrc } from '../lib/imgUtils';

const SITE_URL = import.meta.env.VITE_SITE_URL || 'https://www.boatardemt.com';

export default function AuthorPage() {
  const isMobile = useIsMobile();
  const { id } = useParams<{ id: string }>();

  const { data: rawArticles = [], isLoading } = useQuery({
    queryKey: ['articles', 'author', id],
    queryFn: () => listArticles(1, 200, 'published'),
    enabled: !!id,
  });

  const articles = normalizeArticles(rawArticles)
    .filter(a => String(a.author.id) === String(id))
    .sort((a, b) => b.publishedAt.getTime() - a.publishedAt.getTime());

  if (isLoading) {
    return (
      <div className="flex flex-col gap-6 animate-pulse">
        <div className="h-16 w-2/3 rounded bg-[#e8e8e8]" />
        <div className="grid grid-cols-1 gap-6 md:grid-cols-3">
          {[1, 2, 3, 4, 5, 6].map(i => (
            <div key={i} className="aspect-[4/5] rounded bg-[#e8e8e8]" />
          ))}
        </div>
      </div>
    );
  }

  const author = articles[0]?.author;

  if (!author) {
    return (
      <>
        <SEO title="Autor não encontrado" noindex url={`/autor/${id}`} />
        <div className="py-16 text-center">
          <p className="mb-4 text-lg text-secondary">Autor não encontrado.</p>
          <Link to="/" className="text-primary hover:underline">← Voltar à página inicial</Link>
        </div>
      </>
    );
  }

  const authorUrl = `${SITE_URL}/autor/${id}`;
  const personSchema = {
    '@context': 'https://schema.org',
    '@type': 'ProfilePage',
    mainEntity: {
      '@type': 'Person',
      name: author.name,
      url: authorUrl,
      ...(author.avatar ? { image: author.avatar } : {}),
      jobTitle: 'Jornalista',
      worksFor: {
        '@type': 'NewsMediaOrganization',
        name: 'Boa Tarde MT',
        url: SITE_URL,
      },
    },
  };

  return (
    <div className="flex flex-col gap-10">
      <SEO
        title={author.name}
        description={`Matérias e reportagens de ${author.name} no Boa Tarde MT — portal de notícias de Mato Grosso.`}
        url={`/autor/${id}`}
        structuredData={personSchema}
      />

      <header className="flex items-center gap-4 border-b border-border pb-6">
        {author.avatar ? (
          <img
            src={imgSrc(author.avatar, 96)}
            alt={author.name}
            width={72}
            height={72}
            className="h-16 w-16 shrink-0 rounded-full border border-border object-cover"
          />
        ) : (
          <div className="flex h-16 w-16 shrink-0 items-center justify-center rounded-full bg-primary/10 text-2xl font-black text-primary">
            {author.name[0]?.toUpperCase()}
          </div>
        )}
        <div>
          <p className="text-[11px] font-black uppercase tracking-widest text-primary">Jornalista</p>
          <h1 className={`font-black leading-tight ${isMobile ? 'text-xl' : 'text-2xl sm:text-3xl md:text-4xl'}`}>
            {author.name}
          </h1>
          <p className="mt-1 text-sm text-secondary">
            {articles.length} {articles.length === 1 ? 'matéria publicada' : 'matérias publicadas'}
          </p>
        </div>
      </header>

      {articles.length > 0 ? (
        <div className={`grid gap-4 md:gap-8 ${isMobile ? 'grid-cols-1' : 'grid-cols-1 md:grid-cols-3'}`}>
          {articles.map(article => (
            <NewsCard
              key={article.id}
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
          ))}
        </div>
      ) : (
        <div className="py-12 text-center text-lg text-secondary">
          Nenhuma matéria encontrada para este autor.
        </div>
      )}
    </div>
  );
}
