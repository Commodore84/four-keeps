import {describe,it,expect} from 'vitest';
import {newCampaign,isCampaign} from './campaign';
import {makePartyCombatLabEncounter,makeCombatLabEncounter} from './combatLab';
import {startTacticalEncounter} from './tacticalCombat';
import {shouldRenderTacticalBattlefield} from '../app/encounterRouting';
import {restorePracticeEncounter} from './practiceEncounterBridge';

function source(){
 const base=newCampaign('Nighthawk Story','real-nighthawk','2026-11-30T13:00:00.000Z');
 return {...base,characterIdentity:{
  name:'Nighthawk',classId:'rogue',speciesId:'elf',backgroundId:'wayfarer',draftId:'test',
  pronouns:'',appearance:'',personality:'',backstory:''
 }};
}
describe('isolated Combat Lab four-member battles',()=>{
 it('retains the classic one-character combat route',()=>{
  const real=source();
  const solo=makeCombatLabEncounter('roadside-bandit','lab-solo-111',real);
  expect(solo.combat?.classicAdventure?.origin).toBe('dm');
  expect(shouldRenderTacticalBattlefield(solo)).toBe(false);
 });
 it('supports sizes two through four on the real shared tactical engine with no story mutation',()=>{
  const real=source(),before=structuredClone(real);
  for(const count of [2,3,4]){
   const lab=makePartyCombatLabEncounter('roadside-bandit','lab-party-111',real,count,'dm-generated',undefined,'2026-11-30T13:00:00Z');
   expect(lab.partyAllies).toHaveLength(count-1);
   expect(lab.partyAllies!.every(a=>a.active)).toBe(true);
   expect(lab.combat).toBeUndefined();
   expect(lab.combatLab?.originCampaignId).toBe(real.id);
   expect(restorePracticeEncounter(lab)).toBe(lab);
   expect(shouldRenderTacticalBattlefield(lab)).toBe(true);
   expect(isCampaign(JSON.parse(JSON.stringify(lab)))).toBe(true);
   const scenario=lab.adventureSession!.pendingEncounter!.scenario!;
   const started=startTacticalEncounter(lab,scenario.starts[0],()=>12);
   expect(started.companionEncounter!.phaseThree?.scenario.actors.filter(a=>a.side==='allies')).toHaveLength(count-1);
   expect(started.companionEncounter!.participants.nighthawk).toBeDefined();
   expect(started.combat).toBeUndefined();
   expect(shouldRenderTacticalBattlefield(started)).toBe(true);
   expect(isCampaign(JSON.parse(JSON.stringify(started)))).toBe(true);
  }
  expect(real).toEqual(before);
 },30000);
 it('respects lab custom profile count and rejects invalid party sizes',()=>{
  const real=source();
  const lab=makePartyCombatLabEncounter('warehouse-vermin','lab-custom-111',real,2,'custom',
   [{role:'support',approach:'reactive'}],'2026-11-30T13:00:00Z');
  expect(lab.partyAllies).toHaveLength(1);
  expect(lab.partyAllies?.[0]).toMatchObject({preferredRole:'support',temperamentMode:'custom'});
  expect(()=>makePartyCombatLabEncounter('warehouse-vermin','lab-1111',real,5)).toThrow();
 });
});
