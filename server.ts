import { newsEntries, newsWindowMs } from './src/lib/newsSitemap';
import express from "express";
import { createServer as createViteServer } from "vite";
import { createProxyMiddleware } from "http-proxy-middleware";
import path from "path";
import fs from "fs";
import dotenv from "dotenv";
import https from "https";
import http from "http";

dotenv.config({ path: '.env' });
dotenv.config({ path: '.env.local', override: true });

async function startServer() {
  const app = express();
  const PORT = Number(process.env.PORT || 3000);
  app.get('/eleicoes-2026', (req, res) => {
    const params = new URLSearchParams(req.url.split('?')[1] || '');
    params.set('round', '2');
    if (!['1', '3'].includes(params.get('office') || '')) params.set('office', '1');
    res.redirect(308, `/eleicoes-2026/segundo-turno?${params}`);
  });

  let targetHost = process.env.API_TARGET || process.env.VITE_API_URL || '';
  if (!targetHost) {
    console.error('ERROR: API_TARGET not set in .env.local');
    process.exit(1);
  }
  if (targetHost.endsWith('/api')) {
    targetHost = targetHost.slice(0, -4);
  }
  console.log('Using API target:', targetHost);

  const SITE_URL = process.env.VITE_SITE_URL || 'https://www.boatardemt.com';
  const SITE_TITLE = 'Boa Tarde MT - Portal de Notícias de Mato Grosso';
  const SITE_DESCRIPTION =
    'Portal de notícias de Mato Grosso. Acompanhe as últimas notícias de política, economia, esportes, cultura e muito mais do estado e do Brasil.';
  // Definitional sentence for the homepage SSR body and Organization schema —
  // helps AI answer engines describe the brand correctly for bare queries
  // like "boatardemt".
  const ORG_DESCRIPTION =
    'Boa Tarde MT (boatardemt.com) é um portal de notícias de Mato Grosso, sediado em Cuiabá. Cobertura de política, economia, esportes, segurança, saúde, educação e cultura do estado e do Brasil.';

  // Helper: fetch JSON from internal Go API
  function fetchJSON(url: string): Promise<any> {
    return new Promise((resolve, reject) => {
      const lib = url.startsWith('https') ? https : http;
      lib.get(url, (res) => {
        let body = '';
        res.setEncoding('utf8');
        res.on('data', chunk => { body += chunk; });
        res.on('end', () => {
          try { resolve(JSON.parse(body)); } catch { reject(new Error('JSON parse error')); }
        });
      }).on('error', reject);
    });
  }

  // Iterate /api/sitemap/articles pages — backend returns
  // {data, total, page, totalPages}.
  async function fetchAllSitemapArticles(): Promise<any[]> {
    const limit = 1000;
    const first = await fetchJSON(`${targetHost}/api/sitemap/articles?page=1&limit=${limit}`);
    const out: any[] = Array.isArray(first) ? first : (first?.data || []);
    const totalPages = first?.totalPages || 1;
    if (totalPages <= 1 || Array.isArray(first)) return out;
    for (let p = 2; p <= totalPages; p++) {
      try {
        const page = await fetchJSON(`${targetHost}/api/sitemap/articles?page=${p}&limit=${limit}`);
        out.push(...(page?.data || []));
      } catch { /* keep partial */ }
    }
    return out;
  }

  // Fetch /api/articles/{slug} with manual redirect handling so the backend's
  // 301 (slug rename) propagates to the user.
  function fetchArticleFollowingHistory(slug: string): Promise<{ status: number; location: string | null; body: any | null }> {
    return new Promise((resolve, reject) => {
      const url = `${targetHost}/api/articles/${encodeURIComponent(slug)}`;
      const lib = url.startsWith('https') ? https : http;
      const req = lib.get(url, (res) => {
        const status = res.statusCode || 0;
        if (status === 301 || status === 308) {
          res.resume();
          resolve({ status, location: res.headers.location || null, body: null });
          return;
        }
        let body = '';
        res.setEncoding('utf8');
        res.on('data', chunk => { body += chunk; });
        res.on('end', () => {
          try { resolve({ status, location: null, body: JSON.parse(body) }); }
          catch { resolve({ status, location: null, body: null }); }
        });
      });
      req.on('error', reject);
      req.setTimeout(6000, () => { req.destroy(); reject(new Error('timeout')); });
    });
  }

  function escapeXml(s: string): string {
    return String(s)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&apos;');
  }

  // Mirrors middleware.ts: decodeURIComponent throws URIError on a malformed
  // escape ('%', '%zz'). Falling back to the raw value keeps the request on the
  // normal 404 path instead of surfacing as a server error.
  function safeDecode(value: string): string {
    try {
      return decodeURIComponent(value);
    } catch {
      return value;
    }
  }

  function stripTags(html: string): string {
    return String(html)
      .replace(/<[^>]+>/g, ' ')
      .replace(/\s+/g, ' ')
      .trim()
      .slice(0, 5000);
  }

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

  function jsonLdScript(obj: unknown): string {
    return JSON.stringify(obj).replace(/</g, '\\u003c');
  }

  // RFC 8288 Link header advertising machine-discoverable resources to agents.
  // Mirrors middleware.ts (production/Vercel) so local dev behaves the same.
  const DISCOVERY_LINK_HEADER = [
    '</.well-known/api-catalog>; rel="api-catalog"; type="application/linkset+json"',
    '</sitemap.xml>; rel="sitemap"; type="application/xml"',
    '</feed.rss>; rel="alternate"; type="application/rss+xml"; title="Boa Tarde MT"',
    '</llms.txt>; rel="describedby"; type="text/markdown"',
  ].join(', ');

  function stripInlineTags(s: string): string {
    return decodeEntities(String(s).replace(/<[^>]+>/g, ' ')).replace(/\s+/g, ' ').trim();
  }

  function htmlToMarkdown(html: string): string {
    let s = String(html || '').replace(/<(script|style|iframe|figure|figcaption|noscript)\b[^>]*>[\s\S]*?<\/\1>/gi, '');
    s = s.replace(/<a\b[^>]*href\s*=\s*["']([^"']+)["'][^>]*>([\s\S]*?)<\/a>/gi, (_m, href, t) => `[${stripInlineTags(t)}](${href})`);
    s = s.replace(/<(strong|b)\b[^>]*>([\s\S]*?)<\/\1>/gi, (_m, _tag, t) => `**${stripInlineTags(t)}**`);
    s = s.replace(/<(em|i)\b[^>]*>([\s\S]*?)<\/\1>/gi, (_m, _tag, t) => `*${stripInlineTags(t)}*`);
    s = s.replace(/<br\s*\/?>(?!\n)/gi, '\n');
    s = s.replace(/<h([1-6])\b[^>]*>([\s\S]*?)<\/h\1>/gi, (_m, lvl, t) => `\n\n${'#'.repeat(Number(lvl))} ${stripInlineTags(t)}\n\n`);
    s = s.replace(/<li\b[^>]*>([\s\S]*?)<\/li>/gi, (_m, t) => `\n- ${stripInlineTags(t)}`);
    s = s.replace(/<\/(ul|ol)>/gi, '\n\n');
    s = s.replace(/<blockquote\b[^>]*>([\s\S]*?)<\/blockquote>/gi, (_m, t) => `\n\n> ${stripInlineTags(t)}\n\n`);
    s = s.replace(/<p\b[^>]*>([\s\S]*?)<\/p>/gi, (_m, t) => `\n\n${stripInlineTags(t)}\n\n`);
    s = s.replace(/<[^>]+>/g, '');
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

  function markdownTokens(body: string): string {
    return String(Math.ceil(body.length / 4));
  }

  function extractYouTubeId(html: string): string | null {
    const m = String(html || '').match(
      /(?:youtu\.be\/|(?:www\.)?youtube(?:-nocookie)?\.com\/(?:watch\?v=|embed\/))([a-zA-Z0-9_-]{11})/i
    );
    return m ? m[1] : null;
  }

  // Structural tags kept by sanitizeArticleHtml — see middleware.ts for the
  // full rationale (keeps h2/ul/li in the SSR body instead of flattening
  // everything to one <p> via stripTags).
  const ARTICLE_BODY_TAGS = new Set([
    'p', 'h2', 'h3', 'h4', 'ul', 'ol', 'li', 'strong', 'em', 'b', 'i', 'blockquote', 'br', 'a', 'iframe',
  ]);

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

  // Deliberately NOT VITE_DEFAULT_IMAGE (that one is the square icon logo used
  // by Navbar/Footer). Link-preview unfurlers (Slack/Discord/WhatsApp) render a
  // small side thumbnail for square/small images and only show the big
  // below-title card for images that are clearly landscape and large in real
  // pixels — hence a separate landscape wordmark banner just for sharing.
  const DEFAULT_IMAGE = process.env.VITE_DEFAULT_OG_IMAGE || `${SITE_URL}/og-banner.png`;
  const DEFAULT_IMAGE_WIDTH = 1200;
  const DEFAULT_IMAGE_HEIGHT = 509;

  // Serve share images (og/twitter) at a large width so WhatsApp/Facebook render
  // the big card. Only rewrites storage-CDN URLs; mirrors middleware.ts.
  const shareSizedImage = (url: string, w = 1200): string =>
    url.includes('images.boatardemt.com') ? `${url.split('?')[0]}?w=${w}` : url;

  // Article API doesn't return cover image dimensions and native uploads vary
  // wildly (seen live: 438x292 up to 1600x1280) — read the true size straight
  // from the WebP header via a 32-byte Range request instead of guessing.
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

  async function fetchImageDimensions(url: string): Promise<ImgDims | null> {
    if (IMAGE_DIM_CACHE.has(url)) return IMAGE_DIM_CACHE.get(url) ?? null;
    let result: ImgDims | null = null;
    try {
      const res = await fetch(url, {
        headers: {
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
    <loc>${escapeXml(u.loc)}</loc>${lastmodLine}
    <changefreq>${u.changefreq}</changefreq>
    <priority>${u.priority}</priority>
  </url>`;
  }

  // Serve the agent-discovery well-known files with correct content types in
  // dev (in production Vercel serves them statically via vercel.json headers).
  app.get('/.well-known/api-catalog', (_req, res) => {
    try {
      const body = fs.readFileSync(path.join(process.cwd(), 'public', '.well-known', 'api-catalog'), 'utf8');
      res.setHeader('Content-Type', 'application/linkset+json; charset=utf-8');
      res.setHeader('Access-Control-Allow-Origin', '*');
      res.send(body);
    } catch { res.status(404).json({ error: 'not found' }); }
  });
  app.get('/.well-known/openapi.json', (_req, res) => {
    try {
      const body = fs.readFileSync(path.join(process.cwd(), 'public', '.well-known', 'openapi.json'), 'utf8');
      res.setHeader('Content-Type', 'application/openapi+json; charset=utf-8');
      res.setHeader('Access-Control-Allow-Origin', '*');
      res.send(body);
    } catch { res.status(404).json({ error: 'not found' }); }
  });

  // Dynamic sitemap.xml
  app.get('/sitemap.xml', async (_req, res) => {
    const today = new Date().toISOString().split('T')[0];

    let articles: any[] = [];
    let categories: any[] = [];
    let listings: any[] = [];
    try {
      articles = await fetchAllSitemapArticles();
    } catch { /* fallback to static-only */ }
    try {
      const cData = await fetchJSON(`${targetHost}/api/categories`);
      categories = Array.isArray(cData) ? cData : (cData?.data || []);
    } catch { /* fallback to static-only */ }
    try {
      // /api/listings only returns status='active' ads (server-filtered) and
      // {data, total, page, limit} — no totalPages like the article endpoint —
      // so one large-limit request covers a realistic classifieds-board volume.
      const lData = await fetchJSON(`${targetHost}/api/listings?page=1&limit=1000`);
      listings = Array.isArray(lData) ? lData : (lData?.data || []);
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
        // Accented slugs ("eleições") must be percent-encoded to be a valid
        // sitemap entry — mirrors middleware.ts.
        loc: `${SITE_URL}/category/${encodeURIComponent(c.slug)}`,
        priority: '0.7',
        changefreq: 'daily',
      }));

    const listingUrls = listings.map((l: any) => ({
      loc: `${SITE_URL}/listing/${l.slug || l.id}`,
      lastmod: (l.updatedAt || l.createdAt || '').split('T')[0] || today,
      priority: '0.6',
      changefreq: 'weekly',
    }));

    const staticUrlsWithLastmod = STATIC_URLS.map(u => ({ ...u, lastmod: today }));
    const allUrls = [...staticUrlsWithLastmod, ...categoryUrls, ...articleUrls, ...listingUrls];

    const xml = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${allUrls.map(renderUrl).join('\n')}
</urlset>`;

    res.setHeader('Content-Type', 'application/xml; charset=utf-8');
    res.setHeader('Cache-Control', 'public, max-age=3600');
    res.send(xml);
  });

  // Google News sitemap — articles from last 48h only
  app.get('/sitemap-news.xml', async (_req, res) => {
    // /api/articles/recent returns last 48h sorted desc with title — exactly
    // what the news sitemap needs, no client-side filtering required.
    const since = new Date(Date.now() - newsWindowMs).toISOString();
    let recent: any[] = [];
    try {
      const data = await fetchJSON(`${targetHost}/api/articles/recent?since=${encodeURIComponent(since)}`);
      recent = newsEntries(data);
    } catch {
      res.set({ 'Retry-After': '60', 'Cache-Control': 'no-store' }).status(503).end();
      return;
    }

    const items = recent.map((a: any) => {
      const pubDate = (a.publishedAt);
      const loc = `${SITE_URL}/article/${a.slug}`;
      return `  <url>
    <loc>${escapeXml(loc)}</loc>
    <news:news>
      <news:publication>
        <news:name>Boa Tarde MT</news:name>
        <news:language>pt</news:language>
      </news:publication>
      <news:publication_date>${escapeXml(pubDate)}</news:publication_date>
      <news:title>${escapeXml(a.title || '')}</news:title>
    </news:news>
  </url>`;
    }).join('\n');

    const xml = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"
        xmlns:news="http://www.google.com/schemas/sitemap-news/0.9">
${items}
</urlset>`;

    res.setHeader('Content-Type', 'application/xml; charset=utf-8');
    res.setHeader('Cache-Control', 'public, max-age=0, s-maxage=15, must-revalidate');
    res.send(xml);
  });

  // Podcast latest — fetch YouTube RSS directly (bypasses Go backend)
  app.get('/api/podcast/latest', (req, res) => {
    const channelId = String(req.query.channelId || '');
    if (!channelId) { res.status(400).json({ error: 'channelId required' }); return; }

    const url = `https://www.youtube.com/feeds/videos.xml?channel_id=${encodeURIComponent(channelId)}`;
    const request = https.get(url, { headers: { 'User-Agent': 'Mozilla/5.0' } }, (upstream) => {
      let body = '';
      upstream.setEncoding('utf8');
      upstream.on('data', chunk => { body += chunk; });
      upstream.on('end', () => {
        if (upstream.statusCode !== 200) {
          res.status(502).json({ error: 'YouTube RSS returned ' + upstream.statusCode });
          return;
        }
        // Parse first <entry> block
        const entryMatch = body.match(/<entry>([\s\S]*?)<\/entry>/);
        if (!entryMatch) { res.status(404).json({ error: 'No entries in feed' }); return; }
        const entry = entryMatch[1];
        const videoId = (entry.match(/<yt:videoId>(.*?)<\/yt:videoId>/) || [])[1] || '';
        const title = (entry.match(/<title>(.*?)<\/title>/) || [])[1] || '';
        const publishedAt = (entry.match(/<published>(.*?)<\/published>/) || [])[1] || '';
        res.json({ videoId, title: title.replace(/&amp;/g,'&').replace(/&lt;/g,'<').replace(/&gt;/g,'>'), publishedAt });
      });
    });
    request.setTimeout(10000, () => { request.destroy(); res.status(504).json({ error: 'timeout' }); });
    request.on('error', err => res.status(502).json({ error: err.message }));
  });

  // ESPN football standings proxy — avoids CORS, cached 30 min
  app.get('/api/football/:competition/standings', (req, res) => {
    const competition = req.params.competition.replace(/[^a-z0-9._-]/gi, '');
    const url = `https://site.api.espn.com/apis/v2/sports/soccer/${encodeURIComponent(competition)}/standings`;
    const request = https.get(url, { headers: { 'User-Agent': 'Mozilla/5.0' } }, (upstream) => {
      let body = '';
      upstream.setEncoding('utf8');
      upstream.on('data', chunk => { body += chunk; });
      upstream.on('end', () => {
        if (upstream.statusCode !== 200) {
          res.status(502).json({ error: 'ESPN returned ' + upstream.statusCode });
          return;
        }
        res.setHeader('Content-Type', 'application/json; charset=utf-8');
        res.setHeader('Cache-Control', 'public, max-age=1800');
        res.send(body);
      });
    });
    request.setTimeout(10000, () => { request.destroy(); res.status(504).json({ error: 'timeout' }); });
    request.on('error', err => res.status(502).json({ error: err.message }));
  });

  // RSS feed proxy — exposes /feed.rss at the public domain
  app.get('/feed.rss', (req, res) => {
    const url = `${targetHost}/api/feed.rss`;
    const lib = url.startsWith('https') ? https : http;
    const proxyReq = lib.get(url, { headers: { 'User-Agent': req.headers['user-agent'] || 'Mozilla/5.0' } }, (upstream) => {
      res.setHeader('Content-Type', 'application/rss+xml; charset=utf-8');
      res.setHeader('Cache-Control', 'public, s-maxage=300, stale-while-revalidate=60');
      res.status(upstream.statusCode || 200);
      upstream.pipe(res);
    });
    proxyReq.setTimeout(10000, () => { proxyReq.destroy(); res.status(504).json({ error: 'timeout' }); });
    proxyReq.on('error', err => res.status(502).json({ error: err.message }));
  });

  app.use('/api', createProxyMiddleware({
    target: targetHost,
    changeOrigin: true,
    pathRewrite: { '^/': '/api/' },
    on: {
      proxyReq: (proxyReq, req) => {
        console.log(`[proxy] ${req.method} ${proxyReq.path}`);
      },
      proxyRes: (proxyRes, req, res) => {
        if (proxyRes.headers['content-type']?.includes('text/event-stream')) {
          res.setHeader('X-Accel-Buffering', 'no');
          res.setHeader('Cache-Control', 'no-cache');
        }
      },
    },
    followRedirects: false,
  }));

  const isDev = process.env.NODE_ENV !== "production";
  const distPath = path.join(process.cwd(), 'dist');

  // In dev we let Vite transform the shell so HMR + React refresh still work.
  // In prod we read the built shell once.
  let viteServer: Awaited<ReturnType<typeof createViteServer>> | null = null;
  let prodShell: string | null = null;
  if (isDev) {
    viteServer = await createViteServer({
      server: { middlewareMode: true },
      appType: "custom",
    });
  } else {
    prodShell = fs.readFileSync(path.join(distPath, 'index.html'), 'utf8');
  }

  async function getShell(url: string): Promise<string> {
    if (isDev) {
      const raw = fs.readFileSync(path.join(process.cwd(), 'index.html'), 'utf8');
      return viteServer!.transformIndexHtml(url, raw);
    }
    return prodShell!;
  }

  // SSR article meta — unified for crawlers + real users, mirrors middleware.ts
  app.get('/article/:slug', async (req, res, next) => {
    try {
      const rawSlug = req.params.slug;
      const slug = safeDecode(rawSlug);
      const rawUrl = `${SITE_URL}/article/${rawSlug}`;

      let articleResp: { status: number; location: string | null; body: any | null };
      try {
        articleResp = await fetchArticleFollowingHistory(slug);
      } catch {
        return next();
      }

      // Slug history redirect from backend — forward as 301 to the new URL.
      if ((articleResp.status === 301 || articleResp.status === 308) && articleResp.location) {
        const newSlug = articleResp.location.split('/').pop();
        if (newSlug && newSlug !== rawSlug) {
          res.setHeader('Cache-Control', 's-maxage=86400');
          return res.redirect(301, `/article/${newSlug}`);
        }
      }

      // Backend confirmed the slug doesn't exist — serve the shell with a real
      // 404 + noindex so crawlers never index a soft-404 (React still renders
      // the "não encontrada" state on top of it).
      if (articleResp.status === 404 || articleResp.status === 410) {
        let shell = await getShell(req.originalUrl);
        shell = shell.replace(/<\/head>/i, `<meta data-ssr="1" name="robots" content="noindex, follow"/>\n</head>`);
        res.status(404);
        res.setHeader('Content-Type', 'text/html; charset=utf-8');
        res.setHeader('Cache-Control', 's-maxage=300, stale-while-revalidate=60');
        res.setHeader('X-Robots-Tag', 'noindex');
        return res.send(shell);
      }

      const article = articleResp.body?.data ?? articleResp.body;
      if (!article || !article.title) {
        // Fall through to SPA shell — React will handle 404.
        return next();
      }

      // Markdown for Agents: return a markdown rendering when explicitly asked.
      if (/\btext\/markdown\b/i.test(req.headers.accept || '')) {
        const authorName = article.author?.name || article.authorName || 'Boa Tarde MT';
        const category = article.category?.name || article.category?.label || 'Notícias';
        const published = article.publishedAt || article.createdAt || '';
        const date = published ? String(published).split('T')[0] : '';
        const bodyMd = htmlToMarkdown(article.content || article.body || '')
          || (article.contentText ? stripInlineTags(article.contentText) : '');
        const meta = [`**Por ${authorName}**`, date && `📅 ${date}`, `🏷️ ${category}`].filter(Boolean).join(' · ');
        const md = `# ${stripInlineTags(article.title)}

${article.excerpt ? `> ${stripInlineTags(article.excerpt)}\n\n` : ''}${meta}

${article.coverImage ? `![${stripInlineTags(article.title)}](${article.coverImage})\n\n` : ''}${bodyMd}

---
Fonte: [${rawUrl}](${rawUrl}) · Boa Tarde MT
`;
        res.setHeader('Content-Type', 'text/markdown; charset=utf-8');
        res.setHeader('Cache-Control', 's-maxage=300, stale-while-revalidate=60');
        res.setHeader('Vary', 'User-Agent, Accept');
        res.setHeader('Link', DISCOVERY_LINK_HEADER);
        res.setHeader('x-markdown-tokens', markdownTokens(md));
        return res.send(md);
      }

      const rawTitle = `${article.title} — Boa Tarde MT`;
      const rawDescription = article.excerpt || 'Portal de notícias de Mato Grosso.';
      const rawImage = shareSizedImage(article.coverImage || DEFAULT_IMAGE);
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
      const categoryName = article.category?.name || article.category?.label || 'Notícias';
      const keywordList = Array.isArray(article.tags)
        ? article.tags.map((t: any) => (typeof t === 'string' ? t : t?.name)).filter(Boolean)
        : [];
      const wordCount = bodyText ? bodyText.split(/\s+/).filter(Boolean).length : 0;

      // Real dimensions when it's a per-article cover (varies per upload);
      // known-good dimensions when it's the shared default banner.
      const imgDims: ImgDims | null = article.coverImage
        ? await fetchImageDimensions(rawImage)
        : { width: DEFAULT_IMAGE_WIDTH, height: DEFAULT_IMAGE_HEIGHT };

      const jsonLd: Record<string, unknown> = {
        '@context': 'https://schema.org',
        '@type': 'NewsArticle',
        '@id': `${rawUrl}#article`,
        mainEntityOfPage: { '@type': 'WebPage', '@id': rawUrl },
        headline: article.title,
        description: rawDescription,
        image: article.coverImage ? [article.coverImage] : [DEFAULT_IMAGE],
        thumbnailUrl: rawImage,
        datePublished: published,
        dateModified: modified,
        author: [{ '@type': 'Person', name: authorName, url: `${SITE_URL}/autor/${authorSlug}` }],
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
        speakable: {
          '@type': 'SpeakableSpecification',
          cssSelector: ['article h1', 'article > p'],
        },
      };
      if (keywordList.length > 0) jsonLd.keywords = keywordList.join(', ');
      if (wordCount > 0) jsonLd.wordCount = wordCount;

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

      // data-ssr="1" lets main.tsx strip SSR tags before react-helmet-async
      // mounts (avoids duplicate <title>, canonical, and NewsArticle blocks).
      const dynamicHead = `<title data-ssr="1">${escapeXml(rawTitle)}</title>
<meta data-ssr="1" name="description" content="${escapeXml(rawDescription)}"/>
<meta data-ssr="1" property="og:type" content="article"/>
<meta data-ssr="1" property="og:locale" content="pt_BR"/>
<meta data-ssr="1" property="og:site_name" content="Boa Tarde MT"/>
<meta data-ssr="1" property="og:title" content="${escapeXml(rawTitle)}"/>
<meta data-ssr="1" property="og:description" content="${escapeXml(rawDescription)}"/>
<meta data-ssr="1" property="og:url" content="${escapeXml(rawUrl)}"/>
<meta data-ssr="1" property="og:image" content="${escapeXml(rawImage)}"/>
${imgDims ? `<meta data-ssr="1" property="og:image:width" content="${imgDims.width}"/>\n<meta data-ssr="1" property="og:image:height" content="${imgDims.height}"/>\n` : ''}<meta data-ssr="1" name="twitter:card" content="summary_large_image"/>
<meta data-ssr="1" name="twitter:title" content="${escapeXml(rawTitle)}"/>
<meta data-ssr="1" name="twitter:description" content="${escapeXml(rawDescription)}"/>
<meta data-ssr="1" name="twitter:image" content="${escapeXml(rawImage)}"/>
<link data-ssr="1" rel="canonical" href="${escapeXml(rawUrl)}"/>
<script data-ssr="1" type="application/ld+json">${jsonLdScript(jsonLd)}</script>${videoLd ? `\n<script data-ssr="1" type="application/ld+json">${jsonLdScript(videoLd)}</script>` : ''}`;

      const ssrFigure = article.coverImage
        ? `<figure><img src="${escapeXml(rawImage)}" alt="${escapeXml(rawTitle)}"${imgDims ? ` width="${imgDims.width}" height="${imgDims.height}"` : ''} fetchpriority="high"/></figure>\n`
        : '';

      const ssrBody = `<article data-ssr="article">
<h1>${escapeXml(article.title)}</h1>
<p>Por ${escapeXml(authorName)}${published ? ` — <time datetime="${escapeXml(published)}">${escapeXml(published.split('T')[0])}</time>` : ''}</p>
${ssrFigure}<p>${escapeXml(rawDescription)}</p>
${bodyHtml || (bodyText ? `<p>${escapeXml(bodyText)}</p>` : '')}
</article>`;

      let shell = await getShell(req.originalUrl);
      shell = shell
        .replace(/<title>[^<]*<\/title>/i, '')
        .replace(/<!--[\s\S]*?-->/g, m => (m.includes('Primary meta') ? '' : m))
        .replace(/<\/head>/i, `${dynamicHead}\n</head>`)
        .replace(/<div id="root"><\/div>/i, `<div id="root">${ssrBody}</div>`);

      res.setHeader('Content-Type', 'text/html; charset=utf-8');
      res.setHeader('Cache-Control', 's-maxage=300, stale-while-revalidate=60');
      res.setHeader('Vary', 'User-Agent');
      res.send(shell);
    } catch (err) {
      console.error('[article-ssr] error', err);
      next();
    }
  });

  // SSR do anúncio (Listing) — mirrors the /article/:slug handler above.
  // Sem isto, /listing/:id caía direto no shell vazio e o Helmet client-side
  // (que não roda em bots de WhatsApp/Twitter) nunca aplicava foto/título/
  // descrição do anúncio — o preview de compartilhamento mostrava o banner
  // genérico do site.
  function fmtListingPrice(price: number | null | undefined): string {
    if (price === null || price === undefined) return 'A combinar';
    return new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(price);
  }

  app.get('/listing/:id', async (req, res, next) => {
    try {
      const rawId = req.params.id;
      const id = decodeURIComponent(rawId);
      const rawUrl = `${SITE_URL}/listing/${rawId}`;

      let listingResp: any;
      try {
        listingResp = await fetchJSON(`${targetHost}/api/listings/${encodeURIComponent(id)}`);
      } catch {
        return next();
      }
      const listing = listingResp?.data ?? listingResp;
      // GetListingHandler serves any status — a draft was never meant to go
      // public, so treat it the same as a missing id: real 404 + noindex so
      // crawlers never index it (React still renders the styled "não
      // encontrado" state on top of it, same as the article route above).
      if (!listing || !listing.title || listing.status === 'draft') {
        let shell = await getShell(req.originalUrl);
        shell = shell.replace(/<\/head>/i, `<meta data-ssr="1" name="robots" content="noindex, follow"/>\n</head>`);
        res.status(404);
        res.setHeader('Content-Type', 'text/html; charset=utf-8');
        res.setHeader('Cache-Control', 's-maxage=300, stale-while-revalidate=60');
        res.setHeader('X-Robots-Tag', 'noindex');
        return res.send(shell);
      }

      const priceText = fmtListingPrice(listing.price);
      const rawTitle = `${listing.title} — Anúncio | Boa Tarde MT`;
      const plainDescription = decodeEntities(stripTags(listing.description || ''));
      const rawDescription = `${priceText} — ${plainDescription}`.slice(0, 200);
      // "Primeira imagem" — coverImage é sempre a primeira foto da galeria.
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

      const dynamicHead = `<title data-ssr="1">${escapeXml(rawTitle)}</title>
<meta data-ssr="1" name="description" content="${escapeXml(rawDescription)}"/>
<meta data-ssr="1" property="og:type" content="product"/>
<meta data-ssr="1" property="og:locale" content="pt_BR"/>
<meta data-ssr="1" property="og:site_name" content="Boa Tarde MT"/>
<meta data-ssr="1" property="og:title" content="${escapeXml(rawTitle)}"/>
<meta data-ssr="1" property="og:description" content="${escapeXml(rawDescription)}"/>
<meta data-ssr="1" property="og:url" content="${escapeXml(rawUrl)}"/>
<meta data-ssr="1" property="og:image" content="${escapeXml(rawImage)}"/>
${imgDims ? `<meta data-ssr="1" property="og:image:width" content="${imgDims.width}"/>\n<meta data-ssr="1" property="og:image:height" content="${imgDims.height}"/>\n` : ''}<meta data-ssr="1" property="og:image:alt" content="${escapeXml(listing.title)}"/>
<meta data-ssr="1" name="twitter:card" content="summary_large_image"/>
<meta data-ssr="1" name="twitter:title" content="${escapeXml(rawTitle)}"/>
<meta data-ssr="1" name="twitter:description" content="${escapeXml(rawDescription)}"/>
<meta data-ssr="1" name="twitter:image" content="${escapeXml(rawImage)}"/>
${listing.price !== null && listing.price !== undefined ? `<meta data-ssr="1" property="product:price:amount" content="${escapeXml(String(listing.price))}"/>\n<meta data-ssr="1" property="product:price:currency" content="BRL"/>\n` : ''}<meta data-ssr="1" property="product:availability" content="${listing.status === 'sold' ? 'out of stock' : 'in stock'}"/>
<link data-ssr="1" rel="canonical" href="${escapeXml(rawUrl)}"/>
<script data-ssr="1" type="application/ld+json">${jsonLdScript(jsonLd)}</script>`;

      const ssrFigure = listing.coverImage
        ? `<figure><img src="${escapeXml(rawImage)}" alt="${escapeXml(listing.title)}"${imgDims ? ` width="${imgDims.width}" height="${imgDims.height}"` : ''} fetchpriority="high"/></figure>\n`
        : '';
      const ssrBody = `<article data-ssr="listing">
<h1>${escapeXml(listing.title)}</h1>
<p>${escapeXml(priceText)}</p>
${ssrFigure}<p>${escapeXml(plainDescription)}</p>
</article>`;

      let shell = await getShell(req.originalUrl);
      shell = shell
        .replace(/<title>[^<]*<\/title>/i, '')
        .replace(/<!--[\s\S]*?-->/g, m => (m.includes('Primary meta') ? '' : m))
        .replace(/<\/head>/i, `${dynamicHead}\n</head>`)
        .replace(/<div id="root"><\/div>/i, `<div id="root">${ssrBody}</div>`);

      res.setHeader('Content-Type', 'text/html; charset=utf-8');
      res.setHeader('Cache-Control', 's-maxage=180, stale-while-revalidate=60');
      res.setHeader('Vary', 'User-Agent');
      res.send(shell);
    } catch (err) {
      console.error('[listing-ssr] error', err);
      next();
    }
  });

  // SSR da home — injeta preload da imagem hero (LCP) + bloco semântico com o hero
  // e links das manchetes. Resolve o "resource load delay" (a URL da hero deixa de
  // depender do ciclo JS→/api/feed) e dá texto/links crawláveis para os bots.
  app.get('/', async (req, res, next) => {
    try {
      let feed: any;
      try {
        feed = await fetchJSON(`${targetHost}/api/feed`);
      } catch {
        return next();
      }
      // Markdown for Agents: return a markdown rendering of the homepage feed.
      if (/\btext\/markdown\b/i.test(req.headers.accept || '')) {
        const seenMd = new Set<string>();
        const mdLines: string[] = [];
        const pushMd = (a: any) => {
          if (a && a.slug && a.title && !seenMd.has(a.slug)) {
            seenMd.add(a.slug);
            const ex = a.excerpt ? ` — ${stripInlineTags(a.excerpt)}` : '';
            mdLines.push(`- [${stripInlineTags(a.title)}](${SITE_URL}/article/${a.slug})${ex}`);
          }
        };
        pushMd(feed?.heroArticle);
        (feed?.breakingNews || []).forEach(pushMd);
        Object.values(feed?.carousels || {}).forEach((arr: any) => (arr || []).slice(0, 6).forEach(pushMd));
        const md = `# Boa Tarde MT — Portal de Notícias de Mato Grosso

> ${SITE_DESCRIPTION}

${ORG_DESCRIPTION}

## Últimas notícias

${mdLines.slice(0, 40).join('\n') || '_Feed indisponível no momento._'}

## Seções

- [Recentes](${SITE_URL}/latest)
- [Todas as notícias](${SITE_URL}/all)
- [Sobre](${SITE_URL}/about) · [Conselho Editorial](${SITE_URL}/conselho-editorial) · [Contato](${SITE_URL}/contato)

---
Fonte: ${SITE_URL}/ · RSS: ${SITE_URL}/feed.rss · API: ${SITE_URL}/.well-known/api-catalog
`;
        res.setHeader('Content-Type', 'text/markdown; charset=utf-8');
        res.setHeader('Cache-Control', 's-maxage=120, stale-while-revalidate=60');
        res.setHeader('Vary', 'User-Agent, Accept');
        res.setHeader('Link', DISCOVERY_LINK_HEADER);
        res.setHeader('x-markdown-tokens', markdownTokens(md));
        return res.send(md);
      }

      const hero =
        feed?.heroArticle ||
        feed?.breakingNews?.[0] ||
        Object.values(feed?.carousels || {}).flat()[0] ||
        null;
      if (!hero || !hero.title) return next();

      const heroImg = hero.coverImage || DEFAULT_IMAGE;
      const isStorage = heroImg.includes('images.boatardemt.com');
      const base = isStorage ? heroImg.split('?')[0] : heroImg;
      const heroHref = isStorage ? `${base}?w=800` : heroImg;
      const srcset = isStorage
        ? `${base}?w=400 400w,${base}?w=600 600w,${base}?w=800 800w,${base}?w=1200 1200w`
        : '';
      const sizes = '(max-width:640px) 100vw,(max-width:1024px) 100vw,800px';

      const preload = isStorage
        ? `<link rel="preload" as="image" fetchpriority="high" href="${escapeXml(heroHref)}" imagesrcset="${escapeXml(srcset)}" imagesizes="${escapeXml(sizes)}">`
        : `<link rel="preload" as="image" fetchpriority="high" href="${escapeXml(heroHref)}">`;

      // Lista deduplicada de manchetes (hero + breaking + topos dos carousels) para crawlers.
      const seen = new Set<string>();
      const links: any[] = [];
      const pushItem = (a: any) => {
        if (a && a.slug && a.title && !seen.has(a.slug)) {
          seen.add(a.slug);
          links.push(a);
        }
      };
      pushItem(hero);
      (feed.breakingNews || []).forEach(pushItem);
      Object.values(feed.carousels || {}).forEach((arr: any) =>
        (arr || []).slice(0, 4).forEach(pushItem),
      );
      // Same classes the hydrated HeroCarousel/NewsCard use (already compiled
      // into the shipped CSS, see NotFoundBlock for the same trick) — this
      // pre-JS placeholder looks like the real homepage instead of a raw
      // bullet list, and swaps to the live React version with no visible jump.
      const linkList = links
        .slice(1, 30)
        .map((a) => `<li><a href="/article/${escapeXml(a.slug)}" class="flex items-center gap-2.5 px-4 py-3 text-sm font-semibold text-foreground transition-colors hover:text-primary"><span class="h-1.5 w-1.5 shrink-0 rounded-full bg-primary"></span><span class="line-clamp-1">${escapeXml(a.title)}</span></a></li>`)
        .join('');

      const heroBadge = hero.category
        ? `<span class="absolute top-3 left-3 rounded bg-primary px-2 py-0.5 text-[10px] font-black uppercase tracking-wider text-white shadow">${escapeXml(hero.category)}</span>`
        : '';

      const ssrBody = `<div data-ssr="home" class="w-full max-w-[1600px] mx-auto px-4 py-8 md:px-6">
<h1 class="sr-only">Boa Tarde MT — Notícias de Mato Grosso</h1>
<div class="relative overflow-hidden rounded-xl border border-border shadow-sm">
<a href="/article/${escapeXml(hero.slug)}" class="block">
<div class="aspect-[16/9] lg:aspect-[16/10] w-full overflow-hidden bg-[#e8e8e8]">
<img src="${escapeXml(heroHref)}"${srcset ? ` srcset="${escapeXml(srcset)}" sizes="${escapeXml(sizes)}"` : ''} alt="${escapeXml(hero.title)}" width="1280" height="720" fetchpriority="high" class="h-full w-full object-cover"/>
</div>
<div class="absolute inset-0 bg-gradient-to-t from-black/70 via-black/10 to-transparent"></div>
${heroBadge}
<h2 class="absolute bottom-3 left-3 right-3 text-lg font-black leading-tight text-white sm:text-2xl md:text-3xl" style="text-shadow:0 1px 4px rgba(0,0,0,.8)">${escapeXml(hero.title)}</h2>
</a>
</div>
${hero.excerpt ? `<p class="mt-3 text-secondary">${escapeXml(hero.excerpt)}</p>` : ''}
<nav aria-label="Últimas notícias" class="mt-6">
<ul class="flex flex-col divide-y divide-border overflow-hidden rounded-xl border border-border bg-surface">${linkList}</ul>
</nav>
<p class="sr-only">${escapeXml(ORG_DESCRIPTION)}</p>
</div>`;

      let shell = await getShell(req.originalUrl);
      shell = shell
        .replace(/<\/head>/i, `<link data-ssr="1" rel="canonical" href="${SITE_URL}/"/>\n<meta data-ssr="1" name="description" content="${escapeXml(SITE_DESCRIPTION)}"/>\n<meta data-ssr="1" property="og:type" content="website"/>\n<meta data-ssr="1" property="og:locale" content="pt_BR"/>\n<meta data-ssr="1" property="og:site_name" content="Boa Tarde MT"/>\n<meta data-ssr="1" property="og:title" content="${escapeXml(SITE_TITLE)}"/>\n<meta data-ssr="1" property="og:description" content="${escapeXml(SITE_DESCRIPTION)}"/>\n<meta data-ssr="1" property="og:url" content="${SITE_URL}/"/>\n<meta data-ssr="1" property="og:image" content="${escapeXml(DEFAULT_IMAGE)}"/>\n<meta data-ssr="1" property="og:image:width" content="${DEFAULT_IMAGE_WIDTH}"/>\n<meta data-ssr="1" property="og:image:height" content="${DEFAULT_IMAGE_HEIGHT}"/>\n<meta data-ssr="1" name="twitter:card" content="summary_large_image"/>\n<meta data-ssr="1" name="twitter:title" content="${escapeXml(SITE_TITLE)}"/>\n<meta data-ssr="1" name="twitter:description" content="${escapeXml(SITE_DESCRIPTION)}"/>\n<meta data-ssr="1" name="twitter:image" content="${escapeXml(DEFAULT_IMAGE)}"/>\n${preload}\n</head>`)
        .replace(/<div id="root"><\/div>/i, `<div id="root">${ssrBody}</div>`);

      res.setHeader('Content-Type', 'text/html; charset=utf-8');
      res.setHeader('Cache-Control', 's-maxage=120, stale-while-revalidate=60');
      res.setHeader('Vary', 'User-Agent, Accept');
      res.setHeader('Link', DISCOVERY_LINK_HEADER);
      res.send(shell);
    } catch (err) {
      console.error('[home-ssr] error', err);
      next();
    }
  });

  if (isDev) {
    app.use(viteServer!.middlewares);
    app.get('*', async (req, res, next) => {
      if (req.path.startsWith('/api')) return next();
      try {
        const shell = await getShell(req.url);
        res.setHeader('Content-Type', 'text/html; charset=utf-8');
        res.send(shell);
      } catch (e) {
        next(e);
      }
    });
  } else {
    app.use(express.static(distPath));
    app.get('*', (req, res, next) => {
      if (req.path.startsWith('/api')) return next();
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Server running on http://localhost:${PORT}`);
  });
}

startServer();
