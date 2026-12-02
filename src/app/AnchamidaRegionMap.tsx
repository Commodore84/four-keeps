import {visibleDynamicSites,clusterDynamicSites} from '../game/anchamidaDynamic';
import {useCallback,useEffect,useRef,useState} from 'react';
import type {PointerEvent,WheelEvent} from 'react';
import type {Campaign} from '../game/campaign';
import {anchamidaLocations,visibleAnchamidaLocations,anchamidaDMConstraints} from '../game/anchamida';

type Point={x:number;y:number};
type View={zoom:number;x:number;y:number};
type Gesture=Point&{distance?:number;count:number};
const clamp=(n:number,min:number,max:number)=>Math.min(max,Math.max(min,n));
const START:View={zoom:1,x:0,y:0};
const safeNumber=(n:unknown)=>typeof n==='number'&&Number.isFinite(n)?n:0;

/** Offsets are CSS pixels, measured from the center of the art-sized viewport. */
export function boundedMapView(view:View,width:number,height:number):View {
 const zoom=clamp(Number.isFinite(view.zoom)?view.zoom:1,1,6);
 if(zoom===1)return START;
 const limitX=Math.max(0,(zoom-1)*Math.max(0,width)/2);
 const limitY=Math.max(0,(zoom-1)*Math.max(0,height)/2);
 return {zoom,x:clamp(safeNumber(view.x),-limitX,limitX),y:clamp(safeNumber(view.y),-limitY,limitY)};
}

/** Preserve the map coordinate underneath the user's fingers while zooming. */
export function zoomMapAround(view:View,nextZoom:number,point:Point,dimensions:{width:number;height:number}):View {
 const zoom=clamp(nextZoom,1,6);
 const factor=zoom/view.zoom;
 const relativeX=point.x-dimensions.width/2;
 const relativeY=point.y-dimensions.height/2;
 return boundedMapView({
  zoom,
  x:relativeX-(relativeX-view.x)*factor,
  y:relativeY-(relativeY-view.y)*factor
 },dimensions.width,dimensions.height);
}

/** The artwork remains 2:3; the viewport is the same size, never a flex-height parchment slab. */
export function AnchamidaRegionMap({campaign}:{campaign:Campaign|null}) {
 const [view,setView]=useState<View>(START);
 const [selected,setSelected]=useState<string|null>(null);
 const [imageFailed,setImageFailed]=useState(false);
 const [showList,setShowList]=useState(false);
 const [filter,setFilter]=useState<'all'|'predefined'|'dynamic'>('all');
 const [search,setSearch]=useState('');
 const frame=useRef<HTMLDivElement|null>(null);
 const gesture=useRef<Gesture|null>(null);
 const pointers=useRef(new Map<number,Point>());
 const storageKey='four-keeps-anchamida-viewport-'+(campaign?.id??'preview');
 const dimensions=useCallback(()=>({width:frame.current?.clientWidth??0,height:frame.current?.clientHeight??0}),[]);
 const updateView=useCallback((update:(current:View)=>View)=>{
  setView(current=>{const {width,height}=dimensions();return boundedMapView(update(current),width,height);});
 },[dimensions]);

 useEffect(()=>{
  try{
   const old=JSON.parse(localStorage.getItem(storageKey)??'null');
   const restored:View={zoom:Number.isFinite(old?.zoom)?old.zoom:1,x:safeNumber(old?.x),y:safeNumber(old?.y)};
   const box=frame.current;
   setView(boundedMapView(restored,box?.clientWidth??0,box?.clientHeight??0));
  }catch{setView(START);}
  setSelected(null);
  pointers.current.clear();gesture.current=null;
 },[storageKey]);
 useEffect(()=>{
  const el=frame.current;
  if(!el)return;
  const observer=new ResizeObserver(()=>setView(v=>boundedMapView(v,el.clientWidth,el.clientHeight)));
  observer.observe(el);
  return ()=>observer.disconnect();
 },[]);
 useEffect(()=>{
  try{localStorage.setItem(storageKey,JSON.stringify(view));}catch{/* Private browsing */}
 },[storageKey,view]);

 const visible=visibleAnchamidaLocations(campaign?.mapDiscovered??[]);
 const dynamic=visibleDynamicSites(campaign,Date.now());
 const allDynamic=(campaign?.mapDynamicSites??[]).filter(s=>s.discovered&&!s.archived&&!s.hidden&&(s.kind!=='temporary'||s.expiresAt===undefined||s.expiresAt>Date.now()));
 const clusters=clusterDynamicSites(dynamic,view.zoom);
 const site=selected?visible.find(p=>p.id===selected):undefined;
 const dynamicSite=selected?allDynamic.find(p=>p.id===selected):undefined;
 const currentSite=[...visible,...allDynamic].find(p=>p.name.toLowerCase()===(campaign?.location??'').trim().toLowerCase());
 const identity=site?campaign?.mapPoiIdentities?.[site.id]:undefined;
 const reset=()=>setView(START);
 const zoomButton=(difference:number)=>{
  const {width,height}=dimensions();
  updateView(v=>zoomMapAround(v,v.zoom+difference,{x:width/2,y:height/2},{width,height}));
 };
 const focusSite=(id:string,x:number,y:number)=>{
  setSelected(id);setShowList(false);
  const {width,height}=dimensions();
  const zoom=3;
  setView(boundedMapView({zoom,x:-(x/100-.5)*width*zoom,y:-(y/100-.5)*height*zoom},width,height));
 };
 const move=(e:PointerEvent<HTMLDivElement>)=>{
  if(!pointers.current.has(e.pointerId))return;
  pointers.current.set(e.pointerId,{x:e.clientX,y:e.clientY});
  const pts=[...pointers.current.values()];
  const center={x:pts.reduce((s,p)=>s+p.x,0)/pts.length,y:pts.reduce((s,p)=>s+p.y,0)/pts.length};
  const distance=pts.length>1?Math.hypot(pts[0].x-pts[1].x,pts[0].y-pts[1].y):undefined;
  const previous=gesture.current;
  if(previous?.count===pts.length){
   const rect=frame.current?.getBoundingClientRect();
   const size=dimensions();
   const oldCenter={x:previous.x-(rect?.left??0),y:previous.y-(rect?.top??0)};
   const newCenter={x:center.x-(rect?.left??0),y:center.y-(rect?.top??0)};
   updateView(v=>{
    const nextZoom=distance&&previous.distance?clamp(v.zoom*distance/previous.distance,1,6):v.zoom;
    const factor=nextZoom/v.zoom;
    return boundedMapView({
     zoom:nextZoom,
     x:newCenter.x-size.width/2-(oldCenter.x-size.width/2-v.x)*factor,
     y:newCenter.y-size.height/2-(oldCenter.y-size.height/2-v.y)*factor
    },size.width,size.height);
   });
  }
  gesture.current={...center,distance,count:pts.length};
 };
 const onWheel=(e:WheelEvent<HTMLDivElement>)=>{
  if(!e.ctrlKey)return;
  e.preventDefault();
  const rect=frame.current?.getBoundingClientRect();
  const size=dimensions();
  updateView(v=>zoomMapAround(v,v.zoom+(e.deltaY<0?.2:-.2),
   {x:e.clientX-(rect?.left??0),y:e.clientY-(rect?.top??0)},size));
 };
 const allLocations=[
  ...(filter==='dynamic'?[]:visible.map(s=>({id:s.id,name:campaign?.mapPoiIdentities?.[s.id]?.name||s.name||'Unnamed Discovery',x:s.x,y:s.y}))),
  ...(filter==='predefined'?[]:allDynamic.map(s=>({id:s.id,name:s.name,x:s.x,y:s.y})))
 ].filter(s=>s.name.toLowerCase().includes(search.toLowerCase()));

 return <section aria-label="Anchamida regional map" className="w-full space-y-2">
  <div className="flex items-center justify-between gap-2">
   <h2 className="font-serif text-lg">Anchamida</h2>
   <button aria-label="Toggle location list" aria-expanded={showList} className="min-h-11 rounded-lg border border-gold/40 px-3 text-sm" onClick={()=>{setSelected(null);setShowList(v=>!v);}}>Locations</button>
  </div>
  <div ref={frame} data-testid="anchamida-map-viewport" className="relative mx-auto aspect-[2/3] w-full max-w-[min(100%,calc((100dvh-205px)*2/3))] overflow-hidden rounded-xl border border-gold/40 bg-[#d6c39a]" style={{touchAction:'none'}}
   onPointerDown={e=>{if((e.target as HTMLElement).closest('button,input,select'))return;e.currentTarget.setPointerCapture(e.pointerId);pointers.current.set(e.pointerId,{x:e.clientX,y:e.clientY});gesture.current=null;}}
   onPointerMove={move}
   onPointerUp={e=>{pointers.current.delete(e.pointerId);gesture.current=null;}}
   onPointerCancel={e=>{pointers.current.delete(e.pointerId);gesture.current=null;}}
   onLostPointerCapture={e=>{pointers.current.delete(e.pointerId);gesture.current=null;}}
   onWheel={onWheel}>
   <div data-testid="anchamida-art-layer" className="absolute inset-0" style={{transform:`translate(${view.x}px,${view.y}px) scale(${view.zoom})`,transformOrigin:'center'}}>
    {!imageFailed?<img src="/anchamida-region.webp" draggable={false} alt="Anchamida illustrated regional terrain" className="absolute inset-0 h-full w-full select-none" onError={()=>setImageFailed(true)}/>:<div role="img" aria-label="Regional artwork unavailable" className="absolute inset-0 flex items-center justify-center bg-[#b8b092] px-5 text-center text-sm text-[#40372a]">Regional artwork pending installation</div>}
    {clusters.map(cluster=><button key={cluster.sites.map(s=>s.id).join('-')} type="button" title={cluster.sites.map(s=>s.name).join(', ')} aria-label={cluster.sites.length>1?cluster.sites.length+' nearby locations':cluster.sites[0].name} style={{left:cluster.x+'%',top:cluster.y+'%',transform:`translate(-50%,-50%) scale(${1/view.zoom})`}} className="absolute z-20 flex h-6 min-w-6 items-center justify-center rounded-full border-2 border-white bg-emerald-800 px-1 text-xs text-white shadow-md" onClick={()=>{if(cluster.sites.length===1){setSelected(cluster.sites[0].id);setShowList(false);}else zoomButton(1);}}>{cluster.sites.length>1?cluster.sites.length:'•'}</button>)}
    {currentSite&&<span role="img" aria-label={'Current player location: '+currentSite.name} title={'You are here: '+currentSite.name} style={{left:currentSite.x+'%',top:currentSite.y+'%',transform:`translate(-50%,-50%) scale(${1/view.zoom})`}} className="pointer-events-none absolute z-30 flex h-7 w-7 items-center justify-center rounded-full border-[3px] border-white bg-sky-600 shadow-lg"><span className="h-2.5 w-2.5 rounded-full bg-white"/></span>}
    {visible.map(p=>{
     const poiIdentity=campaign?.mapPoiIdentities?.[p.id];
     return <button key={p.id} type="button" onClick={()=>{setSelected(p.id);setShowList(false);}} title={poiIdentity?.name||p.name||'Uncharted location'} aria-label={poiIdentity?.name||p.name||'Discovered location'} style={{left:p.x+'%',top:p.y+'%',transform:`translate(-50%,-50%) scale(${1/view.zoom})`}} className="absolute z-10 flex h-6 w-6 items-center justify-center rounded-full border-2 border-[#fff4d9] bg-[#8e342d] text-xs text-white shadow-md">{p.type==='city'?'⌂':'•'}</button>;
    })}
   </div>
   <div className="pointer-events-none absolute right-2 top-2 z-40 flex flex-col gap-1">
    <button type="button" aria-label="Zoom in" className="pointer-events-auto flex h-11 w-11 items-center justify-center rounded-lg border border-gold/50 bg-ink/90 text-lg text-parchment shadow" onClick={()=>zoomButton(.5)}>+</button>
    <button type="button" aria-label="Zoom out" className="pointer-events-auto flex h-11 w-11 items-center justify-center rounded-lg border border-gold/50 bg-ink/90 text-lg text-parchment shadow" onClick={()=>zoomButton(-.5)}>−</button>
    <button type="button" aria-label="Reset map view" className="pointer-events-auto flex min-h-11 items-center justify-center rounded-lg border border-gold/50 bg-ink/90 px-2 text-[11px] text-parchment shadow" onClick={reset}>Reset</button>
    {currentSite&&<button type="button" aria-label="Center on current location" className="pointer-events-auto flex min-h-11 items-center justify-center rounded-lg border border-gold/50 bg-ink/90 px-2 text-[11px] text-parchment shadow" onClick={()=>focusSite(currentSite.id,currentSite.x,currentSite.y)}>You</button>}
   </div>
   {showList&&<div aria-label="Discovered map locations" className="absolute inset-x-2 top-2 z-50 max-h-[55%] overflow-y-auto rounded-lg border border-gold/50 bg-ink/95 p-3 text-sm shadow-xl" style={{touchAction:'pan-y'}} onPointerDown={e=>e.stopPropagation()}>
    <div className="flex items-center justify-between gap-2"><strong>Locations</strong><button type="button" aria-label="Close location list" className="min-h-11 px-2" onClick={()=>setShowList(false)}>Close</button></div>
    <label className="block text-xs">Search Locations<input aria-label="Search map locations" value={search} onChange={e=>setSearch(e.target.value)} className="mt-1 w-full rounded border border-gold/30 bg-transparent p-2 text-base"/></label>
    <div className="flex gap-2 py-2">{(['all','predefined','dynamic'] as const).map(v=><button type="button" key={v} aria-pressed={filter===v} onClick={()=>setFilter(v)} className={`min-h-11 rounded border px-3 text-xs ${filter===v?'border-gold bg-gold/20':'border-gold/20'}`}>{v==='all'?'All':v==='predefined'?'Known':'Additional'}</button>)}</div>
    <p className="pb-1 text-xs text-parchment/70">{allDynamic.length} additional discovered · {dynamic.length} shown as markers</p>
    {allLocations.map(p=><button key={p.id} type="button" className="block min-h-11 w-full border-b border-gold/20 py-2 text-left" onClick={()=>focusSite(p.id,p.x,p.y)}>{p.name}</button>)}
    {!allLocations.length&&<p className="py-2 text-parchment/70">No matching discovered locations.</p>}
   </div>}
   {(site||dynamicSite)&&<div role="region" aria-label="Discovered location details" className="absolute inset-x-2 bottom-2 z-40 rounded-lg border border-gold/50 bg-ink/95 p-3 text-sm text-parchment shadow-xl" onPointerDown={e=>e.stopPropagation()}>
    <div className="flex items-center justify-between gap-2"><strong>{dynamicSite?.name||identity?.name||site?.name||'Uncharted Location'}</strong><button type="button" aria-label="Close location details" className="min-h-11 rounded border border-gold/30 px-3" onClick={()=>setSelected(null)}>Close</button></div>
    {(dynamicSite?.description||identity?.description||(site?anchamidaDMConstraints(site).terrain:null))&&<p className="mt-1 text-parchment/75">{dynamicSite?.description||identity?.description||(site?anchamidaDMConstraints(site).terrain:null)}</p>}
   </div>}
  </div>
  <p className="text-xs text-parchment/60">Drag to pan · Pinch to zoom · {visible.length} of {anchamidaLocations.length} locations discovered · {dynamic.length} additional mapped</p>
 </section>;
}
