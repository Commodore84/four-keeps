import React from 'react';
import ReactDOM from 'react-dom/client';
import { App } from './app/App';
import './styles.css';
import { startReleaseWatch } from './app/update';
startReleaseWatch();

function syncAppHeight(){
  const nav=navigator as Navigator&{standalone?:boolean};
  const standalone=window.matchMedia('(display-mode: standalone)').matches
    ||window.matchMedia('(display-mode: fullscreen)').matches
    ||nav.standalone===true;
  const visible=Math.round(window.visualViewport?.height??window.innerHeight);
  let height=visible;
  if(standalone){
    const screenH=Math.round(window.screen.height);
    const gap=screenH-visible;
    // The layout viewport stops short of the phone's curved bottom. Use that
    // sliver so the card reaches the glass, but not a keyboard-sized gap.
    if(gap>0&&gap<140)height=screenH;
  }
  document.documentElement.style.setProperty('--app-h',`${height}px`);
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
