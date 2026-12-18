// An installed iOS Home Screen app can remain suspended on an old document.
// Check for a newer Vercel release when the app resumes, without touching
// IndexedDB/localStorage or an active character/campaign save.
declare const __FOUR_KEEPS_RELEASE__: string;
export const currentRelease = __FOUR_KEEPS_RELEASE__;
const checkDelayMs = 1200;
let lastCheck = 0;
let versionNoticeShown = false;

export function refreshAppPreservingSaves(): void {
  // Force the installed iOS web clip to request a fresh document and assets
  // instead of redisplaying a suspended page. Preserve local saves: only the
  // document is replaced; IndexedDB and localStorage are not cleared.
  const url = new URL(window.location.href);
  url.searchParams.set('fk-refresh', String(Date.now()));
  // Drop any Cache Storage entries for this origin so a prior build cannot win.
  const navigate = () => { window.location.replace(url.toString()); };
  if (typeof caches !== 'undefined' && caches.keys) {
    caches.keys()
      .then((keys) => Promise.all(keys.map((key) => caches.delete(key))))
      .catch(() => undefined)
      .finally(navigate);
    return;
  }
  navigate();
}

export function startReleaseWatch(): () => void {
  const controller = new AbortController();
  async function check() {
    if (document.visibilityState === 'hidden' || controller.signal.aborted) return;
    if (Date.now() - lastCheck < 30_000) return;
    lastCheck = Date.now();
    try {
      const response = await fetch('/release.json?check=' + Date.now(), {
        cache:'no-store',signal:controller.signal,
      });
      if (!response.ok) return;
      const info: unknown = await response.json();
      const version = typeof info === 'object' && info !== null
        && 'version' in info ? (info as {version:unknown}).version : null;
      if (typeof version !== 'string' || version === currentRelease || versionNoticeShown) return;
      versionNoticeShown = true;
      // Never silently discard unsent DM text or in-progress character work.
      // User decides when to refresh; local saves remain untouched.
      const banner = document.createElement('div');
      banner.setAttribute('role','status');
      banner.setAttribute('aria-label','Four Keeps update available');
      banner.style.cssText = 'position:fixed;bottom:calc(env(safe-area-inset-bottom) + 16px);left:16px;right:16px;z-index:99999;display:flex;align-items:center;gap:12px;justify-content:space-between;background:#303034;color:#f6f0e5;border:1px solid #c4a66c;padding:12px 16px;border-radius:12px;font:500 15px system-ui;box-shadow:0 8px 25px #0008';
      const label = document.createElement('span');
      label.textContent = 'Four Keeps has an update ready.';
      const action = document.createElement('button');
      action.type='button';
      action.textContent='Update';
      action.style.cssText='min-height:44px;padding:8px 16px;border-radius:8px;border:0;background:#c9aa75;color:#191b20;font:700 15px system-ui';
      action.addEventListener('click', refreshAppPreservingSaves);
      banner.append(label,action);
      document.body.appendChild(banner);
    } catch { /* Offline is expected on boats, trains, and mobile networks. */ }
  }
  const onVisible = () => { if (document.visibilityState === 'visible') void check(); };
  document.addEventListener('visibilitychange',onVisible);
  window.addEventListener('pageshow',onVisible);
  const initial = window.setTimeout(()=>{void check()},checkDelayMs);
  return () => { controller.abort();window.clearTimeout(initial);document.removeEventListener('visibilitychange',onVisible);window.removeEventListener('pageshow',onVisible); };
}
