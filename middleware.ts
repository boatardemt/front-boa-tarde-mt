import { next } from '@vercel/edge';

const BOT_UA =
  /facebookexternalhit|whatsapp|twitterbot|linkedinbot|slackbot|telegrambot|discordbot|pinterest|snapchat|line\/|vkshare|w3c_validator|baiduspider|googlebot-image|applebot/i;

const API_BASE = process.env.API_BASE_URL ?? 'https://api.boatardemt.com/api';
const SITE_URL = process.env.VITE_SITE_URL ?? 'https://www.boatardemt.com';
const DEFAULT_IMAGE = process.env.VITE_DEFAULT_IMAGE ?? 'https://images.boatardemt.com/3bb695ad-c6fb-4be3-9613-6604118a2da3.webp';

export const config = { matcher: ['/article/:path*'] };

export default async function middleware(request: Request) {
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

function esc(s: string): string {
  return s
    .replace(/&/g, '&amp;')
    .replace(/"/g, '&quot;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}
