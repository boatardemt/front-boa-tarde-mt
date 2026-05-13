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

  const SITE_URL = 'https://portal.boatardemt.com.br';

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

  // Dynamic sitemap.xml
  app.get('/sitemap.xml', async (_req, res) => {
    try {
      const data = await fetchJSON(`${targetHost}/api/articles?limit=1000`);
      const articles: any[] = Array.isArray(data) ? data : (data?.data || []);

      const staticUrls = [
        { loc: `${SITE_URL}/`, priority: '1.0', changefreq: 'hourly' },
        { loc: `${SITE_URL}/all`, priority: '0.8', changefreq: 'daily' },
        { loc: `${SITE_URL}/latest`, priority: '0.8', changefreq: 'daily' },
        { loc: `${SITE_URL}/about`, priority: '0.5', changefreq: 'monthly' },
      ];

      const articleUrls = articles.map((a: any) => ({
        loc: `${SITE_URL}/article/${a.slug || a.id}`,
        lastmod: (a.updatedAt || a.createdAt || '').split('T')[0] || new Date().toISOString().split('T')[0],
        priority: '0.9',
        changefreq: 'weekly',
      }));

      const allUrls = [...staticUrls, ...articleUrls];

      const xml = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${allUrls.map(u => `  <url>
    <loc>${u.loc}</loc>
    ${u.lastmod ? `<lastmod>${u.lastmod}</lastmod>` : ''}
    <changefreq>${u.changefreq}</changefreq>
    <priority>${u.priority}</priority>
  </url>`).join('\n')}
</urlset>`;

      res.setHeader('Content-Type', 'application/xml; charset=utf-8');
      res.setHeader('Cache-Control', 'public, max-age=3600');
      res.send(xml);
    } catch (err) {
      res.status(500).send('Sitemap generation failed');
    }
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
