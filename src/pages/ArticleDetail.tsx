import { useState, useEffect } from 'react';
import { imgSrc, imgSrcSet } from '../lib/imgUtils';

const SITE_URL = import.meta.env.VITE_SITE_URL || 'https://www.boatardemt.com';
const SITE_NAME = import.meta.env.VITE_SITE_NAME || 'Boa Tarde MT';
import { useParams, Link, useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { Calendar, BookOpen } from 'lucide-react';
import ShareButton from '../components/ShareButton';
import NewsCard from '../components/NewsCard';
import SEO from '../components/SEO';
import { getArticleBySlug } from '../services/articleService';
import { subscribeToNewsletter } from '../services/newsletterService';
import { useFeed } from '../hooks/useFeed';
import { useArticles } from '../lib/store';
import { useConfig } from '../lib/configService';
import { normalizeArticle, normalizeArticles } from '../lib/articleAdapter';
import { isValidEmail } from '../lib/validators';
import BannerSlot from '../components/BannerSlot';
import { toISO } from '../lib/dateUtils';
import toast from 'react-hot-toast';

function processContent(html: string): string {
  const toEmbed = (_: string, id: string) =>
    `<div class="yt-embed"><iframe src="https://www.youtube-nocookie.com/embed/${id}" allowfullscreen loading="lazy"></iframe></div>`;
  const toTweet = (url: string) =>
    `<blockquote class="twitter-tweet" data-dnt="true"><a href="${url}"></a></blockquote>`;

  // Convert anchor tags wrapping YouTube URLs
  let out = html.replace(
    /<a[^>]+href="https?:\/\/(?:www\.)?(?:youtu\.be\/|youtube\.com\/watch\?v=)([a-zA-Z0-9_-]{11})[^"]*"[^>]*>.*?<\/a>/gi,
    toEmbed
  );
  // Convert bare YouTube URLs in text (skip URLs already inside attribute values)
  out = out.replace(
    /https?:\/\/(?:www\.)?(?:youtu\.be\/|youtube\.com\/watch\?v=)([a-zA-Z0-9_-]{11})[^\s<"']*/gi,
    (match, id, offset, str) => {
      const before = str.slice(Math.max(0, offset - 2), offset);
      if (before.endsWith('="') || before.endsWith("='")) return match;
      return toEmbed(match, id);
    }
  );
  // Fix existing iframes with non-embed YouTube URL (e.g. Quill saved watch?v= in src)
  out = out.replace(
    /<iframe([^>]*)\ssrc="https?:\/\/(?:www\.)?youtube\.com\/watch\?v=([a-zA-Z0-9_-]{11})[^"]*"([^>]*)>/gi,
    (_: string, before: string, id: string, after: string) =>
      `<iframe${before} src="https://www.youtube-nocookie.com/embed/${id}"${after}>`
  );
  // Convert anchor tags wrapping Twitter/X tweet URLs
  out = out.replace(
    /<a[^>]+href="(https?:\/\/(?:www\.)?(?:twitter\.com|x\.com)\/\w+\/status\/\d+[^"]*)"[^>]*>.*?<\/a>/gi,
    (_, url) => toTweet(url)
  );
  // Convert bare Twitter/X tweet URLs
  out = out.replace(
    /https?:\/\/(?:www\.)?(?:twitter\.com|x\.com)\/\w+\/status\/\d+[^\s<"']*/gi,
    (match, offset, str) => {
      const before = str.slice(Math.max(0, offset - 2), offset);
      if (before.endsWith('="') || before.endsWith("='")) return match;
      return toTweet(match);
    }
  );
  // Strip soft hyphens (&shy; / ­) — browser uses them to break words
  out = out.replace(/­/g, '');
  // Replace &nbsp; and unicode non-breaking spaces with regular spaces
  // so the browser can break lines at word boundaries normally
  out = out.replace(/&nbsp;/g, ' ').replace(/ /g, ' ');
  return out;
}

export default function ArticleDetail() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { feed } = useFeed();
  const { articles } = useArticles();
  const { data: rawConfig } = useConfig();
  const newsletterEnabled: boolean = (() => {
    const raw = rawConfig?.widgetsConfig;
    if (!raw) return true;
    try {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) {
        const w = parsed.find((x: any) => x.id === 'newsletter');
        return w ? w.enabled !== false : true;
      }
    } catch {}
    return true;
  })();
  const [newsletterEmail, setNewsletterEmail] = useState('');
  const [subscribing, setSubscribing] = useState(false);

  const { data: apiArticle, isLoading, error } = useQuery({
    queryKey: ['article', id],
    queryFn: async () => {
      const res = await getArticleBySlug(id!);
      if ((res as any).error) throw new Error((res as any).error);
      return res;
    },
    enabled: !!id,
    retry: 1,
  });

  const articleFromAPI = apiArticle ? normalizeArticle(apiArticle) : null;
  
  const articleFromFeed = feed ? [
      feed.heroArticle, 
      ...(articles || []),
      ...(feed.breakingNews || []), 
      ...(feed.carousels?.mundoPolitica || []),
      ...(feed.carousels?.cienciaCultura || []),
      ...(feed.carousels?.tecnologiaNegocios || [])
    ].filter(Boolean).find((a: any) => a.id.toString() === id || a.slug === id) : null;

  const article = articleFromAPI || (articleFromFeed ? normalizeArticle(articleFromFeed) : null);

  const currentCat = (articleFromAPI || (articleFromFeed as any))?.categories?.[0]?.slug;

  const relatedPool = [
    ...(feed?.breakingNews || []),
    ...(feed?.carousels ? (Object.values(feed.carousels) as any[][]).flat() : []),
    ...(articles || []),
  ].filter(Boolean);

  const seenIds = new Set<number>();
  const dedupedPool = relatedPool.filter((a: any) => {
    if (seenIds.has(a.id)) return false;
    seenIds.add(a.id);
    return true;
  });

  const relatedArticles = dedupedPool
    .filter((a: any) => a.id.toString() !== id && a.slug !== id)
    .sort((a: any, b: any) => {
      const aMatch = a.categories?.some((c: any) => c.slug === currentCat) ? 0 : 1;
      const bMatch = b.categories?.some((c: any) => c.slug === currentCat) ? 0 : 1;
      return aMatch - bMatch;
    })
    .slice(0, 6)
    .map(normalizeArticle);

  useEffect(() => {
    if (error && !articleFromFeed) {
      toast.error('Artigo não encontrado');
    }
  }, [error, articleFromFeed]);

  const [scrolled, setScrolled] = useState(false);
  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 350);
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  useEffect(() => {
    if (!id) return;
    const apiUrl = (import.meta.env.VITE_API_URL ?? '').replace(/\/+$/, '');
    const base = apiUrl.startsWith('http') ? `${apiUrl}/api` : '/api';
    fetch(`${base}/articles/${id}/view`, { method: 'POST' }).catch(() => {});
  }, [id]);

  useEffect(() => {
    const content = article?.content || '';
    if (!content.includes('twitter.com') && !content.includes('x.com')) return;
    const w = window as any;
    if (w.twttr?.widgets) { w.twttr.widgets.load(); return; }
    if (document.querySelector('script[src*="platform.twitter.com/widgets.js"]')) return;
    const s = document.createElement('script');
    s.src = 'https://platform.twitter.com/widgets.js';
    s.async = true;
    s.charset = 'utf-8';
    document.body.appendChild(s);
  }, [article?.content]);

  if (isLoading && !article) {
    return (
      <div className="flex flex-col gap-6 animate-pulse max-w-3xl mx-auto">
        <div className="h-12 bg-[#e8e8e8] rounded w-3/4" />
        <div className="h-6 bg-[#e8e8e8] rounded w-1/2" />
        <div className="aspect-video bg-[#e8e8e8] rounded" />
        <div className="space-y-3">
          <div className="h-4 bg-[#e8e8e8] rounded" />
          <div className="h-4 bg-[#e8e8e8] rounded" />
          <div className="h-4 bg-[#e8e8e8] rounded w-2/3" />
        </div>
      </div>
    );
  }

  if (!article) {
    return (
      <div className="flex justify-center p-12 text-secondary">
        Notícia não encontrada.
      </div>
    );
  }

  const handleNewsletterSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isValidEmail(newsletterEmail)) {
      toast.error('Email inválido');
      return;
    }

    setSubscribing(true);
    try {
      await subscribeToNewsletter(newsletterEmail);
      toast.success('Inscrito com sucesso na newsletter!');
      setNewsletterEmail('');
    } catch (err: any) {
      toast.error('Erro ao inscrever. Tente novamente.');
    } finally {
      setSubscribing(false);
    }
  };

  const articleUrl = `${SITE_URL}/article/${article.slug}`;
  const structuredData = {
    '@context': 'https://schema.org',
    '@type': 'NewsArticle',
    mainEntityOfPage: { '@type': 'WebPage', '@id': articleUrl },
    headline: article.title,
    description: article.excerpt,
    image: article.image ? [article.image] : [],
    datePublished: toISO(article.publishedAt),
    dateModified: toISO(article.publishedAt),
    author: [{
      '@type': 'Person',
      name: article.author.name,
      ...(article.author.slug ? { url: `${SITE_URL}/autor/${article.author.slug}` } : {}),
    }],
    publisher: {
      '@type': 'NewsMediaOrganization',
      '@id': `${SITE_URL}/#organization`,
      name: SITE_NAME,
      logo: { '@type': 'ImageObject', url: `${SITE_URL}/logo.png`, width: 512, height: 512 },
    },
    url: articleUrl,
    keywords: article.categories.map(c => c.name).join(', '),
    articleSection: article.primaryCategory.name,
    inLanguage: 'pt-BR',
  };

  const breadcrumbSchema = {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: [
      { '@type': 'ListItem', position: 1, name: 'Início', item: `${SITE_URL}/` },
      ...(article.primaryCategory.slug
        ? [{
            '@type': 'ListItem',
            position: 2,
            name: article.primaryCategory.name,
            item: `${SITE_URL}/category/${article.primaryCategory.slug}`,
          }]
        : []),
      {
        '@type': 'ListItem',
        position: article.primaryCategory.slug ? 3 : 2,
        name: article.title,
        item: articleUrl,
      },
    ],
  };

  return (
    <div className="flex flex-col gap-12 lg:flex-row overflow-hidden">
      {scrolled && (
        <ShareButton
          url={articleUrl}
          title={article.title}
          excerpt={article.excerpt}
          size="lg"
          className="fixed bottom-20 right-4 z-50 shadow-xl"
        />
      )}
      <SEO
        title={article.title}
        description={article.excerpt}
        type="article"
        image={article.image}
        url={`${SITE_URL}/article/${article.slug}`}
        structuredData={[structuredData, breadcrumbSchema]}
      />

      <main className="flex-1 min-w-0 overflow-hidden">
        <nav className="mb-8 flex items-center gap-2 text-xs text-secondary">
          <Link to="/" className="hover:text-primary transition-colors">
            Início
          </Link>
          <span>/</span>
          {article.primaryCategory.slug && (
            <>
              <Link
                to={`/category/${article.primaryCategory.slug}`}
                className="hover:text-primary transition-colors"
              >
                {article.primaryCategory.name}
              </Link>
              <span>/</span>
            </>
          )}
          <span className="font-bold">Artigo</span>
        </nav>

        <header className="mb-8">
          <h1 className="mb-4 text-2xl font-black leading-tight sm:text-3xl md:text-4xl lg:text-5xl">
            {article.title}
          </h1>
          <p className="mb-8 text-lg text-secondary sm:text-xl md:text-2xl">{article.excerpt}</p>

          <div className="flex flex-col items-start justify-between gap-4 border-y border-border py-4 sm:flex-row sm:items-center">
            <div className="flex items-center gap-4">
              {article.author.avatar ? (
                <img
                  src={imgSrc(article.author.avatar, 80)}
                  alt={article.author.name}
                  className="h-10 w-10 rounded-full object-cover"
                />
              ) : (
                <div className="h-10 w-10 rounded-full bg-primary/20 flex items-center justify-center text-primary font-bold text-lg">
                  {article.author.name[0]?.toUpperCase() || 'A'}
                </div>
              )}
              <div>
                <p className="text-sm font-bold">
                  <Link
                    to={`/autor/${article.author.slug || article.author.id}`}
                    className="transition-colors hover:text-primary hover:underline"
                  >
                    {article.author.name}
                  </Link>
                </p>
                <p className="text-xs text-secondary">Jornalista</p>
              </div>
            </div>
            <div className="flex items-center gap-4 text-xs text-secondary">
              <span className="flex items-center gap-1">
                <Calendar className="h-4 w-4" />
                <time dateTime={toISO(article.publishedAt)}>{article.formattedDate}</time>
              </span>
              <span className="flex items-center gap-1">
                <BookOpen className="h-4 w-4" />
                {article.readTime}
              </span>
              <ShareButton
                url={articleUrl}
                title={article.title}
                excerpt={article.excerpt}
                showLabel
                size="sm"
              />
            </div>
          </div>
        </header>

        <BannerSlot position="article_top" className="mb-8" />

        {article.image && (
          <figure className="mb-8">
            <div className="aspect-[16/9] w-full overflow-hidden rounded-lg shadow-md bg-[#e8e8e8]">
              <img
                src={imgSrc(article.image, 900)}
                srcSet={imgSrcSet(article.image, [480, 900, 1400])}
                sizes="(max-width: 896px) 100vw, 896px"
                alt={article.title}
                loading="eager"
                fetchPriority="high"
                className="w-full h-full object-cover"
              />
            </div>
            {article.imageCaption && (
              <figcaption className="mt-2 text-right text-xs text-secondary">
                {article.imageCaption}
              </figcaption>
            )}
          </figure>
        )}

        <div className="w-full max-w-full overflow-hidden">
          <article
            className="article-content"
            dangerouslySetInnerHTML={{
              __html: processContent(article.content || '<p>Conteúdo não disponível.</p>'),
            }}
          />
        </div>

        {/* Newsletter mobile — aparece apenas abaixo de xl onde o aside fica oculto */}
        {newsletterEnabled && <div className="xl:hidden mt-10 rounded-xl border border-border bg-surface p-5">
          <p className="text-xs font-black uppercase tracking-widest text-primary mb-1">Newsletter</p>
          <p className="text-xs text-secondary mb-3">Receba as principais notícias no seu e-mail.</p>
          <form onSubmit={handleNewsletterSubmit} className="flex gap-2">
            <input
              type="email"
              value={newsletterEmail}
              onChange={e => setNewsletterEmail(e.target.value)}
              placeholder="Seu e-mail"
              required
              disabled={subscribing}
              className="flex-1 h-9 rounded-md border border-border bg-background px-3 text-xs focus:border-primary focus:outline-none transition-all disabled:opacity-50"
            />
            <button
              type="submit"
              disabled={subscribing || !newsletterEmail}
              className="h-9 rounded-md bg-primary px-4 text-xs font-bold text-white hover:bg-primary-light transition-all disabled:opacity-50"
            >
              {subscribing ? '...' : 'Assinar'}
            </button>
          </form>
          <p className="text-[10px] text-secondary mt-2 leading-snug">
            Serviço para maiores de 18 anos. Ao assinar, você concorda com nossa{' '}
            <a href="/privacidade" className="underline hover:text-secondary">Política de Privacidade</a>.
            Cancele pelo link no rodapé de qualquer e-mail.
          </p>
        </div>}

        <footer className="mt-8 flex flex-wrap items-center justify-between gap-6 border-t border-border pt-8">
          <div className="flex gap-2 flex-wrap">
            {article.categories.map((tag) => (
              <span
                key={tag.id}
                className="rounded-full bg-[#f0f0f0] px-3 py-1 text-xs text-secondary"
              >
                {tag.name}
              </span>
            ))}
          </div>
          <ShareButton
            url={articleUrl}
            title={article.title}
            excerpt={article.excerpt}
            showLabel
            size="lg"
          />
        </footer>

        <BannerSlot position="article_after_content" className="my-8" />

        {relatedArticles.length > 0 && (
          <section className="mt-12 border-t border-border pt-8">
            <h3 className="mb-4 flex items-center gap-2 text-sm font-black uppercase tracking-widest">
              <span className="w-2 h-2 rounded-full bg-primary shrink-0" />
              Leia também
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {relatedArticles.map((related) => (
                <NewsCard
                  key={related.id}
                  article={{
                    id: related.id,
                    title: related.title,
                    slug: related.slug,
                    excerpt: related.excerpt,
                    content: related.content,
                    image: related.image,
                    category: related.primaryCategory.name,
                    date: related.formattedDate,
                    author: related.author,
                    categories: related.categories,
                  }}
                  variant="compact"
                />
              ))}
            </div>
          </section>
        )}
      </main>

      <aside className="sticky top-24 h-fit shrink-0 xl:w-56 hidden xl:flex flex-col gap-6">
        {newsletterEnabled && (
          <section className="rounded-lg border border-border bg-surface p-4">
            <p className="text-[9px] font-black uppercase tracking-widest text-primary mb-1">Newsletter</p>
            <p className="mb-3 text-xs text-secondary leading-relaxed">Receba as notícias no seu e-mail.</p>
            <form onSubmit={handleNewsletterSubmit} className="flex flex-col gap-2">
              <input
                type="email"
                value={newsletterEmail}
                onChange={(e) => setNewsletterEmail(e.target.value)}
                placeholder="Seu e-mail"
                required
                disabled={subscribing}
                className="h-9 rounded-md border border-border bg-background px-3 text-xs focus:border-primary focus:outline-none transition-all disabled:opacity-50"
              />
              <button
                type="submit"
                disabled={subscribing || !newsletterEmail}
                className="h-9 rounded-md bg-primary text-xs font-bold text-white transition-all hover:bg-primary-light disabled:opacity-50"
              >
                {subscribing ? 'Inscrevendo...' : 'Assinar'}
              </button>
            </form>
            <p className="text-[10px] text-secondary mt-2 leading-snug">
              Serviço para maiores de 18 anos. Ao assinar, você concorda com nossa{' '}
              <a href="/privacidade" className="underline hover:text-secondary">Política de Privacidade</a>.
              Cancele pelo link no rodapé de qualquer e-mail.
            </p>
          </section>
        )}

        {relatedArticles.length > 0 && (
          <section>
            <h3 className="mb-3 flex items-center gap-2 border-b border-border pb-2 text-sm font-black uppercase tracking-widest">
              Mais Lidos
            </h3>
            <div className="flex flex-col gap-4">
              {relatedArticles.map((related) => (
                <NewsCard
                  key={related.id}
                  article={{
                    id: related.id,
                    title: related.title,
                    slug: related.slug,
                    excerpt: related.excerpt,
                    content: related.content,
                    image: related.image,
                    category: related.primaryCategory.name,
                    date: related.formattedDate,
                    author: related.author,
                    categories: related.categories,
                  }}
                  variant="compact"
                />
              ))}
            </div>
          </section>
        )}
      </aside>
    </div>
  );
}
