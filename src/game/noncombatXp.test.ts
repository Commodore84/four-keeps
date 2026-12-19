import {describe,it,expect} from 'vitest';
import {newCampaign,awardExperience,isCampaign,type Campaign} from './campaign';
import {beginAdventureSession} from './adventureSession';
import {applyDmSceneAction,resolveSceneCheck,sceneCheckRequest} from './explorationScene';
import {awardVerifiedSceneXp} from './noncombatXp';
import {recruitPartyAlly} from './partyAllies';
import {createBackup,parseBackup} from './backup';
import {applyQuestActions} from './questEngine';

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
