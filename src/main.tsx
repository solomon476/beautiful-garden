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
import { APP_VERSION } from './version'

if (typeof window !== 'undefined') {
  stripSyncQueryParam();

  // Recover seamlessly if Vite fails to preload an outdated hashed asset chunk after a fresh deploy
  window.addEventListener('vite:preloadError', (event) => {
    event.preventDefault();
    triggerSafeChunkRecovery();
  });
}

if (typeof window !== 'undefined' && import.meta.env.DEV) {
  void (async () => {
    let hadSwOrCache = Boolean(
      'serviceWorker' in navigator && navigator.serviceWorker.controller
    );
    if ('serviceWorker' in navigator) {
      try {
        const regs = await navigator.serviceWorker.getRegistrations();
        if (regs.length > 0) {
          hadSwOrCache = true;
          await Promise.all(regs.map((r) => r.unregister()));
        }
      } catch {
        // ignore
      }
    }
    if ('caches' in window) {
      try {
        const keys = await caches.keys();
        if (keys.length > 0) {
          hadSwOrCache = true;
          await Promise.all(keys.map((k) => caches.delete(k)));
        }
      } catch {
        // ignore
      }
    }
    if (hadSwOrCache) {
      try {
        const flagKey = 'garden_dev_sw_escaped_v77';
        if (!sessionStorage.getItem(flagKey)) {
          sessionStorage.setItem(flagKey, '1');
          window.location.reload();
        }
      } catch {
        // ignore
      }
    }
  })();
}

if (
  typeof window !== 'undefined' &&
  'serviceWorker' in navigator &&
  window.location.protocol.startsWith('http') &&
  import.meta.env.PROD
) {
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
