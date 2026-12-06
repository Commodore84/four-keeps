import {useEffect,useRef,useState} from 'react';
import {Eye,EyeOff,MapPin} from 'lucide-react';
import type {MouseEvent,PointerEvent,ReactNode,TouchEvent,WheelEvent} from 'react';
import type {Campaign} from '../game/campaign';
import {visibleAnchamidaLocations} from '../game/anchamida';
import {regionContains,selectableWorldRegions,worldRegionById,type WorldRegionId} from '../game/anchamidaWorldRegions';
import './dualMap.css';

type Point={x:number;y:number};
type Camera={zoom:number;x:number;y:number};
const clamp=(n:number,min:number,max:number)=>Math.min(max,Math.max(min,n));
export function boundedMapCamera(camera:Camera,width:number,height:number):Camera{
 const zoom=clamp(Number.isFinite(camera.zoom)?camera.zoom:1,1,2.5);
 const limitX=width*(zoom-1)/2,limitY=height*(zoom-1)/2;
 return {zoom,x:limitX===0?0:clamp(camera.x||0,-limitX,limitX),y:limitY===0?0:clamp(camera.y||0,-limitY,limitY)};
}
function MapPane({name,src,children,onZoomChange,onMapTap}:{name:string;src:string;children?:ReactNode;onZoomChange?:(zoom:number)=>void;onMapTap?:(point:Point)=>void}){
 const ref=useRef<HTMLDivElement>(null);
 const pointers=useRef(new Map<number,Point>());
 const start=useRef<{camera:Camera;distance:number;mid:Point}|null>(null);
 const drag=useRef<{origin:Point;camera:Camera}|null>(null);
 const dragged=useRef(false);
 const [camera,setCamera]=useState<Camera>({zoom:1,x:0,y:0});
 const current=useRef(camera);current.current=camera;
 useEffect(()=>{onZoomChange?.(camera.zoom)},[camera.zoom,onZoomChange]);
 const bound=(c:Camera)=>{const r=ref.current?.getBoundingClientRect();return boundedMapCamera(c,r?.width??0,r?.height??0)};
 useEffect(()=>{if(!ref.current)return;const observer=new ResizeObserver(()=>setCamera(c=>boundedMapCamera(c,ref.current?.clientWidth??0,ref.current?.clientHeight??0)));observer.observe(ref.current);return()=>observer.disconnect()},[]);
 const down=(e:PointerEvent<HTMLDivElement>)=>{
  if(e.pointerType!=='pen')return;
  if(pointers.current.size===0){dragged.current=false;drag.current={origin:{x:e.clientX,y:e.clientY},camera:current.current}}
  pointers.current.set(e.pointerId,{x:e.clientX,y:e.clientY});
  if(pointers.current.size===2){
   const [a,b]=[...pointers.current.values()];
   start.current={camera:current.current,distance:Math.max(1,Math.hypot(a.x-b.x,a.y-b.y)),mid:{x:(a.x+b.x)/2,y:(a.y+b.y)/2}};
   drag.current=null;
  }
 };
 const move=(e:PointerEvent<HTMLDivElement>)=>{
  if(!pointers.current.has(e.pointerId))return;
  pointers.current.set(e.pointerId,{x:e.clientX,y:e.clientY});
  if(pointers.current.size===1&&drag.current){
   const dx=e.clientX-drag.current.origin.x,dy=e.clientY-drag.current.origin.y;
   if(Math.hypot(dx,dy)>7)dragged.current=true;
   if(dragged.current)setCamera(bound({...drag.current.camera,x:drag.current.camera.x+dx,y:drag.current.camera.y+dy}));
   return;
  }
  if(pointers.current.size===2&&start.current){
   const [a,b]=[...pointers.current.values()],s=start.current;
   if(Math.abs(Math.hypot(a.x-b.x,a.y-b.y)-s.distance)>6)dragged.current=true;
   setCamera(bound({zoom:s.camera.zoom*Math.hypot(a.x-b.x,a.y-b.y)/s.distance,x:s.camera.x+(a.x+b.x)/2-s.mid.x,y:s.camera.y+(a.y+b.y)/2-s.mid.y}));
  }
 };
 const up=(e:PointerEvent<HTMLDivElement>)=>{
  if(!pointers.current.has(e.pointerId))return;
  pointers.current.delete(e.pointerId);
  start.current=null;
  if(pointers.current.size===1){
   const [point]=[...pointers.current.values()];
   drag.current={origin:point,camera:current.current};
  }else drag.current=null;
 };
 const touchStart=(e:TouchEvent<HTMLDivElement>)=>{
  const touches=Array.from(e.touches).map(t=>({x:t.clientX,y:t.clientY}));
  if(touches.length===1){
   dragged.current=false;
   drag.current={origin:touches[0],camera:current.current};
   start.current=null;
  }else if(touches.length===2){
   dragged.current=true;
   drag.current=null;
   const [a,b]=touches;
   start.current={camera:current.current,distance:Math.max(1,Math.hypot(a.x-b.x,a.y-b.y)),mid:{x:(a.x+b.x)/2,y:(a.y+b.y)/2}};
  }
 };
 const touchMove=(e:TouchEvent<HTMLDivElement>)=>{
  const touches=Array.from(e.touches).map(t=>({x:t.clientX,y:t.clientY}));
  if(touches.length===1&&drag.current){
   const dx=touches[0].x-drag.current.origin.x,dy=touches[0].y-drag.current.origin.y;
   if(Math.hypot(dx,dy)>7)dragged.current=true;
   if(dragged.current)setCamera(bound({...drag.current.camera,x:drag.current.camera.x+dx,y:drag.current.camera.y+dy}));
  }else if(touches.length===2&&start.current){
   const [a,b]=touches,s=start.current;
   dragged.current=true;
   setCamera(bound({zoom:s.camera.zoom*Math.hypot(a.x-b.x,a.y-b.y)/s.distance,x:s.camera.x+(a.x+b.x)/2-s.mid.x,y:s.camera.y+(a.y+b.y)/2-s.mid.y}));
  }
 };
 const touchEnd=(e:TouchEvent<HTMLDivElement>)=>{
  const touches=Array.from(e.touches).map(t=>({x:t.clientX,y:t.clientY}));
  start.current=null;
  drag.current=touches.length===1?{origin:touches[0],camera:current.current}:null;
 };
 const preventDragClick=(e:MouseEvent<HTMLDivElement>)=>{
  if(dragged.current){e.preventDefault();e.stopPropagation();dragged.current=false;return}
  // Resolve overlapping geographic footprints by nearest center, not DOM stacking.
  // Native keyboard activation (detail===0) still uses the individual button handler.
  if(!onMapTap||e.detail===0)return;
  const image=e.currentTarget.querySelector('img');
  const rect=image?.getBoundingClientRect();
  if(!rect||!rect.width||!rect.height)return;
  const point={x:(e.clientX-rect.left)/rect.width*100,y:(e.clientY-rect.top)/rect.height*100};
  e.stopPropagation();
  if(point.x>=0&&point.x<=100&&point.y>=0&&point.y<=100)onMapTap(point);
 };
 const wheel=(e:WheelEvent<HTMLDivElement>)=>{if(!e.ctrlKey)return;e.preventDefault();setCamera(c=>bound({...c,zoom:c.zoom+(e.deltaY<0?.15:-.15)}))};
 return <div ref={ref} role="group" aria-label={name} data-testid={name==='Anchamida world map'?'world-map-pane':'detail-map-pane'}
  className="relative aspect-[4/3] w-full overflow-hidden rounded-xl border border-gold/40 bg-[#244958]"
  style={{touchAction:'none'}} onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up} onTouchStart={touchStart} onTouchMove={touchMove} onTouchEnd={touchEnd} onTouchCancel={touchEnd} onClickCapture={preventDragClick} onWheel={wheel}>
  <div className="absolute inset-0" data-testid={name==='Anchamida world map'?'world-map-camera':'detail-map-camera'}
   style={{transform:`translate(${camera.x}px,${camera.y}px) scale(${camera.zoom})`,transformOrigin:'center'}}>
   <img src={src} alt={name} draggable={false} className="absolute inset-0 h-full w-full select-none object-cover"/>
   {children}
  </div>
 </div>;
}
/** World-map hit area around the northern alpine lake, independent of painted city markers. */
export const FROSTMERE_REGION=worldRegionById('frostmere-highlands').bounds;
export function AnchamidaRegionMap({campaign}:{campaign:Campaign|null}){
 const [selectedRegion,setSelectedRegion]=useState<WorldRegionId|null>(null);
 const [showRegions,setShowRegions]=useState(false);
 const [worldZoom,setWorldZoom]=useState(1);
 const handleWorldTap=(point:Point)=>{
  const nearest=selectableWorldRegions().filter(region=>regionContains(region,point.x,point.y)).sort((a,b)=>{
   const ax=a.bounds.left+a.bounds.width/2-point.x,ay=a.bounds.top+a.bounds.height/2-point.y;
   const bx=b.bounds.left+b.bounds.width/2-point.x,by=b.bounds.top+b.bounds.height/2-point.y;
   return ax*ax+ay*ay-bx*bx-by*by;
  })[0];
  if(nearest)setSelectedRegion(nearest.id);
 };
 const selected=selectedRegion?worldRegionById(selectedRegion):null;
 const open=Boolean(selected);
 const detailRef=useRef<HTMLDivElement>(null);
 useEffect(()=>{
  if(open)detailRef.current?.scrollIntoView({behavior:'smooth',block:'start'});
 },[open]);
 const known=visibleAnchamidaLocations(campaign?.mapDiscovered??[]);
 const assets={world:'/four-keeps-world.webp?v=1448-20261206'};
 return <section aria-label="Anchamida regional map" className="w-full space-y-2 pb-4">
  <div className="relative flex min-h-9 items-center justify-center">
   <h2 className="text-center font-serif text-[19px] font-semibold">Anchamida</h2>
   <button type="button" aria-label="Show Map Details" title="Show Map Details"
    aria-pressed={showRegions} onClick={()=>setShowRegions(value=>!value)}
    className={`absolute right-0 top-0 flex h-9 items-center gap-1 rounded-md border-2 px-2 text-xs font-semibold transition-colors ${showRegions?'border-gold/50 bg-gold/10 text-gold':'border-gold/20 text-muted-foreground'}`}>
    {showRegions?<Eye aria-hidden="true" size={15}/>:<EyeOff aria-hidden="true" size={15}/>}
    <span>Details</span>
   </button>
  </div>
  <MapPane name="Anchamida world map" src={assets.world} onZoomChange={setWorldZoom} onMapTap={handleWorldTap}>
   {selectableWorldRegions().map(region=><button key={region.id} type="button"
    aria-label={'Open '+region.name+' regional map'} aria-pressed={selectedRegion===region.id}
    style={{position:'absolute',left:(region.bounds.left+region.bounds.width/2-5)+'%',top:(region.bounds.top+region.bounds.height/2-6)+'%',width:'10%',height:'12%'}}
    className="absolute z-20 rounded-lg border-0 bg-transparent focus-visible:outline focus-visible:outline-2 focus-visible:outline-gold"
    onClick={()=>setSelectedRegion(region.id)}>
     <span className="sr-only">{region.name}</span>
     {showRegions&&<span aria-hidden="true" className="region-discovery-marker" style={{transform:`translate(-50%,-50%) scale(${1/worldZoom})`}}>
      <span className="region-discovery-icon"><MapPin size={12} strokeWidth={1.8}/></span>
      {worldZoom>=1.65&&<span className="region-discovery-name">{region.name}</span>}
     </span>}
    </button>)}
  </MapPane>
  {open&&<div ref={detailRef} data-testid="frostmere-region" className="space-y-2 scroll-mt-2">
   <div className="relative flex min-h-10 items-center justify-center px-12">
    <h3 className="text-center font-serif text-[18px] font-semibold">{selected?.name}</h3>
    <button type="button" aria-label="Close Region" title="Close Region" className="absolute right-1 top-1 flex h-8 w-8 items-center justify-center rounded-md border border-gold/30 text-gold" onClick={()=>setSelectedRegion(null)}>×</button>
   </div>
   {selected?.artwork&&<MapPane name={selected.name+' regional map'} src={selected.artwork}/>}
  </div>}
  <span className="sr-only">{known.length} discovered places available in world data.</span>
 </section>;
}
