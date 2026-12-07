import {describe,expect,it} from 'vitest';
import {newCampaign,isCampaign} from './campaign';
import {mergeWorld} from './world';
import {applyQuestActions} from './questEngine';
import {applyThreadActions,threadDmContext} from './campaignThreads';
const start=()=>({...newCampaign('Threads'),world:mergeWorld(undefined,{npcs:[{name:'Mira',role:'Guard',location:'Dasahi',relationship:'neutral'}],places:[{name:'Old Bridge',description:'Crossing'}]})});
const thread={type:'thread',id:'bridge-accord',title:'Bridge Accord',summary:'Mira and the town disagree about the bridge'};
describe('campaign threads and consequences',()=>{
 it('persists grounded consequences and survives reload',()=>{
  const c=applyThreadActions(start(),[thread,{type:'consequence',id:'mira-promises',threadId:'bridge-accord',subjectKind:'npc',subjectId:'mira',detail:'Mira promises to speak to the council'}],'action-1');
  expect(c.campaignThreads?.[0].status).toBe('open');
  expect(threadDmContext(c).consequences).toHaveLength(1);
  expect(isCampaign(JSON.parse(JSON.stringify(c)))).toBe(true);
  expect(applyThreadActions(c,[thread],'action-1')).toBe(c);
 });
 it('requires known world records or established quests',()=>{
  const c=start();
  expect(()=>applyThreadActions(c,[thread,{type:'consequence',id:'hidden',threadId:'bridge-accord',subjectKind:'npc',subjectId:'unknown',detail:'Unknown betrayal'}],'x')).toThrow();
  expect(c.campaignThreads).toBeUndefined();
  const withQuest=applyQuestActions(c,[{type:'discover',id:'escort-mira',title:'Escort Mira',kind:'side',summary:'Guard a journey',objectives:[{id:'talk',text:'Speak to Mira'}]}],'q');
  expect(applyThreadActions(withQuest,[{...thread,questId:'escort-mira'}],'x').campaignThreads?.[0].questId).toBe('escort-mira');
 });
 it('does not reopen closed threads or accept malformed changes',()=>{
  const c=applyThreadActions(start(),[thread,{type:'resolve',id:'bridge-accord'}],'a');
  expect(c.campaignThreads?.[0].status).toBe('resolved');
  expect(()=>applyThreadActions(c,[{type:'fail',id:'bridge-accord'}],'b')).toThrow();
  expect(()=>applyThreadActions(start(),[{...thread,id:'../evil'}],'b')).toThrow();
 });
});
