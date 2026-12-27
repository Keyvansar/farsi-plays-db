// vite.config.js
import fs from 'node:fs';
import path from 'node:path';
import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import { buildNetlifyHeadersContent } from './scripts/netlifyHeaders.mjs';

const disableHmr =
  process.env.DISABLE_HMR === 'true' || Boolean(process.env.CONTROL_PLANE_PORT);

function excludeTemporaryChatAssetsPlugin() {
  let outDir = 'dist';
  return {
    name: 'exclude-temporary-chat-assets',
    apply: 'build',
    configResolved(config) {
      outDir = config.build.outDir || 'dist';
    },
    closeBundle() {
      const aistudioOut = path.resolve(process.cwd(), outDir, 'assets', 'aistudio');
      if (fs.existsSync(aistudioOut)) {
        fs.rmSync(aistudioOut, { recursive: true, force: true });
      }
    },
  };
}

function netlifyDynamicCspPlugin(supabaseUrl, options = {}) {
  return {
    name: 'netlify-dynamic-csp-headers',
    apply: 'build',
    generateBundle() {
      this.emitFile({
        type: 'asset',
        fileName: '_headers',
        source: buildNetlifyHeadersContent(supabaseUrl, options),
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
  const guideAudioBaseUrl =
    env.VITE_GUIDE_AUDIO_BASE_URL || process.env.VITE_GUIDE_AUDIO_BASE_URL || '';

  return {
    plugins: [
      react(),
      tailwindcss(),
      netlifyDynamicCspPlugin(supabaseUrl, { guideAudioBaseUrl }),
      htmlPerformanceHintsPlugin(supabaseUrl),
      excludeTemporaryChatAssetsPlugin(),
    ],
    resolve: {
      dedupe: ['react', 'react-dom', 'react-router', 'react-router-dom'],
    },
    build: {
      rolldownOptions: {
        output: {
          codeSplitting: {
            groups: [
              {
                name: 'vendor-react',
                test: /node_modules\/(react|react-dom|react-router|react-router-dom|scheduler)\//,
                priority: 30,
              },
              {
                name: 'vendor-supabase',
                test: /node_modules\/@supabase\//,
                priority: 25,
              },
              {
                name: 'vendor-query',
                test: /node_modules\/@tanstack\//,
                priority: 20,
              },
              {
                name: 'vendor-icons',
                test: /node_modules\/lucide-react\//,
                priority: 15,
              },
              {
                name: 'vendor-toast',
                test: /node_modules\/sonner\//,
                priority: 15,
              },
            ],
          },
        },
      },
    },
    server: {
      port: Number(process.env.DEFAULT_APP_PORT || 3000),
      host: true,
      hmr: disableHmr ? false : undefined,
    },
    test: {
      globals: true,
      environment: 'jsdom',
      testTimeout: 15_000,
      setupFiles: './src/test/setup.ts',
      exclude: [
        '**/node_modules/**',
        '**/dist/**',
        '**/e2e/**',
        '**/tests/db/**',
        '**/supabase/functions/**',
      ],
    },
  };
});