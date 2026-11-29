import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.tsx'
import { GardenErrorBoundary } from './components/GardenErrorBoundary'
import {
  forceAppSync,
  hasRecentAutoSync,
  markAutoSyncedVersion,
  stripSyncQueryParam,
} from './utils/appSync'
import { triggerSafeChunkRecovery } from './utils/lazyRecovery'

const APP_VERSION = '5.53.0';

if (typeof window !== 'undefined') {
  stripSyncQueryParam();

  // Recover seamlessly if Vite fails to preload an outdated hashed asset chunk after a fresh deploy
  window.addEventListener('vite:preloadError', (event) => {
    event.preventDefault();
    triggerSafeChunkRecovery();
  });
}

if (typeof window !== 'undefined' && 'serviceWorker' in navigator && window.location.protocol.startsWith('http')) {
  // Check server version quietly after initial paint so network/startup stays snappy
  window.setTimeout(() => {
    fetch('/version.json?t=' + Date.now(), { cache: 'no-store' })
      .then((res) => (res.ok ? res.json() : null))
      .then((meta) => {
        const serverVersion = meta?.version;
        if (serverVersion && serverVersion !== APP_VERSION && !hasRecentAutoSync(serverVersion)) {
          markAutoSyncedVersion(serverVersion);
          forceAppSync();
        }
      })
      .catch(() => {});
  }, 850);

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
    <GardenErrorBoundary level="app" sectionLabel="Perfect Time Sanctuary">
      <App />
    </GardenErrorBoundary>
  </StrictMode>,
)
