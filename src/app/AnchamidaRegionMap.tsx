import {useEffect,useRef,useState} from 'react';
import './dualMap.css';
import {Map as MapIcon} from 'lucide-react';
import type {PointerEvent,ReactNode,WheelEvent} from 'react';
import type {Campaign} from '../game/campaign';
import {visibleAnchamidaLocations,anchamidaDMConstraints} from '../game/anchamida';
import {visibleDynamicSites} from '../game/anchamidaDynamic';

const MAX_ZOOM=2.5;
const clamp=(n:number,min:number,max:number)=>Math.min(max,Math.max(min,n));
type MapCamera={zoom:number;x:number;y:number};
type TouchPoint={x:number;y:number};
type Gesture={center:TouchPoint;distance:number;camera:MapCamera};

/** Keep each camera within its own 4:3 image and avoid exposed empty edges. */
export function boundedMapCamera(next:MapCamera,width:number,height:number):MapCamera {
 const zoom=clamp(Number.isFinite(next.zoom)?next.zoom:1,1,MAX_ZOOM);
 const boundX=Math.max(0,width)*(zoom-1)/2;
 const boundY=Math.max(0,height)*(zoom-1)/2;
 return {zoom,x:boundX===0?0:clamp(Number.isFinite(next.x)?next.x:0,-boundX,boundX),
  y:boundY===0?0:clamp(Number.isFinite(next.y)?next.y:0,-boundY,boundY)};
}

/** The two map panes are independent; neither reads or changes travel/game state. */
function MapPane({name,art,children}:{name:string;art:string;children?:ReactNode}){
 const [camera,setCamera]=useState<MapCamera>({zoom:1,x:0,y:0});
 const element=useRef<HTMLDivElement>(null);
 const touches=useRef(new Map<number,TouchPoint>());
 const start=useRef<Gesture|null>(null);
 const cameraRef=useRef(camera);
 cameraRef.current=camera;
 const bounded=(next:MapCamera):MapCamera=>{
  const frame=element.current?.getBoundingClientRect();
  return boundedMapCamera(next,frame?.width??0,frame?.height??0);
 };
 useEffect(()=>{
  const frame=element.current;
  if(!frame)return;
  const resize=new ResizeObserver(()=>setCamera(previous=>bounded(previous)));
  resize.observe(frame);
  return ()=>resize.disconnect();
 },[]);
 const update=(e:PointerEvent<HTMLDivElement>)=>{
  if(!touches.current.has(e.pointerId))return;
  touches.current.set(e.pointerId,{x:e.clientX,y:e.clientY});
  const values=[...touches.current.values()];
  if(values.length!==2||!start.current)return;
  const center={x:(values[0].x+values[1].x)/2,y:(values[0].y+values[1].y)/2};
  const distance=Math.hypot(values[0].x-values[1].x,values[0].y-values[1].y);
  const origin=start.current;
  const zoom=clamp(origin.camera.zoom*distance/origin.distance,1,MAX_ZOOM);
  setCamera(bounded({zoom,x:origin.camera.x+center.x-origin.center.x,y:origin.camera.y+center.y-origin.center.y}));
 };
 const wheel=(e:WheelEvent<HTMLDivElement>)=>{
  if(!e.ctrlKey)return;
  e.preventDefault();
  setCamera(old=>bounded({...old,zoom:old.zoom+(e.deltaY<0?.12:-.12)}));
 };
 const onDown=(e:PointerEvent<HTMLDivElement>)=>{
  if(e.pointerType!=='touch')return;
  touches.current.set(e.pointerId,{x:e.clientX,y:e.clientY});
  const values=[...touches.current.values()];
  if(values.length===2){
   const center={x:(values[0].x+values[1].x)/2,y:(values[0].y+values[1].y)/2};
   start.current={center,distance:Math.max(1,Math.hypot(values[0].x-values[1].x,values[0].y-values[1].y)),camera:cameraRef.current};
  }
 };
 const onEnd=(e:PointerEvent<HTMLDivElement>)=>{
  touches.current.delete(e.pointerId);
  start.current=null;
 };
 return <div ref={element} role="group" aria-label={name} data-testid={name==='Anchamida world map'?'world-map-pane':'detail-map-pane'}
  className="relative aspect-[4/3] w-full shrink-0 overflow-hidden rounded-xl border border-gold/40 bg-[#244958]"
  style={{touchAction:'pan-y'}} onPointerDown={onDown} onPointerMove={update}
  onPointerUp={onEnd} onPointerCancel={onEnd} onWheel={wheel}>
  <div className="absolute inset-0" data-testid={name==='Anchamida world map'?'world-map-camera':'detail-map-camera'}
   style={{transform:'translate('+camera.x+'px,'+camera.y+'px) scale('+camera.zoom+')',transformOrigin:'center'}}>
   <img draggable={false} src={art} alt={name+' placeholder artwork'} className="absolute inset-0 h-full w-full select-none"/>
   {children}
  </div>
 </div>;
}

const supportedDetail='city-dasahi';
const districts=[
 {id:'harbor',name:'Harbor',x:48,y:73,detail:'Dasahi’s bustling waterfront and trading docks.'},
 {id:'market',name:'Market',x:46,y:49,detail:'The city’s busy merchant quarter.'},
 {id:'citadel',name:'Citadel',x:58,y:29,detail:'The fortified center overlooking Dasahi.'}
] as const;
const dotStyle=(x:number,y:number)=>({left:x+'%',top:y+'%',transform:'translate(-50%,-50%)'});
export function AnchamidaRegionMap({campaign}:{campaign:Campaign|null}){
 const known=visibleAnchamidaLocations(campaign?.mapDiscovered??[]);
 const dynamic=visibleDynamicSites(campaign,Date.now());
 const [selected,setSelected]=useState<string|null>(null);
 const [detailOpen,setDetailOpen]=useState(false);
 const [selectedDistrict,setSelectedDistrict]=useState<string|null>(null);
 const staticSite=known.find(p=>p.id===selected);
 const dynamicSite=dynamic.find(p=>p.id===selected);
 const identity=staticSite?campaign?.mapPoiIdentities?.[staticSite.id]:undefined;
 const current=[...known,...dynamic].find(p=>p.name.toLowerCase()===(campaign?.location??'').trim().toLowerCase());
 const displayName=dynamicSite?.name||identity?.name||staticSite?.name||'Anchamida';
 const description=dynamicSite?.description||identity?.description||(staticSite?anchamidaDMConstraints(staticSite).terrain:null);
 const choose=(id:string)=>{
  if(selected===id){if(id===supportedDetail)setDetailOpen(true);return;}
  setSelected(id);setSelectedDistrict(null);setDetailOpen(false);
 };
 const detail=detailOpen&&selected===supportedDetail;
 return <section aria-label="Anchamida regional map" className="w-full space-y-2">
  <h2 className="font-serif text-[22px] font-semibold text-center">Anchamida</h2>
  <MapPane name="Anchamida world map" art="/anchamida-world-layout-placeholder.svg">
   {known.map(p=><button key={p.id} type="button" title={p.name||'Discovered location'} aria-label={p.name||'Discovered location'}
    aria-pressed={selected===p.id} style={dotStyle(p.x,p.y)}
    className={'absolute z-10 flex h-7 w-7 items-center justify-center rounded-full border-2 text-xs shadow '+(selected===p.id?'border-gold bg-ink text-gold':'border-white/80 bg-ink/75 text-parchment')}
    onClick={()=>choose(p.id)}><span aria-hidden="true">{p.type==='city'?'⌂':'•'}</span></button>)}
   {dynamic.map(p=><button key={p.id} type="button" aria-label={p.name} title={p.name} style={dotStyle(p.x,p.y)}
    className="absolute z-10 h-6 w-6 rounded-full border-2 border-white bg-emerald-800 text-white" onClick={()=>choose(p.id)}>•</button>)}
   {current&&<span aria-label={'Current player location: '+current.name} role="img"
    style={dotStyle(current.x,current.y)} className="pointer-events-none absolute z-20 h-3 w-3 rounded-full bg-sky-400 ring-2 ring-white"/>}
  </MapPane>
  {selected&&<div aria-label="Selected world location" className="px-1 text-sm">
   <span className="font-semibold text-parchment">{displayName}</span>
   <span className="ml-2 text-xs text-parchment/60">{selected===supportedDetail?'Major City':staticSite?'Discovered Location':'Mapped Location'}</span>
   {description&&<p className="text-xs text-parchment/70">{description}</p>}
   {selected===supportedDetail&&!detail&&<p className="text-xs text-parchment/60">Tap Dasahi again to view its detailed map.</p>}
  </div>}
  {!detail&&<div role="note" aria-label="Detailed map placeholder"
    className="flex min-h-32 flex-col items-center justify-center gap-3 rounded-xl border border-gold/20 bg-white/[0.025] px-5 py-6 text-center">
   <MapIcon aria-hidden="true" size={29} strokeWidth={1.5} className="text-parchment/45"/>
   <p className="max-w-[295px] text-sm leading-relaxed text-parchment/65">Detailed maps acquired in game can be viewed here by tapping on that location on the world map above.</p>
  </div>}
  {detail&&<>
   <h3 className="text-center text-[18px] font-semibold">Dasahi</h3>
   <MapPane name="Dasahi city map" art="/dasahi-city-layout-placeholder.svg">
    {districts.map(p=><button key={p.id} type="button" aria-label={p.name} title={p.name}
     aria-pressed={selectedDistrict===p.id} style={dotStyle(p.x,p.y)}
     className={'absolute z-10 h-7 w-7 rounded-full border-2 '+(selectedDistrict===p.id?'border-gold bg-ink text-gold':'border-white bg-ink/80 text-white')}
     onClick={()=>setSelectedDistrict(p.id)}>•</button>)}
   </MapPane>
   {selectedDistrict&&<p aria-label="Selected city location" className="px-1 text-xs text-parchment/70">
    <strong className="text-parchment">{districts.find(p=>p.id===selectedDistrict)?.name}</strong>
    {' — '+districts.find(p=>p.id===selectedDistrict)?.detail}
   </p>}
  </>}
 </section>;
}

