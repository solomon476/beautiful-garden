import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.tsx'
import { forceAppSync } from './utils/appSync'

const APP_VERSION = '5.35.0';

if (typeof window !== 'undefined' && 'serviceWorker' in navigator && window.location.protocol.startsWith('http')) {
  // Automatically purge stale service worker caches when a newer version is live on the server
  fetch('/version.json?t=' + Date.now(), { cache: 'no-store' })
    .then((res) => (res.ok ? res.json() : null))
    .then((meta) => {
      const serverVersion = meta?.version;
      const syncGuardKey = `pt_auto_synced_${serverVersion}`;
      if (serverVersion && serverVersion !== APP_VERSION && !sessionStorage.getItem(syncGuardKey)) {
        sessionStorage.setItem(syncGuardKey, 'true');
        forceAppSync();
      }
    })
    .catch(() => {});

  // Only reload on controllerchange when upgrading an existing controller (never interrupt first install)
  const hadController = Boolean(navigator.serviceWorker.controller);
  let refreshing = false;
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (hadController && !refreshing) {
      refreshing = true;
      console.log('[SW] New controller active — reloading for fresh build...');
      window.location.reload();
    }
  });

  window.addEventListener('load', () => {
    navigator.serviceWorker
      .register('/sw.js', { updateViaCache: 'none' })
      .then((reg) => {
        // Proactively ask the browser to check the server for sw.js updates
        reg.update().catch(() => {});

        // If there's already a waiting worker, tell it to take over
        if (reg.waiting) {
          reg.waiting.postMessage({ type: 'SKIP_WAITING' });
        }

        reg.addEventListener('updatefound', () => {
          const newWorker = reg.installing;
          if (newWorker) {
            newWorker.addEventListener('statechange', () => {
              if (newWorker.state === 'installed' && navigator.serviceWorker.controller) {
                newWorker.postMessage({ type: 'SKIP_WAITING' });
              }
            });
          }
        });
      })
      .catch((err) => {
        console.warn('Service worker registration failed:', err);
      });
  });
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
