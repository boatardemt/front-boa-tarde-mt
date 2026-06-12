import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import path from 'path';
import {defineConfig, loadEnv} from 'vite';

export default defineConfig(({mode}) => {
  const env = loadEnv(mode, '.', '');
  return {
    plugins: [react(), tailwindcss()],
    define: {
      'process.env.GEMINI_API_KEY': JSON.stringify(env.GEMINI_API_KEY),
    },
    resolve: {
      alias: {
        '@': path.resolve(__dirname, '.'),
      },
    },
    server: {
      hmr: process.env.DISABLE_HMR !== 'true'
    },
    build: {
      // 'hidden' emits .map files but does not append the sourceMappingURL
      // comment to the bundles. DevTools and Sentry/Lighthouse fetch maps by
      // predictable filename without exposing the comment to end users.
      sourcemap: 'hidden',
      cssCodeSplit: true,
      rollupOptions: {
        output: {
          manualChunks(id) {
            if (!id.includes('node_modules')) return undefined;
            if (/node_modules\/(react|react-dom|react-router|react-router-dom|scheduler)\//.test(id)) {
              return 'vendor-react';
            }
            if (id.includes('@tanstack')) return 'vendor-query';
            return undefined;
            // NOTE: lucide-react is intentionally NOT a manual chunk. Forcing the
            // whole package into one chunk previously bundled the entire icon set
            // (~852 kB) onto the critical path. Category icons now resolve through
            // a curated static map (src/lib/categoryIcons.ts) so only the handful
            // of icons actually used ship, tree-shaken into their consumers.
          },
        },
      },
    },
  };
});
