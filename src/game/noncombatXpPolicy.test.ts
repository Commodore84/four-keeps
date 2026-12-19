import {describe,it,expect} from 'vitest';
import {mappedSceneXp,narrativeAccomplishmentXp} from './noncombatXpPolicy';
import {xpThresholds} from './campaign';

describe('noncombat XP balance',()=>{
 it('keeps mapped rewards fixed and denies unsupported difficulty',()=>{
  expect([10,15,20,5,12,25,NaN].map(mappedSceneXp)).toEqual([10,25,50,0,0,0,0]);
 });
 it('uses deterministic milestone tiers without rewarding trivial actions by level',()=>{
  expect(Array.from({length:11},(_,i)=>narrativeAccomplishmentXp(i+1))).toEqual([50,50,50,50,150,150,150,150,150,150,300]);
  expect([0,1.5,16,17,20,21,NaN].map(narrativeAccomplishmentXp)).toEqual([0,0,300,500,500,0,0]);
  for(let level=1;level<=11;level++){
   const span=xpThresholds[level]-xpThresholds[level-1];
   expect(narrativeAccomplishmentXp(level)/span).toBeLessThanOrEqual(1/6);
   if(level>=5)expect(mappedSceneXp(10)/span).toBeLessThan(0.002);
  }
 });
});
