import {describe,expect,it} from 'vitest';
import {newCampaign,isCampaign} from './campaign';
import {recruitPartyAlly,setPartyAllyActive,setPartyAllyStandingOrder,restoreTravelingCompanions,withPartyAllies,savePartyBattleHealth} from './partyAllies';
import {partyAdventureContext,combatReadyCompanions,travelingCompanions} from './partyAdventure';
import {buildSoloEncounter} from './encounterDirector';
import {startTacticalEncounter,finishTacticalEncounter} from './tacticalCombat';

const time='2026-11-29T20:00:00Z';
const character=():import('./campaign').Campaign=>{
 const base=newCampaign('Four-member trial','party-4',time);
 return {...base,characterIdentity:{name:'Nighthawk',classId:'rogue',speciesId:'elf',backgroundId:'wayfarer',draftId:'trial',pronouns:'',appearance:'',personality:'',backstory:''}};
};
function four(){
 let c=character();
 c=recruitPartyAlly(c,{id:'ally-12345',name:'Kell',classId:'fighter'},true,time);
 c=recruitPartyAlly(c,{id:'ally-23456',name:'Mara',classId:'cleric'},true,time);
 c=recruitPartyAlly(c,{id:'ally-34567',name:'Tess',classId:'ranger'},true,time);
 return c;
}
describe('One player plus three DM-controlled NPC companions',()=>{
 it('maintains a durable four-member traveling roster and distinct reserve/combat-ready members',()=>{
  const c=four();
  expect(partyAdventureContext(c)).toMatchObject({
   player:{name:'Nighthawk',role:'player'},travelingCount:4,combatReadyCount:4,companionSlotsAvailable:0,maxPartySize:4
  });
  expect(travelingCompanions(c).map(a=>a.name)).toEqual(['Kell','Mara','Tess']);
  const reserve=setPartyAllyActive(c,'ally-23456',false);
  expect(partyAdventureContext(reserve).travelingCount).toBe(3);
  expect(combatReadyCompanions(reserve).map(a=>a.name)).toEqual(['Kell','Tess']);
  expect(partyAdventureContext(reserve).members.find(a=>a.name==='Mara')?.active).toBe(false);
  expect(isCampaign(JSON.parse(JSON.stringify(reserve)))).toBe(true);
  expect(()=>recruitPartyAlly(c,{id:'ally-45678',name:'Fourth',classId:'wizard'},true,time)).toThrow();
 });
 it('deploys all three NPCs beside the player into the original initiative engine and retains HP on victory',()=>{
  const c=four(),scenario=buildSoloEncounter('roadside-bandit','dasahi','four-member-battle').scenario;
  const withParty=withPartyAllies(c,scenario,scenario.starts[0]);
  const allies=withParty.actors.filter(a=>a.side==='allies');
  expect(allies).toHaveLength(3);
  expect(new Set(allies.map(a=>a.id)).size).toBe(3);
  expect(new Set([scenario.starts[0],...withParty.actors.map(a=>a.square)].map(p=>p.x+','+p.y)).size)
   .toBe(withParty.actors.length+1);
  const campaign={...c,adventureSession:{status:'exploring' as const,site:'frontier' as const,
   characterSource:'campaign-character' as const,visited:['frontier' as const],interactions:[],
   pendingEncounter:{enemyName:'Roadside bandits',actionId:'party-4-battle',scenario}}};
  const battle=startTacticalEncounter(campaign,scenario.starts[0]);
  const order=battle.companionEncounter!.order;
  expect(order).toContain('nighthawk');
  for(const npc of c.partyAllies!){
   expect(order).toContain(npc.id);
   expect(battle.companionEncounter!.participants[npc.id]).toMatchObject({
    hp:npc.maxHp,actorKind:'party',faction:'allies'
   });
  }
  const after=battle.companionEncounter!;
  const players=Object.fromEntries(Object.entries(after.participants).map(([id,actor])=>[id,{
   ...actor,hp:id==='ally-23456'?3:actor.faction==='enemies'?0:actor.hp
  }]));
  const done=finishTacticalEncounter({...battle,companionEncounter:{...after,participants:players}},'victory');
  expect(done.partyAllies?.map(a=>a.currentHp)).toEqual([12,3,12]);
  expect(isCampaign(JSON.parse(JSON.stringify(done)))).toBe(true);
  expect(savePartyBattleHealth(done).partyAllies).toEqual(done.partyAllies);
 },20000);
 it('persists bounded independent standing orders without changing active membership or combat resources',()=>{
  const c=four();
  const protectedKell=setPartyAllyStandingOrder(c,'ally-12345','protect');
  const scoutingTess=setPartyAllyStandingOrder(protectedKell,'ally-34567','scout');
  const context=partyAdventureContext(scoutingTess);
  expect(context.members.map(a=>a.standingOrder)).toEqual(['protect','balanced','scout']);
  expect(context.travelingCount).toBe(4);
  expect(isCampaign(JSON.parse(JSON.stringify(scoutingTess)))).toBe(true);
  expect(c.partyAllies?.[0].standingOrder).toBeUndefined();
  expect(()=>setPartyAllyStandingOrder(c,'ally-12345','attack-everyone' as never)).toThrow('standing order');
  expect(()=>setPartyAllyStandingOrder(c,'ally-unknown','support')).toThrow('Unknown party member');
  expect(isCampaign({...scoutingTess,partyAllies:scoutingTess.partyAllies!.map(a=>a.id==='ally-12345'?{...a,standingOrder:'invalid' as never}:a)})).toBe(false);
  const inBattle={...scoutingTess,adventureSession:{status:'encounter' as const,site:'frontier' as const,characterSource:'campaign-character' as const,visited:['frontier' as const],interactions:[]}};
  expect(()=>setPartyAllyStandingOrder(inBattle,'ally-12345','support')).toThrow('between encounters');
 });
 it('recovers class resources for traveling NPCs together, excluding reserves and requiring a confirmed rest',()=>{
  const c=four(),party=c.partyAllies!.map((a,i)=>({...a,
   resourceUsed:i===0?{'Second Wind':2}:i===1?{'Spell Slot 1':1}:{'Favored Enemy':1}
  }));
  const used={...c,partyAllies:party};
  const reserve=setPartyAllyActive(used,'ally-34567',false);
  expect(()=>restoreTravelingCompanions(reserve,'short',false)).toThrow('confirm');
  const short=restoreTravelingCompanions(reserve,'short',true);
  expect(short.partyAllies?.[0].resourceUsed?.['Second Wind']).toBe(1);
  expect(short.partyAllies?.[1].resourceUsed?.['Spell Slot 1']).toBe(1);
  expect(short.partyAllies?.[2].resourceUsed?.['Favored Enemy']).toBe(1);
  const long=restoreTravelingCompanions(short,'long',true);
  expect(long.partyAllies?.[0].resourceUsed).toEqual({});
  expect(long.partyAllies?.[1].resourceUsed).toEqual({});
  expect(long.partyAllies?.[2].resourceUsed?.['Favored Enemy']).toBe(1);
  expect(isCampaign(JSON.parse(JSON.stringify(long)))).toBe(true);
 });
});
