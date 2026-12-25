import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import App from './App';
import { AccessGate } from './features/landing/AccessGate';
import { AppUpdateProvider } from './features/update/appUpdate';
import { ArtDefs } from './ui/Art';
import { ToastProvider } from './ui/Toast';
import { ErrorBoundary } from './ui/ErrorBoundary';
import { applyBackground, applyTheme, watchSystemTheme } from './ui/theme';
import './index.css';

applyTheme();
applyBackground();
watchSystemTheme();

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <ArtDefs />
    <ErrorBoundary>
      <ToastProvider>
        <AppUpdateProvider>
          <AccessGate>
            <App />
          </AccessGate>
        </AppUpdateProvider>
      </ToastProvider>
    </ErrorBoundary>
  </StrictMode>,
);
