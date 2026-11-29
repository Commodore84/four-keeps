import {describe,it,expect} from 'vitest';
import {getMonster,monsterIds} from './monsterCompendium';
import {buildSoloEncounter,levelOneEncounterBudget,resolveDmBattlefield,SOLO_ROGUE_ENCOUNTERS} from './encounterDirector';
import {TACTICAL_PROFILES,validateCombatScenario} from './combatScenario';
describe('SRD 5.2.1 monster compendium and solo encounter director',()=>{
 it('uses documented full stats rather than invented enemy HP and attacks',()=>{
  expect(monsterIds.slice(0,4)).toEqual(['giant-rat','bandit','goblin-warrior','goblin-minion']);
  expect(monsterIds).toHaveLength(21);
  expect(getMonster('giant-rat')?.ac).toBe(13);
  expect(getMonster('giant-rat')?.actions[0].attack?.bonus).toBe(5);
  expect(getMonster('giant-rat')?.traits[0].effect).toBe('pack-tactics');
  expect(getMonster('bandit')?.languages).toContain("Thieves' Cant");
  expect(getMonster('goblin-minion')?.bonusActions[0].effect).toBe('nimble-escape');
  expect(getMonster('goblin-warrior')).toMatchObject({xp:50,ac:15,hp:10});
  expect(getMonster('__proto__')).toBeUndefined();
 });
 it('resolves playable combat profiles directly from the monster registry',()=>{
  for(const id of monsterIds){
   const monster=getMonster(id)!;
   const profile=TACTICAL_PROFILES[id];
   expect(profile.hp).toBe(monster.hp);
   expect(profile.ac).toBe(monster.ac);
   expect(profile.weapons[0].bonus).toBe(monster.actions[0].attack?.bonus);
  }
 });
 it('uses 2024 level-one XP budgets with an additional solo multi-enemy warning',()=>{
  expect(levelOneEncounterBudget(['giant-rat']).xp).toBe(25);
  expect(levelOneEncounterBudget(['bandit']).difficulty).toBe('Low');
  const duo=levelOneEncounterBudget(['goblin-minion','goblin-minion']);
  expect(duo).toMatchObject({xp:50,difficulty:'Low',soloActionEconomyWarning:true,aboveLevelOneBudget:false});
  expect(levelOneEncounterBudget(['bandit','bandit','bandit','bandit']).difficulty).toBe('High');
  expect(levelOneEncounterBudget(['bandit','bandit','bandit','bandit','bandit']).difficulty).toBe('Over budget');
  expect(levelOneEncounterBudget(['goblin-minion','goblin-minion'],2).soloActionEconomyWarning).toBe(false);
  expect(()=>levelOneEncounterBudget(['giant-rat'],0)).toThrow();
 });
 it('provides three distinct coherent battlefield test templates with alternatives',()=>{
  const ids=['warehouse-vermin','roadside-bandit','ruins-goblin-scouts'] as const;
  expect(Object.keys(SOLO_ROGUE_ENCOUNTERS)).toEqual(ids);
  for(const id of ids){
   const {scenario,assessment}=buildSoloEncounter(id,'dasahi');
   expect(validateCombatScenario(scenario,'dasahi').actors).toHaveLength(SOLO_ROGUE_ENCOUNTERS[id].monsterIds.length);
   expect(assessment.xp).toBe(id==='warehouse-vermin'?50:id==='roadside-bandit'?75:100);
   expect(assessment.difficulty).toBe(SOLO_ROGUE_ENCOUNTERS[id].risk);
   expect(SOLO_ROGUE_ENCOUNTERS[id].shopkeeperClue.length).toBeGreaterThan(30);
   expect(SOLO_ROGUE_ENCOUNTERS[id].alternatives).toContain('withdraw');
   expect(scenario.exits).not.toHaveLength(0);
  }
 });
 it('converts a DM template ID to a verified battlefield without invented combat stats',()=>{
  for(const id of ['warehouse-vermin','roadside-bandit','ruins-goblin-scouts'] as const){
   const scenario=resolveDmBattlefield({templateId:id},'dasahi');
   expect(scenario.actors).toHaveLength(SOLO_ROGUE_ENCOUNTERS[id].monsterIds.length);
   expect(scenario.locationKey).toBe('dasahi');
  }
  expect(()=>resolveDmBattlefield({},'dasahi')).toThrow('complete battlefield');
  expect(()=>resolveDmBattlefield({templateId:'unapproved'},'dasahi')).toThrow('Unknown');
  expect(()=>resolveDmBattlefield({templateId:'warehouse-vermin',battlefield:{}},'dasahi')).toThrow('either');
  expect(()=>resolveDmBattlefield({battlefield:{size:8,actors:[{id:'dragon',profile:'ancient-dragon'}]}},'dasahi')).toThrow();
 });
 it('lets the DM generate a reproducible party-aware encounter without inventing enemy profiles',()=>{
  const args={generate2024:true,environment:'ruins-goblin-scouts',partyLevels:[2,2,3],
   difficulty:'Moderate',seed:'party-seed-246',allowManualFeatures:true};
  const first=resolveDmBattlefield(args,'dasahi'),second=resolveDmBattlefield(args,'dasahi');
  expect(first.actors).toEqual(second.actors);
  expect(first.actors.length).toBeGreaterThan(0);
  const xp=first.actors.reduce((sum,a)=>sum+getMonster(a.profile)!.xp,0);
  expect(xp).toBeLessThanOrEqual(150+150+225);
  expect(()=>resolveDmBattlefield({...args,environment:'invalid-map'},'dasahi')).toThrow();
  expect(()=>resolveDmBattlefield({...args,partyLevels:[0]},'dasahi')).toThrow();
  expect(()=>resolveDmBattlefield({...args,templateId:'warehouse-vermin'},'dasahi')).toThrow();
 });
 it('rejects unknown profiles or arbitrary combat abilities',()=>{
  expect(()=>validateCombatScenario({size:8,starts:[{x:1,y:1}],actors:[
   {id:'bad',label:'Impossible',profile:'ancient-dragon',side:'enemies',square:{x:3,y:3}}
  ]},'dasahi')).toThrow();
 });
});
