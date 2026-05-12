import express from "express";
import { createServer as createViteServer } from "vite";
import { createProxyMiddleware } from "http-proxy-middleware";
import path from "path";
import dotenv from "dotenv";

dotenv.config();

async function startServer() {
  const app = express();
  const PORT = 3000;
  
  // Forçando a URL informada pelo usuário pois a variável de ambiente está offline (c07c...)
  let targetHost = 'https://b3d5-2804-828-f232-613f-dc3e-ace0-4a80-9e11.ngrok-free.app';
  console.log('Using API target:', targetHost);
  
  if (targetHost.endsWith('/api')) {
    targetHost = targetHost.slice(0, -4);
  }

  // API proxy middleware
  // This forwards any requests starting with /api to the ngrok backend
  app.use('/api', createProxyMiddleware({
    target: targetHost,
    changeOrigin: true,
    pathRewrite: {
      '^/': '/api/'
    },
    on: {
      proxyReq: (proxyReq, req, res) => {
        proxyReq.setHeader('ngrok-skip-browser-warning', 'true');
      }
    },
    followRedirects: false
  }));

  // Vite middleware for development
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), 'dist');
    app.use(express.static(distPath));
    // For Express v4, it is *, but express 5 uses *all
    // Actually we will just use regex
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
