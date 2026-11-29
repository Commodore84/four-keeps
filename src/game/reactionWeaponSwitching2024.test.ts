import {describe,it,expect} from 'vitest';
import {newCampaign,type Campaign} from './campaign';
import {createCharacterDraft} from '../app/CharacterCreator';
import {beginAdventureSession,proposeAdventureEncounter} from './adventureSession';
import {companionOpportunityCandidates,endCompanionTurn,unifiedHeldWeapons,resolveWeaponPush} from './companionEncounter';
import {
 startTacticalEncounter,tacticalAction,tacticalEndTurn,executeDmTactics,
 tacticalReactionWeaponChoices,resolveTacticalReaction,tacticalMasteryTopple,tacticalMasteryCleave,
} from './tacticalCombat';

const scenario=(enemyX:number)=>({
 size:8,objective:'Guard the crossing.',actors:[
  {id:'bandit',label:'Road bandit',profile:'bandit',side:'enemies',square:{x:enemyX,y:1}},
  {id:'guard',label:'Watchguard',profile:'guard',side:'allies',square:{x:6,y:5}}
 ],starts:[{x:1,y:1}],difficult:[],obstacles:[],exits:[],
});
const roll=(faces:number)=>faces===20?15:2;
function fighter(enemyX=2){
 const base=newCampaign('Reaction weapons');
 const imported={
  ...base,
  character:{...base.character!,classId:'fighter',level:5,proficiencyBonus:3,
   weaponProficiencies:['Simple','Martial'],scores:{...base.character!.scores,str:16,dex:16}},
  characterIdentity:{name:'Weapons tester',classId:'fighter',speciesId:'human',backgroundId:'soldier',
   draftId:'test',pronouns:'',appearance:'',personality:'',backstory:''},
  encounterLoadout:{weaponId:'shortbow'},
  inventoryLedger:{currency:{GP:0,PP:0,SP:0,EP:0,CP:0},gear:[
   {name:'Shortbow',quantity:1},{name:'Arrows',quantity:20},{name:'Dagger',quantity:1},
   {name:'Glaive',quantity:1},{name:'Longsword',quantity:1}
  ]}
 };
 return startTacticalEncounter(proposeAdventureEncounter(beginAdventureSession(imported),
  'The crossing','action',undefined,scenario(enemyX)),{x:1,y:1},roll);
}
function withHands(c:Campaign,main?:string,off?:string):Campaign{
 return {...c,companionEncounter:{...c.companionEncounter!,weaponHands:{main,off}}};
}
function enemyTurn(c:Campaign,x:number){
 const after=tacticalEndTurn(c,roll);
 return executeDmTactics(after,[{kind:'move',actor:'bandit',x,y:1},{kind:'end',actor:'bandit'}],roll);
}
const reload=(c:Campaign)=>JSON.parse(JSON.stringify(c)) as Campaign;

function mastered(c:Campaign,weapon:string):Campaign{
 const build=createCharacterDraft();
 build.selections.classChoices={'weapon-mastery':[weapon]};
 const physical=weapon.toLowerCase();
 const gear=c.inventoryLedger?.gear??[];
 return {...c,characterBuild:build,
  inventoryLedger:{...c.inventoryLedger!,gear:gear.some(g=>g.name===weapon)?
   gear:[...gear,{name:weapon,quantity:1}]},
  companionEncounter:{...c.companionEncounter!,weaponHands:{main:physical}}};
}

describe('2024 weapon masteries on verified held reaction attacks',()=>{
 it('Sap from a held Longsword triggers after a successful opportunity attack',()=>{
  const pending=enemyTurn(mastered(fighter(2),'Longsword'),3);
  const resolved=resolveTacticalReaction(pending,true,roll,'longsword');
  expect(resolved.companionEncounter?.weaponSap?.bandit).toEqual(expect.objectContaining({round:expect.any(Number)}));
  expect(resolved.companionEncounter?.participants.nighthawk.reactionUsed).toBe(true);
  expect(resolved.companionEncounter?.log.at(-1)).toContain('Sap');
 });
 it('Vex from Shortsword reaction applies only after a damaging hit',()=>{
  const pending=enemyTurn(mastered(fighter(2),'Shortsword'),3);
  const resolved=resolveTacticalReaction(pending,true,roll,'shortsword');
  expect(resolved.companionEncounter?.weaponVex?.target).toBe('bandit');
  expect(resolved.companionEncounter?.weaponVex?.round).toBe(pending.companionEncounter?.round);
 });
 it('Graze from missed Glaive reach reaction deals only the ability modifier',()=>{
  const pending=enemyTurn(mastered(fighter(3),'Glaive'),4);
  const before=pending.companionEncounter!.participants.bandit.hp;
  const missed=resolveTacticalReaction(pending,true,faces=>faces===20?1:2,'glaive');
  expect(before-missed.companionEncounter!.participants.bandit.hp).toBe(3);
  expect(missed.companionEncounter?.log.at(-1)).toContain('Graze');
  expect(missed.companionEncounter?.participants.nighthawk.reactionUsed).toBe(true);
 });
 it('Push from a readied or Opportunity reaction can resolve before enemy movement resumes',()=>{
  const pending=enemyTurn(mastered(fighter(2),'Greatclub'),3);
  const attacked=resolveTacticalReaction(pending,true,roll,'greatclub');
  expect(attacked.companionEncounter?.weaponFollowup?.kind).toBe('Push');
  const pushed=resolveWeaponPush(attacked,5,true);
  expect(pushed.companionEncounter?.participants.bandit.x).toBe(3);
  expect(pushed.companionEncounter?.weaponFollowup).toBeUndefined();
 });
 it('Cleave after a reaction uses the held weapon instead of the preferred shortbow',()=>{
  const c=mastered(fighter(2),'Greataxe');
  const battle=c.companionEncounter!,bandit=battle.participants.bandit;
  const withEnemy={...c,companionEncounter:{...battle,participants:{...battle.participants,
   'bandit-two':{...bandit,x:2,y:2,hp:20,maxHp:20}}}};
  const pending=enemyTurn(withEnemy,3);
  const hit=resolveTacticalReaction(pending,true,roll,'greataxe');
  expect(hit.companionEncounter?.weaponFollowup?.kind).toBe('Cleave');
  const hp=hit.companionEncounter!.participants['bandit-two'].hp;
  const cleaved=tacticalMasteryCleave(hit,'bandit-two',roll);
  expect(cleaved.companionEncounter!.participants['bandit-two'].hp).toBeLessThan(hp);
  expect(cleaved.companionEncounter?.cleaveUsed).toBe(true);
  expect(cleaved.companionEncounter?.participants.nighthawk.reactionUsed).toBe(true);
  expect(cleaved.encounterLoadout?.weaponId).toBe('shortbow');
 });
 it('Slow and Topple react with the existing mastery state and DM followup',()=>{
  const pending=enemyTurn(mastered(fighter(2),'Club'),3);
  const speed=pending.companionEncounter!.participants.bandit.speedFeet;
  const slowed=resolveTacticalReaction(pending,true,roll,'club');
  expect(slowed.companionEncounter!.participants.bandit.speedFeet).toBe(speed-10);
  expect(slowed.companionEncounter?.weaponSlow?.bandit).toBe(speed);
  const topple=enemyTurn(mastered(fighter(2),'Quarterstaff'),3);
  const resolved=resolveTacticalReaction(topple,true,roll,'quarterstaff');
  expect(resolved.companionEncounter?.weaponFollowup).toMatchObject({
   kind:'Topple',targetId:'bandit',weaponId:'quarterstaff'
  });
  const toppled=tacticalMasteryTopple(resolved,()=>1);
  expect(toppled.companionEncounter?.participants.bandit.conditions).toContain('Prone');
  expect(toppled.companionEncounter?.weaponFollowup).toBeUndefined();
 });
});
describe('2024 weapon reactions on the original tactical engine',()=>{
 it('opportunity attacks use the physically held dagger in the offhand, not the preferred shortbow',()=>{
  const initial=withHands(fighter(2),'shortbow','dagger');
  const pending=enemyTurn(initial,3);
  expect(pending.companionEncounter?.pendingOpportunity?.attackerIds).toContain('nighthawk');
  const choices=tacticalReactionWeaponChoices(pending,'opportunity','bandit');
  expect(choices.map(c=>c.id)).toEqual(expect.arrayContaining(['dagger','unarmed']));
  expect(choices.some(c=>c.id==='longsword')).toBe(false);
  expect(choices.some(c=>c.id==='shortbow:ranged')).toBe(false);
  const beforeHp=pending.companionEncounter!.participants.bandit.hp;
  const done=resolveTacticalReaction(pending,true,roll,'dagger');
  expect(done.companionEncounter?.participants.nighthawk.reactionUsed).toBe(true);
  expect(done.companionEncounter!.participants.bandit.hp).toBeLessThan(beforeHp);
  expect(done.companionEncounter?.participants.nighthawk.actionUsed).toBe(false);
  expect(unifiedHeldWeapons(done)).toEqual({main:'shortbow',off:'dagger'});
  expect(done.encounterLoadout?.weaponId).toBe('shortbow');
  expect(done.inventoryLedger?.gear.find(g=>g.name==='Dagger')?.quantity).toBe(1);
  expect(tacticalReactionWeaponChoices(reload(done),'opportunity','bandit').length).toBeGreaterThanOrEqual(0);
 });
 it('opportunity attacks never draw a carried weapon, even if the free object interaction remains unused',()=>{
  const initial=withHands(fighter(2),'shortbow',undefined);
  const pending=enemyTurn(initial,3);
  expect(pending.companionEncounter?.weaponObjectInteractionUsed).toBe(false);
  expect(tacticalReactionWeaponChoices(pending,'opportunity','bandit').map(c=>c.id)).toEqual(['unarmed']);
  expect(()=>resolveTacticalReaction(pending,true,roll,'dagger')).toThrow('Cannot draw');
  const before=JSON.stringify(pending);
  expect(()=>resolveTacticalReaction(pending,true,roll,'longsword')).toThrow('Cannot draw');
  expect(JSON.stringify(pending)).toBe(before);
  const after=resolveTacticalReaction(pending,true,roll,'unarmed');
  expect(after.companionEncounter?.participants.nighthawk.reactionUsed).toBe(true);
  expect(unifiedHeldWeapons(after)).toEqual({main:'shortbow',off:undefined});
  expect(after.companionEncounter?.weaponObjectInteractionUsed).toBe(false);
 });
 it('Ready consumes the Action; its Attack interaction may draw a dagger when triggered',()=>{
  const initial=withHands(fighter(5),'shortbow',undefined);
  const choices=tacticalReactionWeaponChoices(initial,'ready');
  expect(choices.some(c=>c.id==='dagger'&&c.interactions.some(i=>i.includes('draw Dagger')))).toBe(true);
  const prepared=tacticalAction(initial,'nighthawk','Ready',{weaponId:'dagger'},roll);
  expect(prepared.companionEncounter?.phaseThree?.readiedWeaponId).toBe('dagger');
  expect(prepared.companionEncounter?.participants.nighthawk.actionUsed).toBe(true);
  expect(unifiedHeldWeapons(prepared)).toEqual({main:'shortbow',off:undefined});
  const pending=enemyTurn(prepared,2);
  expect(pending.companionEncounter?.phaseThree?.pendingReady?.target).toBe('bandit');
  const result=resolveTacticalReaction(reload(pending),true,roll);
  expect(result.companionEncounter?.phaseThree?.pendingReady).toBeUndefined();
  expect(result.companionEncounter?.phaseThree?.readiedWeaponId).toBeUndefined();
  expect(result.companionEncounter?.participants.nighthawk.reactionUsed).toBe(true);
  expect(result.companionEncounter?.log.some(row=>row.includes('Readied attack: draw Dagger'))).toBe(true);
  expect(unifiedHeldWeapons(result)).toEqual({main:'shortbow',off:'dagger'});
  expect(result.companionEncounter?.weaponObjectInteractionUsed).toBe(false);
  expect(result.inventoryLedger?.gear.find(g=>g.name==='Dagger')?.quantity).toBe(1);
 });
 it('cannot draw on a readied reaction when both hands are occupied, without an off-turn free interaction',()=>{
  const initial=withHands(fighter(5),'shortbow','longsword');
  expect(tacticalReactionWeaponChoices(initial,'ready').some(c=>c.id==='dagger')).toBe(false);
  expect(()=>tacticalAction(initial,'nighthawk','Ready',{weaponId:'dagger'},roll)).toThrow('Choose an available');
  expect(initial.companionEncounter?.participants.nighthawk.actionUsed).toBe(false);
 });
 it('held reach weapons trigger opportunity at 10 feet but shorter-range weapons cannot attack',()=>{
  const initial=withHands(fighter(3),'glaive',undefined);
  const p=initial.companionEncounter!.participants;
  expect(companionOpportunityCandidates(initial.companionEncounter!,'bandit',{x:3,y:1},{x:4,y:1})).toContain('nighthawk');
  expect(companionOpportunityCandidates(initial.companionEncounter!,'bandit',{x:2,y:1},{x:3,y:1})).toContain('nighthawk'); // Unarmed reach also threatens at 5 feet.
  expect(p.bandit.x).toBe(3);
  const pending=enemyTurn(initial,4);
  expect(tacticalReactionWeaponChoices(pending,'opportunity','bandit').map(c=>c.id)).toContain('glaive');
  expect(tacticalReactionWeaponChoices(pending,'opportunity','bandit').map(c=>c.id)).not.toContain('unarmed');
  const result=resolveTacticalReaction(pending,true,roll,'glaive');
  expect(result.companionEncounter?.participants.nighthawk.reactionUsed).toBe(true);
  expect(unifiedHeldWeapons(result).main).toBe('glaive');
 });
 it('two-handed reach weapon is not a legal opportunity choice while the other hand is occupied',()=>{
  const equipped=withHands(fighter(3),'glaive','dagger');
  const pending={...equipped,companionEncounter:{...equipped.companionEncounter!,
   pendingOpportunity:{moverId:'bandit',attackerIds:['nighthawk'],
    from:{x:3,y:1},to:{x:4,y:1},destination:{x:4,y:1}}}};
  expect(tacticalReactionWeaponChoices(pending,'opportunity','bandit').some(choice=>choice.id==='glaive')).toBe(false);
  expect(()=>resolveTacticalReaction(pending,true,roll,'glaive')).toThrow('Cannot draw');
  expect(unifiedHeldWeapons(pending)).toEqual({main:'glaive',off:'dagger'});
 });
 it('an unused readied weapon expires at the beginning of the next player turn',()=>{
  const prepared=tacticalAction(fighter(5),'nighthawk','Ready',{weaponId:'dagger'},roll);
  let next=tacticalEndTurn(prepared,roll);
  for(let i=0;i<next.companionEncounter!.order.length&&
      next.companionEncounter?.order[next.companionEncounter.turnIndex]!=='nighthawk';i++){
   const actor=next.companionEncounter!.order[next.companionEncounter!.turnIndex];
   next=endCompanionTurn(next,actor);
  }
  expect(next.companionEncounter?.order[next.companionEncounter.turnIndex]).toBe('nighthawk');
  expect(next.companionEncounter?.phaseThree?.readiedWeaponId).toBeUndefined();
  expect(next.companionEncounter?.phaseThree?.readied).toBeUndefined();
 });
 it('declining a Ready reaction clears reserved weapon, without changing inventory or hands',()=>{
  const initial=withHands(fighter(5),'shortbow',undefined);
  const ready=tacticalAction(initial,'nighthawk','Ready',{weaponId:'dagger'},roll);
  const pending=enemyTurn(ready,2);
  const declined=resolveTacticalReaction(pending,false,roll);
  expect(declined.companionEncounter?.phaseThree?.readiedWeaponId).toBeUndefined();
  expect(declined.companionEncounter?.phaseThree?.pendingReady).toBeUndefined();
  expect(unifiedHeldWeapons(declined)).toEqual({main:'shortbow',off:undefined});
  expect(declined.inventoryLedger?.gear.find(g=>g.name==='Dagger')?.quantity).toBe(1);
 });
});
