import {describe,it,expect} from 'vitest';
import {appendCombatCalculation,validCombatCalculations,type CombatCalculation} from './combatCalculations';
import {newCampaign,isCampaign} from './campaign';
import {rulesExplanations} from './rulesExplanations';

const attack:CombatCalculation={id:'a1',kind:'attack',label:'Shortbow',dice:[8,17],selected:17,modifier:5,total:22,outcome:'hit',components:[{label:'Recorded attack bonus',value:5}],createdAt:'2026-12-15T12:00:00Z'};
describe('V46 combat calculation snapshots',()=>{
 it('preserves old campaign shape, and accepts old data without new fields',()=>{
  const legacy=newCampaign('Old save');
  expect(legacy.combatCalculations).toBeUndefined();
  expect(isCampaign(legacy)).toBe(true);
  expect(rulesExplanations(legacy).filter(x=>x.id.startsWith('calculation-'))).toEqual([]);
 });
 it('records immutable arithmetic and gives no enemy Armor Class',()=>{
  const c=newCampaign('Recorded');
  const next=appendCombatCalculation(c,attack);
  expect(c.combatCalculations).toBeUndefined();
  expect(next.combatCalculations).toEqual([attack]);
  expect(isCampaign(next)).toBe(true);
  const rule=rulesExplanations(next).find(x=>x.id==='calculation-a1')!;
  expect(rule.facts.join(' ')).toContain('8 / 17 → selected 17 +5 = 22');
  expect(rule.facts.join(' ')).toContain('Enemy Armor Class remains hidden');
  expect(rule.facts.join(' ')).not.toContain('vs AC 12');
 });
 it('handles saved damage including Sneak Attack and a clamped result',()=>{
  const c=appendCombatCalculation(newCampaign('Damage'),{...attack,id:'d',kind:'damage',dice:[2,3,4],selected:undefined,modifier:-1,total:8,outcome:undefined,components:[{label:'Weapon dice',value:2},{label:'Sneak Attack',value:7},{label:'Ability modifier',value:-1}]});
  expect(rulesExplanations(c).find(x=>x.id==='calculation-d')!.facts.join(' ')).toContain('Sneak Attack: +7');
 });
 it('keeps last 60 events and rejects invalid backup records',()=>{
  let c=newCampaign('Capped');
  for(let i=0;i<65;i++)c=appendCombatCalculation(c,{...attack,id:'a'+i});
  expect(c.combatCalculations).toHaveLength(60);
  expect(c.combatCalculations?.[0].id).toBe('a5');
  expect(isCampaign(c)).toBe(true);
  expect(validCombatCalculations([{...attack,total:Number.NaN}])).toBe(false);
  expect(isCampaign({...c,combatCalculations:[{...attack,dice:[500]}]})).toBe(false);
 });
 it('shows persisted saves without reconstructing hidden numbers',()=>{
  const c=appendCombatCalculation(newCampaign('Save'),{id:'s',kind:'saving-throw',label:'Shove save',dice:[12],selected:12,modifier:3,total:15,dc:12,outcome:'success',components:[{label:'Save proficiency',value:2},{label:'Ability modifier',value:1}],createdAt:'2026-12-15'});
  const restored=JSON.parse(JSON.stringify(c));
  expect(isCampaign(restored)).toBe(true);
  const facts=rulesExplanations(restored).find(x=>x.id==='calculation-s')!.facts.join(' ');
  expect(facts).toContain('Recorded DC: 12');
  expect(facts).toContain('Save proficiency: +2');
  expect(facts).toContain('Engine result: success');
 });
});
