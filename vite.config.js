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

// https://vitejs.dev/config/
export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), 'VITE_');
  const supabaseUrl = env.VITE_SUPABASE_URL || process.env.VITE_SUPABASE_URL || '';

  return {
    plugins: [
      react(),
      tailwindcss(),
      netlifyDynamicCspPlugin(supabaseUrl),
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