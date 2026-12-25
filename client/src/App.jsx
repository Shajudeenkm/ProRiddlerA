// App.jsx — Provider tree.
// Order: QueryClient → Theme → Router → Auth → AuthPrompt → Routes

import { BrowserRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { Toaster } from 'react-hot-toast';
import { ThemeProvider } from '@/store/ThemeContext';
import { AuthProvider }  from '@/store/AuthContext';
import { AuthPromptProvider } from '@/Components/AuthPromptModal/AuthPromptModal';
import AppRoutes from './routes';
import { STALE } from '@/utils/constants';

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime:            STALE.QUIZ_LIST,
      retry:                1,
      refetchOnWindowFocus: false,
    },
  },
});

export default function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <ThemeProvider>
        <BrowserRouter>
          <AuthProvider>
            <AuthPromptProvider>
              <Toaster
                position="top-right"
                toastOptions={{
                  duration: 4000,
                  style: {
                    fontFamily: 'Poppins, sans-serif',
                    fontSize: '14px',
                    background: 'var(--color-card)',
                    color: 'var(--color-text)',
                    border: '1px solid var(--color-border)',
                  },
                  success: { iconTheme: { primary: '#28a745', secondary: '#fff' } },
                  error:   { iconTheme: { primary: '#dc3545', secondary: '#fff' } },
                }}
              />
              <AppRoutes />
            </AuthPromptProvider>
          </AuthProvider>
        </BrowserRouter>
      </ThemeProvider>
    </QueryClientProvider>
  );
}