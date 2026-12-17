// An installed iOS Home Screen app can remain suspended on an old document.
// Check for a newer Vercel release when the app resumes, without touching
// IndexedDB/localStorage or an active character/campaign save.
declare const __FOUR_KEEPS_RELEASE__: string;
export const currentRelease = __FOUR_KEEPS_RELEASE__;
const checkDelayMs = 1200;
let lastCheck = 0;
let versionNoticeShown = false;

export function refreshAppPreservingSaves(): void {
  // A new URL ensures iOS web clips request the current HTML rather than
  // simply redisplaying a suspended document or a stale navigation response.
  const url = new URL(window.location.href);
  url.searchParams.set('fk-refresh', String(Date.now()));
  window.location.replace(url.toString());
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
      banner.style.cssText = 'position:fixed;bottom:calc(env(safe-area-inset-bottom) + 16px);left:16px;right:16px;z-index:99999;display:flex;align-items:cent...[truncated]