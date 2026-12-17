import {describe,it,expect} from 'vitest';
import {newCampaign,awardExperience,isCampaign} from './campaign';
import {eligibleLevel,advancementStatus,recordAdvancementRest} from './advancementEligibility';
import {recruitPartyAlly,setPartyAllyActive} from './partyAllies';
import {applyQuestActions} from './questEngine';
describe('V47 XP eligibility',()=>{
 it('records threshold crossing, multiple levels and confirmed rest without applying class mechanics',()=>{
  let c=newCampaign('XP');const level=c.character!.level;
  c=awardExperience(c,2700,'Expedition','exp-1');
  expect(eligibleLevel(c.xp!)).toBe(4);
  expect(c.character!.level).toBe(level);
  expect(advancementStatus(c).rested).toBe(false);
  c=recordAdvancementRest(c,480);
  expect(advancementStatus(c).rested).toBe(true);
  expect(isCampaign(JSON.parse(JSON.stringify(c)))).toBe(true);
 });
 it('keeps permanent companions on the player's total across inactivity and refuses duplicate awards',()=>{
  let c=newCampaign('Party');
  c=awardExperience(c,300,'First victory','v1');
  c=recruitPartyAlly(c,{id:'ally-abcde',name:'Tess',classId:'fighter'},true);
  expect(c.partyAllies![0].xp).toBe(300);
  c=awardExperience(c,300,'Second victory','v2');
  expect(c.partyAllies![0].xp).toBe(600);
  expect(awardExperience(c,300,'Second victory','v2')).toBe(c);
  c=setPartyAllyActive(c,'ally-abcde',false);
  c=awardExperience(c,300,'Third victory','v3');
  expect(c.partyAllies![0].xp).toBe(900);
  expect(isCampaign(JSON.parse(JSON.stringify(c)))).toBe(true);
 });
 it('awards declared quest XP exactly once on completed objectives',()=>{
  let c=newCampaign('Quest');
  c=applyQuestActions(c,[{type:'discover',id:'find-arch',title:'Find arch',kind:'side',summary:'Find relic',objectives:[{id:'proof',text:'Find proof'}],rewardXp:400},{type:'accept',id:'find-arch'}],'one');
  expect(c.xp).toBe(0);
  c=applyQuestActions(c,[{type:'objective',id:'find-arch',objectiveId:'proof'},{type:'complete',id:'find-arch'}],'two');
  expect(c.xp).toBe(400);
  expect(applyQuestActions(c,[{type:'complete',id:'find-arch'}],'two')).toBe(c);
  expect(isCampaign(JSON.parse(JSON.stringify(c)))).toBe(true);
 });
 it('rejects malformed stored safe rest',()=>{
  expect(isCampaign({...newCampaign('No'),advancementRest:{completedAt:-2,playerLevel:3,allyIds:[]}})).toBe(false);
 });
});
