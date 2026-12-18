// vite.config.js
import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import { buildNetlifyHeadersContent } from './scripts/netlifyHeaders.mjs';

const disableHmr =
  process.env.DISABLE_HMR === 'true' || Boolean(process.env.CONTROL_PLANE_PORT);

function netlifyDynamicCspPlugin(supabaseUrl) {
  return {
    name: 'netlify-dynamic-csp-headers',
    apply: 'build',
    generateBundle() {
      this.emitFile({
        type: 'asset',
        fileName: '_headers',
        source: buildNetlifyHeadersContent(supabaseUrl),
      });
    },
  };
}

function htmlPerformanceHintsPlugin(supabaseUrl) {
  let supabaseOrigin = null;
  if (supabaseUrl) {
    try {
      const parsed = new URL(supabaseUrl);
      if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
        supabaseOrigin = parsed.origin;
      }
    } catch {
      supabaseOrigin = null;
    }
  }

  return {
    name: 'html-performance-hints',
    transformIndexHtml: {
      order: 'post',
      handler(_html, ctx) {
        const tags = [];
        if (supabaseOrigin) {
          tags.push(
            {
              tag: 'link',
              attrs: { rel: 'preconnect', href: supabaseOrigin, crossorigin: '' },
              injectTo: 'head',
            },
            {
              tag: 'link',
              attrs: { rel: 'dns-prefetch', href: supabaseOrigin },
              injectTo: 'head',
            }
          );
        }

        if (ctx.bundle) {
          const primaryFont = Object.keys(ctx.bundle).find((fileName) =>
            /vazirmatn-arabic-wght-normal.*\.woff2$/i.test(fileName)
          );
          if (primaryFont) {
            tags.push({
              tag: 'link',
              attrs: {
                rel: 'preload',
                as: 'font',
                type: 'font/woff2',
                href: `/${primaryFont.replace(/^\/+/, '')}`,
                crossorigin: '',
              },
              injectTo: 'head',
            });
          }
        }

        return tags;
      },
    },
  };
}

// https://vitejs.dev/config/
export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), 'VITE_');
  const supabaseUrl = env.VITE_SUPABASE_URL || process.env.VITE_SUPABASE_URL || '';

  return {
    plugins: [
      react(),
      tailwindcss(),
      netlifyDynamicCspPlugin(supabaseUrl),
      htmlPerformanceHintsPlugin(supabaseUrl),
    ],
    server: {
      port: Number(process.env.DEFAULT_APP_PORT || 3000),
      host: true,
      hmr: disableHmr ? false : undefined,
    },
  build: {
    rollupOptions: {
      output: {
        // 🚀 Rolldown requires manualChunks as a function, not an object
        manualChunks(id) {
          if (!id.includes('node_modules')) return;

          // React ecosystem
          if (
            id.includes('/react/') ||
            id.includes('/react-dom/') ||
            id.includes('/react-router') ||
            id.includes('/scheduler/')
          ) {
            return 'vendor-react';
          }

          // React Query
          if (id.includes('/@tanstack/')) {
            return 'vendor-query';
          }

          // UI utilities
          if (id.includes('/sonner/')) {
            return 'vendor-ui';
          }

          // Supabase
          if (id.includes('/@supabase/')) {
            return 'vendor-supabase';
          }
        },
      },
    },
  },
    test: {
      globals: true,
      environment: 'jsdom',
      setupFiles: './src/test/setup.ts',
    },
  };
});