import {describe,it,expect} from 'vitest';
import {newCampaign,isCampaign} from './campaign';
import {beginAdventureSession,travelAdventure} from './adventureSession';
import {resolveWildernessLeg,travelPreview,wildernessRoute,validWildernessState,forcedMarchSaveDCs} from './wildernessTravel';
const make=()=>beginAdventureSession(newCampaign('Wilderness tests','wilderness-test','2026-11-29T00:00:00Z'));
const stage=(overrides:Partial<Parameters<typeof resolveWildernessLeg>[1]>={})=>({
 id:'journey-001',to:'crossroads' as const,pace:'normal' as const,weather:'clear' as const,
 now:'2026-11-29T01:00:00Z',...overrides
});
describe('2024 wilderness pace and terrain rules',()=>{
 it('uses official pace speeds, terrain caps and good-road exemptions',()=>{
  expect(travelPreview('frontier','crossroads','fast').minutes).toBe(30);
  expect(travelPreview('frontier','crossroads','normal').minutes).toBe(40);
  expect(travelPreview('frontier','crossroads','slow').minutes).toBe(60);
  expect(travelPreview('crossroads','watchtower','fast').minutes).toBe(45);
  expect(()=>travelPreview('crossroads','watchtower','fast',true)).toThrow('maximum');
  expect(travelPreview('crossroads','watchtower','slow',true).navigationDC).toBe(15);
  expect(wildernessRoute('watchtower','crossroads')?.terrain).toBe('Forest');
 });
 it('updates time, a verified location only on success, and persisted journey history',()=>{
  const c=make(),next=resolveWildernessLeg(c,stage());
  expect(next.elapsedMinutes).toBe(40);
  expect(next.adventureSession?.site).toBe('frontier');
  expect(next.wilderness?.legs[0]).toMatchObject({arrived:true,terrain:'Grassland',minutes:40,from:'frontier',to:'crossroads'});
  const advanced=travelAdventure(next,'crossroads',stage().now,true);
  expect(advanced.adventureSession?.site).toBe('crossroads');
  expect(advanced.elapsedMinutes).toBe(40);
  expect(JSON.parse(JSON.stringify(advanced)).wilderness.legs[0].arrived).toBe(true);
  expect(isCampaign(JSON.parse(JSON.stringify(advanced)))).toBe(true);
  expect(()=>travelAdventure(c,'crossroads',stage().now,true)).toThrow('verified completed travel');
 });
 it('preserves DM conversation travel but charges appropriate elapsed time on a known road',()=>{
  const c=make(),next=travelAdventure(c,'crossroads','2026-11-29T01:00:00Z');
  expect(next.elapsedMinutes).toBe(40);
  expect(next.wilderness?.legs.at(-1)).toMatchObject({arrived:true,goodRoad:true});
  expect(next.location).toBe('Old Crossroads');
 });
 it('off-road failure consumes time but does not move a character',()=>{
  const c=make(),r=stage({offRoad:true,navigation:{d20:1,secondD20:2},id:'lost-stage',pace:'normal'});
  const next=resolveWildernessLeg(c,r);
  expect(next.adventureSession?.site).toBe('frontier');
  expect(next.elapsedMinutes).toBe(40);
  expect(next.wilderness?.legs.at(-1)?.navigation).toMatchObject({success:false,dice:[1,2]});
  expect(()=>resolveWildernessLeg(next,r)).toThrow('already recorded');
  expect(()=>travelAdventure(next,'crossroads',r.now,true)).toThrow('verified completed travel');
 });
 it('slow pace has navigation advantage and fast pace imposes disadvantage',()=>{
  const slow=resolveWildernessLeg(make(),stage({offRoad:true,pace:'slow',navigation:{d20:1,secondD20:19}}));
  const fast=resolveWildernessLeg(make(),stage({offRoad:true,pace:'fast',navigation:{d20:19,secondD20:1}}));
  expect(slow.wilderness?.legs[0].navigation?.success).toBe(true);
  expect(fast.wilderness?.legs[0].navigation?.success).toBe(false);
 });
 it('foraging follows terrain Survival DC, adds found rations and refills only an owned waterskin',()=>{
  const c={...make(),inventoryLedger:{currency:{CP:0,SP:0,EP:0,GP:0,PP:0},gear:[
   {name:'Rations',quantity:2},{name:'Waterskin',quantity:1} ]},waterskinPints:1};
  const next=resolveWildernessLeg(c,stage({forage:{d20:18,secondD20:18,foodD6:4,waterD6:3}}));
  expect(next.wilderness?.legs.at(-1)?.foraging).toMatchObject({success:true,foodPounds:5,waterGallons:4});
  expect(next.inventoryLedger?.gear.find(g=>g.name==='Rations')?.quantity).toBe(7);
  expect(next.waterskinPints).toBe(4);
  expect(()=>resolveWildernessLeg(next,stage({id:'forage-twice',forage:{d20:18,secondD20:18,foodD6:5,waterD6:6}}))).toThrow('one foraging attempt per day');
 });
 it('foraging failure never awards supplies and cannot create an unowned waterskin',()=>{
  const next=resolveWildernessLeg(make(),stage({forage:{d20:1,secondD20:1,foodD6:6,waterD6:6}}));
  expect(next.wilderness?.legs[0].foraging).toMatchObject({success:false,foodPounds:0,waterGallons:0});
  expect(next.waterskinPints).toBeUndefined();
 });
 it('rejects malformed or duplicate persistent wilderness stages on save validation',()=>{
  const state=resolveWildernessLeg(make(),stage()).wilderness!;
  expect(validWildernessState(state)).toBe(true);
  expect(validWildernessState({...state,legs:[...state.legs,...state.legs]})).toBe(false);
  expect(validWildernessState({...state,legs:[{...state.legs[0],navigation:{dice:[21,3],total:99,dc:5,success:true}}]})).toBe(false);
  expect(validWildernessState({...state,pace:'teleport'})).toBe(false);
 });
 it('requires and records Constitution saving throws for hours past eight, applying Exhaustion on failure',()=>{
  const c=make(),leg=resolveWildernessLeg(c,stage({pace:'slow'})).wilderness!.legs[0];
  const history=Array.from({length:8},(_,i)=>({...leg,id:'historical-'+i}));
  const established={...c,elapsedMinutes:480,wilderness:{pace:'slow' as const,weather:'clear' as const,legs:history}};
  expect(forcedMarchSaveDCs(established,60)).toEqual([11]);
  expect(()=>resolveWildernessLeg(established,stage({pace:'slow'}))).toThrow('Constitution saving throws');
  const done=resolveWildernessLeg(established,stage({pace:'slow',forcedMarchRolls:[1]}));
  expect(done.wilderness?.legs.at(-1)?.forcedMarch).toMatchObject([{die:1,dc:11,success:false}]);
  expect(done.character?.exhaustionLevel).toBe(1);
  expect(done.character?.conditions).toContain('Exhaustion');
  expect(isCampaign(JSON.parse(JSON.stringify(done)))).toBe(true);
  const passed=resolveWildernessLeg(established,stage({pace:'slow',forcedMarchRolls:[20]}));
  expect(passed.character?.exhaustionLevel??0).toBe(0);
  expect(()=>resolveWildernessLeg(established,stage({pace:'slow',forcedMarchRolls:[21]}))).toThrow('verified Constitution');
 });
 it('fails closed for invalid rolls, forged routes, weather and duplicate stages',()=>{
  const c=make();
  expect(()=>resolveWildernessLeg(c,stage({offRoad:true}))).toThrow('verified Survival roll');
  expect(()=>resolveWildernessLeg(c,stage({offRoad:true,navigation:{d20:21,secondD20:10}}))).toThrow('two verified');
  expect(()=>resolveWildernessLeg(c,stage({to:'watchtower'}))).toThrow('directly connected');
  expect(()=>resolveWildernessLeg(c,stage({pace:'fly' as never}))).toThrow();
  expect(()=>resolveWildernessLeg(c,stage({weather:'hailstorm' as never}))).toThrow();
  expect(()=>resolveWildernessLeg(c,stage({navigation:{d20:15,secondD20:15}}))).toThrow('only required');
 });
});

it('applies Rogue Reliable Talent and exhaustion to Survival and blocks unresolved actions',()=>{
 const base=make(),c={...base,character:{...base.character!,classId:'rogue',level:11,proficiencyBonus:4,proficientSkills:['Survival' as const],expertiseSkills:['Survival' as const],exhaustionLevel:2}};
 const next=resolveWildernessLeg(c,stage({offRoad:true,navigation:{d20:1,secondD20:2}}));
 expect(next.wilderness?.legs.at(-1)?.navigation).toMatchObject({total:15,success:true});
 for(const blocked of [{...c,pendingTrapSave:{} as never},{...c,adventureSession:{...c.adventureSession!,pendingEncounter:{enemyName:'Bandits',actionId:'pending'}}},{...c,character:{...c.character,currentHitPoints:0}}]){
  expect(()=>resolveWildernessLeg(blocked,stage())).toThrow();
 }
});
it('leaving the shop closes transient commerce without losing owned inventory or stock',()=>{
 const c={...make(),merchantShopOpen:true,merchantBrowseOffer:true,merchantShopType:'general' as const,merchantStockRemaining:{rations:2},inventoryLedger:{currency:{CP:3,SP:0,EP:0,GP:5,PP:0},gear:[{name:'Rations',quantity:2}]}};
 const next=travelAdventure(c,'crossroads');
 expect(next.merchantShopOpen).toBe(false);expect(next.merchantBrowseOffer).toBe(false);
 expect(next.inventoryLedger).toEqual(c.inventoryLedger);expect(next.merchantStockRemaining).toEqual(c.merchantStockRemaining);
 expect(travelAdventure(next,'frontier').merchantShopOpen).toBe(false);
});
