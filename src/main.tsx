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
  // Installed iPhone apps paint the full glass, but innerHeight/dvh still
  // stop where the Safari toolbar used to be (~96px short). screen.height is
  // the real display. A much smaller visual viewport is the keyboard.
  let full=visible;
  if(standalone){
    const screenH=Math.round(window.screen.height);
    const keyboardOpen=screenH-visible>180;
    full=keyboardOpen?visible:Math.max(visible,screenH);
  }
  const px=`${full}px`;
  const root=document.documentElement;
  root.style.setProperty('--app-h',px);
  root.style.height=px;
  root.style.minHeight=px;
  document.body.style.height=px;
  document.body.style.minHeight=px;
}
syncAppHeight();
requestAnimationFrame(syncAppHeight);
window.addEventListener('resize',syncAppHeight);
window.addEventListener('orientationchange',syncAppHeight);
window.visualViewport?.addEventListener('resize',syncAppHeight);
window.setTimeout(syncAppHeight,300);
window.setTimeout(syncAppHeight,900);

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode><App /></React.StrictMode>,
);
