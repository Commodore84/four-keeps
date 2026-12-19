import {describe,it,expect} from 'vitest';
import {newCampaign,awardExperience,isCampaign} from './campaign';
import {recruitPartyAlly,dismissPartyAlly,setPartyAllyActive,syncPermanentParty,advancePartyAlly,updatePartyAllyHp} from './partyAllies';
import {createBackup,parseBackup} from './backup';
import {TACTICAL_PROFILES} from './combatScenario';
import {recordAdvancementRest,advancementStatus} from './advancementEligibility';

const base=()=>newCampaign('Unified XP','unified-xp','2026-12-17T00:00:00.000Z');
describe('V52 unified player-led XP and membership',()=>{
 it('records distinct awards with reason, source, event ID and timestamp; prevents replay',()=>{
  let c=base();
  c=awardExperience(c,200,'Victory','combat-1','combat','2026-12-17T01:00:00Z');
  c=awardExperience(c,150,'Quest','quest-xp-first','quest','2026-12-17T02:00:00Z');
  const copy=JSON.parse(JSON.stringify(c));
  expect(c.xp).toBe(350);
  expect(c.xpAwards).toMatchObject([{amount:200,eventId:'combat-1',source:'combat',timestamp:'2026-12-17T01:00:00Z'},{amount:150,eventId:'quest-xp-first',source:'quest'}]);
  expect(awardExperience(c,999,'Replay','combat-1')).toBe(c);
  expect(isCampaign(copy)).toBe(true);
 });
 it('retains historical XP even without matching award entries',()=>{
  const old={...base(),xp:700,xpAwards:[{id:'legacy-1',amount:100,reason:'Old fight'}]};
  const next=awardExperience(old,50,'New fight','combat-2');
  expect(next.xp).toBe(750);
  expect(next.xpAwards?.[0]).toMatchObject({source:'legacy',eventId:'legacy-1'});
  expect(isCampaign(JSON.parse(JSON.stringify(next)))).toBe(true);
 });
 it('permanent companions follow earned XP while away and rejoin without a duplicate',()=>{
  let c=awardExperience(base(),300,'First','first');
  c=recruitPartyAlly(c,{id:'ally-abcde',name:'Tess',classId:'fighter'},true);
  expect(c.partyAllies?.[0]).toMatchObject({xp:300,partyLevel:1,membership:'permanent'});
  c=setPartyAllyActive(c,'ally-abcde',false);
  c=awardExperience(c,600,'Second','second');
  expect(c.partyAllies?.[0].xp).toBe(900);
  c=dismissPartyAlly(c,'ally-abcde',true);
  expect(c.partyAllies).toEqual([]);
  expect(c.departedPartyAllies).toHaveLength(1);
  c=awardExperience(c,100,'Third','third');
  c=recruitPartyAlly(c,{id:'ally-abcde',name:'Tess',classId:'fighter'},true);
  expect(c.partyAllies?.[0].xp).toBe(1000);
  expect(c.partyAllies).toHaveLength(1);
  expect(c.departedPartyAllies).toHaveLength(0);
  expect(isCampaign(JSON.parse(JSON.stringify(c)))).toBe(true);
 });
 it('preserves more historical departures than there are active party slots',()=>{
  let c=base();
  for(let i=0;i<5;i++){
   const id='ally-'+String(i+10000);
   c=recruitPartyAlly(c,{id,name:'Guard '+i,profile:'guard'},true);
   c=dismissPartyAlly(c,id,true);
  }
  expect(c.partyAllies).toHaveLength(0);
  expect(c.departedPartyAllies).toHaveLength(5);
  expect(isCampaign(JSON.parse(JSON.stringify(c)))).toBe(true);
 });
 it('temporary guards keep independent stats and XP',()=>{
  let c=recruitPartyAlly(base(),{id:'ally-abcde',name:'Guard',profile:'guard',membership:'escort'},true);
  c=awardExperience(c,350,'Combat','combat-3');
  expect(c.partyAllies?.[0]).toMatchObject({xp:0,maxHp:11,membership:'escort'});
  expect(c.partyAllies?.[0].partyLevel).toBeUndefined();
 });
 it('eligibility does not grant player or permanent companion level before approved advancement',()=>{
  let c=recruitPartyAlly(base(),{id:'ally-abcde',name:'Tess',classId:'fighter'},true);
  c=awardExperience(c,900,'Many adventures','many');
  expect(c.character?.level).toBe(1);
  expect(c.partyAllies?.[0].level).toBe(1);
  expect(advancementStatus(c).target).toBe(3);
  c=recordAdvancementRest(c,480);
  expect(advancementStatus(c).rested).toBe(true);
  expect(c.partyAllies?.[0].level).toBe(1);
  const synced=syncPermanentParty({...c,character:{...c.character!,level:2}},2);
  expect(synced.partyAllies?.[0]).toMatchObject({level:2,partyLevel:2});
  const unsupported=syncPermanentParty({...synced,character:{...synced.character!,level:4}},4);
  expect(unsupported.partyAllies?.[0]).toMatchObject({partyLevel:4,level:2,mechanicsPending:true});
 });
 it('retains previously earned class mechanics, resources and injuries through legacy backup hydration',()=>{
  let c=recruitPartyAlly(base(),{id:'ally-abcde',name:'Tess',classId:'fighter',membership:'temporary'},true);
  c=advancePartyAlly(c,'ally-abcde',true);
  c=advancePartyAlly(c,'ally-abcde',true,'champion');
  c={...c,partyAllies:c.partyAllies!.map(a=>({...a,membership:undefined,resourceUsed:{'Action Surge':1},currentHp:0}))};
  const restored=parseBackup(JSON.stringify(createBackup(c)));
  expect(restored.partyAllies![0]).toMatchObject({level:3,partyLevel:1,subclassId:'champion',resourceUsed:{'Action Surge':1},currentHp:0});
  expect(isCampaign(restored)).toBe(true);
 });
 it('rejoins by established identity even if an invitation supplies a fresh ID, preserving defeat and rejecting full parties',()=>{
  let c=recruitPartyAlly(base(),{id:'ally-abcde',name:'Tess',classId:'fighter'},true);
  c=updatePartyAllyHp(c,'ally-abcde',0,true);
  c=dismissPartyAlly(c,'ally-abcde',true);
  const archived=c;
  for(let i=0;i<3;i++)c=recruitPartyAlly(c,{id:'ally-'+String(10000+i),name:'Guard '+i,profile:'guard'},true);
  expect(()=>recruitPartyAlly(c,{id:'ally-fresh',name:'Tess',classId:'fighter'},true)).toThrow('party slot');
  c=recruitPartyAlly(archived,{id:'ally-fresh',name:'tess',classId:'fighter'},true);
  expect(c.partyAllies![0]).toMatchObject({id:'ally-abcde',active:false,currentHp:0});
  expect(c.departedPartyAllies).toEqual([]);
  expect(isCampaign(c)).toBe(true);
 });
 it('preserves the existing class equipment kit and spent resources across departure, backup and rejoin',()=>{
  let c=recruitPartyAlly(base(),{id:'ally-abcde',name:'Tess',classId:'fighter'},true);
  c=syncPermanentParty({...c,character:{...c.character!,level:2}});
  c=updatePartyAllyHp(c,'ally-abcde',5,true);
  c={...c,partyAllies:c.partyAllies!.map(a=>({...a,resourceUsed:{'Action Surge':1,'Second Wind':1}}))};
  const before=c.partyAllies![0];
  const equipment=TACTICAL_PROFILES[before.profile];
  expect(equipment.weapons.map(w=>w.name)).toEqual(['Longsword','Longbow']);
  expect(isCampaign(c)).toBe(true);
  c=dismissPartyAlly(c,before.id,true);
  c=parseBackup(JSON.stringify(createBackup(c)));
  expect(c.departedPartyAllies![0]).toEqual({...before,active:false});
  c=awardExperience(c,300,'While away','while-away');
  c=recruitPartyAlly(c,{id:'ally-fresh',name:'tess',classId:'fighter'},true);
  const after=c.partyAllies![0];
  expect(after).toEqual({...before,xp:300});
  expect(TACTICAL_PROFILES[after.profile]).toEqual(equipment);
  expect(c.departedPartyAllies).toEqual([]);
  expect(isCampaign(c)).toBe(true);
 });
 it('catches up supported levels and permits subclass choices only after the player has advanced',()=>{
  let c=recruitPartyAlly(base(),{id:'ally-abcde',name:'Tess',classId:'fighter'},true);
  expect(()=>advancePartyAlly(c,'ally-abcde',true)).toThrow('follow the player');
  c=syncPermanentParty({...c,character:{...c.character!,level:3}});
  expect(c.partyAllies![0]).toMatchObject({level:2,partyLevel:3,mechanicsPending:true});
  c=advancePartyAlly(c,'ally-abcde',true,'champion');
  expect(c.partyAllies![0]).toMatchObject({level:3,partyLevel:3,mechanicsPending:false,subclassId:'champion'});
  expect(isCampaign(c)).toBe(true);
 });
});
