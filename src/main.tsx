import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import App from './App';
import ErrorBoundary from './components/ui/ErrorBoundary';
import { installVitePreloadRecovery } from './utils/lazyWithRetry';
import './index.css';

installVitePreloadRecovery();

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 30 * 1000,
      refetchOnWindowFocus: false,
      retry: 1,
    },
  },
});

const rootEl = document.getElementById('root');
if (!rootEl) {
  throw new Error('Root element #root not found');
}

createRoot(rootEl).render(
  <StrictMode>
    <ErrorBoundary boundaryName="GlobalApp" onReset={() => queryClient.clear()}>
      <QueryClientProvider client={queryClient}>
        <App />
      </QueryClientProvider>
    </ErrorBoundary>
  </StrictMode>,
);

(window as Window & { __FPDB_MOUNTED__?: boolean }).__FPDB_MOUNTED__ = true;
document.getElementById('boot-fallback')?.remove();
