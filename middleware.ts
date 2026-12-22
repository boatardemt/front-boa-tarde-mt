import { newsEntries, newsWindowMs } from './src/lib/newsSitemap';
import { catalogLimit, minimumStories, topics, storiesFor } from './src/lib/topics';
import { next } from '@vercel/edge';
import { getCache } from '@vercel/functions';
import { ELECTION_STATES, electionOffices, validOffice, ElectionResult } from './src/lib/elections';
import { candidateKey, candidatePath } from './src/lib/electionLinks';

// Social/link-preview crawlers — do NOT execute JavaScript.
const SOCIAL_BOT_UA =
  /facebookexternalhit|whatsapp|twitterbot|linkedinbot|slackbot|telegrambot|discordbot|pinterest|snapchat|line\/|vkshare|w3c_validator|baiduspider|applebot/i;

// Search engine crawlers. Googlebot CAN render JS, but the render queue delays
// time-sensitive news; serving pre-rendered article HTML gets matters into
// Top Stories / Google News immediately. Applied to /article/* only — listing
// routes are left to render client-side so the bot still discovers article links.
const SEARCH_BOT_UA =
  /googlebot|googlebot-news|google-inspectiontool|bingbot/i;

// AI search/answer-engine crawlers (ChatGPT, Claude, Perplexity, Gemini grounding).
// None of them execute JavaScript — without pre-rendered HTML the site is
// invisible to AI answers, which is where a growing share of news queries land.
const AI_BOT_UA =
  /gptbot|oai-searchbot|chatgpt-user|claudebot|claude-web|claude-user|claude-searchbot|perplexitybot|perplexity-user|google-extended|meta-externalagent|amazonbot|duckassistbot|youbot|cohere-ai|mistralai/i;

const API_BASE = process.env.API_BASE_URL ?? 'https://api.boatardemt.com/api';
const SITE_URL = process.env.VITE_SITE_URL ?? 'https://www.boatardemt.com';
// Deliberately NOT VITE_DEFAULT_IMAGE (that one is the square icon logo used
// by Navbar/Footer). Link-preview unfurlers (Slack/Discord/WhatsApp) render a
// small side thumbnail for square/small images and only show the big
// below-title card for images that are clearly landscape and large in real
// pixels — hence a separate landscape wordmark banner just for sharing.
const DEFAULT_IMAGE = process.env.VITE_DEFAULT_OG_IMAGE ?? `${SITE_URL}/og-banner.png`;
const DEFAULT_IMAGE_WIDTH = 1200;
const DEFAULT_IMAGE_HEIGHT = 509;

// Serve share images (og/twitter) at a large, landscape-friendly width so
// WhatsApp/Facebook render the big card instead of a small thumbnail. Only
// rewrites storage-CDN URLs (they accept ?w=); the default banner and any
// external URL pass through unchanged. The declared og:image:width/height are
// read from THIS url (see fetchImageDimensions) so they always match.
function shareSizedImage(url: string, w = 1200): string {
  if (!url.includes('images.boatardemt.com')) return url;
  return `${url.split('?')[0]}?w=${w}`;
}

// The article API doesn't return cover image dimensions, and native uploads
// vary wildly (seen live: 438x292 up to 1600x1280) — declaring hardcoded
// 1280x720 in og:image:width/height and the NewsArticle ImageObject was a lie
// that mismatched the real file, which is worse for Bing/Google image-card
// eligibility than declaring nothing. Read the true size straight from the
// WebP header via a 32-byte Range request instead of trusting a guess.
type ImgDims = { width: number; height: number };
const IMAGE_DIM_CACHE = new Map<string, ImgDims | null>();
const IMAGE_DIM_CACHE_MAX = 300;

function parseWebpDimensions(buf: Uint8Array): ImgDims | null {
  if (buf.length < 30) return null;
  const dv = new DataView(buf.buffer, buf.byteOffset, buf.byteLength);
  if (dv.getUint32(0, false) !== 0x52494646 /* RIFF */ || dv.getUint32(8, false) !== 0x57454250 /* WEBP */) {
    return null;
  }
  const fourcc = dv.getUint32(12, false);
  if (fourcc === 0x56503820 /* 'VP8 ' lossy */) {
    if (buf[23] !== 0x9d || buf[24] !== 0x01 || buf[25] !== 0x2a) return null;
    const width = dv.getUint16(26, true) & 0x3fff;
    const height = dv.getUint16(28, true) & 0x3fff;
    return width && height ? { width, height } : null;
  }
  if (fourcc === 0x5650384c /* 'VP8L' lossless */) {
    if (buf[20] !== 0x2f) return null;
    const bits = dv.getUint32(21, true);
    return { width: (bits & 0x3fff) + 1, height: ((bits >> 14) & 0x3fff) + 1 };
  }
  if (fourcc === 0x56503858 /* 'VP8X' extended */) {
    const width = (buf[24] | (buf[25] << 8) | (buf[26] << 16)) + 1;
    const height = (buf[27] | (buf[28] << 8) | (buf[29] << 16)) + 1;
    return { width, height };
  }
  return null;
}

// This runs inline in the SSR request path, so a slow/dead image host must
// not delay the article response — hence the timeout. Range requests worked
// fine from local curl/Node but came back empty from Vercel's Edge runtime
// against this host, so this fetches the full file instead (still only
// 20-120KB in practice) and reads dimensions off the first bytes.
async function fetchImageDimensions(url: string): Promise<ImgDims | null> {
  if (IMAGE_DIM_CACHE.has(url)) return IMAGE_DIM_CACHE.get(url) ?? null;
  let result: ImgDims | null = null;
  try {
    const res = await fetch(url, {
      headers: {
        // Cloudflare in front of the image CDN can bot-challenge requests with
        // no/unusual User-Agent; a plain browser UA keeps this a normal asset GET.
        'User-Agent': 'Mozilla/5.0 (compatible; BoaTardeMT-SSR/1.0; +https://www.boatardemt.com)',
      },
      signal: AbortSignal.timeout(1500),
    });
    if (res.ok) {
      result = parseWebpDimensions(new Uint8Array(await res.arrayBuffer()));
      if (!result) console.error('[image-dims] parse returned null', url, 'bytes:', res.headers.get('content-length'));
    } else {
      console.error('[image-dims] non-ok response', url, res.status);
    }
  } catch (err) {
    console.error('[image-dims] fetch failed', url, err instanceof Error ? err.message : err);
    result = null;
  }
  if (IMAGE_DIM_CACHE.size >= IMAGE_DIM_CACHE_MAX) {
    const oldest = IMAGE_DIM_CACHE.keys().next().value;
    if (oldest !== undefined) IMAGE_DIM_CACHE.delete(oldest);
  }
  IMAGE_DIM_CACHE.set(url, result);
  return result;
}

// "Cuiabá" precisa aparecer no title e na description: é a capital, o principal
// público do portal, e aparecia 21 vezes no corpo da home mas zero vezes nos
// dois sinais que o Google mais pondera para intenção local.
const SITE_TITLE = 'Boa Tarde MT - Notícias de Cuiabá e Mato Grosso';
const SITE_DESCRIPTION =
  'Portal de notícias de Cuiabá e Mato Grosso. Acompanhe as últimas notícias de política, economia, esportes, cultura e muito mais do estado e do Brasil.';
// Longer, definitional description for the Organization schema — no SERP
// snippet length constraint there, so it spells out what/where explicitly
// (helps AI answer engines describe the brand correctly for bare queries
// like "boatardemt"). alternateName covers common spelling/typing variants.
const ORG_DESCRIPTION =
  'Boa Tarde MT (boatardemt.com) é um portal de notícias de Mato Grosso, sediado em Cuiabá. Cobertura de política, economia, esportes, segurança, saúde, educação e cultura do estado e do Brasil.';
const ORG_ALTERNATE_NAMES = ['boatardemt', 'BoaTardeMT', 'Boa Tarde Mato Grosso'];

export const config = {
  matcher: [
    '/',
    '/all',
    '/latest',
    '/search',
    '/about',
    '/contato',
    '/conselho-editorial',
    '/privacidade',
    '/termos',
    '/article/:path*',
    '/eleicoes-2026/candidato/:path*',
    '/autor/:path*',
    '/category/:path*',
    '/cidade/:path*',
    '/assunto/:path*',
    '/listing/:path*',
    '/sitemap.xml',
    '/sitemap-news.xml',
  ],
};

// Edge Middleware runs in front of Vercel's CDN cache layer, so a
// Cache-Control header on a Response it returns is never honored by the CDN
// — every request re-executes the middleware and re-hits the backend API
// (confirmed live: repeat requests to the same article each produced a fresh
// invocation log line, no x-vercel-cache header at all). The Runtime Cache
// API is a regional KV store that IS shared across middleware invocations,
// so this wraps each route builder to skip the rebuild (and the API call
// inside it) on a cache hit. Only 200 responses are cached — redirects and
// soft-404s stay dynamic since a stale one served for the TTL window is a
// worse UX than the current always-fresh behavior.
const cache = getCache();

async function withCache(key: string, ttlSeconds: number, build: () => Promise<Response>): Promise<Response> {
  type CachedResponse = { body: string; status: number; headers: [string, string][] };
  const cached = await cache.get(key) as CachedResponse | undefined;
  if (cached) {
    console.log('[runtime-cache] HIT', key);
    return new Response(cached.body, { status: cached.status, headers: cached.headers });
  }
  console.log('[runtime-cache] MISS', key);
  const res = await build();
  // next() from @vercel/edge is a real status-200 Response carrying an
  // x-middleware-next marker header instead of actual page content —
  // listingMeta returns it for non-crawler UAs (crawlers get real SSR HTML).
  // Caching that marker under the same key as the real HTML would let
  // whichever UA class hits first dictate what every other UA gets served
  // for the rest of the TTL, which for a bot arriving after a human means
  // losing the pre-rendered HTML this route exists to serve. Only cache
  // actual rendered content.
  if (res.status === 200 && !res.headers.has('x-middleware-next')) {
    const body = await res.clone().text();
    await cache.set(key, { body, status: res.status, headers: [...res.headers.entries()] }, {
      ttl: ttlSeconds,
      tags: [key],
    });
  }
  return res;
}

export default async function middleware(request: Request) {
  const pathname = new URL(request.url).pathname;
  if (pathname.startsWith('/eleicoes-2026/candidato/')) return electionCandidateMeta(request);

  // Markdown for Agents: when a client explicitly asks for text/markdown we
  // serve a markdown rendering of the page instead of HTML. Browsers never send
  // this, so humans always get HTML (no cloaking). Cached under a separate key
  // namespace so the md and html variants never collide.
  const accept = request.headers.get('accept') || '';
  const wantsMarkdown = /\btext\/markdown\b/i.test(accept);
  if (wantsMarkdown && pathname === '/') return withCache('home:md', 120, () => homeMarkdown());
  if (wantsMarkdown && pathname.startsWith('/article/')) {
    return withCache(`article:md:${pathname}`, 300, () => articleMarkdown(request));
  }

  if (pathname === '/sitemap.xml') return withCache('sitemap:xml', 3600, () => buildSitemap());
  if (pathname === '/sitemap-news.xml') return withCache('sitemap:news', 15, () => buildNewsSitemap());
  if (pathname.startsWith('/article/')) return withCache(`article:${pathname}`, 300, () => articleMeta(request));
  if (pathname.startsWith('/listing/')) return withCache(`listing-ad:${pathname}`, 180, () => adMeta(request));
  if (pathname.startsWith('/autor/')) return withCache(`author:${pathname}`, 300, () => authorMeta(request));
  if (pathname === '/') return withCache('home', 120, () => homeMeta(request));
  if (pathname === '/all' || pathname === '/latest' || pathname.startsWith('/category/') || /^\/(cidade|assunto)\//.test(pathname)) {
    // Chave única: listingMeta agora entrega o mesmo HTML para bot e usuário,
    // então não há mais duas variantes para separar no cache.
    return withCache(`listing:${pathname}`, 120, () => listingMeta(request));
  }

  return genericMeta(request);
}

// Candidate previews must exist in the HTTP HTML: WhatsApp does not run React.
async function electionCandidateMeta(request: Request) {
  const ua = request.headers.get('user-agent') || '';
  if (!SOCIAL_BOT_UA.test(ua) && !SEARCH_BOT_UA.test(ua) && !AI_BOT_UA.test(ua)) return next();
  const url = new URL(request.url);
  const segment = safeDecode(url.pathname.slice('/eleicoes-2026/candidato/'.length).replace(/\/$/, ''));
  const key = candidateKey(segment);
  if (!/^\d{1,20}$/.test(key)) return new Response('Candidato não encontrado', { status: 404, headers: { 'Cache-Control': 'no-store', 'X-Robots-Tag': 'noindex' } });
  const uf = ELECTION_STATES.some(([code]) => code === url.searchParams.get('uf')) ? url.searchParams.get('uf')! : 'BR';
  const round = url.searchParams.get('round') === '2' ? 2 : 1;
  const office = validOffice(uf, round, Number(url.searchParams.get('office')));
  const municipality = uf !== 'BR' && /^\d{5}$/.test(url.searchParams.get('municipality') || '') ? url.searchParams.get('municipality')! : '';
  const selection = new URLSearchParams({ uf, office: String(office), round: String(round), ...(municipality ? { municipality } : {}) });
  let data: ElectionResult;
  try {
    const response = await fetch(`${API_BASE}/elections/results?${selection}`, { signal: AbortSignal.timeout(5000), cache: 'no-store' });
    if (!response.ok) throw new Error('API unavailable');
    data = await response.json();
    if (!Array.isArray(data.candidates) || data.state === 'unavailable' || data.state === 'pending') throw new Error('Results unavailable');
  } catch {
    return new Response('Dados temporariamente indisponíveis', { status: 503, headers: { 'Cache-Control': 'no-store', 'Retry-After': '30' } });
  }
  const candidate = data.candidates.find(c => (c.id || c.number) === key);
  if (!candidate) return new Response('Candidato não encontrado nesta seleção', { status: 404, headers: { 'Cache-Control': 'no-store', 'X-Robots-Tag': 'noindex' } });
  const canonical = `${SITE_URL}${candidatePath(candidate)}?${selection}`;
  if (url.pathname !== candidatePath(candidate)) return new Response(null, { status: 301, headers: { Location: canonical, 'Cache-Control': 'no-store' } });
  const scope = data.municipalityName || ELECTION_STATES.find(([code]) => code === uf)?.[1] || uf;
  const officeName = electionOffices(uf, round).find(o => o.code === office)?.name || '';
  const title = `${candidate.name} · Eleições 2026 | Boa Tarde MT`;
  const description = `${candidate.party} · ${officeName} · ${scope} · ${round}º turno. ${new Intl.NumberFormat('pt-BR').format(candidate.votes)} votos (${new Intl.NumberFormat('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(candidate.percentage)}%). ${candidate.status || ''} Dados oficiais do TSE.${data.stale ? ' Última consulta disponível.' : ''}`;
  // Only official HTTPS TSE photos may become an external preview image.
  let image = DEFAULT_IMAGE;
  try { const photo = new URL(candidate.photoUrl); if (photo.protocol === 'https:' && photo.hostname === 'resultados.tse.jus.br') image = photo.href; } catch { /* Use portal banner when a photo is absent. */ }
  const html = `<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><title>${esc(title)}</title><meta name="description" content="${esc(description)}"><link rel="canonical" href="${esc(canonical)}"><meta property="og:type" content="website"><meta property="og:locale" content="pt_BR"><meta property="og:site_name" content="Boa Tarde MT"><meta property="og:title" content="${esc(title)}"><meta property="og:description" content="${esc(description)}"><meta property="og:url" content="${esc(canonical)}"><meta property="og:image" content="${esc(image)}"><meta property="og:image:secure_url" content="${esc(image)}"><meta property="og:image:alt" content="${esc(`Foto de ${candidate.name}`)}"><meta name="twitter:card" content="summary_large_image"><meta name="twitter:title" content="${esc(title)}"><meta name="twitter:description" content="${esc(description)}"><meta name="twitter:image" content="${esc(image)}"></head><body><h1>${esc(candidate.name)}</h1><img src="${esc(image)}" alt="${esc(`Foto de ${candidate.name}`)}"><p>${esc(description)}</p><a href="${esc(`${SITE_URL}/eleicoes-2026/segundo-turno?${selection}`)}">Voltar para a apuração</a></body></html>`;
  return new Response(html, { headers: { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'public, max-age=30', Vary: 'User-Agent', 'X-Content-Type-Options': 'nosniff' } });
}

// --- Article meta injection for crawlers/social bots ---------------------

async function articleMeta(request: Request) {
  const ua = request.headers.get('user-agent') || '';
  const isCrawler = SOCIAL_BOT_UA.test(ua) || SEARCH_BOT_UA.test(ua) || AI_BOT_UA.test(ua);

  // Decode any percent-encoded chars in the slug before re-encoding for the API
  // so we never double-encode (e.g. %C3%A1 → á → %C3%A1, not %25C3%25A1).
  const reqUrl = new URL(request.url);
  const rawSlug = reqUrl.pathname.replace(/^\/article\//, '');
  if (!rawSlug) return next();
  const slug = safeDecode(rawSlug);
  const rawUrl = `${SITE_URL}/article/${rawSlug}`;

  try {
    // Fetch article + SPA shell in parallel. Shell is the built index.html
    // served by Vercel static; we splice dynamic head + SSR body into it so
    // bots AND real users get the same SEO-correct HTML (no cloaking) and
    // the React app can hydrate on top of the SSR content. redirect:'manual'
    // so the backend's 301 (when an article's slug was renamed) propagates
    // to the user as a real 301 — preserves PageRank from the old URL.
    const [articleRes, shellRes] = await Promise.all([
      fetch(`${API_BASE}/articles/${encodeURIComponent(slug)}`, {
        signal: AbortSignal.timeout(6000),
        redirect: 'manual',
      }),
      fetch(`${reqUrl.origin}/index.html`, {
        signal: AbortSignal.timeout(3000),
      }).catch(() => null),
    ]);

    // Backend tells us this slug was renamed — forward the redirect as a
    // /article/{new-slug} 301 so crawlers and users follow the canonical URL.
    if (articleRes.status === 301 || articleRes.status === 308) {
      const loc = articleRes.headers.get('location') || '';
      const newSlug = loc.split('/').pop();
      if (newSlug && newSlug !== rawSlug) {
        return new Response(null, {
          status: 301,
          headers: {
            'Location': `/article/${newSlug}`,
            'Cache-Control': 's-maxage=86400',
          },
        });
      }
    }

    if (!articleRes.ok) return slugFallback(slug, rawUrl, reqUrl.origin, articleRes.status);

    const json = await articleRes.json();
    const article = json.data ?? json;

    const rawTitle = article.title ? `${article.title} — Boa Tarde MT` : 'Boa Tarde MT';
    const rawDescription = article.excerpt || 'Portal de notícias de Mato Grosso.';
    const rawImage = shareSizedImage(article.coverImage || DEFAULT_IMAGE);
    // Prefer the backend's plain-text field (already stripped + entity-decoded);
    // fall back to local sanitization if it's missing on legacy responses.
    const bodyText = typeof article.contentText === 'string' && article.contentText.trim()
      ? article.contentText.trim().slice(0, 5000)
      : decodeEntities(stripTags(article.content || article.body || ''));
    // Structural HTML (h2/ul/li survive) for the visible SSR body — bodyText
    // above stays plain-text-only for wordCount and the JSON-LD description.
    const bodyHtml = sanitizeArticleHtml(article.content || article.body || '');
    const published = article.publishedAt || article.createdAt || '';
    const modified = article.updatedAt || published;
    const authorName = article.author?.name || article.authorName || 'Boa Tarde MT';

    const authorSlug = article.author?.slug || 'luizao';
    // API returns `categories` as an array; legacy fallbacks kept for safety.
    const cats: any[] = Array.isArray(article.categories)
      ? article.categories
      : article.categories ? [article.categories] : [];
    const primaryCat = cats[0] || article.category || null;
    const categoryName = primaryCat?.name || primaryCat?.label || 'Notícias';
    const categorySlug = primaryCat?.slug || '';
    const keywordList = [
      ...cats.map((c: any) => c?.name).filter(Boolean),
      ...(Array.isArray(article.tags)
        ? article.tags.map((t: any) => (typeof t === 'string' ? t : t?.name)).filter(Boolean)
        : []),
    ];
    const wordCount = bodyText ? bodyText.split(/\s+/).filter(Boolean).length : 0;

    // Real dimensions when it's a per-article cover (varies per upload);
    // known-good dimensions when it's the shared default banner.
    const imgDims: ImgDims | null = article.coverImage
      ? await fetchImageDimensions(rawImage)
      : { width: DEFAULT_IMAGE_WIDTH, height: DEFAULT_IMAGE_HEIGHT };

    // ImageObject completo (em vez de URL string): caption + dimensões dão ao
    // Google Images/Discover mais sinais de relevância e atribuição.
    const imageCaption = article.imageCaption || article.title || '';
    const imageLd = {
      '@type': 'ImageObject',
      url: rawImage,
      ...(imgDims ? { width: imgDims.width, height: imgDims.height } : {}),
      ...(imageCaption ? { caption: imageCaption } : {}),
    };

    const jsonLd: Record<string, unknown> = {
      '@context': 'https://schema.org',
      '@type': 'NewsArticle',
      '@id': `${rawUrl}#article`,
      mainEntityOfPage: { '@type': 'WebPage', '@id': rawUrl },
      headline: article.title || 'Boa Tarde MT',
      description: rawDescription,
      image: [imageLd],
      thumbnailUrl: rawImage,
      datePublished: published,
      dateModified: modified,
      author: [{
        '@type': 'Person',
        name: authorName,
        url: `${SITE_URL}/autor/${authorSlug}`,
      }],
      publisher: {
        '@type': 'NewsMediaOrganization',
        '@id': `${SITE_URL}/#organization`,
        name: 'Boa Tarde MT',
        logo: { '@type': 'ImageObject', url: `${SITE_URL}/logo.png`, width: 512, height: 512 },
      },
      url: rawUrl,
      inLanguage: 'pt-BR',
      isAccessibleForFree: true,
      articleSection: categoryName,
      // AEO: marca headline + lead como trechos "faláveis" para assistentes
      // de voz e answer engines (Google suporta speakable em NewsArticle).
      speakable: {
        '@type': 'SpeakableSpecification',
        cssSelector: ['article h1', 'article > p'],
      },
    };
    if (keywordList.length > 0) jsonLd.keywords = keywordList.join(', ');
    if (wordCount > 0) jsonLd.wordCount = wordCount;

    // BreadcrumbList — rich result eligibility + clearer SERP path
    // (Início > Categoria > Artigo, matching the visible breadcrumb in the SPA).
    const breadcrumbLd: Record<string, unknown> = {
      '@context': 'https://schema.org',
      '@type': 'BreadcrumbList',
      itemListElement: [
        { '@type': 'ListItem', position: 1, name: 'Início', item: `${SITE_URL}/` },
        ...(categorySlug
          ? [{ '@type': 'ListItem', position: 2, name: categoryName, item: `${SITE_URL}/category/${encodeURIComponent(categorySlug)}` }]
          : []),
        { '@type': 'ListItem', position: categorySlug ? 3 : 2, name: article.title || 'Artigo', item: rawUrl },
      ],
    };

    // VideoObject — only when the article body actually embeds a YouTube video.
    const videoId = extractYouTubeId(article.content || article.body || '');
    const videoLd: Record<string, unknown> | null = videoId ? {
      '@context': 'https://schema.org',
      '@type': 'VideoObject',
      name: article.title || 'Boa Tarde MT',
      description: rawDescription,
      thumbnailUrl: [`https://img.youtube.com/vi/${videoId}/hqdefault.jpg`],
      embedUrl: `https://www.youtube-nocookie.com/embed/${videoId}`,
      uploadDate: published,
    } : null;

    // Every tag is marked data-ssr="1" so main.tsx can strip them before
    // react-helmet-async mounts. Without this, the head ends up with two
    // <title>s, two canonicals, and two NewsArticle JSON-LD blocks (one from
    // SSR, one from Helmet) which confuses crawlers.
    const dynamicHead = `<title data-ssr="1">${esc(rawTitle)}</title>
<meta data-ssr="1" name="description" content="${esc(rawDescription)}"/>
${keywordList.length > 0 ? `<meta data-ssr="1" name="news_keywords" content="${esc(keywordList.slice(0, 10).join(', '))}"/>\n` : ''}<meta data-ssr="1" property="og:type" content="article"/>
<meta data-ssr="1" property="og:locale" content="pt_BR"/>
<meta data-ssr="1" property="og:site_name" content="Boa Tarde MT"/>
<meta data-ssr="1" property="og:title" content="${esc(rawTitle)}"/>
<meta data-ssr="1" property="og:description" content="${esc(rawDescription)}"/>
<meta data-ssr="1" property="og:url" content="${esc(rawUrl)}"/>
<meta data-ssr="1" property="og:image" content="${esc(rawImage)}"/>
${imgDims ? `<meta data-ssr="1" property="og:image:width" content="${imgDims.width}"/>\n<meta data-ssr="1" property="og:image:height" content="${imgDims.height}"/>\n` : ''}<meta data-ssr="1" property="og:image:alt" content="${esc(imageCaption || rawTitle)}"/>
<meta data-ssr="1" name="twitter:card" content="summary_large_image"/>
<meta data-ssr="1" name="twitter:title" content="${esc(rawTitle)}"/>
<meta data-ssr="1" name="twitter:description" content="${esc(rawDescription)}"/>
<meta data-ssr="1" name="twitter:image" content="${esc(rawImage)}"/>
${published ? `<meta data-ssr="1" property="article:published_time" content="${esc(published)}"/>\n` : ''}${modified ? `<meta data-ssr="1" property="article:modified_time" content="${esc(modified)}"/>\n` : ''}<meta data-ssr="1" property="article:section" content="${esc(categoryName)}"/>
<meta data-ssr="1" property="article:author" content="${esc(`${SITE_URL}/autor/${authorSlug}`)}"/>
<link data-ssr="1" rel="canonical" href="${esc(rawUrl)}"/>
<script data-ssr="1" type="application/ld+json">${jsonLdScript(jsonLd)}</script>
<script data-ssr="1" type="application/ld+json">${jsonLdScript(breadcrumbLd)}</script>${videoLd ? `\n<script data-ssr="1" type="application/ld+json">${jsonLdScript(videoLd)}</script>` : ''}`;

    // <figure> com alt + figcaption: o Googlebot Images indexa a imagem com
    // contexto textual — crucial para aparecer no Google Imagens e Discover.
    const ssrFigure = article.coverImage
      ? `<figure><img src="${esc(rawImage)}" alt="${esc(imageCaption || rawTitle)}"${imgDims ? ` width="${imgDims.width}" height="${imgDims.height}"` : ''} fetchpriority="high"/>${imageCaption ? `<figcaption>${esc(imageCaption)}</figcaption>` : ''}</figure>\n`
      : '';
    const ssrBody = `<article data-ssr="article">
<nav aria-label="breadcrumb"><a href="/">Início</a>${categorySlug ? ` › <a href="/category/${esc(encodeURIComponent(categorySlug))}">${esc(categoryName)}</a>` : ''}</nav>
<h1>${esc(article.title || 'Boa Tarde MT')}</h1>
<p>Por <a href="/autor/${esc(authorSlug)}">${esc(authorName)}</a>${published ? ` — <time datetime="${esc(published)}">${esc(published.split('T')[0])}</time>` : ''}</p>
${ssrFigure}<p>${esc(rawDescription)}</p>
${bodyHtml || (bodyText ? `<p>${esc(bodyText)}</p>` : '')}
</article>`;

    const shellText = shellRes && shellRes.ok ? await shellRes.text() : '';

    let html: string;
    if (shellText) {
      // Inject dynamic head before existing static <title> (overrides it),
      // and seed SSR content inside <div id="root"> so React hydrates over it.
      html = shellText
        // Strip static title so dynamic one wins
        .replace(/<title>[^<]*<\/title>/i, '')
        // Strip the static SPA-only comment fallback if present
        .replace(/<!--[\s\S]*?-->/g, m => (m.includes('Primary meta') ? '' : m))
        // Inject dynamic head just before </head>
        .replace(/<\/head>/i, `${dynamicHead}\n</head>`)
        // Seed SSR body inside #root
        .replace(/<div id="root"><\/div>/i, `<div id="root">${ssrBody}</div>`);
    } else {
      // Shell fetch failed — serve standalone HTML so at least the bot gets
      // a fully-rendered article. Real users may see a non-interactive page
      // but this is the fail-safe path.
      html = `<!doctype html>
<html lang="pt-BR">
<head>
<meta charset="UTF-8"/>
<meta name="viewport" content="width=device-width,initial-scale=1.0"/>
${dynamicHead}
</head>
<body>
<div id="root">${ssrBody}</div>
</body>
</html>`;
    }

    return new Response(html, {
      headers: {
        'Content-Type': 'text/html; charset=utf-8',
        'Cache-Control': 's-maxage=300, stale-while-revalidate=60',
        'Vary': 'User-Agent, Accept',
        'X-SSR-Source': isCrawler ? 'crawler' : 'user',
      },
    });
  } catch {
    return slugFallback(slug, rawUrl, reqUrl.origin);
  }
}

// Fallback when the article API didn't return the article.
// - apiStatus 404/410: the backend confirmed the slug does not exist. Serve a
//   real 404 with noindex. Serving 200 + index + fabricated NewsArticle here
//   (the old behavior) created infinite indexable soft-404 "news" pages —
//   poison for Google News trust in the whole site.
// - No apiStatus (timeout/network) or 5xx: transient failure. Serve 503 +
//   Retry-After so crawlers keep the previously indexed version and re-fetch
//   later, instead of indexing a stub.
async function slugFallback(slug: string, rawUrl: string, origin: string, apiStatus?: number): Promise<Response> {
  const isNotFound = apiStatus === 404 || apiStatus === 410;
  const derivedTitle = isNotFound
    ? 'Notícia não encontrada — Boa Tarde MT'
    : `${titleCaseSlug(slug)} — Boa Tarde MT`;

  const dynamicHead = `<title data-ssr="1">${esc(derivedTitle)}</title>
<meta data-ssr="1" name="description" content="${esc(SITE_DESCRIPTION)}"/>
<meta data-ssr="1" name="robots" content="noindex, follow"/>
<meta data-ssr="1" property="og:type" content="article"/>
<meta data-ssr="1" property="og:site_name" content="Boa Tarde MT"/>
<meta data-ssr="1" property="og:title" content="${esc(derivedTitle)}"/>
<meta data-ssr="1" property="og:description" content="${esc(SITE_DESCRIPTION)}"/>
<meta data-ssr="1" property="og:url" content="${esc(rawUrl)}"/>
<meta data-ssr="1" property="og:image" content="${esc(DEFAULT_IMAGE)}"/>
<meta data-ssr="1" name="twitter:card" content="summary_large_image"/>
<meta data-ssr="1" name="twitter:title" content="${esc(derivedTitle)}"/>
<meta data-ssr="1" name="twitter:description" content="${esc(SITE_DESCRIPTION)}"/>
<meta data-ssr="1" name="twitter:image" content="${esc(DEFAULT_IMAGE)}"/>
<link data-ssr="1" rel="canonical" href="${esc(rawUrl)}"/>`;

  // Mirrors src/components/NotFoundBlock.tsx exactly (same Tailwind classes,
  // already compiled into the shipped CSS since that component is part of
  // the build) so bots and pre-hydration direct hits see the same styled
  // 404 as a real in-app navigation, instead of a bare unstyled document.
  const ssrBody = `<div data-ssr="notfound" class="mx-auto max-w-xl py-24 text-center">
<p class="mb-4 text-7xl font-black text-primary">404</p>
<h1 class="mb-3 text-2xl font-black leading-tight sm:text-3xl">${esc(isNotFound ? 'Notícia não encontrada' : derivedTitle)}</h1>
<p class="mb-8 text-secondary">${esc(isNotFound ? 'Essa notícia não existe, foi removida ou o link está incorreto.' : SITE_DESCRIPTION)}</p>
<div class="flex flex-wrap items-center justify-center gap-3">
<a href="/" class="inline-flex items-center gap-2 rounded bg-primary px-6 py-3 font-bold text-white transition-all hover:opacity-90 active:scale-95">Voltar à página inicial</a>
<a href="/all" class="inline-flex items-center gap-2 rounded border border-border px-6 py-3 font-bold text-secondary transition-all hover:border-primary hover:text-primary">Ver todas as notícias</a>
</div>
</div>`;

  const shellText = await fetch(`${origin}/index.html`, { signal: AbortSignal.timeout(3000) })
    .then(r => (r.ok ? r.text() : ''))
    .catch(() => '');

  const html = shellText
    ? shellText
        .replace(/<title>[^<]*<\/title>/i, '')
        .replace(/<!--[\s\S]*?-->/g, m => (m.includes('Primary meta') ? '' : m))
        .replace(/<\/head>/i, `${dynamicHead}\n</head>`)
        .replace(/<div id="root"><\/div>/i, `<div id="root">${ssrBody}</div>`)
    // Shell fetch failed — bare fail-safe doc so bots at least get correct
    // status/meta even without the site's CSS.
    : `<!doctype html>
<html lang="pt-BR">
<head>
<meta charset="UTF-8"/>
<meta name="viewport" content="width=device-width,initial-scale=1.0"/>
${dynamicHead}
</head>
<body>
<h1>${esc(derivedTitle)}</h1>
<p>${esc(SITE_DESCRIPTION)}</p>
<a href="${esc(SITE_URL)}/">Voltar para Boa Tarde MT</a>
</body>
</html>`;

  return new Response(html, {
    status: isNotFound ? 404 : 503,
    headers: {
      'Content-Type': 'text/html; charset=utf-8',
      'X-Robots-Tag': 'noindex',
      'Cache-Control': isNotFound
        ? 's-maxage=300, stale-while-revalidate=60'
        : 's-maxage=30, stale-while-revalidate=10',
      ...(isNotFound ? {} : { 'Retry-After': '60' }),
      'Vary': 'User-Agent',
    },
  });
}

// --- Anúncio (Listing) meta injection for crawlers/social bots -----------
// /listing/:id previously fell through to genericMeta, which serves the
// generic site banner/title/description — sharing an ad on WhatsApp/Twitter
// showed "Boa Tarde MT" instead of the ad's own photo, name and price.
// Mirrors articleMeta's SSR-for-everyone approach against the Listing API
// and a Product schema instead of NewsArticle.

function fmtListingPrice(price: number | null | undefined): string {
  if (price === null || price === undefined) return 'A combinar';
  return new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(price);
}

async function adMeta(request: Request) {
  const ua = request.headers.get('user-agent') || '';
  const isCrawler = SOCIAL_BOT_UA.test(ua) || SEARCH_BOT_UA.test(ua) || AI_BOT_UA.test(ua);

  const reqUrl = new URL(request.url);
  const rawId = reqUrl.pathname.replace(/^\/listing\//, '');
  if (!rawId) return next();
  const id = safeDecode(rawId);
  const rawUrl = `${SITE_URL}/listing/${rawId}`;

  try {
    const [listingRes, shellRes] = await Promise.all([
      fetch(`${API_BASE}/listings/${encodeURIComponent(id)}`, {
        signal: AbortSignal.timeout(6000),
      }),
      fetch(`${reqUrl.origin}/index.html`, {
        signal: AbortSignal.timeout(3000),
      }).catch(() => null),
    ]);

    if (!listingRes.ok) return adFallback(rawUrl, reqUrl.origin, listingRes.status);

    const json = await listingRes.json();
    const listing = json.data ?? json;
    if (!listing?.title) return adFallback(rawUrl, reqUrl.origin, 404);
    // GetListingHandler serves any status (unlike the filtered public list
    // endpoint) — a draft was never meant to go public, so treat it as
    // not-found here rather than indexing/previewing it.
    if (listing.status === 'draft') return adFallback(rawUrl, reqUrl.origin, 404);

    const priceText = fmtListingPrice(listing.price);
    const rawTitle = `${listing.title} — Anúncio | Boa Tarde MT`;
    const plainDescription = decodeEntities(stripTags(listing.description || ''));
    const rawDescription = `${priceText} — ${plainDescription}`.slice(0, 200);
    // "Primeira imagem" — coverImage is always the first photo in the gallery.
    const rawImage = shareSizedImage(listing.coverImage || DEFAULT_IMAGE);
    const imgDims: ImgDims | null = listing.coverImage
      ? await fetchImageDimensions(rawImage)
      : { width: DEFAULT_IMAGE_WIDTH, height: DEFAULT_IMAGE_HEIGHT };

    const jsonLd: Record<string, unknown> = {
      '@context': 'https://schema.org',
      '@type': 'Product',
      name: listing.title,
      description: listing.description || rawTitle,
      url: rawUrl,
      ...(listing.coverImage ? { image: [listing.coverImage] } : {}),
      ...(listing.category ? { category: listing.category } : {}),
      offers: {
        '@type': 'Offer',
        priceCurrency: 'BRL',
        availability: listing.status === 'sold' ? 'https://schema.org/SoldOut' : 'https://schema.org/InStock',
        itemCondition: 'https://schema.org/UsedCondition',
        ...(listing.price !== null && listing.price !== undefined ? { price: Number(listing.price).toFixed(2) } : {}),
        ...(listing.createdAt ? { priceValidUntil: new Date(new Date(listing.createdAt).getTime() + 90 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10) } : {}),
        seller: { '@type': 'Organization', name: 'Boa Tarde MT' },
      },
    };

    const dynamicHead = `<title data-ssr="1">${esc(rawTitle)}</title>
<meta data-ssr="1" name="description" content="${esc(rawDescription)}"/>
<meta data-ssr="1" property="og:type" content="product"/>
<meta data-ssr="1" property="og:locale" content="pt_BR"/>
<meta data-ssr="1" property="og:site_name" content="Boa Tarde MT"/>
<meta data-ssr="1" property="og:title" content="${esc(rawTitle)}"/>
<meta data-ssr="1" property="og:description" content="${esc(rawDescription)}"/>
<meta data-ssr="1" property="og:url" content="${esc(rawUrl)}"/>
<meta data-ssr="1" property="og:image" content="${esc(rawImage)}"/>
${imgDims ? `<meta data-ssr="1" property="og:image:width" content="${imgDims.width}"/>\n<meta data-ssr="1" property="og:image:height" content="${imgDims.height}"/>\n` : ''}<meta data-ssr="1" property="og:image:alt" content="${esc(listing.title)}"/>
<meta data-ssr="1" name="twitter:card" content="summary_large_image"/>
<meta data-ssr="1" name="twitter:title" content="${esc(rawTitle)}"/>
<meta data-ssr="1" name="twitter:description" content="${esc(rawDescription)}"/>
<meta data-ssr="1" name="twitter:image" content="${esc(rawImage)}"/>
${listing.price !== null && listing.price !== undefined ? `<meta data-ssr="1" property="product:price:amount" content="${esc(String(listing.price))}"/>\n<meta data-ssr="1" property="product:price:currency" content="BRL"/>\n` : ''}<meta data-ssr="1" property="product:availability" content="${listing.status === 'sold' ? 'out of stock' : 'in stock'}"/>
<link data-ssr="1" rel="canonical" href="${esc(rawUrl)}"/>
<script data-ssr="1" type="application/ld+json">${jsonLdScript(jsonLd)}</script>`;

    const ssrFigure = listing.coverImage
      ? `<figure><img src="${esc(rawImage)}" alt="${esc(listing.title)}"${imgDims ? ` width="${imgDims.width}" height="${imgDims.height}"` : ''} fetchpriority="high"/></figure>\n`
      : '';
    const ssrBody = `<article data-ssr="listing">
<h1>${esc(listing.title)}</h1>
<p>${esc(priceText)}</p>
${ssrFigure}<p>${esc(plainDescription)}</p>
</article>`;

    const shellText = shellRes && shellRes.ok ? await shellRes.text() : '';

    let html: string;
    if (shellText) {
      html = shellText
        .replace(/<title>[^<]*<\/title>/i, '')
        .replace(/<!--[\s\S]*?-->/g, m => (m.includes('Primary meta') ? '' : m))
        .replace(/<\/head>/i, `${dynamicHead}\n</head>`)
        .replace(/<div id="root"><\/div>/i, `<div id="root">${ssrBody}</div>`);
    } else {
      html = `<!doctype html>
<html lang="pt-BR">
<head>
<meta charset="UTF-8"/>
<meta name="viewport" content="width=device-width,initial-scale=1.0"/>
${dynamicHead}
</head>
<body>
<div id="root">${ssrBody}</div>
</body>
</html>`;
    }

    return new Response(html, {
      headers: {
        'Content-Type': 'text/html; charset=utf-8',
        'Cache-Control': 's-maxage=180, stale-while-revalidate=60',
        'Vary': 'User-Agent, Accept',
        'X-SSR-Source': isCrawler ? 'crawler' : 'user',
      },
    });
  } catch {
    return adFallback(rawUrl, reqUrl.origin);
  }
}

// Fallback when the listing API didn't return the ad (mirrors slugFallback).
async function adFallback(rawUrl: string, origin: string, apiStatus?: number): Promise<Response> {
  const isNotFound = apiStatus === 404;
  const title = isNotFound ? 'Anúncio não encontrado — Boa Tarde MT' : SITE_TITLE;

  const dynamicHead = `<title data-ssr="1">${esc(title)}</title>
<meta data-ssr="1" name="description" content="${esc(SITE_DESCRIPTION)}"/>
<meta data-ssr="1" name="robots" content="noindex, follow"/>
<meta data-ssr="1" property="og:type" content="website"/>
<meta data-ssr="1" property="og:site_name" content="Boa Tarde MT"/>
<meta data-ssr="1" property="og:title" content="${esc(title)}"/>
<meta data-ssr="1" property="og:description" content="${esc(SITE_DESCRIPTION)}"/>
<meta data-ssr="1" property="og:url" content="${esc(rawUrl)}"/>
<meta data-ssr="1" property="og:image" content="${esc(DEFAULT_IMAGE)}"/>
<meta data-ssr="1" name="twitter:card" content="summary_large_image"/>
<meta data-ssr="1" name="twitter:title" content="${esc(title)}"/>
<meta data-ssr="1" name="twitter:description" content="${esc(SITE_DESCRIPTION)}"/>
<meta data-ssr="1" name="twitter:image" content="${esc(DEFAULT_IMAGE)}"/>
<link data-ssr="1" rel="canonical" href="${esc(rawUrl)}"/>`;

  // Mirrors src/components/NotFoundBlock.tsx exactly (same Tailwind classes,
  // already compiled into the shipped CSS) so bots and pre-hydration direct
  // hits see the same styled 404 as a real in-app navigation.
  const ssrBody = `<div data-ssr="notfound" class="mx-auto max-w-xl py-24 text-center">
<p class="mb-4 text-7xl font-black text-primary">404</p>
<h1 class="mb-3 text-2xl font-black leading-tight sm:text-3xl">${esc(isNotFound ? 'Anúncio não encontrado' : title)}</h1>
<p class="mb-8 text-secondary">${esc(isNotFound ? 'Esse anúncio não existe, foi removido ou vendido há muito tempo.' : SITE_DESCRIPTION)}</p>
<div class="flex flex-wrap items-center justify-center gap-3">
<a href="/" class="inline-flex items-center gap-2 rounded bg-primary px-6 py-3 font-bold text-white transition-all hover:opacity-90 active:scale-95">Voltar à página inicial</a>
</div>
</div>`;

  const shellText = await fetch(`${origin}/index.html`, { signal: AbortSignal.timeout(3000) })
    .then(r => (r.ok ? r.text() : ''))
    .catch(() => '');

  const html = shellText
    ? shellText
        .replace(/<title>[^<]*<\/title>/i, '')
        .replace(/<!--[\s\S]*?-->/g, m => (m.includes('Primary meta') ? '' : m))
        .replace(/<\/head>/i, `${dynamicHead}\n</head>`)
        .replace(/<div id="root"><\/div>/i, `<div id="root">${ssrBody}</div>`)
    // Shell fetch failed — bare fail-safe doc so bots at least get correct
    // status/meta even without the site's CSS.
    : `<!doctype html>
<html lang="pt-BR">
<head>
<meta charset="UTF-8"/>
<meta name="viewport" content="width=device-width,initial-scale=1.0"/>
${dynamicHead}
</head>
<body>
<h1>${esc(title)}</h1>
<p>${esc(SITE_DESCRIPTION)}</p>
<a href="${esc(SITE_URL)}/">Voltar para Boa Tarde MT</a>
</body>
</html>`;

  return new Response(html, {
    status: isNotFound ? 404 : 503,
    headers: {
      'Content-Type': 'text/html; charset=utf-8',
      'X-Robots-Tag': 'noindex',
      'Cache-Control': isNotFound
        ? 's-maxage=300, stale-while-revalidate=60'
        : 's-maxage=30, stale-while-revalidate=10',
      ...(isNotFound ? {} : { 'Retry-After': '60' }),
      'Vary': 'User-Agent',
    },
  });
}

// --- Author profile: SSR + Person schema ---------------------------------
// Every NewsArticle's JSON-LD points author.url here and the page is listed in
// sitemap.xml, but the route had no SSR at all — bots got the SPA shell with
// the generic site title and no Person entity. Author identity is a heavy
// E-E-A-T / Google News signal, so this renders for everyone (same approach as
// articleMeta: data-ssr="1" tags that main.tsx strips before Helmet mounts).
async function authorMeta(request: Request) {
  const reqUrl = new URL(request.url);
  const rawSlug = reqUrl.pathname.replace(/^\/autor\//, '').replace(/\/$/, '');
  if (!rawSlug) return next();
  const slug = safeDecode(rawSlug);
  const canonical = `${SITE_URL}/autor/${rawSlug}`;

  try {
    const [authorRes, shellRes] = await Promise.all([
      fetch(`${API_BASE}/authors/${encodeURIComponent(slug)}`, {
        signal: AbortSignal.timeout(6000),
      }),
      fetch(`${reqUrl.origin}/index.html`, { signal: AbortSignal.timeout(3000) }).catch(() => null),
    ]);

    if (!authorRes.ok) return next();

    const json = await authorRes.json();
    const payload = json?.data ?? json;
    const author = payload?.author;
    if (!author?.name) return next();

    const articles: any[] = Array.isArray(payload?.articles) ? payload.articles : [];
    const total = typeof payload?.total === 'number' ? payload.total : articles.length;

    const name = author.name;
    const rawTitle = `${name} — Boa Tarde MT`;
    // bio is often empty in the CMS today; the fallback keeps the description
    // unique per author instead of falling back to the sitewide boilerplate.
    const bio = typeof author.bio === 'string' ? author.bio.trim() : '';
    const rawDescription = bio
      || `${name} escreve sobre notícias de Mato Grosso no Boa Tarde MT${total > 0 ? `. ${total} matérias publicadas` : ''}.`;
    const avatar = author.avatar || DEFAULT_IMAGE;
    const sameAs: string[] = Array.isArray(author.sameAs) ? author.sameAs.filter(Boolean) : [];
    const expertise: string[] = Array.isArray(author.expertise) ? author.expertise.filter(Boolean) : [];

    const personLd: Record<string, unknown> = {
      '@type': 'Person',
      '@id': `${canonical}#person`,
      name,
      url: canonical,
      image: avatar,
      description: rawDescription,
      worksFor: { '@id': `${SITE_URL}/#organization` },
    };
    if (sameAs.length > 0) personLd.sameAs = sameAs;
    if (expertise.length > 0) personLd.knowsAbout = expertise;

    const profileLd = {
      '@context': 'https://schema.org',
      '@type': 'ProfilePage',
      '@id': `${canonical}#profile`,
      url: canonical,
      name: rawTitle,
      description: rawDescription,
      isPartOf: { '@id': `${SITE_URL}/#website` },
      inLanguage: 'pt-BR',
      mainEntity: personLd,
    };

    const dynamicHead = `<title data-ssr="1">${esc(rawTitle)}</title>
<meta data-ssr="1" name="description" content="${esc(rawDescription)}"/>
<meta data-ssr="1" name="robots" content="index, follow, max-image-preview:large, max-snippet:-1"/>
<meta data-ssr="1" property="og:type" content="profile"/>
<meta data-ssr="1" property="og:locale" content="pt_BR"/>
<meta data-ssr="1" property="og:site_name" content="Boa Tarde MT"/>
<meta data-ssr="1" property="og:title" content="${esc(rawTitle)}"/>
<meta data-ssr="1" property="og:description" content="${esc(rawDescription)}"/>
<meta data-ssr="1" property="og:url" content="${esc(canonical)}"/>
<meta data-ssr="1" property="og:image" content="${esc(avatar)}"/>
<link data-ssr="1" rel="canonical" href="${esc(canonical)}"/>
<script data-ssr="1" type="application/ld+json">${jsonLdScript(profileLd)}</script>`;

    const articleLinks = articles.map((a: any) => {
      const s = a.slug || a.id;
      return `<li><a href="${esc(`${SITE_URL}/article/${s}`)}">${esc(a.title || s)}</a></li>`;
    }).join('\n');

    const ssrBody = `<section data-ssr="author">
<h1>${esc(name)}</h1>
<p>${esc(rawDescription)}</p>
${articleLinks ? `<ul>\n${articleLinks}\n</ul>` : ''}
</section>`;

    const shellText = shellRes && shellRes.ok ? await shellRes.text() : '';

    const html = shellText
      ? shellText
        .replace(/<title>[^<]*<\/title>/i, '')
        .replace(/<!--[\s\S]*?-->/g, m => (m.includes('Primary meta') ? '' : m))
        .replace(/<\/head>/i, `${dynamicHead}\n</head>`)
        .replace(/<div id="root"><\/div>/i, `<div id="root">${ssrBody}</div>`)
      : `<!doctype html>
<html lang="pt-BR">
<head>
<meta charset="UTF-8"/>
<meta name="viewport" content="width=device-width,initial-scale=1.0"/>
${dynamicHead}
</head>
<body>
<div id="root">${ssrBody}</div>
</body>
</html>`;

    return new Response(html, {
      headers: {
        'Content-Type': 'text/html; charset=utf-8',
        'Cache-Control': 's-maxage=300, stale-while-revalidate=60',
        'Vary': 'User-Agent',
      },
    });
  } catch {
    // Transient failure — let the SPA render it client-side rather than
    // serving a stub that could get indexed in place of the real profile.
    return next();
  }
}

// --- Homepage: hero preload + SSR for everyone ---------------------------
// Real users get the empty SPA shell unless we intervene: the hero image (LCP)
// URL only becomes known after JS + /api/feed resolve (~2.3s "resource load
// delay"). Here we fetch the feed + shell at the edge and splice in:
//   1. <link rel="preload" as="image"> for the hero so the browser fetches it
//      immediately, in parallel with the JS bundle.
//   2. A semantic SSR block (hero + headline links) for instant FCP and so
//      search bots discover the latest news without executing JS.
// Same HTML for users and crawlers (no cloaking). main.tsx strips [data-ssr]
// before React mounts; the preloaded hero image is reused (cache hit).
// RFC 8288 Link header advertising machine-discoverable resources to agents:
// the RFC 9727 API catalog, the RSS feed, the sitemap and the llms.txt brand
// description. Emitted on the homepage response (the site's discovery entry
// point). Registered relation types where one exists (sitemap, alternate,
// describedby); api-catalog is registered by RFC 9727.
const DISCOVERY_LINK_HEADER = [
  '</.well-known/api-catalog>; rel="api-catalog"; type="application/linkset+json"',
  '</sitemap.xml>; rel="sitemap"; type="application/xml"',
  '</feed.rss>; rel="alternate"; type="application/rss+xml"; title="Boa Tarde MT"',
  '</llms.txt>; rel="describedby"; type="text/markdown"',
].join(', ');

const HOME_HEADERS = {
  'Content-Type': 'text/html; charset=utf-8',
  'Cache-Control': 's-maxage=120, stale-while-revalidate=60',
  // Accept is in Vary because the same URLs serve text/markdown to agents that
  // ask for it (see wantsMarkdown routing) and HTML to everyone else.
  'Vary': 'User-Agent, Accept',
  'Link': DISCOVERY_LINK_HEADER,
};

const MARKDOWN_HEADERS_BASE = {
  'Content-Type': 'text/markdown; charset=utf-8',
  'Cache-Control': 's-maxage=120, stale-while-revalidate=60',
  'Vary': 'User-Agent, Accept',
  'Link': DISCOVERY_LINK_HEADER,
};

// Rough token estimate (~4 chars/token) so agents can budget context before
// fetching the full body. Advisory only — see the markdown-negotiation skill.
function markdownHeaders(body: string): Record<string, string> {
  return { ...MARKDOWN_HEADERS_BASE, 'x-markdown-tokens': String(Math.ceil(body.length / 4)) };
}

// Self-referencing canonical for the homepage. data-ssr="1" so main.tsx strips
// it before react-helmet-async mounts its own (avoids duplicates post-hydration).
const HOME_CANONICAL = `<link data-ssr="1" rel="canonical" href="${SITE_URL}/"/>`;

// Static meta description for the homepage. index.html ships with none (it's
// normally set by Helmet client-side); non-JS crawlers — Bingbot included,
// its renderer is far less reliable than Googlebot's — got an empty SERP
// snippet without this.
const HOME_DESCRIPTION_META = `<meta data-ssr="1" name="description" content="${esc(SITE_DESCRIPTION)}"/>
<meta data-ssr="1" property="og:type" content="website"/>
<meta data-ssr="1" property="og:locale" content="pt_BR"/>
<meta data-ssr="1" property="og:site_name" content="Boa Tarde MT"/>
<meta data-ssr="1" property="og:title" content="${esc(SITE_TITLE)}"/>
<meta data-ssr="1" property="og:description" content="${esc(SITE_DESCRIPTION)}"/>
<meta data-ssr="1" property="og:url" content="${SITE_URL}/"/>
<meta data-ssr="1" property="og:image" content="${esc(DEFAULT_IMAGE)}"/>
<meta data-ssr="1" property="og:image:width" content="${DEFAULT_IMAGE_WIDTH}"/>
<meta data-ssr="1" property="og:image:height" content="${DEFAULT_IMAGE_HEIGHT}"/>
<meta data-ssr="1" name="twitter:card" content="summary_large_image"/>
<meta data-ssr="1" name="twitter:title" content="${esc(SITE_TITLE)}"/>
<meta data-ssr="1" name="twitter:description" content="${esc(SITE_DESCRIPTION)}"/>
<meta data-ssr="1" name="twitter:image" content="${esc(DEFAULT_IMAGE)}"/>`;

// Module-level: persists within one V8 isolate instance on Vercel Edge.
// Warm isolates inject this into chunk 1 (at TTFB) so the browser starts
// fetching the hero image in parallel with JS/CSS — no waiting for the feed.
// Cold isolates fall back to chunk 2 injection (current behavior).
let heroPreloadCache = '';
// Último bloco SSR bom da home. Quando o feed estoura o limite de 1,2 s a home
// entregava #root vazio — trocar conteúdo por velocidade justamente quando a API
// está sob pressão, que é quando mais chega gente e crawler. Servir a última
// versão boa é melhor que servir manchete nenhuma: o React remonta por cima
// assim que o /api/feed do cliente resolve, igual já acontece no caminho normal.
let heroSsrBodyCache = '';

// Build the hero <link rel=preload> + SSR body from a resolved feed.
// Returns empty strings when there's no usable hero (feed missing/empty).
function buildHomeInjection(feed: any): { preload: string; ssrBody: string } {
  const hero =
    feed?.heroArticle ||
    feed?.breakingNews?.[0] ||
    Object.values(feed?.carousels || {}).flat()[0] ||
    null;
  if (!hero?.title) return { preload: '', ssrBody: '' };

  const heroImg = hero.coverImage || DEFAULT_IMAGE;
  const isStorage = heroImg.includes('images.boatardemt.com');
  const base = isStorage ? heroImg.split('?')[0] : heroImg;
  const heroHref = isStorage ? `${base}?w=800` : heroImg;
  const srcset = isStorage
    ? `${base}?w=400 400w, ${base}?w=600 600w, ${base}?w=800 800w, ${base}?w=1200 1200w`
    : '';
  // Must match HeroCarousel sizes exactly so the browser treats preload and
  // <img srcset> as the same resource (avoids double download on cache miss).
  const sizes = '(max-width: 640px) 100vw, (max-width: 1024px) 100vw, 800px';
  const preload = isStorage
    ? `<link rel="preload" as="image" fetchpriority="high" href="${esc(heroHref)}" imagesrcset="${esc(srcset)}" imagesizes="${esc(sizes)}"/>`
    : `<link rel="preload" as="image" fetchpriority="high" href="${esc(heroHref)}"/>`;

  // Deduplicated headline list (hero + breaking + carousel tops) for crawlers.
  const seen = new Set<string>();
  const links: any[] = [];
  const pushItem = (a: any) => {
    if (a?.slug && a?.title && !seen.has(a.slug)) {
      seen.add(a.slug);
      links.push(a);
    }
  };
  pushItem(hero);
  (feed.breakingNews || []).forEach(pushItem);
  Object.values(feed.carousels || {}).forEach((arr: any) =>
    (arr || []).slice(0, 4).forEach(pushItem),
  );
  // Same classes the hydrated HeroCarousel/NewsCard use (already compiled into
  // the shipped CSS, see NotFoundBlock for the same trick) — this pre-JS
  // placeholder looks like the real homepage instead of a raw bullet list,
  // and swaps to the live React version with no visible layout jump.
  const linkList = links
    .slice(1, 30)
    .map((a) => `<li><a href="/article/${esc(a.slug)}" class="flex items-center gap-2.5 px-4 py-3 text-sm font-semibold text-foreground transition-colors hover:text-primary"><span class="h-1.5 w-1.5 shrink-0 rounded-full bg-primary"></span><span class="line-clamp-1">${esc(a.title)}</span></a></li>`)
    .join('');

  const heroBadge = hero.category
    ? `<span class="absolute top-3 left-3 rounded bg-primary px-2 py-0.5 text-[10px] font-black uppercase tracking-wider text-white shadow">${esc(hero.category)}</span>`
    : '';

  const ssrBody = `<div data-ssr="home" class="w-full max-w-[1600px] mx-auto px-4 py-8 md:px-6">
<h1 class="sr-only">Boa Tarde MT — Notícias de Mato Grosso</h1>
<div class="relative overflow-hidden rounded-xl border border-border shadow-sm">
<a href="/article/${esc(hero.slug)}" class="block">
<div class="aspect-[16/9] lg:aspect-[16/10] w-full overflow-hidden bg-[#e8e8e8]">
<img src="${esc(heroHref)}"${srcset ? ` srcset="${esc(srcset)}" sizes="${esc(sizes)}"` : ''} alt="${esc(hero.title)}" width="1280" height="720" fetchpriority="high" class="h-full w-full object-cover"/>
</div>
<div class="absolute inset-0 bg-gradient-to-t from-black/70 via-black/10 to-transparent"></div>
${heroBadge}
<h2 class="absolute bottom-3 left-3 right-3 text-lg font-black leading-tight text-white sm:text-2xl md:text-3xl" style="text-shadow:0 1px 4px rgba(0,0,0,.8)">${esc(hero.title)}</h2>
</a>
</div>
${hero.excerpt ? `<p class="mt-3 text-secondary">${esc(hero.excerpt)}</p>` : ''}
<nav aria-label="Últimas notícias" class="mt-6">
<ul class="flex flex-col divide-y divide-border overflow-hidden rounded-xl border border-border bg-surface">${linkList}</ul>
</nav>
<p class="sr-only">${esc(ORG_DESCRIPTION)}</p>
</div>`;

  return { preload, ssrBody };
}

async function homeMeta(request: Request) {
  const reqUrl = new URL(request.url);

  // Start both fetches immediately. The shell (built index.html) is tiny and
  // same-origin (fast); the feed is cross-region (~900 ms cold) and is the long
  // pole. Crucially we do NOT block the document's <head> on the feed — see below.
  const feedPromise = fetch(`${API_BASE}/feed`, { signal: AbortSignal.timeout(4000) })
    .then((r) => (r.ok ? r.json() : null))
    .catch(() => null);
  const shellText = await fetch(`${reqUrl.origin}/index.html`, { signal: AbortSignal.timeout(3000) })
    .then((r) => (r.ok ? r.text() : ''))
    .catch(() => '');

  // Without the shell there's nothing to splice into — let the SPA serve itself.
  if (!shellText) return next();

  // Split the shell at </head>. We stream the head out first so the browser's
  // preload scanner discovers the hashed CSS, JS module and font links and starts
  // those (render-blocking) downloads while the edge is still awaiting the feed.
  // Previously the whole document was buffered behind the ~900 ms feed fetch, so
  // the CSS wasn't even discovered until ~1.4 s, pushing first paint past 1.7 s.
  const headEnd = shellText.search(/<\/head>/i);
  if (headEnd === -1) {
    // No head boundary (unexpected) — fall back to buffered correctness.
    const feed = await feedPromise;
    const { preload, ssrBody } = buildHomeInjection(feed);
    if (preload) heroPreloadCache = preload;
    const html = shellText
      .replace(/<\/head>/i, `${HOME_CANONICAL}\n${HOME_DESCRIPTION_META}\n${preload}\n</head>`)
      .replace(/<div id="root"><\/div>/i, ssrBody ? `<div id="root">${ssrBody}</div>` : '<div id="root"></div>');
    return new Response(html, { headers: HOME_HEADERS });
  }

  const headPart = shellText.slice(0, headEnd); // up to, not including, </head>
  const tailPart = shellText.slice(headEnd);    // </head> … </html>

  const encoder = new TextEncoder();
  const stream = new ReadableStream<Uint8Array>({
    async start(controller) {
      // 1. Flush <head> now — CSS/JS/font downloads begin on the client.
      //    On warm isolates, heroPreloadCache is non-empty: inject the cached
      //    hero preload here so the browser fetches the hero image in parallel
      //    with JS/CSS without waiting for the feed round-trip (~800 ms saved).
      //    On cold isolates the cache is empty; the preload lands in chunk 2.
      const chunk1 = heroPreloadCache
        ? `${headPart}\n${HOME_CANONICAL}\n${HOME_DESCRIPTION_META}\n${heroPreloadCache}`
        : `${headPart}\n${HOME_CANONICAL}\n${HOME_DESCRIPTION_META}`;
      controller.enqueue(encoder.encode(chunk1));

      // 2. Await the feed (already in flight; overlaps the downloads above), but
      //    bound the wait: the rest of the document (and thus the React mount at
      //    the end of <body>) can't complete until we flush this second chunk.
      //    If the feed is cold/slow we'd otherwise hold the stream open for up to
      //    the 4 s fetch timeout. Cap it at 1.2 s e, se estourar, cai para o
      //    último SSR bom em cache (nunca para #root vazio).
      const feed = await Promise.race([
        feedPromise,
        new Promise<null>((resolve) => setTimeout(() => resolve(null), 1200)),
      ]);
      const { preload, ssrBody } = buildHomeInjection(feed);

      // Update isolate cache so the next request gets the current hero in chunk 1.
      // If feed timed out (preload = ''), keep the previous cached value.
      if (preload) heroPreloadCache = preload;
      if (ssrBody) heroSsrBodyCache = ssrBody;

      // Feed lento não pode custar as manchetes: reaproveita o último SSR bom.
      // Só fica vazio se o isolate for novo E o feed falhar na primeira request.
      const bodyToServe = ssrBody || heroSsrBodyCache;

      // 3. Flush the rest. The hero preload is injected just before </head> so it
      //    still lives in <head>; the SSR block seeds #root for instant FCP.
      //    If chunk 1 already had the same preload the browser deduplicates it
      //    (no double download). If the hero changed, the new URL is preloaded here.
      const tail = tailPart
        .replace(/<\/head>/i, `${preload}\n</head>`)
        .replace(/<div id="root"><\/div>/i, bodyToServe ? `<div id="root">${bodyToServe}</div>` : '<div id="root"></div>');
      controller.enqueue(encoder.encode(tail));
      controller.close();
    },
  });

  return new Response(stream, { headers: HOME_HEADERS });
}

// --- Markdown for Agents (Accept: text/markdown) -------------------------
// A light HTML→markdown pass over the known article body tags. Not a general
// HTML converter — it targets the structural subset the CMS emits (headings,
// lists, links, emphasis, blockquotes, paragraphs) and drops everything else.

function stripInlineTags(s: string): string {
  return decodeEntities(String(s).replace(/<[^>]+>/g, ' ')).replace(/\s+/g, ' ').trim();
}

function htmlToMarkdown(html: string): string {
  let s = String(html || '').replace(/<(script|style|iframe|figure|figcaption|noscript)\b[^>]*>[\s\S]*?<\/\1>/gi, '');
  // Inline first, so block handlers below can safely strip any leftover tags
  // without clobbering the markdown syntax already inserted here.
  s = s.replace(/<a\b[^>]*href\s*=\s*["']([^"']+)["'][^>]*>([\s\S]*?)<\/a>/gi, (_m, href, t) => `[${stripInlineTags(t)}](${href})`);
  s = s.replace(/<(strong|b)\b[^>]*>([\s\S]*?)<\/\1>/gi, (_m, _tag, t) => `**${stripInlineTags(t)}**`);
  s = s.replace(/<(em|i)\b[^>]*>([\s\S]*?)<\/\1>/gi, (_m, _tag, t) => `*${stripInlineTags(t)}*`);
  s = s.replace(/<br\s*\/?>(?!\n)/gi, '\n');
  // Block level.
  s = s.replace(/<h([1-6])\b[^>]*>([\s\S]*?)<\/h\1>/gi, (_m, lvl, t) => `\n\n${'#'.repeat(Number(lvl))} ${stripInlineTags(t)}\n\n`);
  s = s.replace(/<li\b[^>]*>([\s\S]*?)<\/li>/gi, (_m, t) => `\n- ${stripInlineTags(t)}`);
  s = s.replace(/<\/(ul|ol)>/gi, '\n\n');
  s = s.replace(/<blockquote\b[^>]*>([\s\S]*?)<\/blockquote>/gi, (_m, t) => `\n\n> ${stripInlineTags(t)}\n\n`);
  s = s.replace(/<p\b[^>]*>([\s\S]*?)<\/p>/gi, (_m, t) => `\n\n${stripInlineTags(t)}\n\n`);
  s = s.replace(/<[^>]+>/g, ''); // any remaining tags
  // Decode entities in leftover text nodes WITHOUT collapsing newlines
  // (decodeEntities flattens all whitespace, which would destroy block breaks).
  s = s
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&#39;/g, "'")
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>');
  return s.replace(/[ \t]+\n/g, '\n').replace(/[ \t]{2,}/g, ' ').replace(/\n{3,}/g, '\n\n').trim();
}

async function homeMarkdown(): Promise<Response> {
  const feed = await fetch(`${API_BASE}/feed`, { signal: AbortSignal.timeout(4000) })
    .then((r) => (r.ok ? r.json() : null))
    .catch(() => null);

  const seen = new Set<string>();
  const lines: string[] = [];
  const pushItem = (a: any) => {
    if (a && a.slug && a.title && !seen.has(a.slug)) {
      seen.add(a.slug);
      const excerpt = a.excerpt ? ` — ${stripInlineTags(a.excerpt)}` : '';
      lines.push(`- [${stripInlineTags(a.title)}](${SITE_URL}/article/${a.slug})${excerpt}`);
    }
  };
  if (feed) {
    pushItem(feed.heroArticle);
    (feed.breakingNews || []).forEach(pushItem);
    Object.values(feed.carousels || {}).forEach((arr: any) => (arr || []).slice(0, 6).forEach(pushItem));
  }

  const body = `# Boa Tarde MT — Portal de Notícias de Mato Grosso

> ${SITE_DESCRIPTION}

${ORG_DESCRIPTION}

## Últimas notícias

${lines.slice(0, 40).join('\n') || '_Feed indisponível no momento._'}

## Seções

- [Recentes](${SITE_URL}/latest)
- [Todas as notícias](${SITE_URL}/all)
- [Sobre](${SITE_URL}/about) · [Conselho Editorial](${SITE_URL}/conselho-editorial) · [Contato](${SITE_URL}/contato)

---
Fonte: ${SITE_URL}/ · RSS: ${SITE_URL}/feed.rss · API: ${SITE_URL}/.well-known/api-catalog
`;

  return new Response(body, { headers: markdownHeaders(body) });
}

async function articleMarkdown(request: Request): Promise<Response> {
  const reqUrl = new URL(request.url);
  const rawSlug = reqUrl.pathname.replace(/^\/article\//, '');
  if (!rawSlug) return next();
  const slug = safeDecode(rawSlug);
  const canonical = `${SITE_URL}/article/${rawSlug}`;

  let res: Response;
  try {
    res = await fetch(`${API_BASE}/articles/${encodeURIComponent(slug)}`, {
      signal: AbortSignal.timeout(6000),
      redirect: 'manual',
    });
  } catch {
    return next();
  }

  if (res.status === 301 || res.status === 308) {
    const newSlug = (res.headers.get('location') || '').split('/').pop();
    if (newSlug && newSlug !== rawSlug) {
      return new Response(null, { status: 301, headers: { Location: `/article/${newSlug}` } });
    }
  }
  if (res.status === 404 || res.status === 410) {
    const body = `# Notícia não encontrada\n\nA notícia solicitada não existe ou foi removida.\n\n[Voltar para Boa Tarde MT](${SITE_URL}/)\n`;
    return new Response(body, { status: 404, headers: { ...markdownHeaders(body), 'X-Robots-Tag': 'noindex' } });
  }

  const payload = await res.json().catch(() => null);
  const article = payload?.data ?? payload;
  if (!article || !article.title) return next();

  const author = article.author?.name || article.authorName || 'Boa Tarde MT';
  const category = article.category?.name || article.category?.label || 'Notícias';
  const published = article.publishedAt || article.createdAt || '';
  const date = published ? published.split('T')[0] : '';
  const bodyMd = htmlToMarkdown(article.content || article.body || '')
    || (article.contentText ? stripInlineTags(article.contentText) : '');

  const meta = [`**Por ${author}**`, date && `📅 ${date}`, `🏷️ ${category}`].filter(Boolean).join(' · ');
  const body = `# ${stripInlineTags(article.title)}

${article.excerpt ? `> ${stripInlineTags(article.excerpt)}\n\n` : ''}${meta}

${article.coverImage ? `![${stripInlineTags(article.title)}](${article.coverImage})\n\n` : ''}${bodyMd}

---
Fonte: [${canonical}](${canonical}) · Boa Tarde MT
`;

  return new Response(body, { headers: markdownHeaders(body) });
}

// --- Listing pages pre-render for search bots ----------------------------
// Serves article links to Googlebot so it can discover all articles without
// needing to execute JavaScript. Social bots also get this for OG tags.

// Renderiza o mesmo HTML para bot e usuário — mesmo padrão do articleMeta().
// Antes isto era dynamic rendering (`if (!isCrawler) return next()`): o bot
// recebia 18 links de artigo e o usuário real recebia zero, porque a SPA só
// montava depois do JS. Além de ser um padrão que o Google descontinuou como
// recomendação em 2022, significava que a camada de links internos que
// distribui autoridade para as matérias só existia para o crawler — e sumiria
// por completo se a detecção de user-agent falhasse.
async function listingMeta(request: Request) {
  const reqUrl = new URL(request.url);
  const pathname = reqUrl.pathname;
  const canonical = `${SITE_URL}${pathname}`;

  // heading stays free of the brand suffix (the <title> keeps it) and each
  // listing gets its own description — every category used to share the single
  // generic SITE_DESCRIPTION, which reads as duplicate metadata sitewide.
  let title = SITE_TITLE;
  let heading = 'Boa Tarde MT';
  let description = SITE_DESCRIPTION;
  const topic = topics.find(t => t.path === pathname);
  if (!topic && /^\/(cidade|assunto)\//.test(pathname)) {
    return new Response('Página não encontrada', { status: 404, headers: { 'X-Robots-Tag': 'noindex', 'Content-Type': 'text/plain; charset=utf-8' } });
  }
  if (topic) {
    heading = topic.name;
    title = topic.name + ' | Boa Tarde MT';
    description = topic.description;
  } else if (pathname.startsWith('/category/')) {
    const label = titleCaseSlug(pathname.replace(/^\/category\//, ''));
    if (label) {
      title = `${label} — Boa Tarde MT`;
      heading = label;
      description = `Últimas notícias de ${label} em Mato Grosso. Acompanhe a cobertura do Boa Tarde MT.`;
    }
  } else if (pathname === '/latest') {
    title = 'Recentes — Boa Tarde MT';
    heading = 'Recentes';
    description = 'As notícias mais recentes de Mato Grosso publicadas pelo Boa Tarde MT.';
  } else if (pathname === '/all') {
    title = 'Todas as Notícias — Boa Tarde MT';
    heading = 'Todas as Notícias';
    description = 'Todo o acervo de notícias de Mato Grosso publicado pelo Boa Tarde MT.';
  }

  let apiUrl = `${API_BASE}/articles?limit=${topic ? catalogLimit : 100}&status=published`;
  if (pathname.startsWith('/category/')) {
    // pathname is already percent-encoded (e.g. "justi%C3%A7a"); decode first
    // so encodeURIComponent doesn't double-encode it into "justi%25C3%25A7a"
    // (which never matches a real category slug on the backend).
    const slug = safeDecode(pathname.replace(/^\/category\//, '').replace(/\/$/, ''));
    apiUrl = `${API_BASE}/articles?limit=100&status=published&category=${encodeURIComponent(slug)}`;
  }

  // Shell e lista em paralelo — o shell é o index.html buildado, onde o SSR é
  // costurado para o React hidratar por cima (sem ele o usuário receberia uma
  // página estática sem JS).
  const [pool, shellText] = await Promise.all([
    fetchJSON(apiUrl)
      .then((data: any) => (Array.isArray(data) ? data : (data?.data || data?.articles || [])))
      .catch(() => [] as any[]),
    fetch(`${reqUrl.origin}/index.html`, { signal: AbortSignal.timeout(3000) })
      .then(r => (r.ok ? r.text() : ''))
      .catch(() => ''),
  ]);

  const articles = topic ? storiesFor(topic, pool) : pool;
  const robots = topic && articles.length < minimumStories ? 'noindex, follow' : 'index, follow, max-image-preview:large, max-snippet:-1';
  const articleLinks = articles.map((a: any) => {
    const slug = a.slug || a.id;
    const url = `${SITE_URL}/article/${slug}`;
    return `<li><a href="${esc(url)}">${esc(a.title || slug)}</a></li>`;
  }).join('\n');

  const isHomepage = pathname === '/';
  const orgSchema = isHomepage ? `
<script type="application/ld+json">
${JSON.stringify({
    '@context': 'https://schema.org',
    '@type': 'NewsMediaOrganization',
    '@id': `${SITE_URL}/#organization`,
    name: 'Boa Tarde MT',
    alternateName: ORG_ALTERNATE_NAMES,
    url: SITE_URL,
    logo: {
      '@type': 'ImageObject',
      url: `${SITE_URL}/logo.png`,
      width: 512,
      height: 512,
    },
    sameAs: [
      'https://www.youtube.com/@BoaTardeMT',
    ],
    foundingDate: '2024',
    description: ORG_DESCRIPTION,
    inLanguage: 'pt-BR',
    publishingPrinciples: `${SITE_URL}/conselho-editorial`,
    ownershipFundingInfo: `${SITE_URL}/about`,
  })}
</script>
<script type="application/ld+json">
${JSON.stringify({
    '@context': 'https://schema.org',
    '@type': 'WebSite',
    '@id': `${SITE_URL}/#website`,
    url: SITE_URL,
    name: 'Boa Tarde MT',
    description: SITE_DESCRIPTION,
    publisher: { '@id': `${SITE_URL}/#organization` },
    inLanguage: 'pt-BR',
    potentialAction: {
      '@type': 'SearchAction',
      target: { '@type': 'EntryPoint', urlTemplate: `${SITE_URL}/search?q={search_term_string}` },
      'query-input': 'required name=search_term_string',
    },
  })}
</script>` : '';

  // CollectionPage + ItemList: tells search engines this page *is* a list of
  // articles and gives it the ordered items, instead of leaving a bare <ul>
  // for them to infer structure from.
  const collectionSchema = articles.length > 0 ? `
<script type="application/ld+json">${jsonLdScript({
    '@context': 'https://schema.org',
    '@type': 'CollectionPage',
    '@id': `${canonical}#collection`,
    url: canonical,
    name: heading,
    description,
    isPartOf: { '@id': `${SITE_URL}/#website` },
    inLanguage: 'pt-BR',
    mainEntity: {
      '@type': 'ItemList',
      numberOfItems: articles.length,
      itemListElement: articles.map((a: any, i: number) => ({
        '@type': 'ListItem',
        position: i + 1,
        url: `${SITE_URL}/article/${a.slug || a.id}`,
        name: a.title || a.slug || a.id,
      })),
    },
  })}</script>` : '';

  // data-ssr="1" para o main.tsx remover essas tags antes do react-helmet-async
  // montar (ele acrescenta em vez de substituir, então sem isso o <head> ficaria
  // com dois <title> e dois canonical).
  const dynamicHead = `<title data-ssr="1">${esc(title)}</title>
<meta data-ssr="1" name="description" content="${esc(description)}"/>
<meta data-ssr="1" name="robots" content="${robots}"/>
<meta data-ssr="1" property="og:type" content="website"/>
<meta data-ssr="1" property="og:locale" content="pt_BR"/>
<meta data-ssr="1" property="og:site_name" content="Boa Tarde MT"/>
<meta data-ssr="1" property="og:title" content="${esc(title)}"/>
<meta data-ssr="1" property="og:description" content="${esc(description)}"/>
<meta data-ssr="1" property="og:url" content="${esc(canonical)}"/>
<meta data-ssr="1" property="og:image" content="${esc(DEFAULT_IMAGE)}"/>
<meta data-ssr="1" property="og:image:width" content="${DEFAULT_IMAGE_WIDTH}"/>
<meta data-ssr="1" property="og:image:height" content="${DEFAULT_IMAGE_HEIGHT}"/>
<meta data-ssr="1" name="twitter:card" content="summary_large_image"/>
<meta data-ssr="1" name="twitter:title" content="${esc(title)}"/>
<meta data-ssr="1" name="twitter:description" content="${esc(description)}"/>
<meta data-ssr="1" name="twitter:image" content="${esc(DEFAULT_IMAGE)}"/>
<link data-ssr="1" rel="canonical" href="${esc(canonical)}"/>${orgSchema}${collectionSchema}`;

  const ssrBody = `<section data-ssr="listing">
<h1>${esc(heading)}</h1>
<p>${esc(description)}</p>
${articleLinks ? `<ul>\n${articleLinks}\n</ul>` : ''}
</section>`;

  const html = shellText
    ? shellText
      .replace(/<title>[^<]*<\/title>/i, '')
      .replace(/<!--[\s\S]*?-->/g, m => (m.includes('Primary meta') ? '' : m))
      .replace(/<\/head>/i, `${dynamicHead}\n</head>`)
      .replace(/<div id="root"><\/div>/i, `<div id="root">${ssrBody}</div>`)
    : `<!doctype html>
<html lang="pt-BR">
<head>
<meta charset="UTF-8"/>
<meta name="viewport" content="width=device-width,initial-scale=1.0"/>
${dynamicHead}
</head>
<body>
<div id="root">${ssrBody}</div>
</body>
</html>`;

  return new Response(html, {
    headers: {
      'Content-Type': 'text/html; charset=utf-8',
      'Cache-Control': 's-maxage=120, stale-while-revalidate=60',
    },
  });
}

// --- Generic meta injection for non-article routes -----------------------

async function genericMeta(request: Request) {
  const ua = request.headers.get('user-agent') || '';
  // Social crawlers + AI crawlers (no JS execution). Search bots are left to
  // render the real SPA so they discover article links instead of a thin stub.
  if (!SOCIAL_BOT_UA.test(ua) && !AI_BOT_UA.test(ua)) return next();

  const pathname = new URL(request.url).pathname;
  const canonical = `${SITE_URL}${pathname}`;

  let title = SITE_TITLE;
  if (pathname.startsWith('/category/')) {
    const label = titleCaseSlug(pathname.replace(/^\/category\//, ''));
    if (label) title = `${label} — Boa Tarde MT`;
  }

  const html = `<!doctype html>
<html lang="pt-BR">
<head>
<meta charset="UTF-8"/>
<meta name="viewport" content="width=device-width,initial-scale=1.0"/>
<title>${esc(title)}</title>
<meta name="description" content="${esc(SITE_DESCRIPTION)}"/>
<meta name="robots" content="index, follow, max-image-preview:large, max-snippet:-1"/>
<meta property="og:type" content="website"/>
<meta property="og:locale" content="pt_BR"/>
<meta property="og:site_name" content="Boa Tarde MT"/>
<meta property="og:title" content="${esc(title)}"/>
<meta property="og:description" content="${esc(SITE_DESCRIPTION)}"/>
<meta property="og:url" content="${esc(canonical)}"/>
<meta property="og:image" content="${esc(DEFAULT_IMAGE)}"/>
<meta property="og:image:width" content="${DEFAULT_IMAGE_WIDTH}"/>
<meta property="og:image:height" content="${DEFAULT_IMAGE_HEIGHT}"/>
<meta name="twitter:card" content="summary_large_image"/>
<meta name="twitter:title" content="${esc(title)}"/>
<meta name="twitter:description" content="${esc(SITE_DESCRIPTION)}"/>
<meta name="twitter:image" content="${esc(DEFAULT_IMAGE)}"/>
<link rel="canonical" href="${esc(canonical)}"/>
</head>
<body>
<h1>${esc(title)}</h1>
<p>${esc(SITE_DESCRIPTION)}</p>
<a href="${esc(canonical)}">${esc(canonical)}</a>
</body>
</html>`;

  return new Response(html, {
    headers: {
      'Content-Type': 'text/html; charset=utf-8',
      'Cache-Control': 's-maxage=300, stale-while-revalidate=60',
      'Vary': 'User-Agent',
    },
  });
}

// --- Sitemaps ------------------------------------------------------------

async function fetchJSON(url: string): Promise<any> {
  const res = await fetch(url, {
    signal: AbortSignal.timeout(4000),
  });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return res.json();
}

// /api/sitemap/articles is paginated — {data, total, page, totalPages}.
// Iterate every page so the sitemap stays complete past the first 1000 entries.
async function fetchAllSitemapArticles(): Promise<any[]> {
  const limit = 1000;
  const first = await fetchJSON(`${API_BASE}/sitemap/articles?page=1&limit=${limit}`);
  const out: any[] = Array.isArray(first) ? first : (first?.data || []);
  const totalPages = first?.totalPages || 1;
  if (totalPages <= 1 || Array.isArray(first)) return out;
  const pages = await Promise.all(
    Array.from({ length: totalPages - 1 }, (_, i) =>
      fetchJSON(`${API_BASE}/sitemap/articles?page=${i + 2}&limit=${limit}`)
        .then((j: any) => j?.data || [])
        .catch(() => [])
    )
  );
  for (const page of pages) out.push(...page);
  return out;
}

// /api/listings only returns status='active' ads (server-filtered) and
// {data, total, page, limit} — no totalPages like the article endpoint —
// so one large-limit request covers a realistic classifieds-board volume
// without needing pagination.
async function fetchSitemapListings(): Promise<any[]> {
  const json = await fetchJSON(`${API_BASE}/listings?page=1&limit=1000`);
  return Array.isArray(json) ? json : (json?.data || []);
}

const STATIC_URLS = [
  { loc: `${SITE_URL}/`, priority: '1.0', changefreq: 'hourly' },
  { loc: `${SITE_URL}/all`, priority: '0.8', changefreq: 'daily' },
  { loc: `${SITE_URL}/latest`, priority: '0.9', changefreq: 'hourly' },
  { loc: `${SITE_URL}/about`, priority: '0.5', changefreq: 'monthly' },
  { loc: `${SITE_URL}/contato`, priority: '0.4', changefreq: 'yearly' },
  { loc: `${SITE_URL}/conselho-editorial`, priority: '0.4', changefreq: 'yearly' },
  { loc: `${SITE_URL}/privacidade`, priority: '0.3', changefreq: 'yearly' },
  { loc: `${SITE_URL}/termos`, priority: '0.3', changefreq: 'yearly' },
  { loc: `${SITE_URL}/correcoes`, priority: '0.3', changefreq: 'yearly' },
  // Página de autor. Operação solo (Luizão, id 1) — quando o backend expuser a
  // lista de autores (ver task de perfil de autor), gerar estas URLs dinamicamente.
  { loc: `${SITE_URL}/autor/luizao`, priority: '0.6', changefreq: 'daily' },
];

function renderUrl(u: { loc: string; lastmod?: string; changefreq: string; priority: string; image?: string; imageTitle?: string; imageCaption?: string }): string {
  const lastmodLine = u.lastmod ? `\n    <lastmod>${u.lastmod}</lastmod>` : '';
  // Extensão image:image — indexa a capa no Google Imagens vinculada ao artigo.
  const imageBlock = u.image
    ? `\n    <image:image>
      <image:loc>${esc(u.image)}</image:loc>${u.imageTitle ? `\n      <image:title>${esc(u.imageTitle)}</image:title>` : ''}${u.imageCaption ? `\n      <image:caption>${esc(u.imageCaption)}</image:caption>` : ''}
    </image:image>`
    : '';
  return `  <url>
    <loc>${esc(u.loc)}</loc>${lastmodLine}
    <changefreq>${u.changefreq}</changefreq>
    <priority>${u.priority}</priority>${imageBlock}
  </url>`;
}

async function buildSitemap(): Promise<Response> {
  const today = new Date().toISOString().split('T')[0];

  let articles: any[] = [];
  let categories: any[] = [];
  let listings: any[] = [];
  try {
    articles = await fetchAllSitemapArticles();
  } catch { /* fallback to static-only */ }
  try {
    const cData = await fetchJSON(`${API_BASE}/categories`);
    categories = Array.isArray(cData) ? cData : (cData?.data || []);
  } catch { /* fallback to static-only */ }
  try {
    listings = await fetchSitemapListings();
  } catch { /* fallback to static-only */ }

  const articleUrls = articles.map((a: any) => ({
    loc: `${SITE_URL}/article/${a.slug || a.id}`,
    lastmod: (a.updatedAt || a.createdAt || '').split('T')[0] || today,
    priority: '0.9',
    changefreq: 'weekly',
    image: a.coverImage || undefined,
    imageTitle: a.title || undefined,
    imageCaption: a.imageCaption || undefined,
  }));

  const categoryUrls = categories
    .filter((c: any) => c.slug)
    .map((c: any) => ({
      // Slugs carry accents ("eleições"); the sitemap protocol requires the
      // URL to be percent-encoded, otherwise the entry is invalid XML-sitemap
      // input even though the encoded path itself resolves fine.
      loc: `${SITE_URL}/category/${encodeURIComponent(c.slug)}`,
      priority: '0.7',
      changefreq: 'daily',
    }));

  const listingUrls = listings.map((l: any) => ({
    loc: `${SITE_URL}/listing/${l.slug || l.id}`,
    lastmod: (l.updatedAt || l.createdAt || '').split('T')[0] || today,
    priority: '0.6',
    changefreq: 'weekly',
    image: l.coverImage || undefined,
    imageTitle: l.title || undefined,
  }));

  const staticUrlsWithLastmod = STATIC_URLS.map(u => ({ ...u, lastmod: today }));
  const recent = await fetchJSON(`${API_BASE}/articles?limit=${catalogLimit}&status=published`).catch(() => []);
  const pool = Array.isArray(recent) ? recent : recent?.data || recent?.articles || [];
  const topicUrls = topics.flatMap(topic => {
    const matches = storiesFor(topic, pool);
    return matches.length < minimumStories ? [] : [{
      loc: SITE_URL + topic.path, lastmod: matches[0].publishedAt?.slice(0,10) || today,
      priority: '0.6', changefreq: 'daily',
    }];
  });
  const allUrls = [...staticUrlsWithLastmod, ...topicUrls, ...categoryUrls, ...articleUrls, ...listingUrls];

  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"
        xmlns:image="http://www.google.com/schemas/sitemap-image/1.1">
${allUrls.map(renderUrl).join('\n')}
</urlset>`;

  return new Response(xml, {
    headers: {
      'Content-Type': 'application/xml; charset=utf-8',
      'Cache-Control': 'public, max-age=0, s-maxage=3600, stale-while-revalidate=600',
    },
  });
}

async function buildNewsSitemap(): Promise<Response> {
  // /api/articles/recent returns only what the news sitemap needs (last 48h,
  // sorted desc, with title) — avoids over-fetching 100 articles to filter
  // client-side and saves the API a join.
  const since = new Date(Date.now() - newsWindowMs).toISOString();
  let recent: any[] = [];
  try {
    const data = await fetchJSON(`${API_BASE}/articles/recent?since=${encodeURIComponent(since)}`);
    recent = newsEntries(data);
  } catch {
    return new Response('Sitemap temporariamente indisponível', {
      status: 503, headers: { 'Retry-After': '60', 'Cache-Control': 'no-store' },
    });
  }

  const items = recent.map((a: any) => {
    const pubDate = a.publishedAt;
    const loc = `${SITE_URL}/article/${a.slug}`;
    // image:image dá ao Google News a thumbnail correta do artigo.
    const imageBlock = a.coverImage
      ? `\n    <image:image>
      <image:loc>${esc(a.coverImage)}</image:loc>${a.title ? `\n      <image:title>${esc(a.title)}</image:title>` : ''}
    </image:image>`
      : '';
    return `  <url>
    <loc>${esc(loc)}</loc>
    <news:news>
      <news:publication>
        <news:name>Boa Tarde MT</news:name>
        <news:language>pt</news:language>
      </news:publication>
      <news:publication_date>${esc(pubDate)}</news:publication_date>
      <news:title>${esc(a.title || '')}</news:title>
    </news:news>${imageBlock}
  </url>`;
  }).join('\n');

  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"
        xmlns:news="http://www.google.com/schemas/sitemap-news/0.9"
        xmlns:image="http://www.google.com/schemas/sitemap-image/1.1">
${items}
</urlset>`;

  return new Response(xml, {
    headers: {
      'Content-Type': 'application/xml; charset=utf-8',
      'Cache-Control': 'public, max-age=0, s-maxage=15, must-revalidate',
    },
  });
}

// --- Utils ---------------------------------------------------------------

function esc(s: string): string {
  return String(s)
    .replace(/&/g, '&amp;')
    .replace(/"/g, '&quot;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/'/g, '&apos;');
}

function extractYouTubeId(html: string): string | null {
  const m = String(html || '').match(
    /(?:youtu\.be\/|(?:www\.)?youtube(?:-nocookie)?\.com\/(?:watch\?v=|embed\/))([a-zA-Z0-9_-]{11})/i
  );
  return m ? m[1] : null;
}

// Strip HTML tags to plain text so crawlers get readable article content.
function stripTags(html: string): string {
  return String(html)
    .replace(/<[^>]+>/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 5000);
}

// Structural tags kept by sanitizeArticleHtml — enough for headings/lists to
// survive into the SSR body without allowing scripts, styles or arbitrary
// attributes through. Entities are left untouched (source HTML from the CMS
// already has them correctly encoded); nothing here gets re-escaped.
const ARTICLE_BODY_TAGS = new Set([
  'p', 'h2', 'h3', 'h4', 'ul', 'ol', 'li', 'strong', 'em', 'b', 'i', 'blockquote', 'br', 'a', 'iframe',
]);

// Keeps heading/list structure from article.content in the SSR body — plain
// stripTags() flattened everything (including h2/ul) into one <p>, which left
// non-JS crawlers (Bing, AI bots) and Google's initial-HTML pass with zero
// heading hierarchy even when the editor formatted the piece properly.
function sanitizeArticleHtml(html: string): string {
  const src = String(html || '')
    .replace(/<(script|style|object|embed)[^>]*>[\s\S]*?<\/\1>/gi, '')
    // Non-YouTube iframes (ads, unrelated embeds) still need to go — only a
    // recognized YouTube video src survives, rebuilt below via extractYouTubeId.
    .replace(/<iframe\b(?![^>]*\bsrc\s*=\s*["'][^"']*(?:youtu\.be|youtube(?:-nocookie)?\.com)[^"']*["'])[^>]*>[\s\S]*?<\/iframe>/gi, '')
    // Source content peppers &nbsp; between every word (CMS/paste artifact).
    // A literal space renders identically and doesn't burn the slice budget.
    .replace(/&nbsp;/g, ' ');
  const out = src.replace(/<(\/?)([a-zA-Z][a-zA-Z0-9]*)([^>]*)>/g, (_m, closing, tagRaw, attrs) => {
    const tag = tagRaw.toLowerCase();
    if (!ARTICLE_BODY_TAGS.has(tag)) return '';
    if (tag === 'a' && !closing) {
      const hrefMatch = /href\s*=\s*"([^"]*)"|href\s*=\s*'([^']*)'/i.exec(attrs);
      const href = hrefMatch ? (hrefMatch[1] ?? hrefMatch[2] ?? '') : '';
      return /^https?:\/\//i.test(href)
        ? `<a href="${href.replace(/"/g, '&quot;')}" rel="noopener noreferrer">`
        : '<a>';
    }
    if (tag === 'iframe') {
      if (closing) return '</iframe>';
      // Any surviving iframe here already matched a YouTube host above —
      // normalize its src to the nocookie/embed form regardless of the
      // original URL shape (watch?v=, youtu.be, or already embed/).
      const srcMatch = /src\s*=\s*"([^"]*)"|src\s*=\s*'([^']*)'/i.exec(attrs);
      const rawSrc = srcMatch ? (srcMatch[1] ?? srcMatch[2] ?? '') : '';
      const videoId = extractYouTubeId(rawSrc);
      return videoId
        ? `<iframe src="https://www.youtube-nocookie.com/embed/${videoId}" allowfullscreen>`
        : '';
    }
    return `<${closing}${tag}>`;
  });
  return out.trim().slice(0, 8000);
}

// Decode HTML entities so esc() does not double-escape (e.g. &nbsp; -> ' '
// instead of being preserved as &amp;nbsp; in the indexed output).
function decodeEntities(s: string): string {
  return String(s)
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&#39;/g, "'")
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/\s+/g, ' ')
    .trim();
}

// decodeURIComponent throws URIError on a malformed escape (a bare '%', '%zz').
// Uncaught, that kills the whole middleware invocation and the origin answers
// 5xx — the worst possible signal for crawl health. Falling back to the raw
// value just means the slug won't match a real article, which lands on the
// normal 404 path.
function safeDecode(value: string): string {
  try {
    return decodeURIComponent(value);
  } catch {
    return value;
  }
}

// Title-case a URL slug, e.g. "meio-ambiente" -> "Meio Ambiente".
function titleCaseSlug(slug: string): string {
  return safeDecode(slug)
    .replace(/\/+$/, '')
    .replace(/-/g, ' ')
    .trim()
    .replace(/\b\w/g, c => c.toUpperCase());
}

// Serialize JSON-LD safely for embedding inside a <script> tag.
function jsonLdScript(obj: unknown): string {
  return JSON.stringify(obj).replace(/</g, '\\u003c');
}

