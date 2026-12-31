// Service Worker Registration powered by vite-plugin-pwa (Workbox)
import { registerSW } from 'virtual:pwa-register';

let updateSW: ((reloadPage?: boolean) => Promise<void>) | undefined;

export function registerServiceWorker() {
  if (typeof window === 'undefined' || !('serviceWorker' in navigator)) return;

  // In dev preview, clean up any previously registered dev-sw.js to avoid stale module/HMR caches
  if (import.meta.env.DEV) {
    navigator.serviceWorker
      .getRegistrations()
      .then((registrations) => {
        for (const registration of registrations) {
          registration.unregister().catch(() => {});
        }
      })
      .catch(() => {});
    return;
  }

  try {
    updateSW = registerSW({
      immediate: true,
      onNeedRefresh() {
        console.log('[PWA] New version ready; auto-updating on next navigation.');
        updateSW?.(false).catch(() => {});
      },
      onOfflineReady() {
        console.log('[PWA] BYD is cached and ready for offline use.');
      },
      onRegisterError(error) {
        console.warn('[PWA] Service Worker registration error:', error);
      },
    });
  } catch (err) {
    console.warn('[PWA] Failed to initialize service worker:', err);
  }
}

export function unregisterServiceWorker() {
  if (typeof window !== 'undefined' && 'serviceWorker' in navigator) {
    navigator.serviceWorker.ready
      .then((registration) => {
        registration.unregister();
      })
      .catch((error) => {
        console.error(error.message);
      });
  }
}
