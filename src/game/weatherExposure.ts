import type {Campaign} from './campaign';
import type {TravelWeather} from './wildernessTravel';
import {savingThrowModifier} from './checks';
import {ITEM_BY_ID} from './creationEquipment';

/** Weather conditions are established by the DM; no weather is inferred from terrain. */
export interface WeatherExposureRequest {
 exposed:boolean;
 /** A continuous drinkable source for this leg; does not silently expend waterskin contents. */
 drinkableWater:boolean;
 /** DM-verified cold (for cold) or fire (for heat) resistance/immunity. */
 protectedByResistance:boolean;
 rolls:{d20:number;secondD20?:number}[];
}
export interface WeatherExposureRecord {
 exposed:boolean;drinkableWater:boolean;protectedByResistance:boolean;
 checks:{dice:number[];total:number;dc:number;success:boolean}[];
 exhaustionGained:number;
 /** Consecutive, verified exposure carried from earlier uninterrupted legs. */
 priorExposureMinutes:number;
}
const die=(n:unknown)=>Number.isInteger(n)&&Number(n)>=1&&Number(n)<=20;
export const isExtremeWeather=(weather:TravelWeather)=>weather==='extreme-cold'||weather==='extreme-heat';
function heavyOrMediumArmor(campaign:Campaign):boolean{
 const armor=ITEM_BY_ID[campaign.encounterLoadout?.armorId??''];
 return !!armor && armor.category==='armor' &&
  (armor.armorGroup==='Medium'||armor.armorGroup==='Heavy') &&
  !!campaign.inventoryLedger?.gear.some(item=>item.name===armor.name&&item.quantity>0);
}
/** The 2024 DMG requires saves at the end of each complete exposed hour. */
function carriedExposureMinutes(c:Campaign,weather:TravelWeather,context:Pick<WeatherExposureRequest,'exposed'|'drinkableWater'|'protectedByResistance'>){
 const last=c.wilderness?.legs.at(-1),prior=last?.exposure;
 if(!last||!prior||last.weather!==weather||last.endMinute!==(c.elapsedMinutes??0)||
  !context.exposed||context.protectedByResistance||(weather==='extreme-heat'&&context.drinkableWater)||
  !prior.exposed||prior.protectedByResistance||(weather==='extreme-heat'&&prior.drinkableWater))return 0;
 return prior.priorExposureMinutes+last.minutes;
}
export function weatherExposurePlan(campaign:Campaign,weather:TravelWeather,minutes:number,
 context:Pick<WeatherExposureRequest,'exposed'|'drinkableWater'|'protectedByResistance'>){
 if(!Number.isInteger(minutes)||minutes<0||minutes>1440)throw Error('Invalid weather exposure duration.');
 const disadvantage=weather==='extreme-heat'&&heavyOrMediumArmor(campaign);
 const protectedFromHazard=!context.exposed||context.protectedByResistance||
  (weather==='extreme-heat'&&context.drinkableWater);
 const priorExposureMinutes=isExtremeWeather(weather)&&!protectedFromHazard?carriedExposureMinutes(campaign,weather,context):0;
 const count=isExtremeWeather(weather)&&!protectedFromHazard?
  Math.floor((priorExposureMinutes+minutes)/60)-Math.floor(priorExposureMinutes/60):0;
 return {disadvantage,priorExposureMinutes,DCs:Array.from({length:count},(_,i)=>
  weather==='extreme-cold'?10:5+Math.floor(priorExposureMinutes/60)+i)};
}
export function resolveWeatherExposure(campaign:Campaign,weather:TravelWeather,minutes:number,
 input?:WeatherExposureRequest):WeatherExposureRecord|undefined{
 if(!isExtremeWeather(weather)){
  if(input)throw Error('Weather saves are only required for extreme heat or cold.');
  return undefined;
 }
 if(!input||typeof input.exposed!=='boolean'||typeof input.drinkableWater!=='boolean'||
  typeof input.protectedByResistance!=='boolean'||!Array.isArray(input.rolls))
  throw Error('Extreme weather requires DM-confirmed exposure and verified saving throws.');
 const plan=weatherExposurePlan(campaign,weather,minutes,input);
 if(input.rolls.length!==plan.DCs.length)throw Error('Extreme weather requires one verified Constitution save per exposed hour.');
 const checks=plan.DCs.map((dc,i)=>{
  const r=input.rolls[i];
  if(!r||!die(r.d20)||(plan.disadvantage?!die(r.secondD20):r.secondD20!==undefined))
   throw Error('Extreme weather requires verified d20 rolls, including a second die for armor disadvantage.');
  const dice=plan.disadvantage?[r.d20,r.secondD20!]:[r.d20];
  const total=Math.min(...dice)+savingThrowModifier(campaign.character!,'con');
  return {dice,total,dc,success:total>=dc};
 });
 return {exposed:input.exposed,drinkableWater:input.drinkableWater,
  protectedByResistance:input.protectedByResistance,checks,priorExposureMinutes:plan.priorExposureMinutes,
  exhaustionGained:checks.filter(x=>!x.success).length};
}
export function validWeatherExposureRecord(weather:TravelWeather,minutes:number,value:unknown):value is WeatherExposureRecord{
 if(!isExtremeWeather(weather)||!value||typeof value!=='object'||Array.isArray(value))return false;
 const x=value as WeatherExposureRecord;
 if(typeof x.exposed!=='boolean'||typeof x.drinkableWater!=='boolean'||
  typeof x.protectedByResistance!=='boolean'||!Array.isArray(x.checks)||
  !Number.isInteger(x.exhaustionGained)||x.exhaustionGained<0||
  !Number.isInteger(x.priorExposureMinutes)||x.priorExposureMinutes<0||x.priorExposureMinutes>72000)return false;
 const expected=(!x.exposed||x.protectedByResistance||(weather==='extreme-heat'&&x.drinkableWater))
  ?0:Math.floor((x.priorExposureMinutes+minutes)/60)-Math.floor(x.priorExposureMinutes/60);
 if(x.checks.length!==expected||x.exhaustionGained!==x.checks.filter(r=>!r.success).length)return false;
 return x.checks.every((r,i)=>r&&Array.isArray(r.dice)&&r.dice.length>=1&&r.dice.length<=2&&
  r.dice.every(die)&&Number.isInteger(r.total)&&Number.isInteger(r.dc)&&
  r.dc===(weather==='extreme-cold'?10:5+Math.floor(x.priorExposureMinutes/60)+i)&&typeof r.success==='boolean'&&
  r.success===(r.total>=r.dc));
}

