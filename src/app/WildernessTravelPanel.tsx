import {useState} from 'react';
import type {Campaign} from '../game/campaign';
import {ADVENTURE_SITES,adventureSiteForCampaign,beginAdventureSession,travelAdventure,type AdventureSite} from '../game/adventureSession';
import {resolveWildernessLeg,travelPreview,forcedMarchSaveDCs,TRAVEL_PACES,type TravelPace,type TravelWeather} from '../game/wildernessTravel';
import {isExtremeWeather,weatherExposurePlan} from '../game/weatherExposure';

function secureDie(faces:number){
 const bytes=new Uint8Array(1),ceiling=Math.floor(256/faces)*faces;
 do{crypto.getRandomValues(bytes)}while(bytes[0]>=ceiling);
 return bytes[0]%faces+1;
}
export function WildernessTravelPanel({campaign,saving,onChange}:{
 campaign:Campaign;saving:boolean;onChange:(next:Campaign,message:string)=>Promise<boolean>|boolean|void
}){
 const [destination,setDestination]=useState<AdventureSite>('crossroads');
 const [pace,setPace]=useState<TravelPace>(campaign.wilderness?.pace??'normal');
 const [weather,setWeather]=useState<TravelWeather>(campaign.wilderness?.weather??'clear');
 const [offRoad,setOffRoad]=useState(false);
 const [forage,setForage]=useState(false);
 const [error,setError]=useState('');
 const [working,setWorking]=useState(false);
 const [acceptForcedMarch,setAcceptForcedMarch]=useState(false);
 const [exposed,setExposed]=useState(true);
 const [drinkableWater,setDrinkableWater]=useState(false);
 const [protectedByResistance,setProtectedByResistance]=useState(false);
 const [acceptExposure,setAcceptExposure]=useState(false);
 const session=campaign.adventureSession;
 if(!session)return <details className="rounded-lg border border-gold/25 bg-panel/70 p-3" aria-label="Wilderness travel">
  <summary className="cursor-pointer text-sm font-medium text-gold">Wilderness travel · pace, navigation and foraging</summary>
  <div className="mt-3 space-y-2 text-sm">
   <p>Begin the optional local travel route around Dasahi, without changing the regional Anchamida map. The DM remains the primary storyteller.</p>
   <button type="button" disabled={saving||working||campaign.location!=='Dasahi'&&campaign.location!=='Frontier Village'}
    className="rounded-lg border border-gold/60 px-4 py-2 text-gold disabled:opacity-50"
    onClick={async()=>{setWorking(true);try{await onChange(beginAdventureSession(campaign),'Local travel route started.')}catch(e){setError(String(e))}finally{setWorking(false)}}}>
    Start local travel
   </button>
   {error&&<p role="alert">{error}</p>}
  </div>
 </details>;
 if(session.status!=='exploring'||campaign.companionEncounter?.status==='active')return null;
 const neighbors=ADVENTURE_SITES[session.site].neighbors;
 const target=neighbors.includes(destination)?destination:neighbors[0];
 let preview:ReturnType<typeof travelPreview>|undefined,paceError='';
 try{preview=travelPreview(session.site,target,pace,offRoad)}catch(e){paceError=e instanceof Error?e.message:String(e)}
 const marchDCs=preview?forcedMarchSaveDCs(campaign,preview.minutes):[];
 const exposurePlan=preview&&isExtremeWeather(weather)?weatherExposurePlan(campaign,weather,preview.minutes,{exposed,drinkableWater,protectedByResistance}):undefined;
 const last=campaign.wilderness?.legs.at(-1);
 async function embark(){
  if(!preview||working||saving)return;
  setWorking(true);setError('');
  try{
   const now=new Date().toISOString();
   const next=resolveWildernessLeg(campaign,{
    id:crypto.randomUUID(),to:target,pace,weather,offRoad,now,
    ...(marchDCs.length?{forcedMarchRolls:marchDCs.map(()=>secureDie(20))}:{}),
    ...(exposurePlan?{exposure:{exposed,drinkableWater,protectedByResistance,
     rolls:exposurePlan.DCs.map(()=>({d20:secureDie(20),...(exposurePlan.disadvantage?{secondD20:secureDie(20)}:{})}))}}:{}),
    ...(offRoad?{navigation:{d20:secureDie(20),secondD20:secureDie(20)}}:{}),
    ...(forage?{forage:{d20:secureDie(20),secondD20:secureDie(20),
      foodD6:secureDie(6),waterD6:secureDie(6)}}:{})
   });
   const done=next.wilderness?.legs.at(-1)?.arrived;
   const complete=done?travelAdventure(next,target,now,true):next;
   const result=await onChange(complete,done?'Travel completed and saved.':'Navigation failed. Time advanced, but your location did not change.');
   if(result===false)throw Error('Travel was not saved.');
  }catch(e){setError(e instanceof Error?e.message:String(e))}
  finally{setWorking(false)}
 }
 return <details className="rounded-lg border border-gold/25 bg-panel/70 p-3" aria-label="Wilderness travel">
  <summary className="cursor-pointer text-sm font-medium text-gold">Wilderness travel · pace, navigation and foraging</summary>
  <div className="mt-3 space-y-3 text-sm">
   <p className="text-xs text-parchment/70">Local road stages near Dasahi. Distances are playtest route fixtures, not new regional landmarks. The DM remains in control of the story and weather.</p>
   <label className="block">Travel to
    <select className="mt-1 w-full rounded border border-white/25 bg-panel p-2" aria-label="Wilderness destination"
      value={target} onChange={e=>setDestination(e.target.value as AdventureSite)}>
      {neighbors.map(id=><option value={id} key={id}>{adventureSiteForCampaign(campaign,id).name}</option>)}
    </select>
   </label>
   <div className="grid grid-cols-2 gap-2">
    <label>Pace
     <select className="mt-1 w-full rounded border border-white/25 bg-panel p-2" aria-label="Wilderness pace"
      value={pace} onChange={e=>setPace(e.target.value as TravelPace)}>
       <option value="slow">Slow · 2 mph</option><option value="normal">Normal · 3 mph</option><option value="fast">Fast · 4 mph</option>
     </select>
    </label>
    <label>DM-established weather
     <select className="mt-1 w-full rounded border border-white/25 bg-panel p-2" aria-label="Wilderness weather"
       value={weather} onChange={e=>setWeather(e.target.value as TravelWeather)}>
       {(['clear','rain','storm','snow','extreme-heat','extreme-cold'] as const).map(x=><option key={x} value={x}>{x.replaceAll('-',' ')}</option>)}
     </select>
    </label>
   </div>
   <label className="flex items-center gap-2"><input type="checkbox" checked={offRoad} onChange={e=>setOffRoad(e.target.checked)}/>Leave the known road (requires a Survival navigation check)</label>
   <label className="flex items-center gap-2"><input type="checkbox" checked={forage} onChange={e=>setForage(e.target.checked)}/>Forage for food and water (one attempt per day)</label>
   {preview?<div className="rounded border border-white/10 p-2 text-xs space-y-1">
    <p>{preview.route.distanceMiles} miles · {preview.route.terrain} · {preview.minutes} minutes · maximum {preview.maximum} pace</p>
    <p>{TRAVEL_PACES[pace].notes}</p>
    <p>Navigation DC {preview.navigationDC} (off-road) · Foraging DC {preview.foragingDC}. Checks use the character's Survival modifier.</p>
    {weather!=='clear'&&!isExtremeWeather(weather)&&<p>Weather recorded for DM narration; no automatic damage.</p>}
    {exposurePlan&&<p>Extreme weather: {exposurePlan.DCs.length} hourly Constitution save(s) at DC {exposurePlan.DCs.join(', ')||'none'}{exposurePlan.disadvantage?' (Medium/Heavy armor: Disadvantage)':''}. Failed saves add Exhaustion.</p>}
    {!!marchDCs.length&&<p role="status">Extended march: {marchDCs.length} Constitution save(s) at DC {marchDCs.join(', ')}; failed saves grant Exhaustion.</p>}
   </div>:<p role="alert" className="text-sm text-amber-300">{paceError}</p>}
   {exposurePlan&&<div className="rounded border border-white/15 p-2 space-y-2 text-xs" aria-label="Severe weather exposure">
    <label className="flex gap-2 items-center"><input type="checkbox" checked={exposed} onChange={e=>setExposed(e.target.checked)}/>DM confirms exposure to severe temperatures</label>
    {weather==='extreme-heat'&&<label className="flex gap-2 items-center"><input type="checkbox" checked={drinkableWater} onChange={e=>setDrinkableWater(e.target.checked)}/>Drinkable water accessible throughout this stage (DM-confirmed)</label>}
    <label className="flex gap-2 items-center"><input type="checkbox" checked={protectedByResistance} onChange={e=>setProtectedByResistance(e.target.checked)}/>DM confirms relevant Cold/Fire Resistance or Immunity</label>
    {!!exposurePlan.DCs.length&&<label className="flex gap-2 items-center"><input type="checkbox" checked={acceptExposure} onChange={e=>setAcceptExposure(e.target.checked)}/>Roll and record {exposurePlan.DCs.length} severe weather save(s)</label>}
   </div>}
   {!!marchDCs.length&&<label className="flex gap-2 items-center text-xs">
    <input aria-label="Confirm forced march saves" type="checkbox" checked={acceptForcedMarch} onChange={e=>setAcceptForcedMarch(e.target.checked)}/>
    Attempt the extended march; roll and record Constitution saves
   </label>}
   <button type="button" disabled={!preview||saving||working||!campaign.character||!!marchDCs.length&&!acceptForcedMarch||!!exposurePlan?.DCs.length&&!acceptExposure} onClick={()=>void embark()}
    className="rounded-lg border border-gold/60 px-4 py-2 text-gold disabled:opacity-50">
    {working?'Recording stage…':'Travel this stage'}
   </button>
   {error&&<p role="alert" className="text-rose-300">{error}</p>}
   {last&&<div aria-label="Last wilderness travel result" className="border-t border-white/10 pt-2 text-xs space-y-1">
    <p className="font-semibold">Last stage · {last.arrived?'Arrived':'Lost — stayed at origin'} · {last.minutes} minutes</p>
    {last.navigation&&<p>Navigation {last.navigation.total} vs DC {last.navigation.dc}; dice {last.navigation.dice.join(' / ')}</p>}
    {last.foraging&&<p>Foraging {last.foraging.total} vs DC {last.foraging.dc}: {last.foraging.foodPounds} lb food, {last.foraging.waterGallons} gal water located</p>}
    {!!last.forcedMarch?.length&&<p>Forced march: {last.forcedMarch.map(v=>v.total+' vs '+v.dc+(v.success?' pass':' failure')).join('; ')}</p>}
    {last.exposure&&<p>Weather exposure: {last.exposure.checks.length} save(s), {last.exposure.exhaustionGained} exhaustion level(s). {last.exposure.checks.map(v=>v.dice.join('/')+' → '+v.total+' vs DC '+v.dc+(v.success?' pass':' fail')).join('; ')}</p>}
   </div>}
  </div>
 </details>;
}
