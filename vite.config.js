// vite.config.js
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

const disableHmr =
  process.env.DISABLE_HMR === 'true' || Boolean(process.env.CONTROL_PLANE_PORT);

// https://vitejs.dev/config/
export default defineConfig({
  plugins: [
    react(),
    tailwindcss(),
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
});