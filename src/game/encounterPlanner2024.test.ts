import {describe,it,expect} from 'vitest';
import {getMonster,monsterIds} from './monsterCompendium';
import {validateCombatScenario,TACTICAL_PROFILES} from './combatScenario';
import {assessEncounter2024,XP_BUDGETS_2024,planEncounter2024,adaptiveEnemyStarts,buildAdaptiveEncounter} from './encounterPlanner2024';
describe('2024 party-aware encounters and SRD low-level bestiary',()=>{
 it('uses exact 2024 DMG budget thresholds for all 20 levels',()=>{
  expect(XP_BUDGETS_2024).toHaveLength(20);
  expect(XP_BUDGETS_2024[0]).toEqual({low:50,moderate:75,high:100});
  expect(XP_BUDGETS_2024[2]).toEqual({low:150,moderate:225,high:400});
  expect(XP_BUDGETS_2024[19]).toEqual({low:6400,moderate:13200,high:22000});
  expect(assessEncounter2024([1,2,3],['bandit']).budget).toEqual({low:300,moderate:450,high:700});
  expect(assessEncounter2024([3,3,3,3],['bugbear-warrior','bugbear-warrior']).budget.high).toBe(1600);
  expect(assessEncounter2024([1],['bugbear-warrior']).difficulty).toBe('Over budget');
  expect(assessEncounter2024([1],['goblin-warrior','wolf']).difficulty).toBe('High');
  expect(assessEncounter2024([1],['goblin-warrior','wolf','guard']).warnings.join()).toContain('more than two');
  expect(()=>assessEncounter2024([0],['bandit'])).toThrow();
  expect(()=>assessEncounter2024([21],['bandit'])).toThrow();
  expect(()=>assessEncounter2024([],['bandit'])).toThrow();
  expect(()=>assessEncounter2024([1],[])).toThrow();
 });
 it('contains grounded SRD combat profiles with transparent unresolved mechanics',()=>{
  expect(monsterIds).toHaveLength(21);
  for(const id of monsterIds){
   const m=getMonster(id)!;
   const t=TACTICAL_PROFILES[id];
   expect(m.source).toBe('SRD 5.2.1');
   expect(t.hp).toBe(m.hp);
   expect(t.ac).toBe(m.ac);
   expect(t.weapons[0].bonus).toBe(m.actions[0].attack!.bonus);
   expect(m.xp).toBeGreaterThan(0);
   expect(m.actions[0].attack?.damageDice).toMatch(/^\d+d\d+$/);
  }
  expect(getMonster('skeleton')).toMatchObject({cr:'1/4',ac:14,hp:13,vulnerabilities:['Bludgeoning']});
  expect(getMonster('wolf')?.traits[0]?.effect).toBe('pack-tactics');
  expect(getMonster('zombie')?.manualFeatures?.join()).toContain('Undead Fortitude');
  expect(getMonster('scout')?.manualFeatures?.join()).toContain('Multiattack');
 });
 it('selects deterministic level-aware, variety-seeking, safe-XP encounters',()=>{
  for(const levels of [[1],[2],[3],[1,1],[1,2,3],[3,3,3,3]]){
   for(const difficulty of ['Low','Moderate','High'] as const){
    const opts={partyLevels:levels,difficulty,seed:'nighthawk-encounter-'+difficulty,allowManualFeatures:true,maxMonsters:8};
    const first=planEncounter2024(opts),again=planEncounter2024(opts);
    expect(first).toEqual(again);
    expect(first.assessment.xp).toBeLessThanOrEqual(first.assessment.budget[difficulty.toLowerCase() as 'low'|'moderate'|'high']);
    expect(first.monsterIds.length).toBeLessThanOrEqual(levels.some(x=>x<=2)?Math.min(8,levels.length*2):8);
    expect(new Set(first.monsterIds).size).toBeLessThanOrEqual(3);
   }
  }
 });
 it('excludes incomplete traits without explicit opt-in and reports them when included',()=>{
  const safe=planEncounter2024({partyLevels:[3],difficulty:'High',seed:'safe-action'});
  expect(safe.manualFeatureIds).toHaveLength(0);
  expect(safe.monsterIds.every(id=>!getMonster(id)?.manualFeatures?.length)).toBe(true);
  const manual=assessEncounter2024([3],['brown-bear']);
  expect(manual.warnings.join()).toContain('DM adjudication');
  const recent=planEncounter2024({partyLevels:[3],difficulty:'Moderate',seed:'recent-enemy',
   recentMonsters:['bandit','guard'],allowManualFeatures:true});
  expect(recent.assessment.difficulty).not.toBe('Over budget');
 });
 it('places one through eight actors on connected, physically valid generated battlefields',()=>{
  for(const environment of ['warehouse-vermin','roadside-bandit','ruins-goblin-scouts'] as const){
   for(const count of [1,2,3,5,8]){
    const pts=adaptiveEnemyStarts(environment,'adaptive-battle-1',count);
    expect(pts).toHaveLength(count);
    const scenario=buildAdaptiveEncounter(environment,'adaptive-battle-1',
     Array.from({length:count},(_,i)=>i%2?'guard':'giant-rat'),'dasahi');
    expect(validateCombatScenario(scenario,'dasahi').actors).toHaveLength(count);
    expect(new Set(pts.map(p=>p.x+','+p.y)).size).toBe(count);
   }
  }
 });
});
