import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { QueryClientProvider } from '@tanstack/react-query';
import { HelmetProvider } from 'react-helmet-async';
import App from './App.tsx';
import { queryClient } from './lib/queryClient';
import { registerWebMCP } from './lib/webmcp';
import './index.css';

const rootEl = document.getElementById('root')!;

// Middleware injects SSR markup (data-ssr="article") on /article/:slug for
// SEO. That content is a static fallback meant for crawlers and pre-paint —
// React's real client tree will not match it, so clear it before mounting to
// avoid hydration mismatch warnings and stale UI flashes. Same for head tags:
// react-helmet-async APPENDS rather than replaces, so duplicate <title>,
// canonical, and JSON-LD show up unless the SSR ones are removed first.
const hasSsrFallback = rootEl.querySelector('[data-ssr]') !== null;
if (hasSsrFallback) rootEl.innerHTML = '';
document.head.querySelectorAll('[data-ssr]').forEach(el => el.remove());

createRoot(rootEl).render(
  <StrictMode>
    <HelmetProvider>
      <QueryClientProvider client={queryClient}>
        <App />
      </QueryClientProvider>
    </HelmetProvider>
  </StrictMode>,
);

// Expose read-only site tools to in-browser AI agents (WebMCP). No-ops when
// the browser doesn't support navigator.modelContext.
registerWebMCP();
