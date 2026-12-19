import {describe,it,expect} from 'vitest';
import {newCampaign,awardExperience,isCampaign} from './campaign';
import {recordAdvancementRest,advancementStatus} from './advancementEligibility';
import {restedLevelUpIssues,applyRestedLevelUp} from './restedLevelUp';
import {recruitPartyAlly} from './partyAllies';
import {createBackup,parseBackup} from './backup';
import type {Campaign} from './campaign';
function imported(level=1,xp=300):Campaign{
 const base=newCampaign('Advancement','advancement-fixture');
 return {...base,xp,character:{...base.character!,level,classId:'rogue'},characterIdentity:{
  name:'Explorer',speciesId:'elf',backgroundId:'sage',classId:'rogue',draftId:'draft',pronouns:'',appearance:'',personality:'',backstory:''},
  characterBuild:{rules:{allowCompatibleLegacy:false}} as Campaign['characterBuild']};
}
const choice={hpGain:5,confirm:true};
function rested(c:Campaign,minute=480){return recordAdvancementRest({...c,elapsedMinutes:minute,lastLongRestCompletedAt:minute},minute);}
describe('V47 Run 3 safe long rest advancement',()=>{
 it('cannot advance before safe rest, then applies only one earned level and round trips a backup',()=>{
  const c=recruitPartyAlly(imported(1,900),{id:'ally-abcde',name:'Tess',classId:'fighter'},true);
  expect(restedLevelUpIssues(c,choice).join(' ')).toContain('safe Long Rest');
  expect(()=>applyRestedLevelUp(c,choice)).toThrow();
  const ready=rested(c);
  expect(advancementStatus(ready).rested).toBe(true);
  const next=applyRestedLevelUp(ready,choice);
  expect(next.character!.level).toBe(2);
  expect(next.partyAllies![0]).toMatchObject({level:2,partyLevel:2,xp:900});
  expect(next.xp).toBe(900);
  expect(c.character!.level).toBe(1);
  expect(JSON.parse(JSON.stringify(next)).character.level).toBe(2);
  expect(JSON.parse(JSON.stringify(next)).advancementRest.playerLevel).toBe(3);
 });
 it('supports sequential earned levels without granting unchosen subclasses',()=>{
  let c=rested(imported(1,2700));
  c=applyRestedLevelUp(c,choice);
  expect(c.character!.level).toBe(2);
  const chosen={...choice,subclassId:'rogue-arcane-trickster',arcaneCantrips:['Minor Illusion','Message'],arcaneSpells:['Shield','Magic Missile','Disguise Self']};
  expect(restedLevelUpIssues(c,chosen)).toEqual([]);
  c=applyRestedLevelUp(c,chosen);
  expect(c.character!.level).toBe(3);
  expect(c.xp).toBe(2700);
  expect(restedLevelUpIssues(c,{...choice,featPlan:'Ability Score Improvement',abilityIncreases:{Dex:2},arcaneSpells:['Detect Magic']})).toEqual([]);
 });
 it('accepts a distinct legacy level-ten spell and legal ASI without relaxing modern requirements',()=>{
  const base=imported(8,64000);
  const ready=rested({...base,importedSubclassId:'rogue-arcane-trickster',character:{...base.character!,subclass:undefined,scores:{...base.character!.scores,dex:17,con:14},preparedSpells:['Shield','Magic Missile','Sleep','Charm Person','Disguise Self']}});
  const nine=applyRestedLevelUp(ready,{...choice,arcaneSpells:['Hold Person']});
  const ten={...choice,featPlan:'Ability Score Improvement',abilityIncreases:{Dex:2},arcaneSpells:['Detect Magic']};
  const spellIssue='Choose distinct supported Wizard spells to reach the Arcane Trickster prepared-spell progression.';
  expect(restedLevelUpIssues(nine,ten)).toEqual([]);
  expect(restedLevelUpIssues(nine,{...ten,arcaneSpells:[]})).toContain(spellIssue);
  expect(restedLevelUpIssues(nine,{...ten,arcaneSpells:['Hold Person']})).toContain(spellIssue);
  const next=applyRestedLevelUp(nine,ten);
  expect(next.character).toMatchObject({level:10,scores:{dex:19},spellSlots:{level2:3}});
  expect(next.character!.preparedSpells).toEqual(expect.arrayContaining(['Hold Person','Detect Magic']));
  const modern={...nine,character:{...nine.character!,subclass:'Arcane Trickster' as const,cantrips:['Mage Hand','Message','Minor Illusion'],scores:{...nine.character!.scores,dex:19}}};
  expect(restedLevelUpIssues(modern,ten)).toEqual(expect.arrayContaining(['Invalid Dex increase.','Choose the additional Wizard cantrip for Arcane Trickster progression.']));
  expect(restedLevelUpIssues(modern,{...ten,abilityIncreases:{Dex:1,Con:1},arcaneCantrips:['Fire Bolt']})).toEqual([]);
 });
 it('does not authorize higher levels from experience awarded after rest',()=>{
  let c=rested(imported(1,300));
  c=awardExperience(c,600,'Later encounter','later-award');
  c=applyRestedLevelUp(c,choice);
  expect(c.character!.level).toBe(2);
  expect(restedLevelUpIssues(c,{...choice,subclassId:'rogue-arcane-trickster',arcaneCantrips:['Minor Illusion','Message'],arcaneSpells:['Shield','Magic Missile','Disguise Self']}).join(' ')).toContain('safe Long Rest');
 });
 it('rejects incomplete choices, unsafe combat, and unsupported subclass',()=>{
  const c=rested(imported(2,900));
  expect(restedLevelUpIssues(c,{...choice,confirm:false}).join(' ')).toContain('Explicit confirmation');
  expect(restedLevelUpIssues(c,choice).join(' ')).toContain('Choose a valid subclass');
  expect(restedLevelUpIssues({...c,pendingCheck:{skill:'Perception',mode:'normal',reason:'Test',token:'test'}},choice).join(' ')).toContain('current encounter');
  expect(()=>applyRestedLevelUp(c,{...choice,subclassId:'rogue-thief'})).toThrow();
 });
 it('accepts legacy backups without the optional rest record but blocks advancement until new rest',()=>{
  const old=parseBackup(JSON.stringify(createBackup(newCampaign('Legacy'))));
  expect(isCampaign(old)).toBe(true);
  expect(old.advancementRest).toBeUndefined();
  expect(restedLevelUpIssues(imported(),choice).join(' ')).toContain('safe Long Rest');
 });
});
