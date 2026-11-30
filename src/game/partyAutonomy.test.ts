import {describe,it,expect} from 'vitest';
import {newCampaign,isCampaign} from './campaign';
import {recruitPartyAlly,setPartyAllyActive,setPartyAllyTemperament} from './partyAllies';
import {partyInteractionBrief,npcDecisionBrief} from './partyAutonomy';
import {buildSoloEncounter} from './encounterDirector';
import {startTacticalEncounter,executeDmTactics} from './tacticalCombat';
const now='2026-11-30T11:00:00.000Z';
function campaign(){
 let c=newCampaign('Autonomy trial','autonomy-trial',now);
 c={...c,characterIdentity:{name:'Nighthawk',classId:'rogue',speciesId:'elf',backgroundId:'wayfarer',draftId:'autonomy',pronouns:'',appearance:'',personality:'',backstory:''}};
 for(const [id,name,cls] of [['ally-12345','Kell','fighter'],['ally-23456','Mara','cleric'],['ally-34567','Tess','ranger']] as const)
  c=recruitPartyAlly(c,{id,name,classId:cls},true,now);
 c=setPartyAllyTemperament(c,'ally-23456','custom',{proactive:15,risk:25,independent:70});
 return c;
}
function encounter(){
 const c=campaign(),scenario=buildSoloEncounter('roadside-bandit','dasahi','autonomy-battle').scenario;
 const ready={...c,adventureSession:{status:'exploring' as const,site:'frontier' as const,
  characterSource:'campaign-character' as const,visited:['frontier' as const],interactions:[],
  pendingEncounter:{enemyName:'Roadside bandits',actionId:'autonomy',scenario}}};
 return startTacticalEncounter(ready,scenario.starts[0]);
}
describe('independent four-member party decision support',()=>{
 it('provides the active companion with live turn economy, wounds, resources and nearby threats',()=>{
  const c=encounter(),battle=c.companionEncounter!;
  const turn=battle.order.indexOf('ally-23456');
  expect(turn).toBeGreaterThanOrEqual(0);
  const game={...c,companionEncounter:{...battle,turnIndex:turn}};
  const brief=npcDecisionBrief(game);
  expect(brief).toMatchObject({actorId:'ally-23456',actorName:'Mara',side:'allies',
   currentHp:c.partyAllies![1].maxHp,maxHp:c.partyAllies![1].maxHp,
   actionAvailable:true,bonusActionAvailable:true,
   companion:{classId:'cleric',level:1,temperament:{proactive:15,risk:25,independent:70}}});
  expect(brief?.allies.map(a=>a.id).sort()).toEqual(['ally-12345','ally-34567','nighthawk']);
  expect(brief?.threats.length).toBeGreaterThan(0);
  expect(brief?.threats.every(t=>t.distanceFeet>=0)).toBe(true);
  expect(brief?.weapons.length).toBeGreaterThan(0);
  expect(brief?.classResources).toBeDefined();
  expect(isCampaign(JSON.parse(JSON.stringify(game)))).toBe(true);
  const spent={...game,companionEncounter:{...game.companionEncounter!,participants:{
   ...battle.participants,'ally-23456':{...battle.participants['ally-23456'],hp:4,
    actionUsed:true,bonusActionUsed:true,movementSpentFeet:20}
  }}};
  const limited=npcDecisionBrief(spent);
  expect(limited).toMatchObject({currentHp:4,actionAvailable:false,bonusActionAvailable:false,movementLeftFeet:10});
 },25000);
 it('resolves an independent cleric healing decision in the original four-character engine',()=>{
  const c=encounter(),battle=c.companionEncounter!;
  const index=battle.order.indexOf('ally-23456');
  const partyTurn={...c,companionEncounter:{...battle,turnIndex:index,
   participants:{...battle.participants,nighthawk:{...battle.participants.nighthawk,hp:5}}}};
  const before=battle.participants;
  expect(npcDecisionBrief(partyTurn)?.allies.some(a=>a.id==='nighthawk'&&a.hp===5)).toBe(true);
  const cast=executeDmTactics(partyTurn,[{kind:'class-action',actor:'ally-23456',
   name:'Healing Word',target:'nighthawk'},{kind:'end',actor:'ally-23456'}],faces=>Math.min(4,faces));
  const done=cast.companionEncounter!;
  expect(done.participants.nighthawk.hp).toBeGreaterThan(5);
  expect(done.participants['ally-12345'].hp).toBe(before['ally-12345'].hp);
  expect(done.participants['ally-34567'].hp).toBe(before['ally-34567'].hp);
  expect(done.phaseThree!.actors['ally-23456'].classUsed?.['Spell Slot 1']).toBe(1);
  expect(done.order[done.turnIndex]).not.toBe('ally-23456');
  expect(()=>executeDmTactics(partyTurn,[{kind:'class-action',actor:'nighthawk',name:'Healing Word',target:'nighthawk'}],faces=>Math.min(4,faces))).toThrow();
  expect(isCampaign(JSON.parse(JSON.stringify(cast)))).toBe(true);
 },25000);
 it('never presents a player turn or inactive tactical state as an NPC decision',()=>{
  const c=encounter(),battle=c.companionEncounter!;
  expect(npcDecisionBrief({...c,companionEncounter:{...battle,turnIndex:battle.order.indexOf('nighthawk')}})).toBeNull();
  expect(npcDecisionBrief(campaign())).toBeNull();
 },25000);
 it('narrates only existing traveling and conscious companions, with saved history rather than invented personality',()=>{
  let c=campaign();
  c={...c,journal:[...c.journal,
   {id:'f1',kind:'system' as const,createdAt:now,text:'Mara defended Kell at the old bridge.'},
   {id:'f2',kind:'dm' as const,createdAt:now,text:'The clouds gather over the pass.'}]};
  const read=partyInteractionBrief(c);
  expect(read.companions.map(a=>a.name)).toEqual(['Kell','Mara','Tess']);
  expect(read.recentCompanionEvents).toEqual(['Mara defended Kell at the old bridge.']);
  const inactive=partyInteractionBrief(setPartyAllyActive(c,'ally-23456',false));
  expect(inactive.companions.map(a=>a.name)).toEqual(['Kell','Tess']);
  expect(inactive.recentCompanionEvents).toEqual(['Mara defended Kell at the old bridge.']);
  expect(inactive.note).toContain('Reserve NPCs');
 });
});
