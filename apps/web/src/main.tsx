import React from 'react';
import ReactDOM from 'react-dom/client';
import { RouterProvider } from 'react-router-dom';
import { appRouter } from './router';
import { QueryProvider } from '@/components/QueryProvider';
import '@fontsource-variable/geist';
import '@fontsource-variable/geist-mono';
import './app/globals.css';
import { installMockApi } from './mockup/mockApi';

installMockApi();

if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('/sw.js').catch(() => undefined);
  });
}

ReactDOM.createRoot(document.getElementById('root') as HTMLElement).render(
  <React.StrictMode>
    <QueryProvider>
      <RouterProvider router={appRouter} />
    </QueryProvider>
  </React.StrictMode>
);
