import {describe,it,expect} from 'vitest';
import {newCampaign} from './campaign';
import {rulesExplanations} from './rulesExplanations';

describe('saved mechanical explanations',()=>{
 it('does not fabricate results from an empty campaign',()=>{
  const c=newCampaign('Empty');
  expect(rulesExplanations(c).some(x=>x.id==='attack'||x.id==='check'||x.id==='xp'||x.id==='spell-save')).toBe(false);
 });
 it('uses saved skill proficiency and dice, never fabricates a DC',()=>{
  const c=newCampaign('Checks');
  c.pendingCheck={token:'t',skill:'Stealth',mode:'advantage',dice:[5,17],reason:'Scouting'};
  const x=rulesExplanations(c).find(x=>x.id==='check')!;
  expect(x.facts.join(' ')).toContain('Higher die selected');
  expect(x.facts.join(' ')).toContain('expertise');
  expect(x.facts.join(' ')).toContain('not available until adjudication');
  expect(x.facts.join(' ')).not.toMatch(/DC \d+/);
 });
 it('only reconstructs attack arithmetic when the saved math matches',()=>{
  const c=newCampaign('Combat');
  c.combat={status:'initiative-set',enemyName:'Goblin',enemyInitiative:6,round:1,
   attack:{phase:'resolved',d20:14,total:19,hit:true,damage:7,weaponSnapshot:{name:'Dagger',id:'dagger',mode:'melee',damageDice:'1d4',attackBonus:5,damageModifier:3,proficient:true,ranged:false,normalRange:5,maximumRange:5,reach:5,count:1,finesse:true,heavyPenalty:false,action:'action'},weaponDamageRolls:[4]}} as NonNullable<typeof c.combat>;
  const x=rulesExplanations(c).find(x=>x.id==='attack')!;
  expect(x.facts.join(' ')).toContain('14 + recorded attack bonus +5 = 19');
  expect(x.facts.join(' ')).toContain('weapon dice 4 + modifier +3 = 7');
  c.combat.attack!.total=20;
  expect(rulesExplanations(c).find(x=>x.id==='attack')!.facts.join(' ')).toContain('provenance is not saved');
 });
 it('reports recorded spell saving throw and XP without retroactive assumptions',()=>{
  const c=newCampaign('Records');
  c.combat={status:'completed',enemyName:'Rat',enemyInitiative:2,round:1,lastSpellSave:{spell:'Mind Sliver',target:'Rat',roll:8,total:9,dc:13,success:false,damage:3}} as NonNullable<typeof c.combat>;
  c.xp=50;c.xpAwards=[{id:'rat',amount:50,reason:'Defeated Rat'}];
  const texts=rulesExplanations(c).map(x=>x.facts.join(' ')).join(' ');
  expect(texts).toContain('total 9 vs recorded DC 13');
  expect(texts).toContain('Total campaign XP: 50');
  expect(texts).not.toContain('Enemy AC');
 });
 it('does not mutate stored snapshots',()=>{
  const c=newCampaign('Stable');c.pendingCheck={token:'x',skill:'Athletics',reason:'Climb',mode:'normal',dice:[10]};
  const before=JSON.stringify(c);
  rulesExplanations(c);expect(JSON.stringify(c)).toBe(before);
 });
});
