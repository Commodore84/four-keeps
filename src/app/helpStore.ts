/** Independent, portable, non-destructive Help conversation history.
 * No campaign/journal mutations occur in this module. */
export const HELP_STORAGE_KEY='four-keeps-help-conversations-v1';
export type HelpRole='user'|'assistant';
export type HelpMessage={id:string;role:HelpRole;text:string;at:string;status?:'pending'|'failed';replyTo?:string};
export type HelpThread={id:string;contextKey:string;title:string;createdAt:string;updatedAt:string;messages:HelpMessage[]};
export type HelpArchive={version:1;threads:HelpThread[]};
const MAX_THREADS=75;
const MAX_MESSAGES=250;
const makeId=()=>globalThis.crypto?.randomUUID?.()??('h'+Date.now().toString(36)+Math.random().toString(36).slice(2));
export const newHelpId=makeId;
function isText(x:unknown,n:number):x is string{return typeof x==='string'&&x.length<=n;}
export function validateHelpArchive(input:unknown):HelpArchive{
 if(!input||typeof input!=='object'||(input as any).version!==1||!Array.isArray((input as any).threads)|| (input as any).threads.length>MAX_THREADS)throw Error('Invalid Help backup version or thread count.');
 const ids=new Set<string>();
 const threads:HelpThread[]=(input as any).threads.map((t:unknown)=>{
  if(!t||typeof t!=='object')throw Error('Invalid conversation.');
  const a=t as Record<string,unknown>;
  if(!isText(a.id,100)||!a.id||ids.has(a.id)||!isText(a.contextKey,120)||!isText(a.title,150)||!isText(a.createdAt,40)||!isText(a.updatedAt,40)||!Array.isArray(a.messages)||a.messages.length>MAX_MESSAGES)throw Error('Invalid Help conversation data.');
  ids.add(a.id);
  const messageIds=new Set<string>();
  const messages:HelpMessage[]=a.messages.map(m=>{
   if(!m||typeof m!=='object')throw Error('Invalid Help message.');
   const v=m as Record<string,unknown>;
   if(!isText(v.id,100)||!v.id||messageIds.has(v.id)||(v.role!=='user'&&v.role!=='assistant')||!isText(v.text,16000)||!isText(v.at,40)||(v.status!==undefined&&v.status!=='pending'&&v.status!=='failed')||(v.replyTo!==undefined&&!isText(v.replyTo,100)))throw Error('Invalid Help message fields.');
   messageIds.add(v.id);
   return {id:v.id,role:v.role,text:v.text,at:v.at,...(v.status?{status:v.status}: {}),...(v.replyTo?{replyTo:v.replyTo}:{})};
  });
  return {id:a.id,contextKey:a.contextKey,title:a.title,createdAt:a.createdAt,updatedAt:a.updatedAt,messages};
 });
 return {version:1,threads};
}
export function loadHelpHistory():HelpArchive{
 try{const s=localStorage.getItem(HELP_STORAGE_KEY);return s?validateHelpArchive(JSON.parse(s)):{version:1,threads:[]};}
 catch{return {version:1,threads:[]};}
}
export function saveHelpHistory(a:HelpArchive):void{
 localStorage.setItem(HELP_STORAGE_KEY,JSON.stringify(validateHelpArchive(a)));
 window.dispatchEvent(new Event('four-keeps-help-history-changed'));
}
export function mergeHelpHistory(a:HelpArchive):HelpArchive{
 const current=loadHelpHistory();
 const byId=new Map(current.threads.map(t=>[t.id,t]));
 for(const incoming of validateHelpArchive(a).threads){
  const original=byId.get(incoming.id);
  if(!original){byId.set(incoming.id,incoming);continue;}
  const messages=new Map(original.messages.map(m=>[m.id,m]));
  for(const message of incoming.messages){if(!messages.has(message.id))messages.set(message.id,message);}
  byId.set(incoming.id,{...original,messages:[...messages.values()].sort((x,y)=>x.at.localeCompare(y.at)).slice(-MAX_MESSAGES),updatedAt:original.updatedAt>incoming.updatedAt?original.updatedAt:incoming.updatedAt});
 }
 const merged={version:1 as const,threads:[...byId.values()].sort((x,y)=>y.updatedAt.localeCompare(x.updatedAt)).slice(0,MAX_THREADS)};
 saveHelpHistory(merged);return merged;
}
export function downloadHelpArchive():void{
 const blob=new Blob([JSON.stringify(loadHelpHistory(),null,2)],{type:'application/json'});
 const url=URL.createObjectURL(blob);
 const anchor=document.createElement('a');anchor.href=url;anchor.download='four-keeps-help-backup.json';document.body.appendChild(anchor);anchor.click();anchor.remove();
 setTimeout(()=>URL.revokeObjectURL(url),30000);
}
