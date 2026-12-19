import type {Campaign} from './campaign';
import type {AdventureSite} from './adventureSession';
import {advanceProvisionsClock} from './provisionsClock';
import {resolveCheck,savingThrowModifier} from './checks';
import {resolveWeatherExposure,validWeatherExposureRecord,type WeatherExposureRequest,type WeatherExposureRecord} from './weatherExposure';

// D&D 2024 DMG terrain Navigation/Foraging DC and maximum overland pace.
export const TRAVEL_TERRAIN={
 Arctic:{maxPace:'fast',navigationDC:10,foragingDC:20},
 Coastal:{maxPace:'normal',navigationDC:5,foragingDC:10},
 Desert:{maxPace:'normal',navigationDC:10,foragingDC:20},
 Forest:{maxPace:'normal',navigationDC:15,foragingDC:10},
 Grassland:{maxPace:'fast',navigationDC:5,foragingDC:15},
 Hill:{maxPace:'normal',navigationDC:10,foragingDC:15},
 Mountain:{maxPace:'slow',navigationDC:15,foragingDC:20},
 Swamp:{maxPace:'slow',navigationDC:15,foragingDC:10},
 Underdark:{maxPace:'normal',navigationDC:10,foragingDC:20},
 Urban:{maxPace:'normal',navigationDC:15,foragingDC:20},
} as const;
export type TravelTerrain=keyof typeof TRAVEL_TERRAIN;
export type TravelPace='slow'|'normal'|'fast';
export type TravelWeather='clear'|'rain'|'storm'|'snow'|'extreme-heat'|'extreme-cold';
export const TRAVEL_PACES:Record<TravelPace,{milesPerHour:number;notes:string}>={
 slow:{milesPerHour:2,notes:'Advantage on Wisdom (Survival/Perception)'},
 normal:{milesPerHour:3,notes:'Disadvantage on Stealth'},
 fast:{milesPerHour:4,notes:'Disadvantage on Survival, Perception, Stealth'}
};
export interface WildernessLeg{
 id:string;from:AdventureSite;to:AdventureSite;terrain:TravelTerrain;pace:TravelPace;
 weather:TravelWeather;goodRoad:boolean;distanceMiles:number;minutes:number;
 navigation?:{dice:number[];total:number;dc:number;success:boolean};
 foraging?:{dice:number[];total:number;dc:number;success:boolean;foodPounds:number;waterGallons:number};
 forcedMarch?:{die:number;total:number;dc:number;success:boolean}[];
 exposure?:WeatherExposureRecord;
 arrived:boolean;startDay:number;createdAt:string;endMinute?:number;
}
export interface WildernessState{
 pace:TravelPace;weather:TravelWeather;
 legs:WildernessLeg[];
}
export type WildernessRoll={d20:number;secondD20?:number;foodD6?:number;waterD6?:number};
export interface WildernessLegRequest{
 id:string;to:AdventureSite;pace:TravelPace;weather:TravelWeather;
 offRoad?:boolean;navigation?:WildernessRoll;forage?:WildernessRoll;forcedMarchRolls?:number[];
 exposure?:WeatherExposureRequest;
 now?:string;
}
// Small local *playtest* roads outside Dasahi. These are not new Anchamida map landmarks.
export const STARTER_ROADS:Record<string,{distanceMiles:number;terrain:TravelTerrain}>={
 'crossroads:frontier':{distanceMiles:2,terrain:'Grassland'},
 'crossroads:watchtower':{distanceMiles:3,terrain:'Forest'}
};
const isRoll=(n:unknown,max:number)=>Number.isInteger(n)&&Number(n)>=1&&Number(n)<=max;
const paceRank=(p:TravelPace)=>p==='slow'?0:p==='normal'?1:2;
function effectiveMaxPace(terrain:TravelTerrain,goodRoad:boolean):TravelPace{
 const base=TRAVEL_TERRAIN[terrain].maxPace;
 return (['slow','normal','fast'] as const)[Math.min(2,paceRank(base)+(goodRoad?1:0))];
}
function checkDice(r:WildernessRoll):number[]{
 if(!isRoll(r.d20,20)||!isRoll(r.secondD20,20))throw Error('Travel check requires two verified d20 rolls.');
 return [r.d20,r.secondD20!];
}
function survival(c:Campaign,pace:TravelPace,roll:WildernessRoll){
 const dice=checkDice(roll);
 const mode=pace==='fast'?'disadvantage':pace==='slow'?'advantage':'normal';
 return {dice,total:resolveCheck(c.character!,'Survival',mode,mode==='normal'?[dice[0]]:dice).total};
}
export function wildernessRoute(from:AdventureSite,to:AdventureSite):{distanceMiles:number;terrain:TravelTerrain}|undefined{
 return STARTER_ROADS[[from,to].sort().join(':')];
}
export function travelPreview(from:AdventureSite,to:AdventureSite,pace:TravelPace,offRoad=false){
 const route=wildernessRoute(from,to);
 if(!route)throw Error('Travel is not available on this route.');
 const maximum=effectiveMaxPace(route.terrain,!offRoad);
 if(paceRank(pace)>paceRank(maximum))throw Error('Travel pace exceeds the maximum for this terrain.');
 const minutes=Math.ceil((route.distanceMiles/TRAVEL_PACES[pace].milesPerHour)*60);
 return {route,minutes,maximum,navigationDC:TRAVEL_TERRAIN[route.terrain].navigationDC,
  foragingDC:TRAVEL_TERRAIN[route.terrain].foragingDC};
}
export function forcedMarchSaveDCs(c:Campaign,minutes:number):number[]{
 const day=Math.floor((c.elapsedMinutes??0)/1440);
 if(!Number.isInteger(minutes)||minutes<1||minutes>1440)throw Error('Invalid travel duration.');
 const already=(c.wilderness?.legs??[]).filter(x=>x.startDay===day).reduce((sum,x)=>sum+x.minutes,0);
 const from=Math.floor(already/60);
 const to=Math.floor((already+minutes)/60);
 return Array.from({length:Math.max(0,to-Math.max(8,from))},
  (_,i)=>10+Math.max(9,from+1)+i-8);
}
export function resolveWildernessLeg(c:Campaign,request:WildernessLegRequest):Campaign{
 const session=c.adventureSession;
 if(!c.character||!session||session.status!=='exploring'||c.companionEncounter?.status==='active'||session.pendingEncounter||c.pendingCheck||c.pendingSceneCheck||c.pendingTrapSave||c.pendingAdventureAction||c.pendingClarification||c.postCombatFollowUp||c.combat&&c.combat.status!=='completed'||c.character.deathSaves?.dead||(c.character.currentHitPoints??0)<1||c.pendingMerchantPurchase||
   !request.id||request.id.length>100||
   !['slow','normal','fast'].includes(request.pace)||!['clear','rain','storm','snow','extreme-heat','extreme-cold'].includes(request.weather))
  throw Error('Travel requires an active exploration session, character, and confirmed conditions.');
 if(!({frontier:['crossroads'],crossroads:['frontier','watchtower'],watchtower:['crossroads']} as Record<string,string[]>)[session.site]?.includes(request.to))
  throw Error('Destination must be directly connected to the current site.');
 if(c.wilderness?.legs.some(x=>x.id===request.id)||c.journal.some(x=>x.id===request.id))throw Error('Travel stage was already recorded.');
 const preview=travelPreview(session.site,request.to,request.pace,!!request.offRoad);
 let navigation:WildernessLeg['navigation'];
 if(request.offRoad){
  if(!request.navigation)throw Error('Off-road navigation needs a verified Survival roll.');
  const result=survival(c,request.pace,request.navigation);
  navigation={...result,dc:preview.navigationDC,success:result.total>=preview.navigationDC};
 }else if(request.navigation)throw Error('Navigation checks are only required when leaving the known road.');
 let foraging:WildernessLeg['foraging'];
 if(request.forage){
  const startDay=Math.floor((c.elapsedMinutes??0)/1440);
  if(c.wilderness?.legs.some(x=>x.foraging&&x.startDay===startDay))throw Error('Only one foraging attempt per day.');
  const r=request.forage,check=survival(c,request.pace,r),success=check.total>=preview.foragingDC;
  if(!isRoll(r.foodD6,6)||!isRoll(r.waterD6,6))throw Error('Foraging requires verified food and water d6 rolls.');
  const wisdom=Math.floor((c.character.scores.wis-10)/2);
  foraging={...check,dc:preview.foragingDC,success,
   foodPounds:success?Math.max(0,r.foodD6!+wisdom):0,
   waterGallons:success?Math.max(0,r.waterD6!+wisdom):0};
 }
 const exposure=resolveWeatherExposure(c,request.weather,preview.minutes,request.exposure);
 const forcedDCs=forcedMarchSaveDCs(c,preview.minutes);
 if(forcedDCs.length!==(request.forcedMarchRolls?.length??0)||
  (request.forcedMarchRolls??[]).some(roll=>!isRoll(roll,20)))
  throw Error('Forced march requires verified Constitution saving throws after eight travel hours.');
 const forcedMarch=forcedDCs.map((dc,i)=>{
  const die=request.forcedMarchRolls![i],total=die+savingThrowModifier(c.character!,'con');
  return {die,total,dc,success:total>=dc};
 });
 const now=request.now??new Date().toISOString();
 if(Number.isNaN(Date.parse(now)))throw Error('Travel timestamp invalid.');
 const from=session.site,arrived=!navigation||navigation.success;
 const leg:WildernessLeg={id:request.id,from,to:request.to,pace:request.pace,
  weather:request.weather,terrain:preview.route.terrain,distanceMiles:preview.route.distanceMiles,
  goodRoad:!request.offRoad,minutes:preview.minutes,startDay:Math.floor((c.elapsedMinutes??0)/1440),
  ...(navigation?{navigation}:{}),...(foraging?{foraging}:{}),
  ...(forcedMarch.length?{forcedMarch}:{}),...(exposure?{exposure}:{}),arrived,createdAt:now,
  endMinute:(c.elapsedMinutes??0)+preview.minutes};
 const old=c.wilderness??{pace:'normal' as const,weather:'clear' as const,legs:[]};
 const newGear=foraging?.foodPounds&&c.inventoryLedger?
  [...c.inventoryLedger.gear.filter(x=>x.name!=='Rations'),
   {name:'Rations',quantity:(c.inventoryLedger.gear.find(x=>x.name==='Rations')?.quantity??0)+Math.floor(foraging.foodPounds)}]
  :undefined;
 // A found water source can replenish an owned waterskin (4-pint capacity).
 // Extra water exists at the source, not magically in carried containers.
 const hasWaterskin=c.inventoryLedger?.gear.some(x=>x.name==='Waterskin'&&x.quantity>0);
 const waterPints=foraging?.waterGallons&&hasWaterskin?Math.min(4,(c.waterskinPints??4)+Math.floor(foraging.waterGallons*8)):undefined;
 const next:Campaign={...c,elapsedMinutes:(c.elapsedMinutes??0)+leg.minutes,
  wilderness:{pace:request.pace,weather:request.weather,legs:[...old.legs,leg].slice(-50)},
  ...(newGear?{inventoryLedger:{...c.inventoryLedger!,gear:newGear}}:{}),
  ...(waterPints!==undefined?{waterskinPints:waterPints}:{}),
  updatedAt:now,journal:[...c.journal,{id:request.id,createdAt:now,kind:'system',
   text:(arrived?'Travelled':'Became lost while travelling')+' toward '+request.to+' from '+from+
    ' at '+request.pace+' pace through '+preview.route.terrain.toLowerCase()+
    ' ('+leg.minutes+' minutes, '+request.weather+').'+
    (foraging?' Foraging '+(foraging.success?'succeeded; found '+foraging.foodPounds+' lb food and '+foraging.waterGallons+' gal water.':'failed.'):'')+
    (exposure?' Weather exposure: '+exposure.checks.length+' save(s), '+exposure.exhaustionGained+' exhaustion gained.':'')}]};
 const withProvisions=advanceProvisionsClock(c,next);
 const failed=forcedMarch.filter(roll=>!roll.success).length+(exposure?.exhaustionGained??0);
 if(!failed||!withProvisions.character)return withProvisions;
 const character=withProvisions.character,exhaustionLevel=Math.min(6,(character.exhaustionLevel??0)+failed);
 return {...withProvisions,character:{...character,exhaustionLevel,
  conditions:[...new Set([...(character.conditions??[]),'Exhaustion'])],
  ...(exhaustionLevel>=6?{currentHitPoints:0,deathSaves:{successes:0,failures:0,stable:false,dead:true}}:{})}};

}

/** Save-file validation for the bounded, journal-linked travel history. */
export function validWildernessState(state:unknown):state is WildernessState{
 if(!state||typeof state!=='object'||Array.isArray(state))return false;
 const w=state as Partial<WildernessState>;
 if(!w.pace||!Object.hasOwn(TRAVEL_PACES,w.pace)||!w.weather||
   !['clear','rain','storm','snow','extreme-heat','extreme-cold'].includes(w.weather)||
   !Array.isArray(w.legs)||w.legs.length>50)return false;
 const ids=new Set<string>();
 for(const v of w.legs){
  if(!v||typeof v!=='object'||typeof v.id!=='string'||v.id.length<1||v.id.length>100||ids.has(v.id)||
   !['frontier','crossroads','watchtower'].includes(v.from)||!['frontier','crossroads','watchtower'].includes(v.to)||
   !wildernessRoute(v.from,v.to)||!Object.hasOwn(TRAVEL_TERRAIN,v.terrain)||
   !Object.hasOwn(TRAVEL_PACES,v.pace)||!['clear','rain','storm','snow','extreme-heat','extreme-cold'].includes(v.weather)||
   typeof v.arrived!=='boolean'||typeof v.goodRoad!=='boolean'||
   !Number.isInteger(v.startDay)||v.startDay<0||
   !Number.isInteger(v.minutes)||v.minutes<1||v.minutes>1440||
   !Number.isFinite(v.distanceMiles)||v.distanceMiles<0.1||v.distanceMiles>40||
   typeof v.createdAt!=='string'||Number.isNaN(Date.parse(v.createdAt))||
   (v.endMinute!==undefined&&(!Number.isInteger(v.endMinute)||v.endMinute<v.minutes)))return false;
  ids.add(v.id);
  if(v.exposure&&!validWeatherExposureRecord(v.weather,v.minutes,v.exposure))return false;
  if(v.navigation&&(!Array.isArray(v.navigation.dice)||v.navigation.dice.length!==2||
   !v.navigation.dice.every(x=>isRoll(x,20))||!Number.isInteger(v.navigation.total)||
   typeof v.navigation.success!=='boolean'||v.navigation.dc!==TRAVEL_TERRAIN[v.terrain].navigationDC))return false;
  if(v.forcedMarch&&(!Array.isArray(v.forcedMarch)||
   v.forcedMarch.some(x=>!isRoll(x.die,20)||!Number.isInteger(x.total)||
    !Number.isInteger(x.dc)||x.dc<11||typeof x.success!=='boolean')))return false;
  if(v.foraging&&(!Array.isArray(v.foraging.dice)||v.foraging.dice.length!==2||
   !v.foraging.dice.every(x=>isRoll(x,20))||typeof v.foraging.success!=='boolean'||
   !Number.isInteger(v.foraging.total)||v.foraging.dc!==TRAVEL_TERRAIN[v.terrain].foragingDC||
   !Number.isInteger(v.foraging.foodPounds)||v.foraging.foodPounds<0||
   !Number.isInteger(v.foraging.waterGallons)||v.foraging.waterGallons<0))return false;
 }
 return true;
}
