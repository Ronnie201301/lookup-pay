// Guarded PWA service worker registration.
// Follows Lovable PWA skill: never register in dev/preview/iframe,
// support `?sw=off` kill switch, unregister stale SWs in refused contexts.

const APP_SW_URL = '/sw.js';

function isRefusedContext() {
  if (!import.meta.env.PROD) return true;
  if (typeof window === 'undefined') return true;
  try {
    if (window.top !== window.self) return true;
  } catch {
    return true;
  }
  const host = window.location.hostname;
  if (host.startsWith('id-preview--') || host.startsWith('preview--')) return true;
  if (host === 'lovableproject.com' || host.endsWith('.lovableproject.com')) return true;
  if (host === 'lovableproject-dev.com' || host.endsWith('.lovableproject-dev.com')) return true;
  if (host === 'beta.lovable.dev' || host.endsWith('.beta.lovable.dev')) return true;
  const url = new URL(window.location.href);
  if (url.searchParams.get('sw') === 'off') return true;
  return false;
}

async function unregisterAppSW() {
  if (!('serviceWorker' in navigator)) return;
  try {
    const regs = await navigator.serviceWorker.getRegistrations();
    await Promise.all(
      regs
        .filter((r) => {
          const url = r.active?.scriptURL || r.installing?.scriptURL || r.waiting?.scriptURL || '';
          return url.endsWith(APP_SW_URL);
        })
        .map((r) => r.unregister())
    );
  } catch (e) {
    console.warn('[pwa] unregister failed', e);
  }
}

export function registerPWA() {
  // ---- PWA diagnostics (safe to leave on; logs only) ----
  try {
    const host = typeof window !== 'undefined' ? window.location.hostname : '(no window)';
    const inIframe = (() => { try { return window.top !== window.self; } catch { return true; } })();
    const displayMode = typeof window !== 'undefined' && window.matchMedia
      ? (window.matchMedia('(display-mode: standalone)').matches ? 'standalone' : 'browser')
      : 'unknown';
    const iosStandalone = typeof window !== 'undefined' && window.navigator.standalone === true;
    console.log('[pwa/diag] context', {
      host,
      inIframe,
      isSecureContext: typeof window !== 'undefined' ? window.isSecureContext : null,
      protocol: typeof window !== 'undefined' ? window.location.protocol : null,
      displayMode,
      iosStandalone,
      userAgent: typeof navigator !== 'undefined' ? navigator.userAgent : null,
      hasServiceWorker: 'serviceWorker' in navigator,
      refusedContext: isRefusedContext(),
    });
    if ('getInstalledRelatedApps' in navigator) {
      // @ts-ignore
      navigator.getInstalledRelatedApps().then((apps) => {
        console.log('[pwa/diag] getInstalledRelatedApps ->', apps);
      }).catch((err) => console.log('[pwa/diag] getInstalledRelatedApps failed', err));
    } else {
      console.log('[pwa/diag] getInstalledRelatedApps not supported');
    }
    // Log manifest link + fetch it to confirm the browser can parse it.
    const manifestLink = document.querySelector('link[rel="manifest"]');
    console.log('[pwa/diag] <link rel="manifest">', manifestLink ? manifestLink.getAttribute('href') : 'MISSING');
    if (manifestLink) {
      fetch(manifestLink.href, { credentials: 'same-origin' })
        .then((r) => r.ok ? r.json().then((j) => console.log('[pwa/diag] manifest ok', {
          status: r.status,
          name: j.name, short_name: j.short_name, start_url: j.start_url,
          scope: j.scope, display: j.display, id: j.id,
          icons: (j.icons || []).map((i) => ({ sizes: i.sizes, purpose: i.purpose, type: i.type })),
        })) : console.warn('[pwa/diag] manifest HTTP', r.status))
        .catch((e) => console.warn('[pwa/diag] manifest fetch failed', e));
    }
  } catch (e) {
    console.warn('[pwa/diag] context probe failed', e);
  }

  if (!('serviceWorker' in navigator)) return;
  if (isRefusedContext()) {
    console.log('[pwa/diag] refused context — SW will not register, beforeinstallprompt will NOT fire here');
    void unregisterAppSW();
    return;
  }
  window.addEventListener('load', () => {
    navigator.serviceWorker
      .register(APP_SW_URL, { type: 'classic' })
      .then((registration) => {
        console.log('[pwa] service worker registered:', registration.scope);
        navigator.serviceWorker.ready.then((reg) => {
          console.log('[pwa/diag] SW ready. controller?', !!navigator.serviceWorker.controller,
            'active scriptURL:', reg.active?.scriptURL);
        });
        registration.addEventListener('updatefound', () => {
          const nw = registration.installing;
          if (!nw) return;
          nw.addEventListener('statechange', () => {
            console.log('[pwa/diag] SW statechange ->', nw.state);
            if (nw.state === 'installed' && navigator.serviceWorker.controller) {
              console.log('[pwa] new content available; will apply on next reload');
            }
          });
        });
      })
      .catch((error) => {
        console.error('[pwa] service worker registration failed:', error);
      });
  });

  // Capture install prompt so the in-app banner can trigger it later.
  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault();
    console.log('[pwa/diag] ✅ beforeinstallprompt FIRED', {
      platforms: e.platforms,
      timeFromLoad: Math.round(performance.now()) + 'ms',
    });
    window.__lookupInstallPrompt = e;
    window.dispatchEvent(new CustomEvent('lookup:installavailable'));
  });
  window.addEventListener('appinstalled', () => {
    console.log('[pwa/diag] ✅ appinstalled event fired');
    window.__lookupInstallPrompt = null;
    try { localStorage.setItem('lookup:pwa-installed', '1'); } catch {}
    window.dispatchEvent(new CustomEvent('lookup:installed'));
  });

  // If BIP never fires within 10s on a non-refused context, log likely reasons.
  setTimeout(() => {
    if (!window.__lookupInstallPrompt) {
      console.warn('[pwa/diag] ⚠️ beforeinstallprompt did NOT fire within 10s. Likely reasons:',
        '\n  • App is already installed (WebAPK present) — check chrome://apps or Android app drawer',
        '\n  • User previously dismissed the mini-infobar (Chrome suppresses BIP ~90 days)',
        '\n  • Service worker not yet controlling the page (first visit, hard reload may be needed)',
        '\n  • Running inside an in-app browser (Facebook/Instagram/Gmail) — BIP is Chrome-only',
        '\n  • Manifest missing a required field (name, start_url, display, 192+512 icons)',
        '\n  • Chrome engagement heuristics not yet met on some builds');
    }
  }, 10000);
}