import { useEffect, useState } from 'react';
import { Download, X, Zap, Wifi, Gauge, Smartphone } from 'lucide-react';
import logo from '@/assets/logo.png';

const DISMISS_KEY = 'lookup:pwa-install-dismissed-at';
const INSTALLED_KEY = 'lookup:pwa-installed';
const DISMISS_COOLDOWN_MS = 7 * 24 * 60 * 60 * 1000; // 7 days

function detectPlatform() {
  if (typeof navigator === 'undefined') return 'unknown';
  const ua = navigator.userAgent || '';
  const isIOS = /iPad|iPhone|iPod/.test(ua) && !window.MSStream;
  const isAndroid = /Android/.test(ua);
  const isSafari = /^((?!chrome|android|crios|fxios).)*safari/i.test(ua);
  if (isIOS) return isSafari ? 'ios-safari' : 'ios-other';
  if (isAndroid) return 'android';
  return 'desktop';
}

function isStandalone() {
  if (typeof window === 'undefined') return false;
  return (
    window.matchMedia?.('(display-mode: standalone)').matches ||
    window.navigator.standalone === true
  );
}

function wasRecentlyDismissed() {
  try {
    const v = localStorage.getItem(DISMISS_KEY);
    if (!v) return false;
    return Date.now() - Number(v) < DISMISS_COOLDOWN_MS;
  } catch {
    return false;
  }
}

export default function InstallPrompt() {
  const [visible, setVisible] = useState(false);
  const [mode, setMode] = useState('native'); // 'native' | 'ios' | 'manual'
  const [platform, setPlatform] = useState('unknown');

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const plat = detectPlatform();
    setPlatform(plat);

    // Already installed / running standalone
    if (isStandalone()) return;
    try { if (localStorage.getItem(INSTALLED_KEY) === '1') return; } catch {}
    if (wasRecentlyDismissed()) return;

    const openNative = () => {
      setMode('native');
      setVisible(true);
    };
    const onInstalled = () => setVisible(false);

    // If prompt was captured before this component mounted
    if (window.__lookupInstallPrompt) {
      openNative();
    }

    window.addEventListener('lookup:installavailable', openNative);
    window.addEventListener('lookup:installed', onInstalled);

    // Fallback: no beforeinstallprompt support (iOS Safari, some browsers)
    const fallbackTimer = setTimeout(() => {
      if (visible || window.__lookupInstallPrompt || isStandalone()) return;
      if (plat === 'ios-safari' || plat === 'ios-other') {
        setMode('ios');
        setVisible(true);
      } else if (plat === 'desktop' || plat === 'android') {
        // Only show manual guidance if native prompt hasn't shown up
        setMode('manual');
        setVisible(true);
      }
    }, 4000);

    return () => {
      window.removeEventListener('lookup:installavailable', openNative);
      window.removeEventListener('lookup:installed', onInstalled);
      clearTimeout(fallbackTimer);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const dismiss = () => {
    try { localStorage.setItem(DISMISS_KEY, String(Date.now())); } catch {}
    setVisible(false);
  };

  const install = async () => {
    const evt = window.__lookupInstallPrompt;
    console.log('[pwa/diag] Install Now clicked', {
      hasEvent: !!evt,
      platform,
      displayMode: window.matchMedia?.('(display-mode: standalone)').matches ? 'standalone' : 'browser',
      standaloneIOS: window.navigator.standalone === true,
    });
    if (!evt) {
      console.warn('[pwa/diag] No captured beforeinstallprompt event — cannot call prompt()');
      // Fall back to guidance if for some reason event is missing
      setMode(platform.startsWith('ios') ? 'ios' : 'manual');
      return;
    }
    try {
      console.log('[pwa/diag] calling evt.prompt() …');
      const promptResult = evt.prompt();
      console.log('[pwa/diag] evt.prompt() returned (sync)', promptResult);
      await promptResult;
      const choice = await evt.userChoice;
      console.log('[pwa/diag] userChoice ->', choice);
      if (choice?.outcome === 'accepted') {
        try { localStorage.setItem(INSTALLED_KEY, '1'); } catch {}
        setVisible(false);
      } else {
        dismiss();
      }
    } catch (e) {
      console.error('[pwa/diag] ❌ evt.prompt() threw', e,
        '\n  On Android this usually means prompt() was not called from a user gesture,',
        '\n  or the event was already consumed.');
    } finally {
      window.__lookupInstallPrompt = null;
    }
  };

  if (!visible) return null;

  return (
    <div
      className="fixed inset-x-0 bottom-0 z-[100] p-3 sm:p-4 pointer-events-none"
      role="dialog"
      aria-labelledby="lookup-install-title"
    >
      <div className="pointer-events-auto mx-auto max-w-lg rounded-2xl border border-border bg-card text-card-foreground shadow-2xl overflow-hidden animate-in slide-in-from-bottom-4 fade-in duration-300">
        <div className="bg-primary text-primary-foreground px-4 py-3 flex items-center gap-3">
          <img src={logo} alt="" className="h-10 w-10 rounded-lg object-contain bg-primary-foreground/10 p-1" />
          <div className="flex-1 min-w-0">
            <h2 id="lookup-install-title" className="font-bold text-base leading-tight">
              Install LookUP Pay
            </h2>
            <p className="text-xs opacity-90">Get the full app experience</p>
          </div>
          <button
            onClick={dismiss}
            aria-label="Dismiss"
            className="p-1.5 rounded-lg hover:bg-primary-foreground/20 transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="px-4 py-4">
          <ul className="grid grid-cols-2 gap-3 mb-4">
            <li className="flex items-start gap-2 text-sm">
              <Zap className="w-4 h-4 text-primary mt-0.5 flex-shrink-0" />
              <span>Faster launch</span>
            </li>
            <li className="flex items-start gap-2 text-sm">
              <Wifi className="w-4 h-4 text-primary mt-0.5 flex-shrink-0" />
              <span>Offline access</span>
            </li>
            <li className="flex items-start gap-2 text-sm">
              <Gauge className="w-4 h-4 text-primary mt-0.5 flex-shrink-0" />
              <span>Better performance</span>
            </li>
            <li className="flex items-start gap-2 text-sm">
              <Smartphone className="w-4 h-4 text-primary mt-0.5 flex-shrink-0" />
              <span>Works like a native app</span>
            </li>
          </ul>

          {mode === 'ios' && (
            <div className="text-sm bg-muted/60 rounded-lg p-3 mb-4 space-y-1">
              <p className="font-medium">To install on iPhone / iPad:</p>
              <ol className="list-decimal ml-5 space-y-0.5 text-muted-foreground">
                <li>Tap the <span className="font-medium">Share</span> button in Safari.</li>
                <li>Choose <span className="font-medium">Add to Home Screen</span>.</li>
                <li>Tap <span className="font-medium">Add</span> to confirm.</li>
              </ol>
            </div>
          )}

          {mode === 'manual' && (
            <div className="text-sm bg-muted/60 rounded-lg p-3 mb-4 space-y-1">
              <p className="font-medium">To install this app:</p>
              <ol className="list-decimal ml-5 space-y-0.5 text-muted-foreground">
                {platform === 'android' ? (
                  <>
                    <li>Open the browser menu (⋮).</li>
                    <li>Tap <span className="font-medium">Install app</span> or <span className="font-medium">Add to Home screen</span>.</li>
                  </>
                ) : (
                  <>
                    <li>Click the install icon in the address bar.</li>
                    <li>Or open the browser menu and choose <span className="font-medium">Install LookUP Pay</span>.</li>
                  </>
                )}
              </ol>
            </div>
          )}

          <div className="flex gap-2">
            <button
              onClick={dismiss}
              className="flex-1 py-2.5 px-4 rounded-lg font-medium text-sm border border-border bg-background hover:bg-accent transition-colors"
            >
              Maybe Later
            </button>
            {mode === 'native' ? (
              <button
                onClick={install}
                className="flex-1 py-2.5 px-4 rounded-lg font-semibold text-sm bg-primary text-primary-foreground hover:bg-primary/90 transition-colors flex items-center justify-center gap-2"
              >
                <Download className="w-4 h-4" />
                Install Now
              </button>
            ) : (
              <button
                onClick={dismiss}
                className="flex-1 py-2.5 px-4 rounded-lg font-semibold text-sm bg-primary text-primary-foreground hover:bg-primary/90 transition-colors"
              >
                Got it
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}