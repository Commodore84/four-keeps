import {describe,it,expect} from 'vitest';
import {createCharacterDraft} from '../app/CharacterCreator';
import {newCampaign,type Campaign} from './campaign';
import {merchantUnitCost} from './frontierShop';
import {OFFICIAL_EQUIPMENT_2024} from './officialEquipment2024';
import {reviewCharacter,reviewErrors} from './creationReview';
import {playerSheetSummary,playerToolTraining} from './playerSheetSummary';
import {earnedFeats,hasEarnedFeat,featInitiativeBonus,featHitPointBonus,evaluateFeatLab,ORIGIN_FEAT_REGISTRY,GENERAL_FEAT_REGISTRY,EPIC_BOON_REGISTRY,FIGHTING_STYLE_REGISTRY,previewOriginMechanic,validateOriginFeatChoices,originFeatChoices} from './featEngine';
function fixture(feat:'Alert'|'Tough',level=1):Campaign{
 const build=createCharacterDraft();
 build.selections.backgroundId=feat==='Alert'?'criminal':'farmer';
 const c=newCampaign('feat verification');
 return {...c,characterBuild:build,characterIdentity:{name:'Test',classId:'rogue',speciesId:'elf',backgroundId:build.selections.backgroundId!,draftId:build.id,pronouns:'',appearance:'',personality:'',backstory:''},
  character:{...c.character!,level,proficiencyBonus:Math.ceil(level/4)+1}};
}
describe('unified feat source and passive effects',()=>{
 it('catalogs Origin variants and keeps legacy separately',()=>{
  expect(ORIGIN_FEAT_REGISTRY).toHaveLength(12);
  expect(ORIGIN_FEAT_REGISTRY.every(f=>f.category==='origin')).toBe(true);
  expect(GENERAL_FEAT_REGISTRY.length).toBeGreaterThanOrEqual(41);
  expect(EPIC_BOON_REGISTRY).toHaveLength(12);
  expect(FIGHTING_STYLE_REGISTRY).toHaveLength(10);
 });
 it('derives grants from an earned background, never an unrelated planned or invented feat',()=>{
  const c=fixture('Alert',5);
  expect(earnedFeats(c)).toEqual([{id:'alert',name:'Alert',source:'background',level:1,legacyApproved:false}]);
  expect(hasEarnedFeat(c,'lucky')).toBe(false);
  expect(hasEarnedFeat({...c,characterIdentity:undefined},'alert')).toBe(false);
  expect(hasEarnedFeat({...c,characterBuild:undefined},'alert')).toBe(false);
  expect(hasEarnedFeat({...c,importedEarnedFeats:[{name:'Elven Accuracy',level:4,legacyApproved:false}]},'elven-accuracy')).toBe(false);
  expect(hasEarnedFeat({...c,importedEarnedFeats:[{name:'Elven Accuracy',level:4,legacyApproved:true}]},'elven-accuracy')).toBe(true);
 });
 it('applies Alert initiative based on proficiency and Tough HP based on level',()=>{
  expect(featInitiativeBonus(fixture('Alert',1))).toBe(2);
  expect(featInitiativeBonus(fixture('Alert',9))).toBe(4);
  expect(featHitPointBonus(fixture('Tough',1))).toBe(2);
  expect(featHitPointBonus(fixture('Tough',9))).toBe(18);
  expect(featHitPointBonus(fixture('Alert',9))).toBe(0);
  expect(playerSheetSummary(fixture('Alert',9))?.initiative).toBe(Math.floor(((fixture('Alert',9).character?.scores.dex??10)-10)/2)+4);
 });
 it('validates Skilled, Crafter, and Musician proficiencies and includes new Skilled skills in review',()=>{
  expect(originFeatChoices('Skilled')).toContain('Arcana');
  expect(originFeatChoices('Crafter')).toContain('Smith’s Tools');
  expect(originFeatChoices('Musician')).toContain('Musical Instrument: Lute');
  expect(validateOriginFeatChoices('Skilled',['Arcana','Athletics','Stealth'],['Arcana'])).toHaveLength(1);
  expect(validateOriginFeatChoices('Skilled',['Arcana','Athletics','Arcana'])).toHaveLength(1);
  expect(validateOriginFeatChoices('Skilled',['Arcana','Athletics','Stealth'])).toHaveLength(0);
  const d=createCharacterDraft(); d.selections.classId='rogue';d.selections.backgroundId='charlatan';
  d.selections.featProficiencies=['Arcana','Athletics','Survival'];
  expect(reviewErrors(d).some(x=>x.includes('Skilled'))).toBe(false);
  expect(reviewCharacter(d).skills).toEqual(expect.arrayContaining(['Arcana','Athletics','Survival']));
  const crafter=createCharacterDraft();crafter.selections.backgroundId='artisan';
  crafter.selections.featProficiencies=['Smith’s Tools','Cobbler’s Tools','Mason’s Tools'];
  const craftCampaign={...fixture('Alert'),characterBuild:crafter};
  expect(playerToolTraining(craftCampaign).toolNames).toEqual(expect.arrayContaining(crafter.selections.featProficiencies));
  d.selections.featProficiencies=['Arcana','Arcana','Survival'];
  expect(reviewErrors(d).some(x=>x.includes('Skilled'))).toBe(true);
 });
 it('reduces official nonmagical merchant prices by 20% only for earned Crafter',()=>{
  const base=fixture('Alert'),draft=createCharacterDraft();draft.selections.backgroundId='artisan';
  const crafted={...base,characterBuild:draft};
  const dagger=OFFICIAL_EQUIPMENT_2024.find(x=>x.id==='dagger')!;
  expect(dagger).toBeDefined();
  expect(merchantUnitCost(crafted,dagger)).toBe(dagger.costCp-Math.floor(dagger.costCp*0.2));
  expect(merchantUnitCost(base,dagger)).toBe(dagger.costCp);
  for(const id of ['potion-of-healing','spell-scroll-cantrip','spell-scroll-level-1']){
   const item=OFFICIAL_EQUIPMENT_2024.find(x=>x.id===id)!;
   expect(item?.category).toBe('gear'); // Magic hidden in the ordinary gear category
   expect(merchantUnitCost(crafted,item)).toBe(item.costCp);
  }
  const negotiated={...crafted,merchantDiscount:{itemId:'dagger',percent:10}} as Campaign;
  const afterCrafter=dagger.costCp-Math.floor(dagger.costCp*0.2);
  expect(merchantUnitCost(negotiated,dagger)).toBe(afterCrafter-Math.floor(afterCrafter*0.1));
 });
 it('keeps Developer fixtures pure and refuses invalid levels and dice',()=>{
  expect(evaluateFeatLab('alert',9,12)).toMatchObject({initiativeBonus:4,totalInitiative:16});
  expect(evaluateFeatLab('tough',9,12)).toMatchObject({hpBonus:18});
  expect(evaluateFeatLab('lucky',5,3,17,12,0)).toMatchObject({bestD20:17,dice:[3,17],luckRemaining:3});
  expect(evaluateFeatLab('lucky',5,3,17,12,3)).toMatchObject({bestD20:3,dice:[3],luckRemaining:0});
  expect(evaluateFeatLab('elven-accuracy',4,2,4,19)).toMatchObject({bestD20:19,dice:[2,4,19]});
  expect(previewOriginMechanic('healer',9,4)).toContain('restores 8 HP');
  expect(previewOriginMechanic('musician',9,4)).toContain('up to 4');
  expect(previewOriginMechanic('magic-initiate-wizard',2,4)).toContain('one free casting');
  expect(previewOriginMechanic('tavern-brawler',1,4)).toContain('1d4');
  expect(evaluateFeatLab('healer',1,7).note).toContain('Battle Medic');
  expect(()=>evaluateFeatLab('alert',21,10)).toThrow();
 });
});
