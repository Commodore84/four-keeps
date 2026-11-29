import {describe,it,expect} from 'vitest';
import {newCampaign,isCampaign,type Campaign} from './campaign';
import {beginAdventureSession,proposeAdventureEncounter} from './adventureSession';
import {NPC_CLASS_IDS,NPC_CLASS_KITS,npcCombatProfile} from './npcClassKits';
import {CLASSES} from './creationClasses';
import {TACTICAL_PROFILES} from './combatScenario';
import {recruitPartyAlly,dismissPartyAlly,setPartyAllyActive,validPartyAllies} from './partyAllies';
import {previewPartyPractice} from './partyPracticeEncounter';
import {startTacticalEncounter,executeDmTactics,tacticalEndTurn} from './tacticalCombat';

const now='2026-11-29T00:00:00Z';
const make=()=>newCampaign('Class NPC playtest','npc-class',now);
const importRogue=():Campaign=>{
 const c=make();
 return {...c,characterIdentity:{name:'Nighthawk',classId:'rogue',speciesId:'elf',backgroundId:'wayfarer',draftId:'draft',pronouns:'',appearance:'',personality:'',backstory:''}};
};
describe('2024 player-selected class NPC companions',()=>{
 it('supports each and every 2024 PHB class as a verified NPC combat kit, never a generic guard alias',()=>{
  expect(NPC_CLASS_IDS).toEqual(CLASSES.map(c=>c.id));
  expect(NPC_CLASS_IDS).toHaveLength(12);
  for(const classId of NPC_CLASS_IDS){
   const kit=NPC_CLASS_KITS[classId],profile=npcCombatProfile(classId);
   expect(TACTICAL_PROFILES[profile]).toMatchObject({hp:kit.hp,ac:kit.ac,weapons:kit.weapons});
   const c=recruitPartyAlly(make(),{id:'ally-12345',name:'Selected '+classId,classId},true,now);
   expect(c.partyAllies?.[0]).toMatchObject({classId,level:1,profile,currentHp:kit.hp,maxHp:kit.hp});
   expect(validPartyAllies(c.partyAllies)).toBe(true);
   expect(validPartyAllies([{...c.partyAllies![0],classId:undefined,level:undefined}])).toBe(false);
   expect(validPartyAllies([{...c.partyAllies![0],classId,level:2}])).toBe(false);
   expect(isCampaign(JSON.parse(JSON.stringify(c)))).toBe(true);
   expect(kit.unimplemented.length).toBeGreaterThan(0);
  }
 });
 it('requires an actual player invitation and verified NPC willingness; does not recruit on class selection',()=>{
  const initial=make();
  expect(initial.partyAllies).toBeUndefined();
  expect(()=>recruitPartyAlly(initial,{id:'ally-12345',name:'Mara',classId:'cleric'},false,now)).toThrow('DM-confirmed');
  expect(initial.partyAllies).toBeUndefined();
  expect(()=>recruitPartyAlly(initial,{id:'ally-12345',name:'Mara',classId:'artificer' as never},true,now)).toThrow('Unknown');
  expect(()=>recruitPartyAlly(initial,{id:'ally-12345',name:'Mara',classId:'wizard',profile:'scout'},true,now)).toThrow('match');
  const joined=recruitPartyAlly(initial,{id:'ally-12345',name:'Mara',classId:'cleric'},true,now);
  expect(joined.partyAllies).toHaveLength(1);
  expect(dismissPartyAlly(joined,'ally-12345',true).partyAllies).toEqual([]);
  expect(()=>dismissPartyAlly(joined,'ally-12345',false)).toThrow('Confirm');
 });
 it('allows distinct class combinations, tracks individual decisions and prevents invalid duplicate identities',()=>{
  const first=recruitPartyAlly(make(),{id:'ally-12345',name:'Mara',classId:'cleric'},true,now);
  const second=recruitPartyAlly(first,{id:'ally-23456',name:'Kell',classId:'fighter'},true,now);
  const third=recruitPartyAlly(second,{id:'ally-34567',name:'Sol',classId:'wizard'},true,now);
  expect(third.partyAllies?.map(a=>a.classId)).toEqual(['cleric','fighter','wizard']);
  expect(()=>recruitPartyAlly(second,{id:'ally-45678',name:'Mara',classId:'ranger'},true,now)).toThrow('unique');
  expect(()=>recruitPartyAlly(third,{id:'ally-45678',name:'Fourth',classId:'barbarian'},true,now)).toThrow('party slot');
  const inactive=setPartyAllyActive(third,'ally-23456',false);
  expect(inactive.partyAllies?.find(a=>a.name==='Kell')?.active).toBe(false);
  expect(third.partyAllies?.find(a=>a.name==='Kell')?.active).toBe(true);
 });
 it('lets selected class NPC fight on the original map with class kit AC, HP and actions',()=>{
  let c=importRogue();
  c=recruitPartyAlly(c,{id:'ally-12345',name:'Mara',classId:'ranger'},true,now);
  const scenario={size:8,objective:'Practice',actors:[{id:'bandit-1',label:'Bandit',profile:'bandit' as const,side:'enemies' as const,square:{x:5,y:1}}],starts:[{x:1,y:1}],difficult:[],obstacles:[],cover:[],exits:[{x:0,y:1}]};
  c=beginAdventureSession(c,now);
  const ready=proposeAdventureEncounter(c,'Bandit','practice-1',now,scenario);
  const combat=startTacticalEncounter(ready,{x:1,y:1},()=>12);
  const ally=combat.companionEncounter!.participants['ally-12345'];
  expect(ally).toMatchObject({hp:12,maxHp:12,armorClass:14,actorKind:'party',faction:'allies'});
  expect(combat.companionEncounter!.phaseThree!.scenario.actors.find(a=>a.id==='ally-12345')?.profile).toBe('npc-ranger');
  let turn=combat;
  for(let i=0;i<3&&turn.companionEncounter!.order[turn.companionEncounter!.turnIndex]!=='ally-12345';i++){
   const active=turn.companionEncounter!.order[turn.companionEncounter!.turnIndex];
   turn=active==='nighthawk'?tacticalEndTurn(turn,()=>12):executeDmTactics(turn,[{kind:'end',actor:active}],()=>12);
  }
  expect(turn.companionEncounter!.order[turn.companionEncounter!.turnIndex]).toBe('ally-12345');
  const attacked=executeDmTactics(turn,[{kind:'attack',actor:'ally-12345',target:'bandit-1',weaponName:'Longbow'}],faces=>Math.min(12,faces));
  expect(attacked.companionEncounter!.phaseThree?.lastRoll?.actor).toBe('ally-12345');
  expect(attacked.companionEncounter!.phaseThree?.lastRoll?.damage).toBeGreaterThanOrEqual(0);
 });
 it('counts active class NPCs in provisional budgets without claiming full spellcasting',()=>{
  const player=importRogue(),cleric=recruitPartyAlly(player,{id:'ally-12345',name:'Mara',classId:'cleric'},true,now);
  const solo=previewPartyPractice(player,'Moderate','roadside-bandit','npc-2026-seed');
  const joined=previewPartyPractice(cleric,'Moderate','roadside-bandit','npc-2026-seed');
  expect(joined.partySize).toBe(2);
  expect(joined.budget).toBeGreaterThan(solo.budget);
  expect(joined.warnings.join()).toContain('heuristic');
  expect(NPC_CLASS_KITS.cleric.unimplemented).toContain('Complete spellbook');
 });
});
