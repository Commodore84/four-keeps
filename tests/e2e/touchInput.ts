import type {Page,Locator} from '@playwright/test';
type Point={x:number;y:number;id?:number};
type Phase='touchStart'|'touchMove'|'touchEnd';
/** Chromium exercises native CDP touch. WebKit has no CDP; dispatch the same touch
 * coordinates through DOM handlers, without claiming native iOS gesture coverage. */
export async function touchInput(page:Page,target:Locator){
 if(page.context().browser()?.browserType().name()==='chromium') {
  const c=await page.context().newCDPSession(page);
  return {send:(_method:string,p:{type:Phase;touchPoints:Point[]})=>c.send('Input.dispatchTouchEvent',p)};
 }
 return {send:async(_method:string,p:{type:Phase;touchPoints:Point[]})=>{
  await target.evaluate((el,{type,touchPoints})=>{
   const touches=touchPoints.map(({x,y,id},i)=>({identifier:id??i,target:el,clientX:x,clientY:y,pageX:x+window.scrollX,pageY:y+window.scrollY,screenX:x,screenY:y}));
   const event=new Event(type.toLowerCase(),{bubbles:true,cancelable:true,composed:true});
   Object.defineProperties(event,{touches:{value:touches},targetTouches:{value:touches},changedTouches:{value:touches}});
   (touchPoints.length?document.elementFromPoint(touchPoints[0].x,touchPoints[0].y)??el:el).dispatchEvent(event);
  },p);
 }};
}
export async function mapWheel(page:Page,target:Locator,deltaY:number,ctrlKey=false){
 if(page.context().browser()?.browserType().name()==='chromium')await page.mouse.wheel(0,deltaY);
 else await target.dispatchEvent('wheel',{deltaY,ctrlKey,bubbles:true,cancelable:true});
}
