import {describe,it,expect} from 'vitest';
import {newCampaign,awardExperience,isCampaign,type Campaign} from './campaign';
import {beginAdventureSession} from './adventureSession';
import {applyDmSceneAction,resolveSceneCheck,sceneCheckRequest} from './explorationScene';
import {awardVerifiedSceneXp,awardVerifiedNarrativeXp} from './noncombatXp';
import {recruitPartyAlly} from './partyAllies';
import {createBackup,parseBackup} from './backup';
import {applyQuestActions} from './questEngine';
import {applyThreadActions} from './campaignThreads';
import {prepareAdventureAction,commitAdventureAction} from './adventureOrchestrator';
import {mergeWorld} from './world';
import {advancementStatus} from './advancementEligibility';

const now='2026-12-18T20:00:00Z';
const layout={type:'show',id:'hidden-study',title:'Hidden Study',battlefield:{width:6,height:6,objects:[
 {id:'bronze-door',kind:'door',x:1,y:0,width:1,height:1,locked:true,lockDC:20}
]},features:[
 {id:'ledger',kind:'clue',label:'Smuggler ledger',position:{x:0,y:1},dc:15,skill:'Investigation'},
 {id:'tripwire',kind:'trap',label:'Tripwire',position:{x:1,y:1},dc:10,skill:'Perception',discovered:true}
]};
function fixture(){
 let c=beginAdventureSession({...newCampaign('XP scene','xp-scene',now),
  characterIdentity:{name:'Hero',speciesId:'human',backgroundId:'guard',classId:'rogue',draftId:'draft',pronouns:'',appearance:'',personality:'',backstory:''},
  inventoryLedger:{currency:{CP:0,SP:0,EP:0,GP:0,PP:0},gear:[{name:'Thieves’ Tools',quantity:1}]}},now);
 c=applyDmSceneAction(c,layout,now);
 return c;
}
function bind(c:Campaign,featureId:string,goal:'discover'|'disarm'|'unlock',token='token'){
 const intent={sceneId:layout.id,featureId,goal};
 const pending=sceneCheckRequest(c,intent,{skill:goal==='discover'?'Investigation':'Sleight of Hand',token,
  ...(goal==='discover'?{}:{tool:'Thieves’ Tools'})});
 expect(pending).toBeTruthy();
 return {before:{...c,pendingSceneCheck:pending},intent};
}
describe('meaningful verified scene XP',()=>{
 it('settles once, announces a threshold, follows permanent companions and survives backup',()=>{
  let c=awardExperience(fixture(),275,'Earlier reward','earlier','quest',now);
  c=recruitPartyAlly(c,{id:'ally-abcde',name:'Tess',classId:'fighter'},true,now);
  c=recruitPartyAlly(c,{id:'ally-guard',name:'Escort',profile:'guard',membership:'escort'},true,now);
  const {before,intent}=bind(c,'ledger','discover');
  const resolved=resolveSceneCheck(before,'token',true);
  const awarded=awardVerifiedSceneXp(before,resolved,'token',intent,now);
  expect(awarded.xp).toBe(300);
  expect(awarded.partyAllies?.map(a=>a.xp)).toEqual([300,0]);
  expect(awarded.xpAwards?.at(-1)).toMatchObject({amount:25,source:'discovery',reason:'Discovered Smuggler ledger'});
  expect(awarded.journal.at(-1)?.text).toContain('level 2');
  const restored=parseBackup(JSON.stringify(createBackup(awarded)));
  expect(isCampaign(restored)).toBe(true);
  expect(restored.xpAwards).toEqual(awarded.xpAwards);
  // Even if a scene is reintroduced with its original feature state, another seal will not pay twice.
  const retry=bind({...restored,explorationScene:c.explorationScene},'ledger','discover','new-token');
  const reResolved=resolveSceneCheck(retry.before,'new-token',true);
  expect(awardVerifiedSceneXp(retry.before,reResolved,'new-token',retry.intent,now)).toBe(reResolved);
 });
 it('does not award failed, unapproved, mismatched, unresolved or already-quest-paid checks',()=>{
  const {before,intent}=bind(fixture(),'ledger','discover');
  const failed=resolveSceneCheck(before,'token',false);
  const resolved=resolveSceneCheck(before,'token',true);
  expect(awardVerifiedSceneXp(before,failed,'token',intent,now)).toBe(failed);
  expect(awardVerifiedSceneXp(before,resolved,'token',undefined,now)).toBe(resolved);
  expect(awardVerifiedSceneXp(before,resolved,'wrong',intent,now)).toBe(resolved);
  expect(awardVerifiedSceneXp(before,resolved,'token',{...intent,featureId:'other'},now)).toBe(resolved);
  expect(awardVerifiedSceneXp(before,before,'token',intent,now)).toBe(before);
  const questPaid=awardExperience(resolved,100,'Quest complete','quest-xp-one','quest',now);
  expect(awardVerifiedSceneXp(before,questPaid,'token',intent,now)).toBe(questPaid);
 });
 it('reserves promised quest XP even when only an objective progresses, and defers to any existing XP settlement',()=>{
  const quest={type:'discover',id:'find-ledger',title:'Find the ledger',kind:'side',summary:'Return evidence',objectives:[{id:'find',text:'Find evidence'},{id:'return',text:'Return evidence'}],rewardXp:100};
  const c=applyQuestActions(fixture(),[quest,{type:'accept',id:quest.id}],'accept-quest',now);
  const {before,intent}=bind(c,'ledger','discover');
  const resolved=resolveSceneCheck(before,'token',true);
  const progressed=applyQuestActions(resolved,[{type:'objective',id:quest.id,objectiveId:'find'}],'find-evidence',now);
  expect(progressed.xp).toBe(0);
  expect(awardVerifiedSceneXp(before,progressed,'token',intent,now)).toBe(progressed);
  const finished=applyQuestActions(progressed,[{type:'objective',id:quest.id,objectiveId:'return'},{type:'complete',id:quest.id}],'return-evidence',now);
  expect(finished.xp).toBe(100);
  expect(finished.xpAwards?.map(a=>a.id)).toEqual(['quest-xp-find-ledger']);
  const competing=awardExperience(resolved,50,'Other settled reward','fight-1','combat',now);
  expect(awardVerifiedSceneXp(before,competing,'token',intent,now)).toBe(competing);
 });
 it('uses deterministic difficulty awards for disarming a trap and bypassing a lock',()=>{
  const hidden=fixture();
  const detection={sceneId:layout.id,featureId:'tripwire',goal:'discover'};
  const pending=sceneCheckRequest(hidden,detection,{skill:'Perception',token:'detect'});
  expect(pending).toBeTruthy();
  const beforeDetection={...hidden,pendingSceneCheck:pending};
  const detected=resolveSceneCheck(beforeDetection,'detect',true);
  expect(awardVerifiedSceneXp(beforeDetection,detected,'detect',detection,now)).toBe(detected);
  const disarm=bind(detected,'tripwire','disarm');
  const safe=awardVerifiedSceneXp(disarm.before,resolveSceneCheck(disarm.before,'token',true),'token',disarm.intent,now);
  expect(safe.xpAwards?.at(-1)).toMatchObject({amount:10,source:'problem-solving'});
  const unlock=bind(safe,'bronze-door','unlock','door-token');
  const opened=awardVerifiedSceneXp(unlock.before,resolveSceneCheck(unlock.before,'door-token',true),'door-token',unlock.intent,now);
  expect(opened.xpAwards?.at(-1)).toMatchObject({amount:50,source:'infiltration'});
  expect(opened.xp).toBe(60);
 });
});


describe('Rogue campaign noncombat XP acceptance',()=>{
 it.each([[1,300,50],[10,85000,150]])('retains distinct scene, narrative and quest XP through level %i threshold and backup', (level,target,narrativeAmount)=>{
  const startXp=target-25-narrativeAmount-100;
  let c=fixture();
  c=awardExperience({...c,character:{...c.character!,level}},startXp,'Earlier campaign XP','earlier','legacy',now);
  c=recruitPartyAlly(c,{id:'ally-abcde',name:'Tess',classId:'fighter'},true,now);
  c=recruitPartyAlly(c,{id:'ally-guard',name:'Escort',profile:'guard',membership:'escort'},true,now);
  const scene=bind(c,'ledger','discover');
  const discovered=awardVerifiedSceneXp(scene.before,resolveSceneCheck(scene.before,'token',true),'token',scene.intent,now);
  expect(discovered.xp).toBe(startXp+25);
  const established=applyThreadActions({...discovered,world:mergeWorld(discovered.world,{npcs:[{name:'Mara',role:'Clerk',location:c.location}]})},
   [{type:'thread',id:'safe-passage',title:'Secure safe passage',summary:'The clerk must agree to let refugees pass.'}],'establish-passage',now);
  const before=prepareAdventureAction(established,'Negotiate a safe passage for the refugees.','negotiate-passage',now);
  const after=applyThreadActions(commitAdventureAction(before,'negotiate-passage','Mara agrees to guarantee safe passage.',now),
   [{type:'consequence',id:'passage-guaranteed',threadId:'safe-passage',subjectKind:'npc',subjectId:'mara',detail:'The clerk guarantees safe passage for the refugees.'},{type:'resolve',id:'safe-passage'}],'negotiate-passage',now);
  const nomination={category:'negotiation',threadId:'safe-passage',consequenceId:'passage-guaranteed'};
  const negotiated=awardVerifiedNarrativeXp(before,after,'negotiate-passage',nomination,undefined,now);
  expect(negotiated.xp).toBe(target-100);
  const quest={type:'discover',id:'deliver-letter',title:'Deliver the letter',kind:'side',summary:'Take the sealed letter to its recipient.',objectives:[{id:'deliver',text:'Deliver letter'}],rewardXp:100};
  const accepted=applyQuestActions(negotiated,[quest,{type:'accept',id:quest.id}],'accept-letter',now);
  const completion=[{type:'objective',id:quest.id,objectiveId:'deliver'},{type:'complete',id:quest.id}];
  const finished=applyQuestActions(accepted,completion,'deliver-letter',now);
  expect(finished.xp).toBe(target);
  expect(finished.xpAwards?.slice(-3).map(a=>[a.source,a.amount])).toEqual([['discovery',25],['negotiation',narrativeAmount],['quest',100]]);
  expect(finished.partyAllies?.map(a=>a.xp)).toEqual([target,0]);
  expect(finished.character?.level).toBe(level);
  expect(advancementStatus(finished)).toMatchObject({level,target:level+1,eligible:true,rested:false});
  expect(finished.journal.filter(e=>e.text.includes('enough experience for level '+(level+1)+'.'))).toHaveLength(1);
  const restored=parseBackup(JSON.stringify(createBackup(finished)));
  expect(restored.xpAwards).toEqual(finished.xpAwards);
  expect(restored.partyAllies).toEqual(finished.partyAllies);
  expect(restored.campaignConsequences).toEqual(finished.campaignConsequences);
  expect(restored.quests).toEqual(finished.quests);
  expect(advancementStatus(restored)).toEqual(advancementStatus(finished));
  expect(applyQuestActions(restored,completion,'deliver-letter',now)).toBe(restored);
  const retry=bind({...restored,explorationScene:c.explorationScene},'ledger','discover','retry-token');
  const retryResolved=resolveSceneCheck(retry.before,'retry-token',true);
  expect(awardVerifiedSceneXp(retry.before,retryResolved,'retry-token',retry.intent,now)).toBe(retryResolved);
  expect(awardVerifiedNarrativeXp(restored,restored,'negotiate-passage',nomination)).toBe(restored);
 });
});
