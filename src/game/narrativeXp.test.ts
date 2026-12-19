import {describe,it,expect} from 'vitest';
import {newCampaign,addExchange,awardExperience,isCampaign,type Campaign} from './campaign';
import {beginAdventureSession} from './adventureSession';
import {prepareAdventureAction,commitAdventureAction} from './adventureOrchestrator';
import {applyThreadActions} from './campaignThreads';
import {mergeWorld} from './world';
import {recruitPartyAlly} from './partyAllies';
import {createBackup,parseBackup} from './backup';
import {awardVerifiedNarrativeXp,narrativeCheckActionId,NARRATIVE_XP_CATEGORIES} from './noncombatXp';

const now='2026-12-18T20:00:00Z';
const threadId='missing-ledger', consequenceId='ledger-uncovered';
const open={type:'thread',id:threadId,title:'Recover the missing ledger',summary:'The harbor investigation is blocked by missing evidence.'};
const close=(kind:'npc'|'place'='place')=>[
 {type:'consequence',id:consequenceId,threadId,subjectKind:kind,subjectId:kind==='npc'?'mara':'harbor',detail:'The ledger has been recovered and the evidence made available.'},
 {type:'resolve',id:threadId}
];
function fixture(level=1):Campaign{
 let c=beginAdventureSession({...newCampaign('Narrative XP','narrative-xp',now),characterIdentity:{name:'Hero',speciesId:'human',backgroundId:'guard',classId:'rogue',draftId:'draft',pronouns:'',appearance:'',personality:'',backstory:''}},now);
 c={...c,character:{...c.character!,level},world:mergeWorld(c.world,{places:[{name:'Harbor',description:'A known location'}],npcs:[{name:'Mara',role:'Clerk',location:'Harbor'}]})};
 return applyThreadActions(c,[open],'establish-thread',now);
}
const nomination=(category:string='discovery')=>({category,threadId,consequenceId});
function complete(c:Campaign,actionId='action-one',kind:'npc'|'place'='place'){
 const before=prepareAdventureAction(c,'I resolve the missing ledger problem.',actionId,now);
 const after=applyThreadActions(commitAdventureAction(before,actionId,'The ledger is recovered.',now),close(kind),actionId,now);
 return {before,after,actionId};
}
describe('durable narrative accomplishment XP',()=>{
 it.each(NARRATIVE_XP_CATEGORIES)('recognizes %s only on committed resolution and consequence',category=>{
  const {before,after,actionId}=complete(fixture(), 'action-one',category==='negotiation'?'npc':'place');
  const next=awardVerifiedNarrativeXp(before,after,actionId,nomination(category),undefined,now);
  expect(next.xpAwards?.at(-1)).toMatchObject({id:'noncombat-thread:'+threadId,amount:50,source:category});
  expect(next.journal.at(-1)?.text).toContain('+50 XP');
  expect(isCampaign(next)).toBe(true);
 });
 it('scales from level 5 to 11, synchronizes permanent companions and survives backup',()=>{
  for(const [level,amount] of [[5,150],[11,300]]){
   let c=fixture(level);
   c=recruitPartyAlly(c,{id:'ally-abcde',name:'Tess',classId:'fighter'},true,now);
   c=recruitPartyAlly(c,{id:'ally-guard',name:'Escort',profile:'guard',membership:'escort'},true,now);
   const {before,after,actionId}=complete(c);
   const awarded=awardVerifiedNarrativeXp(before,after,actionId,nomination(),undefined,now);
   expect(awarded.partyAllies?.map(a=>a.xp)).toEqual([amount,0]);
   const restored=parseBackup(JSON.stringify(createBackup(awarded)));
   expect(restored.xpAwards).toEqual(awarded.xpAwards);
   expect(restored.campaignConsequences).toEqual(awarded.campaignConsequences);
   expect(restored.campaignThreads?.[0].status).toBe('resolved');
  }
 });
 it('rejects routine narration, same-turn invented threads, incorrect evidence, and DM-selected amounts',()=>{
  const {before,after,actionId}=complete(fixture());
  expect(awardVerifiedNarrativeXp(before,commitAdventureAction(before,actionId,'Routine movement',now),actionId,nomination())).toMatchObject({xp:0});
  expect(awardVerifiedNarrativeXp({...before,campaignThreads:[]},after,actionId,nomination())).toBe(after);
  expect(awardVerifiedNarrativeXp(before,after,actionId,{...nomination(),amount:999})).toBe(after);
  expect(awardVerifiedNarrativeXp(before,after,actionId,{...nomination(),consequenceId:'unrelated'})).toBe(after);
  expect(awardVerifiedNarrativeXp(before,after,'wrong-action',nomination())).toBe(after);
  expect(awardVerifiedNarrativeXp(before,after,actionId,nomination('negotiation'))).toBe(after);
  expect(awardVerifiedNarrativeXp(before,{...after,campaignConsequences:[]},actionId,nomination()).xp).toBe(0);
 });
 it('rejects reworded replay, quest-linked threads and competing XP or mapped evidence',()=>{
  const {before,after,actionId}=complete(fixture());
  const awarded=awardVerifiedNarrativeXp(before,after,actionId,nomination());
  // The durable thread identity, not the response wording/category, determines the award.
  const replay=complete({...awarded,campaignThreads:before.campaignThreads,campaignConsequences:[]},'action-two');
  expect(awardVerifiedNarrativeXp(replay.before,replay.after,replay.actionId,nomination('problem-solving'))).toBe(replay.after);
  const linked={...before,campaignThreads:before.campaignThreads?.map(t=>({...t,questId:'quest-ledger'}))};
  expect(awardVerifiedNarrativeXp(linked,after,actionId,nomination())).toBe(after);
  const quest=awardExperience(after,100,'Quest','quest-xp-ledger','quest',now);
  expect(awardVerifiedNarrativeXp(before,quest,actionId,nomination())).toBe(quest);
  const combat=awardExperience(after,50,'Combat','combat-ledger','combat',now);
  expect(awardVerifiedNarrativeXp(before,combat,actionId,nomination())).toBe(combat);
  const mapped={...before,pendingSceneCheck:{sceneId:'study',featureId:'ledger',goal:'discover' as const,token:'sealed'}};
  expect(awardVerifiedNarrativeXp(mapped,after,actionId,nomination())).toBe(after);
 });
 it('requires a successful resolved check with the bounded source ID',()=>{
  const token='sealed-'+ 'a'.repeat(300),actionId=narrativeCheckActionId(token);
  expect(actionId.length).toBeLessThan(120);
  const before={...fixture(),pendingCheck:{token,skill:'Investigation',mode:'normal' as const,reason:'Recover evidence'}};
  const after=applyThreadActions(addExchange(before,'Check resolved','The ledger is recovered',now),close(),actionId,now);
  expect(awardVerifiedNarrativeXp(before,after,actionId,nomination(),false)).toBe(after);
  expect(awardVerifiedNarrativeXp(before,after,actionId,nomination(),true).xp).toBe(50);
  expect(awardVerifiedNarrativeXp(before,{...after,pendingCheck:before.pendingCheck},actionId,nomination(),true).xp).toBe(0);
 });
});
