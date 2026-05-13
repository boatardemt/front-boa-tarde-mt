import express from "express";
import { createServer as createViteServer } from "vite";
import { createProxyMiddleware } from "http-proxy-middleware";
import path from "path";
import dotenv from "dotenv";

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
