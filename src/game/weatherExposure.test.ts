import {describe,it,expect} from 'vitest';
import {newCampaign,isCampaign} from './campaign';
import {beginAdventureSession,travelAdventure} from './adventureSession';
import {ITEM_BY_ID} from './creationEquipment';
import {resolveWildernessLeg,validWildernessState} from './wildernessTravel';
import {resolveWeatherExposure,weatherExposurePlan,type WeatherExposureRequest} from './weatherExposure';

const make=()=>beginAdventureSession(newCampaign('Weather test','weather-test','2026-11-29T00:00:00Z'));
const input=(d20=1):WeatherExposureRequest=>({exposed:true,drinkableWater:false,protectedByResistance:false,rolls:[{d20}]});
const stage=(weather:'extreme-cold'|'extreme-heat',exposure= input())=>({
 id:'weather-stage',to:'crossroads' as const,pace:'slow' as const,weather,exposure,
 now:'2026-11-29T01:00:00Z'
});
describe('2024 travel environmental exposure',()=>{
 it('enforces verified hourly cold saves and records actual Exhaustion, without duplicating on replay',()=>{
  const c=make();
  expect(weatherExposurePlan(c,'extreme-cold',60,input()).DCs).toEqual([10]);
  const next=resolveWildernessLeg(c,stage('extreme-cold'));
  expect(next.character?.exhaustionLevel).toBe(1);
  expect(next.wilderness?.legs.at(-1)?.exposure).toMatchObject({
   checks:[{dice:[1],dc:10,success:false}],exhaustionGained:1});
  expect(next.journal.at(-1)?.text).toContain('Weather exposure: 1 save(s)');
  expect(isCampaign(JSON.parse(JSON.stringify(next)))).toBe(true);
  expect(()=>resolveWildernessLeg(next,stage('extreme-cold'))).toThrow('already recorded');
 });
 it('skips heat saves with available drinking water, and skips either hazard when DM confirms shelter or resistance',()=>{
  const c=make();
  const water={...input(),drinkableWater:true,rolls:[]};
  const safe=resolveWildernessLeg(c,stage('extreme-heat',water));
  expect(safe.wilderness?.legs.at(-1)?.exposure?.checks).toEqual([]);
  expect(safe.character?.exhaustionLevel??0).toBe(0);
  const coldSafe=resolveWildernessLeg(c,stage('extreme-cold',{...input(),protectedByResistance:true,rolls:[]}));
  expect(coldSafe.character?.exhaustionLevel??0).toBe(0);
  const shelter=resolveWildernessLeg(c,stage('extreme-cold',{...input(),exposed:false,rolls:[]}));
  expect(shelter.wilderness?.legs.at(-1)?.exposure?.checks).toEqual([]);
 });
 it('uses the 2024 heat DC and requires disadvantage dice when wearing Medium/Heavy armor',()=>{
  const c=make();
  expect(weatherExposurePlan(c,'extreme-heat',60,input()).DCs).toEqual([5]);
  const armor=Object.entries(ITEM_BY_ID).find(([,a])=>a.category==='armor'&&a.armorGroup==='Medium');
  expect(armor).toBeTruthy();
  const [armorId,item]=armor!;
  const armored={...c,encounterLoadout:{armorId},
   inventoryLedger:{currency:{CP:0,SP:0,EP:0,GP:0,PP:0},gear:[{name:item.name,quantity:1}]}};
  expect(weatherExposurePlan(armored,'extreme-heat',60,input()).disadvantage).toBe(true);
  expect(()=>resolveWildernessLeg(armored,stage('extreme-heat'))).toThrow('second die');
  const done=resolveWildernessLeg(armored,stage('extreme-heat',{
   ...input(),rolls:[{d20:20,secondD20:1}]}));
  expect(done.wilderness?.legs.at(-1)?.exposure?.checks[0]?.dice).toEqual([20,1]);
  expect(done.character?.exhaustionLevel).toBe(1);
 });
 it('accumulates interrupted hourly boundaries across consecutive local travel legs',()=>{
  const c=make(),first=resolveWildernessLeg(c,{
   ...stage('extreme-heat'),pace:'normal' as const,exposure:{...input(),rolls:[]}
  });
  expect(first.wilderness?.legs[0]?.minutes).toBe(40);
  expect(first.wilderness?.legs[0]?.exposure?.checks).toEqual([]);
  const atJunction=travelAdventure(first,'crossroads','2026-11-29T01:00:00Z',true);
  expect(weatherExposurePlan(atJunction,'extreme-heat',60,input()).DCs).toEqual([5]);
  const second=resolveWildernessLeg(atJunction,{
   id:'second-heat-leg',to:'watchtower',pace:'normal',weather:'extreme-heat',
   exposure:input(1),now:'2026-11-29T02:00:00Z'
  });
  expect(second.wilderness?.legs.at(-1)?.exposure).toMatchObject({
   priorExposureMinutes:40,checks:[{dc:5,success:false}],exhaustionGained:1
  });
  expect(isCampaign(JSON.parse(JSON.stringify(second)))).toBe(true);
  const afterRest={...atJunction,elapsedMinutes:(atJunction.elapsedMinutes??0)+20};
  expect(weatherExposurePlan(afterRest,'extreme-heat',60,input()).priorExposureMinutes).toBe(0);
 });
 it('does not silently process snow or storm as extreme temperature',()=>{
  const c=make();
  expect(resolveWeatherExposure(c,'snow',120)).toBeUndefined();
  expect(()=>resolveWeatherExposure(c,'storm',60,input())).toThrow('only required');
  const state=resolveWildernessLeg(c,stage('extreme-cold')).wilderness!;
  const leg=state.legs[0];
  expect(validWildernessState({...state,legs:[{...leg,exposure:{...leg.exposure!,exhaustionGained:0}}]})).toBe(false);
 });
 it('rejects missing, forged, or surplus dice before mutating a campaign',()=>{
  const c=make();
  expect(()=>resolveWildernessLeg(c,{...stage('extreme-cold'),exposure:undefined})).toThrow('DM-confirmed');
  expect(()=>resolveWildernessLeg(c,stage('extreme-cold',{...input(),rolls:[]}))).toThrow('one verified');
  expect(()=>resolveWildernessLeg(c,stage('extreme-cold',{...input(),rolls:[{d20:21}]}))).toThrow('verified d20');
  expect(()=>resolveWildernessLeg(c,stage('extreme-heat',{...input(),rolls:[{d20:15},{d20:19}]}))).toThrow('one verified');
  expect(c.wilderness).toBeUndefined();
 });
});

