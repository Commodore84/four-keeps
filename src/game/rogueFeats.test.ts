import {describe,it,expect} from 'vitest';
import {createCharacterDraft} from '../app/CharacterCreator';
import {newCampaign,type Campaign} from './campaign';
import {completePlayerRest} from './playerRecovery';
import {elvenAccuracyEligible,hasLuckyFeat,luckPoints,luckyRollMode,spendLucky} from './rogueFeats';

function rogue(backgroundId='wayfarer'):Campaign{
 const c=newCampaign('Nighthawk feats');
 const draft=createCharacterDraft();
 draft.selections.backgroundId=backgroundId;
 return {...c,characterIdentity:{name:'Nighthawk',classId:'rogue',speciesId:'elf',lineageId:'wood-elf',backgroundId,draftId:draft.id,pronouns:'',appearance:'',personality:'',backstory:''},
  characterBuild:draft,character:{...c.character!,classId:'rogue',level:1,proficiencyBonus:2,currentHitPoints:10,maxHitPoints:10}};
}
describe('Nighthawk earned feats',()=>{
 it('only grants Lucky from an earned background, not a future plan or character name',()=>{
  const earned=rogue();expect(hasLuckyFeat(earned)).toBe(true);
  expect(luckPoints(earned)).toEqual({maximum:2,used:0,remaining:2});
  expect(hasLuckyFeat(rogue('criminal'))).toBe(false);
  expect(()=>spendLucky(rogue('criminal'),'a test')).toThrow('earned Lucky');
 });
 it('persists a spent Luck Point once, forbids overuse and recovers only on a Long Rest',()=>{
  const base=rogue();
  const one=spendLucky(base,'Stealth check');
  const saved=JSON.parse(JSON.stringify(one)) as Campaign;
  const two=spendLucky(saved,'attack');
  expect(luckPoints(base).remaining).toBe(2);
  expect(luckPoints(saved)).toMatchObject({used:1,remaining:1});
  expect(luckPoints(two)).toMatchObject({used:2,remaining:0});
  expect(()=>spendLucky(two,'another attack')).toThrow('unspent Luck Point');
  expect(luckPoints(completePlayerRest(two,'short',{confirmedSafe:true})).remaining).toBe(0);
  expect(luckPoints(completePlayerRest(two,'long',{confirmedSafe:true})).remaining).toBe(2);
  expect(one.journal.at(-1)?.text).toContain('Lucky: spent 1');
 });
 it('scales with proficiency and cancels Disadvantage correctly',()=>{
  const leveled={...rogue(),character:{...rogue().character!,level:5,proficiencyBonus:3}} as Campaign;
  const spent=spendLucky(leveled,'Perception');
  expect(luckPoints(spent)).toMatchObject({maximum:3,used:1,remaining:2});
  expect(luckyRollMode('normal')).toBe('advantage');
  expect(luckyRollMode('disadvantage')).toBe('normal');
  expect(luckyRollMode('advantage')).toBe('advantage');
 });
 it('only activates approved earned Elven Accuracy for eligible attacks',()=>{
  const base=rogue();
  const foreseen={...base,character:{...base.character!,level:4}} as Campaign;
  expect(elvenAccuracyEligible(foreseen,'Dexterity')).toBe(false);
  const earned={...foreseen,importedEarnedFeats:[{level:4,name:'Elven Accuracy',ability:'Dex',legacyApproved:true}]};
  expect(elvenAccuracyEligible(earned,'Dexterity')).toBe(true);
  expect(elvenAccuracyEligible(earned,'Strength')).toBe(false);
  expect(elvenAccuracyEligible({...earned,character:{...earned.character!,level:3}},'Dexterity')).toBe(false);
  expect(elvenAccuracyEligible({...earned,importedEarnedFeats:[{level:4,name:'Elven Accuracy',legacyApproved:false}]},'Dexterity')).toBe(false);
 });
});
