import { next } from '@vercel/edge';

const BOT_UA =
  /facebookexternalhit|whatsapp|twitterbot|linkedinbot|slackbot|telegrambot|discordbot|pinterest|snapchat|line\/|vkshare|w3c_validator|baiduspider|googlebot-image|applebot/i;

const API_BASE = process.env.API_BASE_URL ?? 'https://api.boatardemt.com/api';
const SITE_URL = process.env.VITE_SITE_URL ?? 'https://www.boatardemt.com';
const DEFAULT_IMAGE = process.env.VITE_DEFAULT_IMAGE ?? 'https://images.boatardemt.com/3bb695ad-c6fb-4be3-9613-6604118a2da3.webp';

export const config = { matcher: ['/article/:path*', '/sitemap.xml', '/sitemap-news.xml'] };

export default async function middleware(request: Request) {
  const pathname = new URL(request.url).pathname;

  if (pathname === '/sitemap.xml') return buildSitemap();
  if (pathname === '/sitemap-news.xml') return buildNewsSitemap();

  return articleMeta(request);
}

// --- Article meta injection for crawlers/social bots ---------------------

async function articleMeta(request: Request) {
  const ua = request.headers.get('user-agent') || '';
  if (!BOT_UA.test(ua)) return next();

  const slug = new URL(request.url).pathname.replace(/^\/article\//, '');
  if (!slug) return next();

  try {
    const res = await fetch(`${API_BASE}/articles/${encodeURIComponent(slug)}`, {
      headers: { 'ngrok-skip-browser-warning': 'true' },
      signal: AbortSignal.timeout(4000),
    });
    if (!res.ok) return next();

    const json = await res.json();
    const article = json.data ?? json;

    const title = article.title ? `${esc(article.title)} — Boa Tarde MT` : 'Boa Tarde MT';
    const description = esc(article.excerpt || 'Portal de notícias de Mato Grosso.');
    const image = esc(article.coverImage || DEFAULT_IMAGE);
    const url = esc(`${SITE_URL}/article/${slug}`);

    const html = `<!doctype html>
<html lang="pt-BR">
<head>
<meta charset="UTF-8"/>
<meta name="viewport" content="width=device-width,initial-scale=1.0"/>
<title>${title}</title>
<meta name="description" content="${description}"/>
<meta property="og:type" content="article"/>
<meta property="og:site_name" content="Boa Tarde MT"/>
<meta property="og:title" content="${title}"/>
<meta property="og:description" content="${description}"/>
<meta property="og:url" content="${url}"/>
<meta property="og:image" content="${image}"/>
<meta property="og:image:width" content="1200"/>
<meta property="og:image:height" content="630"/>
<meta name="twitter:card" content="summary_large_image"/>
<meta name="twitter:title" content="${title}"/>
<meta name="twitter:description" content="${description}"/>
<meta name="twitter:image" content="${image}"/>
<link rel="canonical" href="${url}"/>
</head>
<body>
<h1>${title}</h1>
<p>${description}</p>
<a href="${url}">${url}</a>
</body>
</html>`;

    return new Response(html, {
      headers: {
        'Content-Type': 'text/html; charset=utf-8',
        'Cache-Control': 's-maxage=300, stale-while-revalidate=60',
      },
    });
  } catch {
    return next();
  }
}

// --- Sitemaps ------------------------------------------------------------

async function fetchJSON(url: string): Promise<any> {
  const res = await fetch(url, {
    headers: { 'ngrok-skip-browser-warning': 'true' },
    signal: AbortSignal.timeout(4000),
  });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return res.json();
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
];

function renderUrl(u: { loc: string; lastmod?: string; changefreq: string; priority: string }): string {
  const lastmodLine = u.lastmod ? `\n    <lastmod>${u.lastmod}</lastmod>` : '';
  return `  <url>
    <loc>${esc(u.loc)}</loc>${lastmodLine}
    <changefreq>${u.changefreq}</changefreq>
    <priority>${u.priority}</priority>
  </url>`;
}

async function buildSitemap(): Promise<Response> {
  const today = new Date().toISOString().split('T')[0];

  let articles: any[] = [];
  let categories: any[] = [];
  try {
    const aData = await fetchJSON(`${API_BASE}/sitemap/articles`);
    articles = Array.isArray(aData) ? aData : (aData?.data || []);
  } catch { /* fallback to static-only */ }
  try {
    const cData = await fetchJSON(`${API_BASE}/categories`);
    categories = Array.isArray(cData) ? cData : (cData?.data || []);
  } catch { /* fallback to static-only */ }

  const articleUrls = articles.map((a: any) => ({
    loc: `${SITE_URL}/article/${a.slug || a.id}`,
    lastmod: (a.updatedAt || a.createdAt || '').split('T')[0] || today,
    priority: '0.9',
    changefreq: 'weekly',
  }));

  const categoryUrls = categories
    .filter((c: any) => c.slug)
    .map((c: any) => ({
      loc: `${SITE_URL}/category/${c.slug}`,
      priority: '0.7',
      changefreq: 'daily',
    }));

  const allUrls = [...STATIC_URLS, ...categoryUrls, ...articleUrls];

  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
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
  // Uses /api/articles (not /api/sitemap/articles) because the Google News
  // sitemap requires <news:title>, which only /api/articles returns.
  let articles: any[] = [];
  try {
    const data = await fetchJSON(`${API_BASE}/articles`);
    articles = Array.isArray(data) ? data : (data?.data || []);
  } catch { /* return empty news sitemap */ }

  const cutoff = Date.now() - 48 * 60 * 60 * 1000;
  const recent = articles.filter((a: any) => {
    const t = Date.parse(a.publishedAt || a.createdAt || '');
    return Number.isFinite(t) && t >= cutoff;
  });

  const items = recent.map((a: any) => {
    const pubDate = a.publishedAt || a.createdAt || new Date().toISOString();
    const loc = `${SITE_URL}/article/${a.slug || a.id}`;
    return `  <url>
    <loc>${esc(loc)}</loc>
    <news:news>
      <news:publication>
        <news:name>Boa Tarde MT</news:name>
        <news:language>pt</news:language>
      </news:publication>
      <news:publication_date>${esc(pubDate)}</news:publication_date>
      <news:title>${esc(a.title || '')}</news:title>
    </news:news>
  </url>`;
  }).join('\n');

  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"
        xmlns:news="http://www.google.com/schemas/sitemap-news/0.9">
${items}
</urlset>`;

  return new Response(xml, {
    headers: {
      'Content-Type': 'application/xml; charset=utf-8',
      'Cache-Control': 'public, max-age=0, s-maxage=600, stale-while-revalidate=120',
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
