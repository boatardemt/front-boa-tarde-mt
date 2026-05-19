import express from "express";
import { createServer as createViteServer } from "vite";
import { createProxyMiddleware } from "http-proxy-middleware";
import path from "path";
import dotenv from "dotenv";
import https from "https";
import http from "http";

dotenv.config({ path: '.env' });
dotenv.config({ path: '.env.local', override: true });

async function startServer() {
  const app = express();
  const PORT = 3000;

  let targetHost = process.env.API_TARGET || process.env.VITE_API_URL || '';
  if (!targetHost) {
    console.error('ERROR: API_TARGET not set in .env.local');
    process.exit(1);
  }
  if (targetHost.endsWith('/api')) {
    targetHost = targetHost.slice(0, -4);
  }
  console.log('Using API target:', targetHost);

  const SITE_URL = 'https://www.boatardemt.com';

  // Helper: fetch JSON from internal Go API
  function fetchJSON(url: string): Promise<any> {
    return new Promise((resolve, reject) => {
      const lib = url.startsWith('https') ? https : http;
      lib.get(url, { headers: { 'ngrok-skip-browser-warning': 'true' } }, (res) => {
        let body = '';
        res.setEncoding('utf8');
        res.on('data', chunk => { body += chunk; });
        res.on('end', () => {
          try { resolve(JSON.parse(body)); } catch { reject(new Error('JSON parse error')); }
        });
      }).on('error', reject);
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

  // Dynamic sitemap.xml
  app.get('/sitemap.xml', async (_req, res) => {
    const today = new Date().toISOString().split('T')[0];

    let articles: any[] = [];
    let categories: any[] = [];
    try {
      const aData = await fetchJSON(`${targetHost}/api/articles?limit=1000&status=published`);
      articles = Array.isArray(aData) ? aData : (aData?.data || []);
    } catch { /* fallback to static-only */ }
    try {
      const cData = await fetchJSON(`${targetHost}/api/categories`);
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

    res.setHeader('Content-Type', 'application/xml; charset=utf-8');
    res.setHeader('Cache-Control', 'public, max-age=3600');
    res.send(xml);
  });

  // Google News sitemap — articles from last 48h only
  app.get('/sitemap-news.xml', async (_req, res) => {
    let articles: any[] = [];
    try {
      const data = await fetchJSON(`${targetHost}/api/articles?limit=1000&status=published`);
      articles = Array.isArray(data) ? data : (data?.data || []);
    } catch { /* return empty news sitemap */ }

    const cutoff = Date.now() - 48 * 60 * 60 * 1000;
    const recent = articles.filter((a: any) => {
      const t = Date.parse(a.publishedAt || a.createdAt || '');
      return Number.isFinite(t) && t >= cutoff;
    });

    const items = recent.map((a: any) => {
      const pubDate = (a.publishedAt || a.createdAt || new Date().toISOString());
      const loc = `${SITE_URL}/article/${a.slug || a.id}`;
      return `  <url>
    <loc>${escapeXml(loc)}</loc>
    <news:news>
      <news:publication>
        <news:name>BoaTardeMT</news:name>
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
    res.setHeader('Cache-Control', 'public, max-age=600');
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

  app.use('/api', createProxyMiddleware({
    target: targetHost,
    changeOrigin: true,
    pathRewrite: { '^/': '/api/' },
    on: {
      proxyReq: (proxyReq, req) => {
        proxyReq.setHeader('ngrok-skip-browser-warning', 'true');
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

  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), 'dist');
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
