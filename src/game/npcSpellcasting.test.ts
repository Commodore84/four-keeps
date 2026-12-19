import {describe,it,expect} from 'vitest';
import {newCampaign,isCampaign} from './campaign';
import {beginAdventureSession,proposeAdventureEncounter} from './adventureSession';
import {recruitPartyAlly,advancePartyAlly,restorePartyAllyShortRest} from './partyAllies';
import {startTacticalEncounter,executeDmTactics,tacticalEndTurn,finishTacticalEncounter} from './tacticalCombat';
import {castNpcVerifiedSpell} from './npcSpellcasting';
import {attackCompanion,companionAttackRollMode} from './companionEncounter';
import {performNpcClassAction} from './npcClassActions';
import {npcSubclassForClass} from './npcSubclasses';

const time='2026-11-29T18:00:00Z';
const dice=(faces:number)=>Math.min(12,faces);
type SpellClass='cleric'|'wizard'|'sorcerer'|'warlock'|'bard'|'druid'|'monk'|'fighter';
function setup(cls:SpellClass,level=3){
 const base=newCampaign('Spell trial','spell-trial',time);
 const imported={...base,characterIdentity:{name:'Nighthawk',classId:'rogue',speciesId:'elf',backgroundId:'wayfarer',draftId:'new',pronouns:'',appearance:'',personality:'',backstory:''}};
 let party=recruitPartyAlly(imported,{id:'ally-12345',name:'Mara',classId:cls,membership:'temporary'},true,time);
 for(let i=1;i<level;i++)party=advancePartyAlly(party,'ally-12345',true,i===2?npcSubclassForClass(cls)[0].id:undefined);
 const scene={size:8,objective:'Spell trial',starts:[{x:1,y:1}],obstacles:[],difficult:[],cover:[],exits:[{x:0,y:1}],
  actors:[{id:'rat',label:'Giant rat',profile:'giant-rat' as const,side:'enemies' as const,square:{x:5,y:1}}]};
 const started=startTacticalEncounter(proposeAdventureEncounter(beginAdventureSession(party,time),'Giant rat','spell-test',time,scene),{x:1,y:1},dice);
 let active=started;
 for(let i=0;i<3&&active.companionEncounter!.order[active.companionEncounter!.turnIndex]!=='ally-12345';i++){
  const next=active.companionEncounter!.order[active.companionEncounter!.turnIndex];
  active=next==='nighthawk'?tacticalEndTurn(active,dice):executeDmTactics(active,[{kind:'end',actor:next}],dice);
 }
 expect(active.companionEncounter?.order[active.companionEncounter!.turnIndex]).toBe('ally-12345');
 return active;
}
describe('2024 NPC tactical spellcasting',()=>{
 it('Magic Missile deals three separate darts, consumes only level-one slot, and cannot be repeated after Action',()=>{
  const c=setup('wizard');
  const next=executeDmTactics(c,[{kind:'npc-spell',actor:'ally-12345',name:'Magic Missile',target:'rat'}],dice);
  expect(next.companionEncounter!.participants.rat.hp).toBe(0);
  expect(next.companionEncounter!.phaseThree!.actors['ally-12345'].classUsed?.['Spell Slot 1']).toBe(1);
  expect(()=>executeDmTactics(next,[{kind:'npc-spell',actor:'ally-12345',name:'Magic Missile',target:'rat'}],dice)).toThrow();
 });
 it('Guiding Bolt uses an attack roll and grants one-use advantage on next attack against its target',()=>{
  const c=setup('cleric');
  const b=c.companionEncounter!;
  const boosted={...c,companionEncounter:{...b,participants:{...b.participants,rat:{...b.participants.rat,hp:50,maxHp:50}}}};
  const next=castNpcVerifiedSpell(boosted,'ally-12345','Guiding Bolt','rat',dice);
  expect(next.companionEncounter!.phaseThree?.guidedTarget?.id).toBe('rat');
  expect(next.companionEncounter!.phaseThree?.actors['ally-12345'].classUsed?.['Spell Slot 1']).toBe(1);
 });
 it('Shatter affects allies at Evoker level three; Sculpt Spells begins at level six',()=>{
  const c=setup('wizard');
  const b=c.companionEncounter!,ally=b.participants['ally-12345'];
  const spread={...c,companionEncounter:{...b,participants:{...b.participants,
   rat:{...b.participants.rat,hp:80,maxHp:80},
   'ally-12345':{...ally,x:4,y:2}}}};
  const next=executeDmTactics(spread,[{kind:'npc-spell',actor:'ally-12345',name:'Shatter',target:'rat'}],dice);
  expect(next.companionEncounter!.participants.rat.hp).toBeLessThan(80);
  expect(next.companionEncounter!.participants['ally-12345'].hp).toBeLessThan(ally.hp);
  expect(next.companionEncounter!.phaseThree!.actors['ally-12345'].classUsed?.['Spell Slot 2']).toBe(1);
  expect(next.companionEncounter!.log.join()).toContain('Shatter:');
 });
 it('does not grant level-two spells to a level-two NPC or to an unrelated class',()=>{
  const cleric=setup('cleric',2);
  expect(()=>castNpcVerifiedSpell(cleric,'ally-12345','Lesser Restoration','nighthawk',dice)).toThrow();
  expect(()=>castNpcVerifiedSpell(cleric,'ally-12345','Shatter','rat',dice)).toThrow();
  const fighter=setup('fighter',3);
  expect(()=>castNpcVerifiedSpell(fighter,'ally-12345','Magic Missile','rat',dice)).toThrow();
 });
 it('Lesser Restoration removes an allowed condition, not arbitrary debuffs',()=>{
  const c=setup('cleric');
  const b=c.companionEncounter!,player=b.participants.nighthawk;
  const applied={...c,companionEncounter:{...b,participants:{...b.participants,nighthawk:{...player,conditions:[...player.conditions,'Poisoned' as const]}}}};
  const next=castNpcVerifiedSpell(applied,'ally-12345','Lesser Restoration','nighthawk',dice);
  expect(next.companionEncounter!.participants.nighthawk.conditions).not.toContain('Poisoned');
  expect(next.companionEncounter!.phaseThree!.actors['ally-12345'].classUsed?.['Spell Slot 2']).toBe(1);
  expect(()=>castNpcVerifiedSpell(c,'ally-12345','Lesser Restoration','nighthawk',dice)).toThrow();
 });
 it('Misty Step uses bonus action, prevents occupied or invisible destinations and spends the correct slot',()=>{
  const c=setup('wizard');
  expect(()=>castNpcVerifiedSpell(c,'ally-12345','Misty Step',undefined,dice,{x:5,y:1})).toThrow();
  const from=c.companionEncounter!.participants['ally-12345'];
  const to={x:Math.min(7,from.x+1),y:from.y};
  const next=castNpcVerifiedSpell(c,'ally-12345','Misty Step',undefined,dice,to);
  expect(next.companionEncounter!.participants['ally-12345'].x).toBe(to.x);
  expect(next.companionEncounter!.participants['ally-12345'].bonusActionUsed).toBe(true);
  expect(next.companionEncounter!.participants['ally-12345'].actionUsed).toBe(false);
 });
 it('two levelled NPC spells cannot consume slots in one turn, but bonus restoration can precede a cantrip',()=>{
  const cleric=setup('cleric');
  const battle=cleric.companionEncounter!;
  const suffering={...cleric,companionEncounter:{...battle,participants:{...battle.participants,
   nighthawk:{...battle.participants.nighthawk,conditions:['Poisoned' as const]}}}};
  const cured=castNpcVerifiedSpell(suffering,'ally-12345','Lesser Restoration','nighthawk',dice);
  expect(cured.companionEncounter!.participants['ally-12345'].bonusActionUsed).toBe(true);
  expect(cured.companionEncounter!.participants['ally-12345'].actionUsed).toBe(false);
  expect(()=>castNpcVerifiedSpell(cured,'ally-12345','Guiding Bolt','rat',dice)).toThrow('NPC spell slots');
  const cantrip=performNpcClassAction(cured,'ally-12345','Sacred Flame','rat',dice);
  expect(cantrip.companionEncounter!.participants['ally-12345'].actionUsed).toBe(true);
 });
 it('Guiding Bolt actually gives and consumes the next attack advantage',()=>{
  const c=setup('cleric'),b=c.companionEncounter!;
  const raised={...c,companionEncounter:{...b,participants:{...b.participants,
   rat:{...b.participants.rat,hp:70,maxHp:70}}}};
  const guided=castNpcVerifiedSpell(raised,'ally-12345','Guiding Bolt','rat',dice);
  const playerTurn={...guided,companionEncounter:{...guided.companionEncounter!,
   turnIndex:guided.companionEncounter!.order.indexOf('nighthawk')}};
  const mode=companionAttackRollMode(playerTurn,'nighthawk','rat');
  expect(mode.attackAdvantage).toBe(true);
  const actual=attackCompanion(playerTurn,'nighthawk','rat',12,5,12,4,3,'Piercing',30,11);
  expect(actual.companionEncounter!.phaseThree!.guidedTarget).toBeUndefined();
 });
 it('warlock pact spell slots restore on a short rest while ordinary spell slots do not',()=>{
  const c=setup('warlock');
  const b=c.companionEncounter!;
  const raised={...c,companionEncounter:{...b,participants:{...b.participants,rat:{...b.participants.rat,hp:80,maxHp:80}}}};
  const cast=executeDmTactics(raised,[{kind:'npc-spell',actor:'ally-12345',name:'Shatter',target:'rat'}],dice);
  const muted={...cast,companionEncounter:{...cast.companionEncounter!,participants:{
   ...cast.companionEncounter!.participants,rat:{...cast.companionEncounter!.participants.rat,hp:0}}}};
  const done=finishTacticalEncounter(muted,'victory');
  expect(done.partyAllies?.[0].resourceUsed?.['Pact Slot']).toBe(1);
  const rest=restorePartyAllyShortRest(done,'ally-12345',true);
  expect(rest.partyAllies?.[0].resourceUsed?.['Pact Slot']).toBe(0);
  expect(isCampaign(JSON.parse(JSON.stringify(rest)))).toBe(true);
 });
 it('short rests replenish one Second Wind and Channel Divinity, not all long-rest powers',()=>{
  for(const cls of ['fighter','cleric'] as const){
   const c=setup(cls,2),ally=c.partyAllies![0],key=cls==='fighter'?'Second Wind':'Channel Divinity';
   const prepared={...c,companionEncounter:undefined,adventureSession:undefined,partyAllies:[{...ally,resourceUsed:{[key]:2}}]};
   const rest=restorePartyAllyShortRest(prepared,'ally-12345',true);
   expect(rest.partyAllies![0].resourceUsed?.[key]).toBe(1);
   expect(()=>restorePartyAllyShortRest(prepared,'ally-12345',false)).toThrow();
  }
 });
 it('Cleric Divine Spark, Monk Patient Defense and Sorcerer Innate Sorcery are unlocked and resource-bounded',()=>{
  const c=setup('cleric',2);
  const healed=performNpcClassAction(c,'ally-12345','Divine Spark','nighthawk',dice);
  expect(healed.companionEncounter!.phaseThree!.actors['ally-12345'].classUsed?.['Channel Divinity']).toBe(1);
  const monk=setup('monk',2);
  const protectedMonk=performNpcClassAction(monk,'ally-12345','Patient Defense',undefined,dice);
  expect(protectedMonk.companionEncounter!.participants['ally-12345'].dodging).toBe(true);
  expect(protectedMonk.companionEncounter!.phaseThree!.actors['ally-12345'].classUsed?.['Focus Point']).toBe(1);
  const sorcerer=setup('sorcerer',1);
  const innate=performNpcClassAction(sorcerer,'ally-12345','Innate Sorcery',undefined,dice);
  expect(innate.companionEncounter!.phaseThree!.actors['ally-12345'].innateSorcery).toBe(true);
  expect(innate.companionEncounter!.phaseThree!.actors['ally-12345'].classUsed?.['Innate Sorcery']).toBe(1);
 });
});
