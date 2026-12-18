import React from 'react';
import ReactDOM from 'react-dom/client';
import { App } from './app/App';
import './styles.css';
import { startReleaseWatch } from './app/update';
startReleaseWatch();

function syncAppHeight(){
  // Match the glass the user can actually see. screen.height is taller than
  // the installed webview and made the page run past the bottom.
  const vv=window.visualViewport;
  const visible=Math.round(vv?.height??window.innerHeight);
  document.documentElement.style.setProperty('--app-h',`${visible}px`);
}
syncAppHeight();
requestAnimationFrame(syncAppHeight);
window.addEventListener('resize',syncAppHeight);
window.addEventListener('orientationchange',syncAppHeight);
window.visualViewport?.addEventListener('resize',syncAppHeight);
window.setTimeout(syncAppHeight,300);

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode><App /></React.StrictMode>,
);
