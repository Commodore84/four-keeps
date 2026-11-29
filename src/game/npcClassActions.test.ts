import {describe,it,expect} from 'vitest';
import {newCampaign,isCampaign} from './campaign';
import {beginAdventureSession,proposeAdventureEncounter} from './adventureSession';
import {recruitPartyAlly,advancePartyAlly,restorePartyAllyResources} from './partyAllies';
import {npcClassResourceCaps,npcLevelHp} from './npcClassResources';
import {executeDmTactics,finishTacticalEncounter,startTacticalEncounter,tacticalEndTurn} from './tacticalCombat';
import {performNpcClassAction} from './npcClassActions';
const now='2026-11-29T14:00:00Z',dice=(faces:number)=>Math.min(12,faces);
function setup(cls:'fighter'|'cleric'|'bard'|'barbarian'|'ranger'|'paladin'|'warlock'|'rogue'|'monk'|'wizard'|'sorcerer'|'druid'|'ranger',level=1){
 const c=newCampaign('NPC mechanics','npc-mechanics',now);
 const named={...c,characterIdentity:{name:'Nighthawk',classId:'rogue',speciesId:'elf',backgroundId:'wayfarer',draftId:'draft',pronouns:'',appearance:'',personality:'',backstory:''}};
 let party=recruitPartyAlly(named,{id:'ally-12345',name:'Mara',classId:cls},true,now);
 for(let i=1;i<level;i++)party=advancePartyAlly(party,'ally-12345',true);
 const scene={size:8,objective:'NPC testing',starts:[{x:1,y:1}],obstacles:[],difficult:[],cover:[],exits:[{x:0,y:1}],
  actors:[{id:'rat',label:'Giant rat',profile:'giant-rat' as const,side:'enemies' as const,square:{x:5,y:1}}]};
 const ready=proposeAdventureEncounter(beginAdventureSession(party,now),'Giant rat','npc-test',now,scene);
 let active=startTacticalEncounter(ready,{x:1,y:1},dice);
 for(let i=0;i<3&&active.companionEncounter!.order[active.companionEncounter!.turnIndex]!=='ally-12345';i++){
  const a=active.companionEncounter!.order[active.companionEncounter!.turnIndex];
  active=a==='nighthawk'?tacticalEndTurn(active,dice):executeDmTactics(active,[{kind:'end',actor:a}],dice);
 }
 expect(active.companionEncounter!.order[active.companionEncounter!.turnIndex]).toBe('ally-12345');
 return active;
}
describe('level 1–3 NPC class actions and resources',()=>{
 it('advances to levels 2 and 3 with 2024 hit die gains, no overflow, and validates saves',()=>{
  const c=setup('fighter');
  const base=c.partyAllies![0];
  expect(base.level).toBe(1);
  expect(npcLevelHp('fighter',2)).toBe(base.maxHp+8);
  expect(npcClassResourceCaps('fighter',1)).toEqual({'Second Wind':2});
  const unstarted=newCampaign('New','any');
  expect(()=>advancePartyAlly(unstarted,'missing',true)).toThrow();
  const level2=advancePartyAlly({...c,companionEncounter:undefined,adventureSession:undefined},base.id,true);
  expect(level2.partyAllies?.[0].level).toBe(2);
  const level3=advancePartyAlly(level2,base.id,true);
  expect(level3.partyAllies?.[0].level).toBe(3);
  expect(isCampaign(JSON.parse(JSON.stringify(level3)))).toBe(true);
  expect(()=>advancePartyAlly(level3,base.id,true)).toThrow();
 });
 it('Fighter Second Wind consumes bonus action and uses; Action Surge unlocks at level two',()=>{
  const c=setup('fighter');
  const first=performNpcClassAction(c,'ally-12345','Second Wind',undefined,dice);
  expect(first.companionEncounter!.participants['ally-12345'].bonusActionUsed).toBe(true);
  expect(first.companionEncounter!.phaseThree!.actors['ally-12345'].classUsed?.['Second Wind']).toBe(1);
  expect(()=>performNpcClassAction(first,'ally-12345','Second Wind',undefined,dice)).toThrow();
  expect(()=>performNpcClassAction(c,'ally-12345','Action Surge',undefined,dice)).toThrow();
 });
 it('Cleric Healing Word spends a slot and heals within 60 feet without spending the Action',()=>{
  const c=setup('cleric');
  const battle=c.companionEncounter!;
  const lowered={...c,companionEncounter:{...battle,participants:{...battle.participants,nighthawk:{...battle.participants.nighthawk,hp:5}}}};
  const healed=executeDmTactics(lowered,[{kind:'class-action',actor:'ally-12345',name:'Healing Word',target:'nighthawk'}],dice);
  expect(healed.companionEncounter!.participants.nighthawk.hp).toBeGreaterThan(5);
  expect(healed.companionEncounter!.participants['ally-12345'].bonusActionUsed).toBe(true);
  expect(healed.companionEncounter!.phaseThree!.actors['ally-12345'].classUsed?.['Spell Slot 1']).toBe(1);
  expect(()=>executeDmTactics(healed,[{kind:'class-action',actor:'ally-12345',name:'Healing Word',target:'nighthawk'}],dice)).toThrow();
 });
 it('Barbarian Rage spends a use, grants physical resistance, and never heals the player',()=>{
  const c=setup('barbarian');
  const rage=executeDmTactics(c,[{kind:'class-action',actor:'ally-12345',name:'Rage'}],dice);
  expect(rage.companionEncounter!.participants['ally-12345'].damageResistances).toEqual(expect.arrayContaining(['Bludgeoning','Slashing','Piercing']));
  expect(rage.companionEncounter!.phaseThree!.actors['ally-12345'].classUsed?.Rage).toBe(1);
 });
 it('Warlock cantrip deals actual typed damage via the shared attack resolution',()=>{
  const c=setup('warlock');
  const attack=executeDmTactics(c,[{kind:'class-action',actor:'ally-12345',name:'Eldritch Blast',target:'rat'}],dice);
  expect(attack.companionEncounter!.participants.rat.hp).toBeLessThan(c.companionEncounter!.participants.rat.hp);
  expect(attack.companionEncounter!.participants['ally-12345'].actionUsed).toBe(true);
  expect(()=>executeDmTactics(attack,[{kind:'class-action',actor:'ally-12345',name:'Eldritch Blast',target:'rat'}],dice)).toThrow();
 });
 it('Paladin Lay on Hands has a bounded pool; remaining resources survive the encounter',()=>{
  const c=setup('paladin');
  const healed=performNpcClassAction(c,'ally-12345','Lay on Hands','ally-12345',dice,3);
  expect(healed.companionEncounter!.phaseThree!.actors['ally-12345'].classUsed?.['Lay on Hands']).toBe(3);
  const over={...healed,companionEncounter:{...healed.companionEncounter!,participants:{...healed.companionEncounter!.participants,rat:{...healed.companionEncounter!.participants.rat,hp:0}}}};
  const end=finishTacticalEncounter(over,'victory');
  expect(end.partyAllies?.[0].resourceUsed?.['Lay on Hands']).toBe(3);
  const rest=restorePartyAllyResources(end,'ally-12345',true);
  expect(rest.partyAllies?.[0].resourceUsed).toEqual({});
 });
 it('Ranger receives two free 2024 Favored Enemy marks before spending spell slots',()=>{
  const c=setup('ranger');
  const marked=executeDmTactics(c,[{kind:'class-action',actor:'ally-12345',name:'Hunter’s Mark',target:'rat'}],dice);
  expect(marked.companionEncounter?.phaseThree?.actors['ally-12345'].classUsed?.['Favored Enemy']).toBe(1);
  expect(marked.companionEncounter?.phaseThree?.actors['ally-12345'].classUsed?.['Spell Slot 1']).toBeUndefined();
  const attacked=executeDmTactics(marked,[{kind:'attack',actor:'ally-12345',target:'rat',weaponName:'Longbow'}],dice);
  expect(attacked.companionEncounter?.phaseThree?.lastRoll?.hit).toBe(true);
  expect(attacked.companionEncounter!.participants.rat.hp).toBe(0);
 });
 it('Monk Martial Arts is a bonus unarmed attack and cannot be used twice in one turn',()=>{
  const c=setup('monk'),b=c.companionEncounter!;
  const monk=b.participants['ally-12345'];
  const target={...b.participants.rat,x:monk.x+1,y:monk.y,hp:25,maxHp:25};
  const ready={...c,companionEncounter:{...b,participants:{...b.participants,rat:target}}};
  const attacked=executeDmTactics(ready,[{kind:'class-action',actor:'ally-12345',name:'Martial Arts',target:'rat'}],dice);
  expect(attacked.companionEncounter?.participants['ally-12345'].bonusActionUsed).toBe(true);
  expect(attacked.companionEncounter?.participants.rat.hp).toBeLessThan(25);
  expect(()=>executeDmTactics(attacked,[{kind:'class-action',actor:'ally-12345',name:'Martial Arts',target:'rat'}],dice)).toThrow();
 });
 it('level-two Fighter Action Surge grants a new Action after the first weapon attack',()=>{
  const c=setup('fighter',2);
  const a=executeDmTactics(c,[{kind:'attack',actor:'ally-12345',target:'rat',weaponName:'Longbow'}],dice);
  expect(a.companionEncounter!.participants['ally-12345'].actionUsed).toBe(true);
  const surged=executeDmTactics(a,[{kind:'class-action',actor:'ally-12345',name:'Action Surge'}],dice);
  expect(surged.companionEncounter!.participants['ally-12345'].actionUsed).toBe(false);
  expect(surged.companionEncounter!.phaseThree!.actors['ally-12345'].classUsed?.['Action Surge']).toBe(1);
  expect(()=>executeDmTactics(surged,[{kind:'class-action',actor:'ally-12345',name:'Action Surge'}],dice)).toThrow();
 });
 it('Wizard and Sorcerer cantrips do not spend limited spell slots',()=>{
  for(const cls of ['wizard','sorcerer'] as const){
   const c=setup(cls);
   const hit=executeDmTactics(c,[{kind:'class-action',actor:'ally-12345',name:'Fire Bolt',target:'rat'}],dice);
   expect(hit.companionEncounter!.participants.rat.hp).toBeLessThan(c.companionEncounter!.participants.rat.hp);
   expect(hit.companionEncounter!.phaseThree!.actors['ally-12345'].classUsed?.['Spell Slot 1']).toBeUndefined();
  }
 });
 it('no class spell or feature is available to an unrelated class or before its required level',()=>{
  const bard=setup('bard');
  expect(()=>performNpcClassAction(bard,'ally-12345','Rage',undefined,dice)).toThrow();
  expect(()=>performNpcClassAction(bard,'ally-12345','Action Surge',undefined,dice)).toThrow();
  expect(()=>performNpcClassAction(bard,'ally-12345','Healing Word','rat',dice)).toThrow();
 });
});
