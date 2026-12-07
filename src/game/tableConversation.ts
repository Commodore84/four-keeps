/** Local, campaign-scoped, out-of-character discussion. Never mutates Campaign. */
export type TableMessage={id:string;kind:'user'|'dm'|'player';speaker:string;text:string};
export type TableConversation={messages:TableMessage[];plan:string};
const PREFIX='four-keeps-table:v1:';
const cap=(s:unknown,len:number)=>typeof s==='string'?s.slice(0,len):'';
export function tableStorageKey(campaignId:string){return PREFIX+campaignId;}
export function sanitizeTableConversation(raw:unknown):TableConversation {
 const v=raw&&typeof raw==='object'?raw as Partial<TableConversation>:{};
 const messages=Array.isArray(v.messages)?v.messages.slice(-80).filter(m=>m&&typeof m==='object'&&['user','dm','player'].includes(m.kind)&&typeof m.speaker==='string'&&typeof m.text==='string').map(m=>({id:cap(m.id,100),kind:m.kind,speaker:cap(m.speaker,80),text:cap(m.text,1400)})): [];
 return {messages,plan:cap(v.plan,500)};
}
export function readTableConversation(campaignId:string):TableConversation {
 try {return sanitizeTableConversation(JSON.parse(localStorage.getItem(tableStorageKey(campaignId))||'null'));}
 catch {return {messages:[],plan:''};}
}
export function saveTableConversation(campaignId:string,record:TableConversation):void {
 try {localStorage.setItem(tableStorageKey(campaignId),JSON.stringify(sanitizeTableConversation(record)));}
 catch {/* no cross-mode gameplay mutation on storage errors */}
}
export function readTablePlan(campaignId:string):string{return readTableConversation(campaignId).plan;}
