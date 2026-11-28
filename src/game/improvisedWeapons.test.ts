import {describe,it,expect} from 'vitest';
import {newCampaign,type Campaign} from './campaign';
import {createCharacterDraft} from '../app/CharacterCreator';
import {beginAdventureSession,proposeAdventureEncounter} from './adventureSession';
import {startTacticalEncounter,tacticalImprovisedAttack} from './tacticalCombat';
import {validateCombatScenario} from './combatScenario';
import {addCompanionEnemy,addCompanionObject,approveImprovisedSceneObject,
 pickUpImprovisedSceneObject,attackImprovisedWeapon,improvisedAttackInfo,improvisedAttackChoices,
 stowUnifiedHeldWeapon,recoverImprovisedThrownAtLocation,startUnifiedEncounter,endCompanionTurn,unifiedHeldWeapons} from './companionEncounter';

function setup(kind:'fighter'|'sailor'='fighter') {
 const base=newCampaign('Improvised arena');
 const character={...base.character!,classId:'fighter',level:5,proficiencyBonus:3,
  scores:{...base.character!.scores,str:16,dex:14},weaponProficiencies:['Simple','Martial']};
 const identity={name:'Test fighter',speciesId:'human',backgroundId:kind==='sailor'?'sailor':'soldier',
  classId:'fighter',draftId:'test',pronouns:'',appearance:'',personality:'',backstory:''};
 const inventoryLedger={currency:{CP:0,SP:0,EP:0,GP:0,PP:0},gear:[
  {name:'Shortbow',quantity:1},{name:'Greatsword',quantity:1},{name:'Arrows',quantity:10}
 ]};
 const draft=createCharacterDraft();draft.selections.backgroundId=kind==='sailor'?'sailor':'soldier';
 return addCompanionEnemy(startUnifiedEncounter({...base,character,characterIdentity:identity,characterBuild:draft,
  encounterLoadout:{weaponId:'shortbow'},inventoryLedger},{nighthawk:20},
  {nighthawk:{x:1,y:1}},{}),'guard',15,{x:2,y:1},100,10,3);
}
function withObject(){
 const arena=setup();
 const object=addCompanionObject(arena,'bottle',1,2,3);
 return approveImprovisedSceneObject(object,'bottle','Piercing');
}

describe('2024 DM-confirmed improvised weapons in existing unified combat',()=>{
 it('requires a DM approved physical object before pickup, and only within reach',()=>{
  const initial=setup();
  expect(()=>pickUpImprovisedSceneObject(initial,'bottle')).toThrow();
  const equipped=withObject();
  expect(equipped.companionEncounter?.improvisedScene?.bottle?.damageType).toBe('Piercing');
  expect(equipped.companionEncounter?.improvisedScene?.bottle?.state).toBe('ground');
  const picked=pickUpImprovisedSceneObject(equipped,'bottle');
  expect(unifiedHeldWeapons(picked)).toEqual({main:'shortbow',off:'improvised:bottle'});
  expect(picked.companionEncounter?.objects?.bottle).toBeUndefined();
  expect(picked.companionEncounter?.weaponObjectInteractionUsed).toBe(true);
  expect(()=>pickUpImprovisedSceneObject(picked,'bottle')).toThrow();
 });
 it('attacks with 1d4 Strength and no mastery or proficiency, then throws and leaves an object on the enemy square',()=>{
  const first=pickUpImprovisedSceneObject(withObject(),'bottle');
  const damage=attackImprovisedWeapon(first,{kind:'scene',id:'bottle'},'melee','guard',15,4,'Piercing');
  expect(damage.companionEncounter?.participants.guard.hp).toBe(93);
  expect(damage.companionEncounter?.participants.nighthawk.actionUsed).toBe(true);
  expect(damage.companionEncounter?.weaponFollowup).toBeUndefined();
  const turn1=endCompanionTurn(damage,'nighthawk');
  const turn2=endCompanionTurn(turn1,'guard');
  const thrown=attackImprovisedWeapon(turn2,{kind:'scene',id:'bottle'},'thrown','guard',15,2,'Piercing',1);
  expect(thrown.companionEncounter?.objects?.bottle).toMatchObject({x:2,y:1,hp:3});
  expect(thrown.companionEncounter?.improvisedScene?.bottle?.state).toBe('ground');
  expect(unifiedHeldWeapons(thrown).off).toBeUndefined();
  expect(thrown.encounterLoadout?.weaponId).toBe('shortbow');
  expect(attackImprovisedWeapon).toBeDefined();
 });
 it('does not grant ranged weapon melee proficiency, weapon mastery, or ammunition expenditure',()=>{
  const initial=setup();
  const stats=improvisedAttackInfo(initial,{kind:'catalog',id:'shortbow'},'melee','Bludgeoning');
  expect(stats).toMatchObject({attackModifier:3,damageModifier:3,proficient:false,damageDice:'1d4'});
  const next=attackImprovisedWeapon(initial,{kind:'catalog',id:'shortbow'},'melee','guard',17,3,'Bludgeoning');
  expect(next.inventoryLedger?.gear.find(x=>x.name==='Arrows')?.quantity).toBe(10);
  expect(next.companionEncounter?.weaponVex).toBeUndefined();
  expect(next.companionEncounter?.participants.guard.hp).toBe(94);
  expect(()=>attackImprovisedWeapon(initial,{kind:'catalog',id:'shortbow'},'thrown','guard',17,3,'Bludgeoning')).toThrow('ordinary weapon');
 });
 it('throws a melee weapon without Thrown using 20/60, marks its location for recovery and never duplicates it',()=>{
  const c=setup();
  const thrown=attackImprovisedWeapon(c,{kind:'catalog',id:'greatsword'},'thrown','guard',1,1,'Bludgeoning',1);
  expect(thrown.inventoryLedger?.gear.find(row=>row.name==='Greatsword')?.quantity).toBe(0);
  expect(thrown.companionEncounter?.thrownWeaponsPendingRecovery?.Greatsword).toBe(1);
  const landing=Object.entries(thrown.companionEncounter?.improvisedThrownLocations??{});
  expect(landing).toHaveLength(1);
  expect(landing[0][1]).toMatchObject({x:2,y:1,name:'Greatsword'});
  expect(()=>recoverImprovisedThrownAtLocation(thrown,landing[0][0])).toThrow('interaction');
  const ended=endCompanionTurn(thrown,'nighthawk');
  const restarted=endCompanionTurn(ended,'guard');
  const returned=recoverImprovisedThrownAtLocation(restarted,landing[0][0]);
  expect(returned.inventoryLedger?.gear.find(row=>row.name==='Greatsword')?.quantity).toBe(1);
  expect(returned.companionEncounter?.thrownWeaponsPendingRecovery?.Greatsword).toBe(0);
  expect(returned.companionEncounter?.improvisedThrownLocations?.[landing[0][0]].recovered).toBe(true);
  expect(()=>recoverImprovisedThrownAtLocation(returned,landing[0][0])).toThrow();
  expect(unifiedHeldWeapons(thrown)).toEqual({main:undefined,off:undefined});
  expect(()=>attackImprovisedWeapon(thrown,{kind:'catalog',id:'greatsword'},'thrown','guard',1,1,'Bludgeoning')).toThrow();
  expect(c.inventoryLedger?.gear.find(row=>row.name==='Greatsword')?.quantity).toBe(1);
 });
 it('rejects invalid damage rolls, unapproved damage types and missing hands without mutating the original',()=>{
  const initial=withObject();
  const before=JSON.stringify(initial);
  expect(()=>attackImprovisedWeapon(initial,{kind:'scene',id:'bottle'},'melee','guard',18,2,'Piercing')).toThrow('Hold');
  expect(()=>approveImprovisedSceneObject(initial,'bottle','Bludgeoning')).not.toThrow();
  const picked=pickUpImprovisedSceneObject(initial,'bottle');
  expect(()=>attackImprovisedWeapon(picked,{kind:'scene',id:'bottle'},'melee','guard',17,5,'Piercing')).toThrow('1d4');
  expect(()=>attackImprovisedWeapon(picked,{kind:'scene',id:'bottle'},'melee','guard',17,1,'Fire')).toThrow('approved');
  expect(JSON.stringify(initial)).toBe(before);
  expect(improvisedAttackChoices(picked).some(x=>x.key==='scene:bottle:thrown')).toBe(true);
 });
 it('Tavern Brawler grants improvised proficiency, but an ordinary Fighter does not',()=>{
  const fighter=setup(),sailor=setup('sailor');
  expect(improvisedAttackInfo(fighter,{kind:'catalog',id:'shortbow'},'melee','Bludgeoning').attackModifier).toBe(3);
  const trained=improvisedAttackInfo(sailor,{kind:'catalog',id:'shortbow'},'melee','Bludgeoning');
  expect(trained).toMatchObject({attackModifier:6,damageModifier:3,proficient:true});
 });
 it('requires second d20 for an adjacent thrown attack and rejects attacks beyond 60 feet',()=>{
  const base=setup();
  expect(()=>attackImprovisedWeapon(base,{kind:'catalog',id:'greatsword'},'thrown','guard',15,2,'Bludgeoning')).toThrow('second d20');
  const outOfRange={...base,companionEncounter:{...base.companionEncounter!,
   participants:{...base.companionEncounter!.participants,
    guard:{...base.companionEncounter!.participants.guard,x:18,y:1}}}};
  expect(()=>attackImprovisedWeapon(outOfRange,{kind:'catalog',id:'greatsword'},'thrown','guard',15,2,'Bludgeoning',1)).toThrow('range');
 });
 it('only trusted DM scenario objects become available on the tactical map, then attack and persist',()=>{
  const scenario={size:8,objective:'Hold the road',actors:[
   {id:'bandit',label:'Bandit',profile:'bandit',side:'enemies',square:{x:2,y:1}},
   {id:'guard',label:'Guard',profile:'guard',side:'allies',square:{x:6,y:6}}
  ],starts:[{x:1,y:1}],difficult:[],obstacles:[],exits:[],
   improvisedObjects:[{id:'bottle',name:'Glass bottle',square:{x:1,y:2},hp:2,damageType:'Piercing'}]};
  const valid=validateCombatScenario(scenario,'road');
  expect(valid.improvisedObjects).toHaveLength(1);
  expect(()=>validateCombatScenario({...scenario,improvisedObjects:[{...scenario.improvisedObjects[0],square:{x:22,y:22}}]},'road')).toThrow();
  expect(()=>validateCombatScenario({...scenario,improvisedObjects:[{...scenario.improvisedObjects[0],id:'bandit'}]},'road')).toThrow();
  const source=setup();
  const staged=beginAdventureSession({...source,companionEncounter:undefined});
  const pending=proposeAdventureEncounter(staged,'Bandit','attack',undefined,scenario);
  const battle=startTacticalEncounter(pending,{x:1,y:1},()=>12);
  expect(battle.companionEncounter?.improvisedScene?.bottle?.name).toBe('Glass bottle');
  const picked=pickUpImprovisedSceneObject(battle,'bottle');
  const hit=tacticalImprovisedAttack(picked,'bandit',{kind:'scene',id:'bottle'},'melee','Piercing',faces=>faces===20?17:2);
  expect(hit.companionEncounter?.participants.nighthawk.primaryAttacks).toBe(1);
  expect(hit.companionEncounter?.improvisedScene?.bottle?.state).toBe('held');
  expect(JSON.parse(JSON.stringify(hit)).companionEncounter.improvisedScene.bottle.hp).toBe(2);
 });
 it('stowing an improvised object drops it at the actor position and does not clone it',()=>{
  const picked=pickUpImprovisedSceneObject(withObject(),'bottle');
  expect(()=>stowUnifiedHeldWeapon(picked,'off')).toThrow('interaction');
  const turn1=endCompanionTurn(picked,'nighthawk');
  const turn2=endCompanionTurn(turn1,'guard');
  const dropped=stowUnifiedHeldWeapon(turn2,'off');
  expect(dropped.companionEncounter?.objects?.bottle).toMatchObject({x:1,y:1,hp:3});
  expect(dropped.companionEncounter?.improvisedScene?.bottle?.state).toBe('ground');
  expect(unifiedHeldWeapons(dropped).off).toBeUndefined();
  const reloaded=JSON.parse(JSON.stringify(dropped)) as Campaign;
  expect(reloaded.companionEncounter?.objects?.bottle?.hp).toBe(3);
 });
});
