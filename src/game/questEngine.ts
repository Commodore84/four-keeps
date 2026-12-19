import type {Campaign} from './campaign';
import {awardExperience} from './campaign';

export type QuestKind='main'|'side'|'companion';
export type QuestStatus='discovered'|'active'|'completed'|'failed'|'abandoned';
export type QuestObjective={id:string;text:string;complete:boolean};
export type CampaignQuest={
 id:string;title:string;kind:QuestKind;status:QuestStatus;summary:string;
 objectives:QuestObjective[];giver?:string;location?:string;mapSiteId?:string;
 promisedReward?:string;rewardGp?:number;rewardXp?:number;createdAt:string;updatedAt:string;
};
export type QuestAction=
 |{type:'discover';id:string;title:string;kind:QuestKind;summary:string;objectives:{id:string;text:string}[];giver?:string;location?:string;mapSiteId?:string;promisedReward?:string;rewardGp?:number;rewardXp?:number}
 |{type:'accept'|'decline'|'fail'|'abandon';id:string}
 |{type:'objective';id:string;objectiveId:string}
 |{type:'complete';id:string};

const slug=/^[a-z][a-z0-9-]{2,63}$/;
const validText=(v:unknown,max=180):v is string=>typeof v==='string'&&v.trim()===v&&v.length>0&&v.length<=max;
const isRecord=(v:unknown):v is Record<string,unknown>=>!!v&&typeof v==='object'&&!Array.isArray(v);
function validAction(raw:unknown):raw is QuestAction {
 if(!isRecord(raw)||!validText(raw.id,64)||!slug.test(raw.id)||!validText(raw.type,16))return false;
 if(raw.type==='discover') {
  if(!validText(raw.title,90)||!validText(raw.summary,500)||!['main','side','companion'].includes(String(raw.kind)))return false;
  if(!Array.isArray(raw.objectives)||raw.objectives.length<1||raw.objectives.length>8||!raw.objectives.every(o=>isRecord(o)&&validText(o.id,64)&&slug.test(o.id)&&validText(o.text,180)))return false;
  if(new Set(raw.objectives.map(o=>o.id)).size!==raw.objectives.length)return false;
  return (raw.rewardXp===undefined||(Number.isSafeInteger(raw.rewardXp)&&Number(raw.rewardXp)>=1&&Number(raw.rewardXp)<=5000))&&(raw.rewardGp===undefined||(Number.isSafeInteger(raw.rewardGp)&&Number(raw.rewardGp)>=0&&Number(raw.rewardGp)<=500&&validText(raw.giver,120)&&validText(raw.location,120)))&&['giver','location','mapSiteId','promisedReward'].every(key=>raw[key]===undefined||validText(raw[key],key==='mapSiteId'?80:180));
 }
 if(['accept','decline','fail','abandon','complete'].includes(raw.type))return Object.keys(raw).every(key=>key==='id'||key==='type');
 if(raw.type==='objective')return validText(raw.objectiveId,64)&&slug.test(raw.objectiveId)&&Object.keys(raw).every(key=>['id','type','objectiveId'].includes(key));
 return false;
}
export function applyQuestActions(campaign:Campaign,raw:unknown,sourceActionId:string,now=new Date().toISOString()):Campaign{
 if(!Array.isArray(raw)||raw.length===0)return campaign;
 if(!validText(sourceActionId,120)||raw.length>6||!raw.every(validAction))throw Error('Invalid quest actions');
 if(campaign.appliedQuestActionIds?.includes(sourceActionId))return campaign;
 const quests=(campaign.quests??[]).map(q=>({...q,objectives:q.objectives.map(o=>({...o}))}));
 for(const action of raw as QuestAction[]){
  const quest=quests.find(q=>q.id===action.id);
  if(action.type==='discover'){
   if(quest)continue;
   if(quests.length>=100)throw Error('Quest limit reached');
   const knownSite=action.mapSiteId&&((campaign.mapDiscovered??[]).includes(action.mapSiteId)||(campaign.mapDynamicSites??[]).some(s=>s.id===action.mapSiteId&&s.discovered));
   quests.push({id:action.id,title:action.title,kind:action.kind,summary:action.summary,status:'discovered',objectives:action.objectives.map(o=>({...o,complete:false})),createdAt:now,updatedAt:now,...(action.giver?{giver:action.giver}:{}),...(action.location?{location:action.location}:{}),...(knownSite?{mapSiteId:action.mapSiteId}:{}),...(action.promisedReward?{promisedReward:action.promisedReward}:{}),...(action.rewardGp?{rewardGp:action.rewardGp}:{}),...(action.rewardXp?{rewardXp:action.rewardXp}:{})});
   continue;
  }
  if(!quest)throw Error('Unknown quest');
  if(['completed','failed','abandoned'].includes(quest.status))throw Error('Closed quest cannot change');
  if(action.type==='accept'&&quest.status==='discovered')quest.status='active';
  else if(action.type==='decline'&&quest.status==='discovered')quest.status='abandoned';
  else if(action.type==='abandon'&&quest.status==='active')quest.status='abandoned';
  else if(action.type==='fail'&&quest.status==='active')quest.status='failed';
  else if(action.type==='objective'&&quest.status==='active'){
   const objective=quest.objectives.find(o=>o.id===action.objectiveId);
   if(!objective)throw Error('Unknown objective');
   objective.complete=true;
  }
  else if(action.type==='complete'&&quest.status==='active'&&quest.objectives.every(o=>o.complete))quest.status='completed';
  else throw Error('Invalid quest transition');
  quest.updatedAt=now;
 }
 const completed=quests.filter(q=>q.status==='completed'&&!(campaign.quests??[]).some(old=>old.id===q.id&&old.status==='completed')&&q.rewardGp&&q.giver&&q.location);
 const payments=completed.filter(q=>!(campaign.questPayouts??[]).some(x=>x.id==='quest-'+q.id)).map(q=>({id:'quest-'+q.id,questTitle:q.title,payer:q.giver!,amountGp:q.rewardGp!,location:q.location!,status:'available' as const}));
 let rewarded:Campaign=campaign;
 for(const q of quests.filter(q=>q.status==='completed'&&q.rewardXp&&!(campaign.quests??[]).some(old=>old.id===q.id&&old.status==='completed')))
   rewarded=awardExperience(rewarded,q.rewardXp!,'Quest completed: '+q.title,'quest-xp-'+q.id,'quest',now);
 return {...rewarded,questPayouts:payments.length?[...(rewarded.questPayouts??[]),...payments]:rewarded.questPayouts,quests,appliedQuestActionIds:[...(campaign.appliedQuestActionIds??[]),sourceActionId].slice(-500)};
}
export function questDmContext(campaign:Campaign){
 const quests=campaign.quests??[];
 return [...quests.filter(q=>q.status!=='active'),...quests.filter(q=>q.status==='active')].slice(-25).map(q=>({id:q.id,title:q.title,kind:q.kind,status:q.status,objectives:q.objectives,location:q.location,giver:q.giver,promisedReward:q.promisedReward,rewardGp:q.rewardGp,rewardXp:q.rewardXp}));
}

export function validQuestState(quests:unknown,actionIds:unknown):boolean{
 if(quests!==undefined&&(!Array.isArray(quests)||quests.length>100||!quests.every(q=>
  isRecord(q)&&validText(q.id,64)&&slug.test(q.id)&&validText(q.title,90)&&validText(q.summary,500)&&
  ['main','side','companion'].includes(String(q.kind))&&['discovered','active','completed','failed','abandoned'].includes(String(q.status))&&
  validText(q.createdAt,40)&&validText(q.updatedAt,40)&&
  Array.isArray(q.objectives)&&q.objectives.length>0&&q.objectives.length<=8&&q.objectives.every(o=>isRecord(o)&&validText(o.id,64)&&slug.test(o.id)&&validText(o.text,180)&&typeof o.complete==='boolean')&&
  (q.rewardXp===undefined||(Number.isSafeInteger(q.rewardXp)&&Number(q.rewardXp)>=1&&Number(q.rewardXp)<=5000))&&
  (q.rewardGp===undefined||(Number.isSafeInteger(q.rewardGp)&&Number(q.rewardGp)>=0&&Number(q.rewardGp)<=500))&&['giver','location','mapSiteId','promisedReward'].every(k=>q[k]===undefined||validText(q[k],180))
  )))return false;
 return actionIds===undefined||(Array.isArray(actionIds)&&actionIds.length<=500&&actionIds.every(a=>validText(a,120)));
}
