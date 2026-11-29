import {describe,it,expect} from 'vitest';
import {newCampaign,isCampaign,type Campaign} from './campaign';
import {recruitPartyAlly,setPartyAllyActive} from './partyAllies';
import {previewPartyPractice,proposePartyPractice} from './partyPracticeEncounter';
import {assessEncounter2024,provisionalNpcEncounterAssessment} from './encounterPlanner2024';
import {startTacticalEncounter} from './tacticalCombat';
import {restorePracticeEncounter} from './practiceEncounterBridge';

const now='2026-11-29T12:00:00Z';
const imported=():Campaign=>{
 const c=newCampaign('Nighthawk party','party-trial',now);
 return {...c,characterIdentity:{name:'Nighthawk',classId:'rogue',speciesId:'elf',backgroundId:'wayfarer',
  draftId:'draft',pronouns:'',appearance:'',personality:'',backstory:''}};
};
const add=(c:Campaign,id:string,profile:'guard'|'scout'|'bandit')=>recruitPartyAlly(c,{id,name:id,profile},true,now);

describe('conservative NPC-supported encounter playtest',()=>{
 it('keeps PC-only official budgets intact and labels NPC support as provisional',()=>{
  const pc=assessEncounter2024([1],['goblin-warrior']);
  expect(pc.budget).toEqual({low:50,moderate:75,high:100});
  const party=provisionalNpcEncounterAssessment([1],['goblin-warrior'],['guard','scout']);
  expect(party.budget).toEqual({low:125,moderate:188,high:250});
  expect(party.warnings.join()).toContain('playtest heuristic');
  expect(party.warnings.join()).not.toContain('more than two enemies');
  expect(assessEncounter2024([1],['goblin-warrior'])).toEqual(pc);
 });
 it('uses only active conscious allies, never invented companion levels',()=>{
  let c=add(add(imported(),'ally-12345','guard'),'ally-23456','scout');
  const full=previewPartyPractice(c,'High','roadside-bandit','party-seed-42');
  expect(full.partySize).toBe(3);
  expect(full.xp).toBeLessThanOrEqual(full.budget);
  c=setPartyAllyActive(c,'ally-12345',false);
  const reduced=previewPartyPractice(c,'High','roadside-bandit','party-seed-42');
  expect(reduced.partySize).toBe(2);
  expect(reduced.budget).toBeLessThan(full.budget);
 });
 it('creates a real Adventure combat with deployed allies, and blocks duplicate proposals',()=>{
  const c=add(imported(),'ally-12345','guard');
  const proposed=proposePartyPractice(c,'Moderate','warehouse-vermin','party-seed-a1b2',now);
  const sc=proposed.adventureSession?.pendingEncounter?.scenario;
  expect(sc?.actors.length).toBeGreaterThan(0);
  expect(proposed.journal.at(-1)?.text).toContain('provisional');
  expect(isCampaign(JSON.parse(JSON.stringify(proposed)))).toBe(true);
  expect(restorePracticeEncounter(proposed)).toBe(proposed);
  const started=startTacticalEncounter(proposed,sc!.starts[0],faces=>faces===20?12:1);
  expect(started.companionEncounter?.phaseThree?.scenario.actors.filter(a=>a.side==='allies')).toHaveLength(1);
  expect(started.companionEncounter?.participants['ally-12345'].hp).toBe(11);
  expect(isCampaign(JSON.parse(JSON.stringify(started)))).toBe(true);
  expect(()=>proposePartyPractice(proposed,'Low','warehouse-vermin','party-seed-a1b3',now)).toThrow('Finish or decline');
 });
 it('supports solo practice and rejects invalid battlegrounds or unimported players',()=>{
  const c=imported();
  const next=proposePartyPractice(c,'Low','ruins-goblin-scouts','solo-seed-b12',now);
  expect(next.partyAllies).toBeUndefined();
  expect(next.adventureSession?.pendingEncounter?.scenario?.actors.every(a=>a.side==='enemies')).toBe(true);
  expect(()=>previewPartyPractice(c,'Low','wrong' as never,'test-seed')).toThrow();
  expect(()=>proposePartyPractice(newCampaign('No import'),'Low','warehouse-vermin','seed-1234')).toThrow();
 });
});
