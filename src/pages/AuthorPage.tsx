import { useParams, Link } from 'react-router-dom';
import { useQuery, useInfiniteQuery } from '@tanstack/react-query';
import NewsCard from '../components/NewsCard';
import SEO from '../components/SEO';
import { getAuthorBySlug } from '../services/authorService';
import { listArticlesByAuthor } from '../services/articleService';
import { normalizeArticles } from '../lib/articleAdapter';
import { useIsMobile } from '../hooks/useMediaQuery';
import { imgSrc } from '../lib/imgUtils';

const SITE_URL = import.meta.env.VITE_SITE_URL || 'https://www.boatardemt.com';

export default function AuthorPage() {
  const isMobile = useIsMobile();
  const { slug } = useParams<{ slug: string }>();

  const { data: authorData, isLoading: loadingProfile } = useQuery({
    queryKey: ['author', slug],
    queryFn: () => getAuthorBySlug(slug!),
    enabled: !!slug,
  });

  const { data: pages, isLoading: loadingArticles, hasNextPage, fetchNextPage, isFetchingNextPage, isError, refetch } = useInfiniteQuery({
    initialPageParam: 1,
    getNextPageParam: (last: unknown[], pages) => last.length === 12 ? pages.length + 1 : undefined,
    queryKey: ['articles', 'paged', 'author', slug],
    queryFn: ({ pageParam }) => listArticlesByAuthor(slug!, pageParam, 12),
    enabled: !!slug,
  });

  const isLoading = loadingProfile || loadingArticles;
  const articles = normalizeArticles(pages?.pages.flat() ?? []).sort(
    (a, b) => b.publishedAt.getTime() - a.publishedAt.getTime()
  );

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

  const author = authorData?.author;

  if (!author) {
    return (
      <>
        <SEO title="Autor não encontrado" noindex url={`/autor/${slug}`} />
        <div className="py-16 text-center">
          <p className="mb-4 text-lg text-secondary">Autor não encontrado.</p>
          <Link to="/" className="text-primary hover:underline">← Voltar à página inicial</Link>
        </div>
      </>
    );
  }

  const authorUrl = `${SITE_URL}/autor/${author.slug}`;

  const personSchema = {
    '@context': 'https://schema.org',
    '@type': 'ProfilePage',
    mainEntity: {
      '@type': 'Person',
      name: author.name,
      url: authorUrl,
      ...(author.avatar ? { image: author.avatar } : {}),
      ...(author.bio ? { description: author.bio } : {}),
      ...(author.expertise?.length ? { knowsAbout: author.expertise } : {}),
      ...(author.sameAs?.length ? { sameAs: author.sameAs } : {}),
      jobTitle: 'Jornalista',
      worksFor: {
        '@type': 'NewsMediaOrganization',
        '@id': `${SITE_URL}/#organization`,
        name: 'Boa Tarde MT',
        url: SITE_URL,
        logo: { '@type': 'ImageObject', url: `${SITE_URL}/logo.png`, width: 512, height: 512 },
      },
    },
  };

  return (
    <div className="flex flex-col gap-10">
      <SEO
        title={author.name}
        description={author.bio || `Matérias e reportagens de ${author.name} no Boa Tarde MT — portal de notícias de Mato Grosso.`}
        url={`/autor/${author.slug}`}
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
          <div className="flex h-16 w-16 shrink-0 items-center justify-center rounded-full bg-primary/10 text-2xl font-semibold text-primary">
            {author.name[0]?.toUpperCase()}
          </div>
        )}
        <div>
          <p className="text-[13px] font-semibold text-primary">Jornalista</p>
          <h1 className={`font-semibold leading-tight ${isMobile ? 'text-xl' : 'text-2xl sm:text-3xl md:text-4xl'}`}>
            {author.name}
          </h1>
          {author.expertise?.length ? (
            <p className="mt-1 text-xs text-secondary">{author.expertise.join(' · ')}</p>
          ) : null}
          <p className="mt-1 text-sm text-secondary">
            Últimas matérias
          </p>
        </div>
      </header>

      {author.bio && (
        <p className="text-sm leading-relaxed text-secondary -mt-4">{author.bio}</p>
      )}

      {author.sameAs?.length ? (
        <div className="flex gap-3 -mt-6">
          {author.sameAs.map(url => (
            <a
              key={url}
              href={url}
              target="_blank"
              rel="noopener noreferrer"
              className="text-xs text-primary hover:underline"
            >
              {new URL(url).hostname.replace('www.', '')}
            </a>
          ))}
        </div>
      ) : null}

      {isError && !pages ? <p role="alert">Não foi possível carregar as notícias.</p> : articles.length > 0 ? (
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
      {(hasNextPage || isError) && <div className="text-center mt-6">
        <button className="rounded-lg border border-border bg-white text-primary px-6 py-3" disabled={isFetchingNextPage}
          onClick={() => pages ? fetchNextPage() : refetch()}>{isError ? 'Tentar novamente' : isFetchingNextPage ? 'Carregando…' : 'Carregar mais'}</button>
      </div>}
    </div>
  );
}
