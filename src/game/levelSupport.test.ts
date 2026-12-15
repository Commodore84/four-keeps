import {describe,it,expect} from 'vitest';
import {CLASSES} from './creationClasses';
import {levelSupport,levelFiveSupport} from './levelSupport';
import {newCampaign} from './campaign';
import {importedLevelUpIssues} from './importedLevelUp';
import type {Campaign} from './campaign';
function imported(classId:string,level:number,xp=6500):Campaign{
 const c=newCampaign('Support contract');
 return {...c,xp,character:{...c.character!,classId,level},characterIdentity:{name:'Test',classId,speciesId:'elf',backgroundId:'sage',draftId:'t',pronouns:'',appearance:'',personality:'',backstory:''},
 characterBuild:{rules:{allowCompatibleLegacy:false}} as Campaign['characterBuild']};
}
describe('V47 Run 4 mechanically gated class progression',()=>{
 it('lists exactly all twelve classes with an explicit level-five status',()=>{
  expect(CLASSesSafe()).toHaveLength(12);
  expect(levelFiveSupport().map(s=>s.classId)).toEqual(CLASSesSafe());
  expect(levelFiveSupport().filter(s=>s.mechanics==='supported').map(s=>s.classId)).toEqual(['rogue']);
 });
 it('blocks unsafe level-two advancement rather than granting HP without class mechanics',()=>{
  for(const cls of CLASSES.filter(c=>!['rogue','warlock','wizard'].includes(c.id))){
   expect(levelSupport(cls.id,2).mechanics).toBe('blocked');
   expect(importedLevelUpIssues(imported(cls.id,1,300),{hpGain:5,confirm:true}).join(' ')).toContain('not enabled');
  }
 });
 it('guards level five spellcasting and keeps established low-level slices',()=>{
  for(const cls of ['wizard','warlock']){
   expect(levelSupport(cls,4).mechanics).toBe('supported');
   expect(levelSupport(cls,5).mechanics).toBe('blocked');
   expect(importedLevelUpIssues(imported(cls,4),{hpGain:5,confirm:true}).join(' ')).toContain('not yet supported');
  }
  for(const n of [2,3,4,5])expect(levelSupport('rogue',n).mechanics).toBe('supported');
 });
 it('rejects invalid classes and levels, without relying on display-only milestones',()=>{
  expect(levelSupport('not-a-class',2).mechanics).toBe('blocked');
  expect(levelSupport('fighter',21).mechanics).toBe('blocked');
  expect(levelSupport('fighter',1).mechanics).toBe('supported');
 });
});
function CLASsesSafe(){return CLASSES.map(c=>c.id)}
