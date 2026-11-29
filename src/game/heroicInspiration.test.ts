import {describe,it,expect} from 'vitest';
import {newCampaign} from './campaign';
import {rerollPendingCheckWithInspiration} from './heroicInspiration';
const base=()=>({...newCampaign('Inspiration'),heroicInspiration:{nighthawk:true},
 pendingCheck:{token:'stealth-4',skill:'Stealth',reason:'Sneak',mode:'advantage' as const,dice:[18,5]}});
describe('Heroic Inspiration on real pending checks',()=>{
 it('replaces only the selected die and consumes inspiration once, even if the new roll is worse',()=>{
  const c=base(),next=rerollPendingCheckWithInspiration(c,0,2);
  expect(next.pendingCheck?.dice).toEqual([2,5]);
  expect(next.pendingCheck?.inspirationOriginalDice).toEqual([18,5]);
  expect(next.pendingCheck?.inspirationUsed).toBe(true);
  expect(next.heroicInspiration?.nighthawk).toBe(false);
  expect(c.pendingCheck?.dice).toEqual([18,5]);
  expect(JSON.parse(JSON.stringify(next)).pendingCheck.inspirationUsed).toBe(true);
  expect(()=>rerollPendingCheckWithInspiration(next,1,20)).toThrow('Heroic Inspiration');
 });
 it('rejects unearned, unrolled, invalid faces and out-of-range die choices',()=>{
  const c=base();
  expect(()=>rerollPendingCheckWithInspiration({...c,heroicInspiration:{}},0,4)).toThrow();
  expect(()=>rerollPendingCheckWithInspiration({...c,pendingCheck:{...c.pendingCheck!,dice:undefined}},0,4)).toThrow();
  expect(()=>rerollPendingCheckWithInspiration(c,2,4)).toThrow();
  expect(()=>rerollPendingCheckWithInspiration(c,0,21)).toThrow();
  expect(()=>rerollPendingCheckWithInspiration(c,0,1.5)).toThrow();
 });
});
