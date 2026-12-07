import {describe,it,expect} from 'vitest';
import {newCampaign} from './campaign';
import {applyQuestActions,questDmContext} from './questEngine';
import {claimQuestPayment} from './encounterRewardResolution';
const discovered={type:'discover',id:'missing-caravan',title:'The Missing Caravan',kind:'side',summary:'Find the vanished caravan',objectives:[{id:'find-trail',text:'Find the trail'},{id:'report',text:'Report to merchant'}],promisedReward:'50 GP'};
describe('quest lifecycle',()=>{
 it('creates discovered quest and preserves on saved JSON reload',()=>{
  const c=applyQuestActions(newCampaign('Test'),[discovered],'turn-1');
  expect(JSON.parse(JSON.stringify(c)).quests[0].status).toBe('discovered');
  expect(questDmContext(c)[0].id).toBe('missing-caravan');
 });
 it('accepts, progresses and completes only verified objectives',()=>{
  const c=applyQuestActions(newCampaign('Test'),[discovered,{type:'accept',id:'missing-caravan'},{type:'objective',id:'missing-caravan',objectiveId:'find-trail'}],'turn-1');
  expect(c.quests?.[0].status).toBe('active');
  expect(()=>applyQuestActions(c,[{type:'complete',id:'missing-caravan'}],'turn-2')).toThrow();
  const finished=applyQuestActions(c,[{type:'objective',id:'missing-caravan',objectiveId:'report'},{type:'complete',id:'missing-caravan'}],'turn-2');
  expect(finished.quests?.[0].status).toBe('completed');
  expect(finished.inventoryLedger).toBeUndefined();
  expect(finished.xp).toBe(0);
 });
 it('posts a bounded quest payment after completion and credits only on collection',()=>{
  let c=applyQuestActions(newCampaign('Test'),[{...discovered,rewardGp:50,giver:'Caravan Master',location:'Dasahi'},{type:'accept',id:'missing-caravan'},{type:'objective',id:'missing-caravan',objectiveId:'find-trail'},{type:'objective',id:'missing-caravan',objectiveId:'report'},{type:'complete',id:'missing-caravan'}],'turn-reward');
  expect(c.questPayouts?.[0]).toMatchObject({id:'quest-missing-caravan',amountGp:50,status:'available'});
  const paid=claimQuestPayment(c,'quest-missing-caravan');
  expect(paid.inventoryLedger?.currency.GP).toBe(50);
  expect(claimQuestPayment(paid,'quest-missing-caravan')).toBe(paid);
  expect(applyQuestActions(c,[{type:'complete',id:'missing-caravan'}],'turn-reward')).toBe(c);
 });
 it('is idempotent on replay and fails atomically',()=>{
  const c=applyQuestActions(newCampaign('Test'),[discovered],'turn-1');
  expect(applyQuestActions(c,[discovered],'turn-1')).toBe(c);
  expect(()=>applyQuestActions(c,[{type:'accept',id:'missing-caravan'},{type:'objective',id:'wrong',objectiveId:'find-trail'}],'turn-2')).toThrow();
  expect(c.quests?.[0].status).toBe('discovered');
 });
 it('rejects malformed IDs, duplicate objectives and invented map pins',()=>{
  expect(()=>applyQuestActions(newCampaign('Test'),[{...discovered,id:'../../bad'}],'x')).toThrow();
  expect(()=>applyQuestActions(newCampaign('Test'),[{...discovered,objectives:[{id:'same',text:'one'},{id:'same',text:'two'}]}],'x')).toThrow();
  const c=applyQuestActions(newCampaign('Test'),[{...discovered,mapSiteId:'hidden-city'}],'x');
  expect(c.quests?.[0].mapSiteId).toBeUndefined();
 });
});
