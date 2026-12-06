import {useEffect,useRef,useState} from 'react';
import type {ChangeEvent,PointerEvent,WheelEvent} from 'react';
import {ANCHAMIDA_WORLD_REGIONS,type WorldRegionId} from '../game/anchamidaWorldRegions';

/** Development-only draft. These are percentages of the new landscape art,
 * not the legacy portrait locations and not campaign discovery state. */
type DraftPoint={id:string;name:string;x:number;y:number};
const initialRows:[string,string,number,number][]=[
['city-dasahi','Dasahi',47.7,48.7],
['city-ancolo','Ancolo',37.9,22.6],
['city-miwillia','Miwillia',22.8,49.0],
['city-chashar','Chasha’r',65.1,37.4],
['region-calderian','Calderian Mountains',50.1,8.4],
['region-shadowsong','Shadowsong Forest',15.0,38.5],
['region-thalen','Thalen Riverlands',68.0,31.1],
['region-kingsreach','Kingsreach',50.9,42.2],
['region-east-marches','The Amber Expanse',87.9,35.2],
['water-frostmere','Frostmere Lake',40.4,20.4],
['water-eldran','Eldran River',50.2,35.0],
['water-stoneveil','Stoneveil Falls',29.4,34.9],
['water-sapphire','Sapphire Sea',69.0,91.7],
['region-ember','Ember Isles',82.0,81.4],
['land-starwatch','Starwatch Observatory',65.3,11.8],
['land-broken-span','The Broken Span',28.1,33.3],
['land-thornbound','Thornbound Sanctuary',13.4,30.3],
['land-nine-sentinels','The Nine Sentinels',56.9,37.7],
['land-stormbreak','Stormbreak Hold',93.1,46.2],
['land-buried-court','The Buried Court',85.6,35.5],
['land-reedwatch','Reedwatch Tower',74.1,26.5],
['land-frostmere-abbey','Frostmere Abbey',40.0,23.6],
['land-last-beacon','The Last Beacon',51.1,57.4],
['land-ashen-shrine','The Ashen Shrine',88.4,81.4],
['land-mount-varkos','Mount Varkos',90.0,76.9],
['land-ember-keep','Cinderwatch Keep',77.0,82.6],
['land-drowned-city','The Drowned Crown',47.2,79.6],
['land-western-isle','Westerreach Isle',15.0,82.3],
['land-gulf','The Dasahi Gulf',55.7,62.6],
['land-frostmere-pass','Whiteglass Pass',37.2,13.3],
['land-ironwind-pass','Ironwind Gap',57.8,27.7],
['land-westward-crossing','Old King’s Crossing',33.1,48.2],
['land-river-causeway','Eldran Causeway',49.1,46.2],
['land-saltward','Saltward Flats',79.8,33.0],
['land-shoals','Azure Shoals',91.3,58.0],
['land-mosswater','Mosswater Fen',66.8,42.2],
['land-southwatch','Southwatch Head',64.0,70.2],
['land-king-road','The King’s Road',36.4,47.4],
['land-obsidian-steps','The Obsidian Steps',84.1,84.6],
['land-mountain-shelf','The Crown’s Shelf',45.2,16.3],
['land-miwillia-trail','Shadowsong Gate',19.2,46.5]
];
export const ANCHAMIDA_DRAFT_POINTS=initialRows.map(([id,name,x,y])=>({id,name,x,y}));
const KEY='four-keeps-dev-anchamida-coordinates-v1';
const IMAGE_DB='four-keeps-dev-map-art';
const clamp=(x:number,a:number,b:number)=>Math.max(a,Math.min(b,x));
function readDraft():DraftPoint[]{
 try{
  const candidate=JSON.parse(localStorage.getItem(KEY)??'null') as DraftPoint[] | null;
  if(Array.isArray(candidate)&&candidate.length===initialRows.length&&candidate.every(p=>typeof p.name==='string'&&Number.isFinite(p.x)&&Number.isFinite(p.y)))return candidate;
 }catch{/* browser data unavailable */}
 return ANCHAMIDA_DRAFT_POINTS.map(p=>({...p}));
}
function storeArtwork(file:Blob):Promise<void>{
 return new Promise((resolve,reject)=>{
  const req=indexedDB.open(IMAGE_DB,1);
  req.onupgradeneeded=()=>req.result.createObjectStore('art');
  req.onerror=()=>reject(req.error);
  req.onsuccess=()=>{
   const db=req.result;const tx=db.transaction('art','readwrite');
   tx.objectStore('art').put(file,'approved');
   tx.oncomplete=()=>{db.close();resolve()};
   tx.onerror=()=>{db.close();reject(tx.error)};
  };
 });
}
function loadArtwork():Promise<Blob|null>{
 return new Promise(resolve=>{
  try{
   const req=indexedDB.open(IMAGE_DB,1);
   req.onupgradeneeded=()=>req.result.createObjectStore('art');
   req.onerror=()=>resolve(null);
   req.onsuccess=()=>{
    const db=req.result;const tx=db.transaction('art','readonly');
    const get=tx.objectStore('art').get('approved');
    get.onsuccess=()=>{resolve(get.result instanceof Blob?get.result:null);db.close()};
    get.onerror=()=>{resolve(null);db.close()};
   };
  }catch{resolve(null)}
 });
}
export function AnchamidaCoordinateEditor(){
 const [points,setPoints]=useState<DraftPoint[]>(readDraft);
 const [selection,setSelection]=useState(0);
 const [image,setImage]=useState<string|null>('/four-keeps-world.webp');
 const [zoom,setZoom]=useState(1);
 const [pan,setPan]=useState({x:0,y:0});
 const [showPins,setShowPins]=useState(true);
 const [showRegionFootprint,setShowRegionFootprint]=useState(false);
 const [regionId,setRegionId]=useState<WorldRegionId>('frostmere-highlands');
 const [moveMode,setMoveMode]=useState(false);
 const [search,setSearch]=useState('');
 const [status,setStatus]=useState('');
 const viewport=useRef<HTMLDivElement|null>(null);
 const pointers=useRef(new Map<number,{x:number;y:number}>());
 const gesture=useRef<{dist:number;zoom:number;pan:{x:number;y:number};center:{x:number;y:number}}|null>(null);
 const drag=useRef<{x:number;y:number;pan:{x:number;y:number};moved:boolean}|null>(null);
 const current=points[selection];
 useEffect(()=>{try{localStorage.setItem(KEY,JSON.stringify(points))}catch{/* storage disabled */}},[points]);
 useEffect(()=>{
  let alive=true;let url:string|null=null;
  void loadArtwork().then(blob=>{if(!alive||!blob)return;url=URL.createObjectURL(blob);setImage(url)});
  return()=>{alive=false;if(url)URL.revokeObjectURL(url)};
 },[]);
 function changePoint(changes:Partial<DraftPoint>){
  setPoints(old=>old.map((p,i)=>i===selection?{...p,...changes}:p));
 }
 function upload(e:ChangeEvent<HTMLInputElement>){
  const file=e.target.files?.[0];
  if(!file)return;
  if(!file.type.startsWith('image/')){setStatus('Select a PNG, WebP or JPEG map image.');return}
  const next=URL.createObjectURL(file);
  setImage(prev=>{if(prev?.startsWith('blob:'))URL.revokeObjectURL(prev);return next});
  setZoom(1);setPan({x:0,y:0});
  void storeArtwork(file).then(()=>setStatus('Map artwork stored locally for Developer editing.')).catch(()=>setStatus('Artwork loaded, but browser storage is unavailable.'));
 }
 function boundPan(p:{x:number;y:number},z=zoom){
  const rect=viewport.current?.getBoundingClientRect();if(!rect)return p;
  const limitX=(z-1)*rect.width/2,limitY=(z-1)*rect.height/2;
  return {x:clamp(p.x,-limitX,limitX),y:clamp(p.y,-limitY,limitY)};
 }
 function changeZoom(next:number){
  const value=clamp(next,1,4);setZoom(value);setPan(boundPan(pan,value));
 }
 function imagePercent(clientX:number,clientY:number){
  const rect=viewport.current?.getBoundingClientRect();
  if(!rect)return null;
  const x=(clientX-rect.left-rect.width/2-pan.x)/zoom+rect.width/2;
  const y=(clientY-rect.top-rect.height/2-pan.y)/zoom+rect.height/2;
  return{x:clamp(+((x/rect.width)*100).toFixed(2),0,100),y:clamp(+((y/rect.height)*100).toFixed(2),0,100)};
 }
 function pointerDown(e:PointerEvent<HTMLDivElement>){
  e.currentTarget.setPointerCapture(e.pointerId);
  pointers.current.set(e.pointerId,{x:e.clientX,y:e.clientY});
  if(pointers.current.size===1){drag.current={x:e.clientX,y:e.clientY,pan,moved:false}}
  if(pointers.current.size===2){
   const [a,b]=[...pointers.current.values()];
   gesture.current={dist:Math.hypot(a.x-b.x,a.y-b.y),zoom,pan,center:{x:(a.x+b.x)/2,y:(a.y+b.y)/2}};
   drag.current=null;
  }
 }
 function pointerMove(e:PointerEvent<HTMLDivElement>){
  if(!pointers.current.has(e.pointerId))return;
  pointers.current.set(e.pointerId,{x:e.clientX,y:e.clientY});
  if(pointers.current.size===2&&gesture.current){
   const [a,b]=[...pointers.current.values()];
   const value=clamp(gesture.current.zoom*Math.hypot(a.x-b.x,a.y-b.y)/Math.max(1,gesture.current.dist),1,4);
   setZoom(value);setPan(boundPan(gesture.current.pan,value));return;
  }
  if(drag.current&&!moveMode&&zoom>1){
   const deltaX=e.clientX-drag.current.x,deltaY=e.clientY-drag.current.y;
   if(Math.hypot(deltaX,deltaY)>5)drag.current.moved=true;
   if(drag.current.moved)setPan(boundPan({x:drag.current.pan.x+deltaX,y:drag.current.pan.y+deltaY}));
  }
 }
 function pointerUp(e:PointerEvent<HTMLDivElement>){
  if(!pointers.current.has(e.pointerId))return;
  const moved=drag.current?.moved;
  const multiple=!!gesture.current;
  pointers.current.delete(e.pointerId);
  if(pointers.current.size===0){gesture.current=null;drag.current=null}
  if(!multiple&&!moved&&moveMode){
   const coord=imagePercent(e.clientX,e.clientY);
   if(coord)changePoint(coord);
  }
 }
 function scrollZoom(e:WheelEvent<HTMLDivElement>){
  if(!e.ctrlKey)return;
  e.preventDefault();changeZoom(zoom+(e.deltaY>0?-0.15:0.15));
 }
 function exportDraft(){
  const payload={schemaVersion:1,map:'Anchamida',status:'development-review',coordinateSystem:'percent-of-image',locations:points};
  const url=URL.createObjectURL(new Blob([JSON.stringify(payload,null,2)],{type:'application/json'}));
  const a=document.createElement('a');a.href=url;a.download='anchamida-reviewed-locations.json';a.click();
  window.setTimeout(()=>URL.revokeObjectURL(url),1000);
  setStatus('Exported coordinate draft. This has not changed the game map.');
 }
 function reset(){
  setPoints(ANCHAMIDA_DRAFT_POINTS.map(p=>({...p})));setSelection(0);setStatus('Reverted to original 41-point draft.');
 }
 const results=points.map((p,index)=>({...p,index})).filter(p=>p.name.toLowerCase().includes(search.toLowerCase()));
 return <section aria-label="Anchamida coordinate editor" className="space-y-3 rounded-xl border border-gold/30 bg-panel p-3">
  <h2 className="text-center font-serif text-xl">Anchamida Location Editor</h2>
  <p className="text-xs text-parchment/65">Developer-only draft. Locations are not revealed to players or written to campaign saves. {points.length} proposed points.</p>
  <label className="block text-sm">Replace world map artwork (optional, 4:3)
   <input aria-label="World map artwork" type="file" accept="image/png,image/jpeg,image/webp" onChange={upload} className="mt-1 block w-full min-w-0 text-xs file:mr-2 file:rounded file:border file:border-gold/40 file:bg-ink file:p-2 file:text-parchment"/>
  </label>
  <div className="flex items-center justify-between gap-2">
   <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={showPins} onChange={e=>setShowPins(e.target.checked)}/> Show pins</label>
   <label className="flex items-center gap-2 text-sm"><input type="checkbox" aria-label="Show regional footprint" checked={showRegionFootprint} onChange={e=>setShowRegionFootprint(e.target.checked)}/> Region</label>
   <span className="text-xs tabular-nums text-parchment/65">{Math.round(zoom*100)}% Zoom</span>
   <div className="flex gap-1">
    <button type="button" aria-label="Zoom out map editor" onClick={()=>changeZoom(zoom-.5)} className="rounded border border-white/20 px-3 py-1">−</button>
    <button type="button" aria-label="Zoom in map editor" onClick={()=>changeZoom(zoom+.5)} className="rounded border border-white/20 px-3 py-1">+</button>
    <button type="button" onClick={()=>{setZoom(1);setPan({x:0,y:0})}} className="rounded border border-white/20 px-2 py-1 text-xs">Fit</button>
   </div>
  </div>
  <div ref={viewport} data-testid="anchamida-coordinate-map" aria-label="Editable Anchamida map"
    className="relative w-full touch-none overflow-hidden rounded-lg border border-white/20 bg-ink"
    style={{aspectRatio:'4 / 3'}} onPointerDown={pointerDown} onPointerMove={pointerMove}
    onPointerUp={pointerUp} onPointerCancel={pointerUp} onWheel={scrollZoom}>
   {image?<div className="absolute inset-0" style={{transform:'translate('+pan.x+'px,'+pan.y+'px) scale('+zoom+')',transformOrigin:'center'}}>
    <img src={image} draggable={false} alt="Approved Anchamida map artwork" className="pointer-events-none absolute inset-0 h-full w-full select-none object-contain"/>
    {showRegionFootprint&&ANCHAMIDA_WORLD_REGIONS.filter(r=>r.id===regionId).map(r=>
     <div key={r.id} data-testid="developer-regional-footprint" aria-label={r.name+' footprint'}
      className="pointer-events-none absolute z-20 border-2 border-dashed border-gold/90 bg-gold/10"
      style={{left:r.bounds.left+'%',top:r.bounds.top+'%',width:r.bounds.width+'%',height:r.bounds.height+'%'}}>
      <span className="absolute -top-6 left-0 whitespace-nowrap rounded bg-ink/90 px-1 py-0.5 text-[10px] text-gold">{r.name}</span>
     </div>)}
    {showPins&&points.map((p,i)=><button key={p.id} type="button" aria-label={'Select '+p.name}
      onPointerDown={e=>e.stopPropagation()} onClick={()=>setSelection(i)}
      className={'absolute flex h-[22px] min-w-[22px] items-center justify-center rounded-full border text-[10px] font-bold tabular-nums shadow-md '+(selection===i?'z-30 border-gold bg-gold text-ink':'z-10 border-white/80 bg-ink/85 text-white')}
      style={{left:p.x+'%',top:p.y+'%',transform:'translate(-50%, -50%) scale('+(1/zoom)+')'}}>
      {i+1}</button>)}
    </div>:<div className="absolute inset-0 flex items-center justify-center p-6 text-center text-sm text-parchment/70">Map artwork unavailable. Choose the approved map image above to review coordinates.</div>}
  </div>
  {showRegionFootprint&&<div className="rounded-lg border border-gold/25 p-2" aria-label="Regional footprint planner">
   <label className="block text-sm">Proposed regional footprint
    <select aria-label="Select regional footprint" className="mt-1 w-full rounded border border-white/20 bg-ink p-2 text-parchment" value={regionId}
     onChange={e=>setRegionId(e.target.value as WorldRegionId)}>
     {ANCHAMIDA_WORLD_REGIONS.map(region=><option key={region.id} value={region.id}>{region.name}{region.artwork?' — Map Ready':' — Planned'}</option>)}
    </select>
   </label>
   <p className="mt-1 text-xs text-parchment/70">12 proposed overlapping 4:3 areas; only Frostmere currently has approved artwork. This overlay is Developer-only.</p>
  </div>}
  <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={moveMode} onChange={e=>setMoveMode(e.target.checked)}/> Move selected pin by tapping map</label>
  <div className="rounded-lg border border-white/15 p-3 space-y-3" aria-label="Selected map location">
   <label className="block text-sm">Selected location
    <select aria-label="Selected location" className="mt-1 w-full rounded-lg border border-white/20 bg-ink p-2 text-parchment" value={selection} onChange={e=>setSelection(Number(e.target.value))}>
     {points.map((p,i)=><option key={p.id} value={i}>{i+1}. {p.name}</option>)}
    </select>
   </label>
   <label className="block text-sm">Name<input aria-label="Edit location name" className="mt-1 w-full rounded-lg border border-white/20 bg-ink p-2" value={current.name} onChange={e=>changePoint({name:e.target.value})}/></label>
   <div className="grid grid-cols-2 gap-2">
    <label className="text-sm">X (%)<input aria-label="Location X percentage" type="number" min="0" max="100" step=".1" className="mt-1 w-full rounded-lg border border-white/20 bg-ink p-2" value={current.x} onChange={e=>changePoint({x:clamp(Number(e.target.value),0,100)})}/></label>
    <label className="text-sm">Y (%)<input aria-label="Location Y percentage" type="number" min="0" max="100" step=".1" className="mt-1 w-full rounded-lg border border-white/20 bg-ink p-2" value={current.y} onChange={e=>changePoint({y:clamp(Number(e.target.value),0,100)})}/></label>
   </div>
   <p className="text-xs text-parchment/60">Pin {selection+1} of {points.length} · {current.id} · Coordinates scale with the image; pin numbers keep a fixed screen size.</p>
  </div>
  <input aria-label="Search proposed locations" className="w-full rounded-lg border border-white/20 bg-ink p-2" placeholder="Search 41 proposed locations" value={search} onChange={e=>setSearch(e.target.value)}/>
  <div className="grid max-h-44 grid-cols-2 gap-1 overflow-y-auto overscroll-none" aria-label="Proposed locations">
   {results.map(p=><button type="button" key={p.id} onClick={()=>setSelection(p.index)} className={'truncate rounded border px-2 py-2 text-left text-xs '+(selection===p.index?'border-gold text-gold':'border-white/15 text-parchment/75')}>{p.index+1}. {p.name}</button>)}
  </div>
  <div className="flex flex-wrap gap-2">
   <button type="button" onClick={exportDraft} className="rounded-lg border border-gold/50 px-3 py-2 text-sm text-gold">Export JSON</button>
   <button type="button" onClick={reset} className="rounded-lg border border-white/20 px-3 py-2 text-sm">Reset Draft</button>
  </div>
  {status&&<p role="status" className="text-xs text-parchment/70">{status}</p>}
 </section>;
}
