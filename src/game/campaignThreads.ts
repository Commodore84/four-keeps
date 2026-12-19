import type {Campaign} from './campaign';

export type ThreadStatus='open'|'resolved'|'failed';
export type ThreadRecord={id:string;title:string;summary:string;status:ThreadStatus;questId?:string;createdAt:string;updatedAt:string;};
export type ConsequenceRecord={id:string;threadId:string;detail:string;subjectKind:'npc'|'place'|'quest';subjectId:string;sourceActionId:string;createdAt:string;};
export type ThreadAction=
 |{type:'thread';id:string;title:string;summary:string;questId?:string}
 |{type:'resolve'|'fail';id:string}
 |{type:'consequence';id:string;threadId:string;subjectKind:'npc'|'place'|'quest';subjectId:string;detail:string};

const slug=/^[a-z][a-z0-9-]{2,63}$/;
const obj=(x:unknown):x is Record<string,unknown>=>!!x&&typeof x==='object'&&!Array.isArray(x);
const label=(x:unknown,max=220):x is string=>typeof x==='string'&&x.length>0&&x.length<=max&&x===x.trim();
const id=(x:unknown):x is string=>label(x,64)&&slug.test(x);
const keys=(x:Record<string,unknown>,allowed:string[])=>Object.keys(x).every(k=>allowed.includes(k));
function isAction(x:unknown):x is ThreadAction{
 if(!obj(x)||!id(x.id)||!label(x.type,20))return false;
 if(x.type==='thread')return label(x.title,90)&&label(x.summary,400)&&(x.questId===undefined||id(x.questId))&&keys(x,['type','id','title','summary','questId']);
 if(x.type==='resolve'||x.type==='fail')return keys(x,['type','id']);
 if(x.type==='consequence')return id(x.threadId)&&id(x.subjectId)&&['npc','place','quest'].includes(String(x.subjectKind))&&label(x.detail,300)&&keys(x,['type','id','threadId','subjectKind','subjectId','detail']);
 return false;
}
export function validateThreadState(threads:unknown,consequences:unknown,processed:unknown):boolean{
 if(threads!==undefined&&(!Array.isArray(threads)||threads.length>60||!threads.every(t=>obj(t)&&id(t.id)&&label(t.title,90)&&label(t.summary,400)&&['open','resolved','failed'].includes(String(t.status))&&label(t.createdAt,40)&&label(t.updatedAt,40)&&(t.questId===undefined||id(t.questId)))))return false;
 if(consequences!==undefined&&(!Array.isArray(consequences)||consequences.length>250||!consequences.every(c=>obj(c)&&id(c.id)&&id(c.threadId)&&id(c.subjectId)&&['npc','place','quest'].includes(String(c.subjectKind))&&label(c.detail,300)&&label(c.sourceActionId,120)&&label(c.createdAt,40))))return false;
 return processed===undefined||(Array.isArray(processed)&&processed.length<=500&&processed.every(x=>label(x,120)));
}
export function applyThreadActions(c:Campaign,raw:unknown,sourceActionId:string,now=new Date().toISOString()):Campaign{
 if(!Array.isArray(raw)||raw.length===0)return c;
 if(raw.length>5||!label(sourceActionId,120)||!raw.every(isAction))throw Error('Invalid campaign-thread actions');
 if(c.appliedThreadActionIds?.includes(sourceActionId))return c;
 const threads=(c.campaignThreads??[]).map(t=>({...t}));
 const consequences=(c.campaignConsequences??[]).map(t=>({...t}));
 for(const action of raw as ThreadAction[]){
  if(action.type==='thread'){
   if(threads.some(t=>t.id===action.id))throw Error('Thread already exists');
   if(action.questId&&!c.quests?.some(q=>q.id===action.questId))throw Error('Unknown linked quest');
   if(threads.length>=60)throw Error('Thread limit');
   threads.push({id:action.id,title:action.title,summary:action.summary,status:'open',...(action.questId?{questId:action.questId}:{}),createdAt:now,updatedAt:now});
   continue;
  }
  const thread=threads.find(t=>t.id===(action.type==='consequence'?action.threadId:action.id));
  if(!thread||thread.status!=='open')throw Error('Unknown or closed thread');
  if(action.type==='resolve'||action.type==='fail'){
   thread.status=action.type==='resolve'?'resolved':'failed';thread.updatedAt=now;continue;
  }
  if(action.type!=='consequence')throw Error('Unsupported thread action');
  if(consequences.some(x=>x.id===action.id))throw Error('Consequence already exists');
  const known=action.subjectKind==='npc'?c.world?.npcs.some(n=>n.id===action.subjectId):
    action.subjectKind==='place'?c.world?.places.some(n=>n.id===action.subjectId):
    c.quests?.some(q=>q.id===action.subjectId);
  if(!known)throw Error('Consequence must refer to a known subject');
  if(consequences.length>=250)throw Error('Consequence limit');
  consequences.push({id:action.id,threadId:thread.id,detail:action.detail,subjectKind:action.subjectKind,subjectId:action.subjectId,sourceActionId,createdAt:now});
  thread.updatedAt=now;
 }
 return {...c,campaignThreads:threads,campaignConsequences:consequences,appliedThreadActionIds:[...(c.appliedThreadActionIds??[]),sourceActionId].slice(-500)};
}
export function threadDmContext(c:Campaign){
 const threads=c.campaignThreads??[];
 return {threads:[...threads.filter(t=>t.status!=='open'),...threads.filter(t=>t.status==='open')].slice(-18).map(t=>({id:t.id,title:t.title,status:t.status,summary:t.summary,questId:t.questId})),
  consequences:(c.campaignConsequences??[]).slice(-35).map(t=>({threadId:t.threadId,subjectKind:t.subjectKind,subjectId:t.subjectId,detail:t.detail}))};
}
