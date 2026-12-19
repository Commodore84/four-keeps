import {describe,it,expect} from 'vitest';
import {newCampaign,isCampaign,addExchange,type Campaign} from './campaign';
import {beginAdventureSession} from './adventureSession';
import {prepareAdventureAction,commitAdventureAction} from './adventureOrchestrator';
import {applyQuestActions} from './questEngine';
import {applyThreadActions} from './campaignThreads';
import {mergeWorld} from './world';
import {applyDmSceneAction,resolveSceneCheck,sceneCheckRequest} from './explorationScene';
import {awardVerifiedSceneXp,narrativeCheckActionId,awardVerifiedNarrativeXp} from './noncombatXp';
import {queuePostCombatFollowUp,commitPostCombatFollowUp} from './postCombatFollowUp';
import {awardVerifiedAdventureLoot} from './adventureLoot';
import {identifyDiscoveredMagic} from './magicDiscovery';
import {recruitPartyAlly} from './partyAllies';
import {transferCompanionItem} from './companionInventory';
import {createBackup,parseBackup} from './backup';
import {sellMerchantEquipment,walletCopper} from './frontierShop';

function fixture(level=5):Campaign{
 const c=beginAdventureSession({...newCampaign('Treasure'),characterIdentity:{name:'Raven',classId:'rogue',speciesId:'human',backgroundId:'criminal',draftId:'draft',pronouns:'',appearance:'',personality:'',backstory:''},inventoryLedger:{currency:{CP:0,SP:0,EP:0,GP:0,PP:0},gear:[]}});
 return {...c,character:{...c.character!,level}};
}
describe('verified adventure loot',()=>{
 it('honors only an established completed quest promise, identifies, transfers and restores the reward once',()=>{
  let c=recruitPartyAlly(fixture(),{id:'ally-fighter',name:'Tess',classId:'fighter'},true);
  c=applyQuestActions(c,[{type:'discover',id:'lost-relic',title:'Lost relic',kind:'side',summary:'Retrieve a relic',objectives:[{id:'return-relic',text:'Return relic'}],promisedReward:'Cloak of Protection'},{type:'accept',id:'lost-relic'}],'establish');
  const before=prepareAdventureAction(c,'Return the relic','complete-relic');
  const after=applyQuestActions(commitAdventureAction(before,'complete-relic','The relic is returned.'),[{type:'objective',id:'lost-relic',objectiveId:'return-relic'},{type:'complete',id:'lost-relic'}],'complete-relic');
  const nomination={source:'quest',sourceId:'lost-relic',itemName:'Cloak of Protection'};
  expect(awardVerifiedAdventureLoot(before,after,'complete-relic',{...nomination,itemName:'Wand of Web'})).toBe(after);
  let next=awardVerifiedAdventureLoot(before,after,'complete-relic',nomination);
  expect(next.inventoryLedger).toEqual(after.inventoryLedger);
  expect(next.xp).toBe(after.xp);
  expect(next.magicDiscoveries?.[0]).toMatchObject({name:'Cloak of Protection',identified:false});
  expect(awardVerifiedAdventureLoot(before,next,'complete-relic',nomination)).toBe(next);
  next=identifyDiscoveredMagic(next,'loot:quest:lost-relic',true);
  next=transferCompanionItem(next,'ally-fighter','Cloak of Protection',1,true,1);
  next=parseBackup(JSON.stringify(createBackup(next)));
  expect(next.lootAwards?.length).toBe(1);
  expect(next.inventoryLedger?.gear.some(g=>g.name==='Cloak of Protection')).toBe(false);
  expect(isCampaign(next)).toBe(true);
 });
 it('requires committed narrative XP evidence and supports ordinary loot sale without replay',()=>{
  let c=fixture();
  c={...c,world:mergeWorld(c.world,{places:[{name:'Harbor',description:'A known location'}]})};
  c=applyThreadActions(c,[{type:'thread',id:'missing-cache',title:'Missing cache',summary:'Discover a vanished cache'}],'establish');
  const before=prepareAdventureAction(c,'Recover cache','discover-cache');
  const after=applyThreadActions(commitAdventureAction(before,'discover-cache','Cache recovered.'),[{type:'consequence',id:'cache-found',threadId:'missing-cache',subjectKind:'place',subjectId:'harbor',detail:'Recovered the missing cache.'},{type:'resolve',id:'missing-cache'}],'discover-cache');
  const nomination={source:'thread',sourceId:'missing-cache',itemName:'Rations'};
  expect(awardVerifiedAdventureLoot(before,after,'discover-cache',nomination)).toBe(after);
  const earned=awardVerifiedNarrativeXp(before,after,'discover-cache',{category:'discovery',threadId:'missing-cache',consequenceId:'cache-found'});
  const next=awardVerifiedAdventureLoot(before,earned,'discover-cache',nomination);
  expect(next.inventoryLedger?.gear.find(g=>g.name==='Rations')?.quantity).toBe(2);
  const sold=sellMerchantEquipment({...next,merchantShopOpen:true},'Rations',1,'general');
  expect(walletCopper(sold.inventoryLedger?.currency)).toBeGreaterThan(0);
  expect(awardVerifiedAdventureLoot(before,sold,'discover-cache',nomination)).toBe(sold);
 });
 it('awards only a successful mapped discovery with newly earned canonical XP',()=>{
  const c=applyDmSceneAction(fixture(),{type:'show',id:'hidden-study',title:'Hidden Study',battlefield:{width:6,height:6,objects:[]},features:[{id:'ledger',kind:'clue',label:'Smuggler ledger',position:{x:0,y:1},dc:15,skill:'Investigation'}]});
  const intent={sceneId:'hidden-study',featureId:'ledger',goal:'discover' as const};
  const pendingSceneCheck=sceneCheckRequest(c,intent,{skill:'Investigation',token:'token'});
  expect(pendingSceneCheck).toBeTruthy();
  const before:Campaign={...c,pendingSceneCheck:pendingSceneCheck!,pendingCheck:{skill:'Investigation',reason:'Find evidence',mode:'normal',token:'token'}};
  const actionId=narrativeCheckActionId('token');
  const resolved=resolveSceneCheck(addExchange(before,'Search','You find a ledger.'),'token',true);
  const nomination={source:'scene',sourceId:'ledger',itemName:'Potion of Healing'};
  expect(awardVerifiedAdventureLoot(before,resolved,actionId,nomination,true)).toBe(resolved);
  const earned=awardVerifiedSceneXp(before,resolved,'token',intent);
  const next=awardVerifiedAdventureLoot(before,earned,actionId,nomination,true);
  expect(next.lootAwards?.[0]).toMatchObject({itemName:'Potion of Healing',source:'scene'});
  expect(awardVerifiedAdventureLoot(before,next,actionId,nomination,true)).toBe(next);
  expect(awardVerifiedAdventureLoot(before,earned,actionId,nomination,false)).toBe(earned);
 });
 it('uses a persisted victory handoff, rejects defeat, duplicate and high magic',()=>{
  for(const defeated of [false,true]){
   const before=queuePostCombatFollowUp(fixture(),'Bandits',defeated,'The fight ended.');
   const id=before.postCombatFollowUp!.id,after=commitPostCombatFollowUp(before,id,'The aftermath.');
   const nomination={source:'combat',sourceId:'victory',itemName:'Potion of Healing'};
   const next=awardVerifiedAdventureLoot(before,after,id,nomination);
   expect(next.lootAwards?.length??0).toBe(defeated?0:1);
   expect(awardVerifiedAdventureLoot(before,next,id,nomination)).toBe(next);
   expect(awardVerifiedAdventureLoot(before,after,id,{...nomination,itemName:'Wand of Magic Missiles'})).toBe(after);
  }
 });
});
