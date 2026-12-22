import { useState, useEffect, useMemo, useRef } from 'react';
import { imgSrc, imgSrcSet } from '../lib/imgUtils';
import { processContent, extractYouTubeId } from '../lib/processContent';
import { renderInstagramEmbeds } from '../lib/instagramEmbed';

const SITE_URL = import.meta.env.VITE_SITE_URL || 'https://www.boatardemt.com';
const SITE_NAME = import.meta.env.VITE_SITE_NAME || 'Boa Tarde MT';
import { useParams, Link, useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { Calendar } from 'lucide-react';
import ShareButton from '../components/ShareButton';
import NewsCard from '../components/NewsCard';
import SEO from '../components/SEO';
import NotFoundBlock from '../components/NotFoundBlock';
import { getArticleBySlug } from '../services/articleService';
import { subscribeToNewsletter } from '../services/newsletterService';
import { useFeed } from '../hooks/useFeed';
import { useNewsCatalog } from '../hooks/useNewsCatalog';
import { minimumStories, recommend, storiesFor, topicsFor } from '../lib/topics';
import { useConfig } from '../lib/configService';
import { normalizeArticle, normalizeArticles } from '../lib/articleAdapter';
import { isValidEmail } from '../lib/validators';
import BannerSlot from '../components/BannerSlot';
import ArticleComments from '../components/ArticleComments';
import { toISO } from '../lib/dateUtils';
import toast from 'react-hot-toast';

export default function ArticleDetail() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { feed } = useFeed();
  const { data: articles = [] } = useNewsCatalog();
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
  const [newsletterError, setNewsletterError] = useState('');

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

  const contextStory = apiArticle || articleFromFeed;
  const suggestions = useMemo(() => contextStory ? recommend(contextStory, articles) : [], [contextStory, articles]);
  const subjects = useMemo(() => contextStory ? topicsFor(contextStory)
    .filter(t => storiesFor(t, articles).length >= minimumStories) : [], [contextStory, articles]);
  const inlineStory = suggestions.find(item => item.contextual &&
    !article?.content?.includes('/article/' + item.story.slug))?.story;
  const relatedArticles = normalizeArticles(suggestions.slice(0, 6).map(item => item.story));
  const sidebarArticles = normalizeArticles(suggestions.slice(6, 10).map(item => item.story));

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

  const processedContent = useMemo(
    () => processContent(article?.content || '<p>Conteúdo não disponível.</p>'),
    [article?.content]
  );

  const youtubeId = useMemo(() => extractYouTubeId(article?.content || ''), [article?.content]);
  const whatsappHref = useMemo(() => {
    const raw = article?.whatsappUrl?.trim();
    if (!raw) return '';
    try {
      const url = new URL(raw);
      return url.protocol === 'https:' && ['wa.me', 'api.whatsapp.com', 'chat.whatsapp.com', 'whatsapp.com', 'www.whatsapp.com'].includes(url.hostname.toLowerCase()) ? url.href : '';
    } catch { return ''; }
  }, [article?.whatsappUrl]);

  const contentRef = useRef<HTMLElement>(null);
  const lastWrittenHtmlRef = useRef<string | null>(null);
  useEffect(() => {
    if (!contentRef.current) return;
    if (lastWrittenHtmlRef.current !== processedContent) {
      contentRef.current.innerHTML = processedContent;
      lastWrittenHtmlRef.current = processedContent;
    }
    return renderInstagramEmbeds(contentRef.current);
  }, [processedContent]);

  useEffect(() => {
    if (!inlineStory || !contentRef.current || contentRef.current.textContent?.includes('Leia também')) return;
    const paragraphs = [...contentRef.current.querySelectorAll(':scope > p')].filter(p => (p.textContent || '').trim().length > 60);
    if (paragraphs.length < 4) return;
    const box = document.createElement('aside');
    box.className = 'my-6 border-l-2 border-primary pl-4 text-base font-semibold';
    const link = document.createElement('a');
    link.href = '/article/' + encodeURIComponent(inlineStory.slug);
    link.textContent = inlineStory.title;
    box.append('Leia também · ', link);
    paragraphs[1].after(box);
    return () => box.remove();
  }, [processedContent, inlineStory]);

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
      <>
        {/* Sem este SEO, o Helmet retém o canonical/title da página anterior
            na navegação SPA — canonical stale apontando pra outra URL. */}
        <SEO noindex title="Notícia não encontrada" url={`/article/${id}`} />
        <NotFoundBlock
          title="Notícia não encontrada"
          message="Essa notícia não existe, foi removida ou o link está incorreto."
          secondaryTo="/all"
          secondaryLabel="Ver todas as notícias"
        />
      </>
    );
  }

  const handleNewsletterSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isValidEmail(newsletterEmail)) {
      setNewsletterError('Digite um e-mail válido, ex: nome@email.com');
      return;
    }
    setNewsletterError('');

    setSubscribing(true);
    try {
      await subscribeToNewsletter(newsletterEmail);
      toast.success('Inscrito com sucesso na newsletter!');
      setNewsletterEmail('');
    } catch (err: any) {
      setNewsletterError('Não foi possível inscrever. Tente novamente.');
    } finally {
      setSubscribing(false);
    }
  };

  const articleUrl = `${SITE_URL}/article/${article.slug}`;
  // Match the server's preferred cover URL. Unknown dimensions are omitted:
  // uploads have different sizes, so declaring 1280x720 would be inaccurate.
  const articleImage = article.image ? imgSrc(article.image, 1200) : undefined;
  const structuredData = {
    '@context': 'https://schema.org',
    '@type': 'NewsArticle',
    mainEntityOfPage: { '@type': 'WebPage', '@id': articleUrl },
    headline: article.title,
    description: article.excerpt,
    image: articleImage
      ? [{
          '@type': 'ImageObject',
          url: articleImage,
          ...(article.imageCaption ? { caption: article.imageCaption } : {}),
        }]
      : [],
    datePublished: toISO(article.publishedAt),
    dateModified: toISO(article.updatedAt || article.publishedAt),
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
    speakable: {
      '@type': 'SpeakableSpecification',
      cssSelector: ['article h1', 'article > p'],
    },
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

  const videoSchema = youtubeId ? {
    '@context': 'https://schema.org',
    '@type': 'VideoObject',
    name: article.title,
    description: article.excerpt || article.title,
    thumbnailUrl: [`https://img.youtube.com/vi/${youtubeId}/hqdefault.jpg`],
    embedUrl: `https://www.youtube-nocookie.com/embed/${youtubeId}`,
    uploadDate: toISO(article.publishedAt),
  } : null;

  return (
    <div className="flex flex-col gap-12 lg:flex-row overflow-hidden">
      {/* Always mounted so the fade+slide can play on both directions — a
          conditional `{scrolled && <ShareButton/>}` hard-unmounts the node,
          which skips any exit transition. The transition lives on this
          wrapper (not ShareButton's own className) so it doesn't collide
          with the button's own internal `transition-colors`. */}
      <div
        inert={!scrolled} className={`fixed bottom-20 right-4 z-50 transition-[opacity,transform] duration-200 ease-out ${
          scrolled ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-2 pointer-events-none'
        }`}
      >
        <ShareButton
          url={articleUrl}
          title={article.title}
          excerpt={article.excerpt}
          size="lg"
          className="shadow-xl"
        />
      </div>
      <SEO
        title={article.title}
        description={article.excerpt}
        type="article"
        image={articleImage}
        imageAlt={article.imageCaption || article.title}
        url={`${SITE_URL}/article/${article.slug}`}
        structuredData={[structuredData, breadcrumbSchema, ...(videoSchema ? [videoSchema] : [])]}
      />

      <main className="flex-1 min-w-0 overflow-hidden">
        <nav className="mb-4 flex items-center gap-2 text-xs text-secondary">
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
          <span className="font-semibold">Artigo</span>
        </nav>

        <header className="mb-4">
          <h1 className="story-title">
            {article.title}
          </h1>
          <p className="mb-4 text-base leading-relaxed text-secondary sm:text-xl">{article.excerpt}</p>

          <div className="flex flex-col items-start justify-between gap-3 border-y border-border py-3 sm:flex-row sm:items-center">
            <div className="flex items-center gap-4">
              {article.author.avatar ? (
                <img
                  src={imgSrc(article.author.avatar, 80)}
                  alt={article.author.name}
                  className="h-10 w-10 rounded-full object-cover"
                />
              ) : (
                <div className="h-10 w-10 rounded-full bg-primary/20 flex items-center justify-center text-primary font-semibold text-lg">
                  {article.author.name[0]?.toUpperCase() || 'A'}
                </div>
              )}
              <div>
                <p className="text-sm font-semibold">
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
            <div className="flex flex-wrap items-center gap-3 text-[13px] text-secondary">
              <span className="flex items-center gap-1">
                <Calendar className="h-4 w-4" />
                <time dateTime={toISO(article.publishedAt)}>{article.publishedAt.toLocaleString('pt-BR',{timeZone:'America/Cuiaba',dateStyle:'short',timeStyle:'short'})} (MT)</time>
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
          <figure className="mb-5">
            <div className="aspect-[16/9] w-full overflow-hidden rounded-lg shadow-md bg-[#e8e8e8]">
              <img
                src={imgSrc(article.image, 900)}
                srcSet={imgSrcSet(article.image, [480, 900, 1400])}
                sizes="(max-width: 896px) 100vw, 896px"
                alt={article.imageCaption || article.title}
                loading="eager"
                fetchPriority="high"
                className="w-full h-full object-cover"
              />
            </div>
            {article.imageCaption && article.imageCaption.trim() !== article.excerpt.trim() && (
              <figcaption className="mt-2 text-left text-[13px] text-secondary">
                {article.imageCaption}
              </figcaption>
            )}
          </figure>
        )}

        <div className="w-full max-w-full overflow-hidden">
          <article ref={contentRef} className="article-content" />
        </div>
        {subjects.length > 0 && <nav aria-label="Temas da notícia" className="my-6 flex flex-wrap items-center gap-x-4 gap-y-2 border-t border-border pt-4 text-sm">
          <span className="font-semibold">Mais sobre</span>
          {subjects.map(t => <Link className="font-semibold text-primary hover:underline" key={t.path} to={t.path}>{t.name}</Link>)}
        </nav>}
        {whatsappHref && <section aria-label="Contato por WhatsApp" className="my-8 rounded-xl border border-green-200 bg-green-50 px-4 py-6 text-center sm:px-8">
          <p className="mx-auto mb-4 max-w-2xl text-base font-semibold text-zinc-800">{article?.whatsappPrompt || 'Fale diretamente pelo WhatsApp:'}</p>
          <a href={whatsappHref} target="_blank" rel="noopener noreferrer" className={`inline-flex min-h-12 max-w-full items-center justify-center gap-2 rounded-lg px-6 py-3 text-center font-semibold text-white shadow-md transition hover:brightness-95 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 ${article?.whatsappButtonColor === 'purple' ? 'bg-purple-700' : article?.whatsappButtonColor === 'blue' ? 'bg-blue-700' : article?.whatsappButtonColor === 'dark' ? 'bg-zinc-900' : 'bg-[#25a849]'}`}>
            <span aria-hidden="true">💬</span><span>{article?.whatsappButtonLabel || 'Falar no WhatsApp'}</span>
          </a>
        </section>}

        {/* Newsletter mobile — aparece apenas abaixo de lg onde o aside fica oculto */}
        {newsletterEnabled && <div className="lg:hidden mt-10 rounded-xl border border-border bg-surface p-5">
          <h2 className="text-xs font-semibold text-primary mb-1">Newsletter</h2>
          <p className="text-xs text-secondary mb-3">Receba as principais notícias no seu e-mail.</p>
          <form onSubmit={handleNewsletterSubmit} noValidate>
            <label htmlFor="newsletter-email-mobile" className="sr-only">Seu e-mail</label>
            <div className="flex gap-2">
              <input
                id="newsletter-email-mobile"
                type="email"
                autoComplete="email"
                value={newsletterEmail}
                onChange={e => { setNewsletterEmail(e.target.value); setNewsletterError(''); }}
                placeholder="nome@email.com"
                required
                disabled={subscribing}
                aria-invalid={newsletterError ? 'true' : undefined}
                aria-describedby={newsletterError ? 'newsletter-error-mobile' : undefined}
                className="flex-1 h-9 rounded-md border border-border bg-background px-3 text-base sm:text-sm focus:border-primary focus:outline-none transition-colors disabled:opacity-50"
              />
              <button
                type="submit"
                disabled={subscribing || !newsletterEmail}
                className="h-9 rounded-md bg-primary px-4 text-xs font-semibold text-white hover:bg-primary-light transition-colors disabled:opacity-50"
              >
                {subscribing ? '...' : 'Assinar'}
              </button>
            </div>
            {newsletterError && (
              <p id="newsletter-error-mobile" className="mt-1.5 text-[13px] text-red-600">{newsletterError}</p>
            )}
          </form>
          <p className="text-[13px] text-secondary mt-2 leading-snug">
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

        <ArticleComments slug={article.slug} />

        {relatedArticles.length > 0 && (
          <section className="mt-12 border-t border-border pt-8">
            <h2 className="mb-4 flex items-center gap-2 text-sm font-semibold">
              <span className="w-2 h-2 rounded-full bg-primary shrink-0" />
              Leia também
            </h2>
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

      <aside className="sticky top-24 h-fit shrink-0 lg:w-52 hidden lg:flex flex-col gap-6">
        {newsletterEnabled && (
          <section className="rounded-lg border border-border bg-surface p-4">
            <h2 className="text-[13px] font-semibold text-primary mb-1">Newsletter</h2>
            <p className="mb-3 text-xs text-secondary leading-relaxed">Receba as notícias no seu e-mail.</p>
            <form onSubmit={handleNewsletterSubmit} noValidate>
              <label htmlFor="newsletter-email-aside" className="sr-only">Seu e-mail</label>
              <div className="flex flex-col gap-2">
                <input
                  id="newsletter-email-aside"
                  type="email"
                  autoComplete="email"
                  value={newsletterEmail}
                  onChange={(e) => { setNewsletterEmail(e.target.value); setNewsletterError(''); }}
                  placeholder="nome@email.com"
                  required
                  disabled={subscribing}
                  aria-invalid={newsletterError ? 'true' : undefined}
                  aria-describedby={newsletterError ? 'newsletter-error-aside' : undefined}
                  className="h-9 rounded-md border border-border bg-background px-3 text-base sm:text-sm focus:border-primary focus:outline-none transition-colors disabled:opacity-50"
                />
                <button
                  type="submit"
                  disabled={subscribing || !newsletterEmail}
                  className="h-9 rounded-md bg-primary text-xs font-semibold text-white transition-colors hover:bg-primary-light disabled:opacity-50"
                >
                  {subscribing ? 'Inscrevendo...' : 'Assinar'}
                </button>
              </div>
              {newsletterError && (
                <p id="newsletter-error-aside" className="mt-1.5 text-[13px] text-red-600">{newsletterError}</p>
              )}
            </form>
            <p className="text-[13px] text-secondary mt-2 leading-snug">
              Serviço para maiores de 18 anos. Ao assinar, você concorda com nossa{' '}
              <a href="/privacidade" className="underline hover:text-secondary">Política de Privacidade</a>.
              Cancele pelo link no rodapé de qualquer e-mail.
            </p>
          </section>
        )}

        {sidebarArticles.length > 0 && (
          <section>
            <h2 className="mb-3 flex items-center gap-2 border-b border-border pb-2 text-sm font-semibold">
              Outras notícias
            </h2>
            <div className="flex flex-col gap-4">
              {sidebarArticles.map((related) => (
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
