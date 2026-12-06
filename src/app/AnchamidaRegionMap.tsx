import {useEffect,useRef,useState} from 'react';
import type {PointerEvent,ReactNode,WheelEvent} from 'react';
import type {Campaign} from '../game/campaign';
import {visibleAnchamidaLocations} from '../game/anchamida';
import './dualMap.css';

type Point={x:number;y:number};
type Camera={zoom:number;x:number;y:number};
const clamp=(n:number,min:number,max:number)=>Math.min(max,Math.max(min,n));
export function boundedMapCamera(camera:Camera,width:number,height:number):Camera{
 const zoom=clamp(Number.isFinite(camera.zoom)?camera.zoom:1,1,2.5);
 const limitX=width*(zoom-1)/2,limitY=height*(zoom-1)/2;
 return {zoom,x:limitX===0?0:clamp(camera.x||0,-limitX,limitX),y:limitY===0?0:clamp(camera.y||0,-limitY,limitY)};
}
function MapPane({name,src,children}:{name:string;src:string;children?:ReactNode}){
 const ref=useRef<HTMLDivElement>(null);
 const pointers=useRef(new Map<number,Point>());
 const start=useRef<{camera:Camera;distance:number;mid:Point}|null>(null);
 const [camera,setCamera]=useState<Camera>({zoom:1,x:0,y:0});
 const current=useRef(camera);current.current=camera;
 const bound=(c:Camera)=>{const r=ref.current?.getBoundingClientRect();return boundedMapCamera(c,r?.width??0,r?.height??0)};
 useEffect(()=>{if(!ref.current)return;const observer=new ResizeObserver(()=>setCamera(c=>boundedMapCamera(c,ref.current?.clientWidth??0,ref.current?.clientHeight??0)));observer.observe(ref.current);return()=>observer.disconnect()},[]);
 const down=(e:PointerEvent<HTMLDivElement>)=>{if(e.pointerType!=='touch')return;pointers.current.set(e.pointerId,{x:e.clientX,y:e.clientY});if(pointers.current.size===2){const [a,b]=[...pointers.current.values()];start.current={camera:current.current,distance:Math.max(1,Math.hypot(a.x-b.x,a.y-b.y)),mid:{x:(a.x+b.x)/2,y:(a.y+b.y)/2}}}};
 const move=(e:PointerEvent<HTMLDivElement>)=>{if(!pointers.current.has(e.pointerId))return;pointers.current.set(e.pointerId,{x:e.clientX,y:e.clientY});if(pointers.current.size!==2||!start.current)return;const [a,b]=[...pointers.current.values()];const s=start.current;setCamera(bound({zoom:s.camera.zoom*Math.hypot(a.x-b.x,a.y-b.y)/s.distance,x:s.camera.x+(a.x+b.x)/2-s.mid.x,y:s.camera.y+(a.y+b.y)/2-s.mid.y}))};
 const up=(e:PointerEvent<HTMLDivElement>)=>{pointers.current.delete(e.pointerId);start.current=null};
 const wheel=(e:WheelEvent<HTMLDivElement>)=>{if(!e.ctrlKey)return;e.preventDefault();setCamera(c=>bound({...c,zoom:c.zoom+(e.deltaY<0?.15:-.15)}))};
 return <div ref={ref} role="group" aria-label={name} data-testid={name==='Anchamida world map'?'world-map-pane':'detail-map-pane'}
  className="relative aspect-[4/3] w-full overflow-hidden rounded-xl border border-gold/40 bg-[#244958]"
  style={{touchAction:'pan-y'}} onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up} onWheel={wheel}>
  <div className="absolute inset-0" data-testid={name==='Anchamida world map'?'world-map-camera':'detail-map-camera'}
   style={{transform:`translate(${camera.x}px,${camera.y}px) scale(${camera.zoom})`,transformOrigin:'center'}}>
   <img src={src} alt={name} draggable={false} className="absolute inset-0 h-full w-full select-none object-cover"/>
   {children}
  </div>
 </div>;
}
/** World-map hit area around alpine lake; independent of painted city markers. */
export const FROSTMERE_REGION={left:30,top:11,width:22,height:20} as const;
export function AnchamidaRegionMap({campaign}:{campaign:Campaign|null}){
 const [open,setOpen]=useState(false);
 const [selected,setSelected]=useState<string|null>(null);
 const known=visibleAnchamidaLocations(campaign?.mapDiscovered??[]);
 const [assets,setAssets]=useState<{world:string;region:string}>({world:'/anchamida-region.webp',region:'/anchamida-region.webp'});
 const temporary=useRef<string[]>([]);
 useEffect(()=>{
  const dbRequest=indexedDB.open('four-keeps-regional-preview-art-v1',1);
  dbRequest.onupgradeneeded=()=>dbRequest.result.createObjectStore('art');
  dbRequest.onsuccess=()=>{
   const db=dbRequest.result;
   for(const which of ['world','region'] as const){
    const get=db.transaction('art','readonly').objectStore('art').get(which);
    get.onsuccess=()=>{if(get.result instanceof Blob){const url=URL.createObjectURL(get.result);temporary.current.push(url);setAssets(a=>({...a,[which]:url}))}};
   }
  };
  return ()=>{for(const url of temporary.current)URL.revokeObjectURL(url)};
 },[]);
 const upload=(which:'world'|'region',file?:File)=>{
  if(!file)return;
  const url=URL.createObjectURL(file);temporary.current.push(url);setAssets(a=>({...a,[which]:url}));
  const request=indexedDB.open('four-keeps-regional-preview-art-v1',1);
  request.onupgradeneeded=()=>request.result.createObjectStore('art');
  request.onsuccess=()=>{const db=request.result;const transaction=db.transaction('art','readwrite');transaction.objectStore('art').put(file,which)};
 };
 return <section aria-label="Anchamida regional map" className="w-full space-y-2 pb-4">
  <h2 className="text-center font-serif text-[22px] font-semibold">Anchamida</h2>
  <MapPane name="Anchamida world map" src={assets.world}>
   <button type="button" aria-label="Open Frostmere Highlands regional map" aria-pressed={open}
    style={{position:'absolute',left:FROSTMERE_REGION.left+'%',top:FROSTMERE_REGION.top+'%',width:FROSTMERE_REGION.width+'%',height:FROSTMERE_REGION.height+'%'}}
    className="absolute z-20 rounded-lg border-0 bg-transparent focus-visible:outline focus-visible:outline-2 focus-visible:outline-gold"
    onClick={()=>{setOpen(true);setSelected('Ancolo')}}><span className="sr-only">Frostmere Highlands</span></button>
  </MapPane>
  <div className="flex flex-wrap items-center justify-between gap-2 px-1">
   <span className="text-sm text-parchment/80">Tap the northern alpine lake area to open Frostmere Highlands.</span>
   {open&&<button type="button" className="text-sm text-gold underline" onClick={()=>setOpen(false)}>Close Region</button>}
  </div>
  {open&&<div data-testid="frostmere-region" className="space-y-2">
   <h3 className="text-center text-[18px] font-semibold">Frostmere Highlands</h3>
   <MapPane name="Frostmere regional map" src={assets.region}>
    <button type="button" aria-label="Select Ancolo" style={{left:'40%',top:'42%',transform:'translate(-50%,-50%)'}} className="absolute z-10 h-7 w-7 rounded-full border border-white/70 bg-ink/70 text-gold" onClick={()=>setSelected('Ancolo')}>⌂</button>
   </MapPane>
   <p className="text-xs text-parchment/70">{selected==='Ancolo'?'Ancolo — alpine city overlooking Frostmere Lake.':'Frostmere Lake, mountain passes, and alpine foothills.'}</p>
  </div>}
  <details className="px-1 text-xs text-parchment/60">
   <summary>Prototype Artwork</summary>
   <p className="my-2">Load the approved world art and the new Frostmere regional art to test the exact visual pairing. Images are remembered by this browser; gameplay and campaign saves are unchanged.</p>
   <label className="mb-2 block">World Image <input aria-label="Load World Map Artwork" type="file" accept="image/*" onChange={e=>upload('world',e.target.files?.[0])}/></label>
   <label className="block">Frostmere Image <input aria-label="Load Frostmere Artwork" type="file" accept="image/*" onChange={e=>upload('region',e.target.files?.[0])}/></label>
  </details>
  <span className="sr-only">{known.length} discovered places available in world data.</span>
 </section>;
}
