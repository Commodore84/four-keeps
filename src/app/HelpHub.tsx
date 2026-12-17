import {useEffect,useMemo,useRef,useState} from 'react';
import {DMAnswer} from './DMAnswer';
import {downloadHelpArchive,loadHelpHistory,mergeHelpHistory,newHelpId,saveHelpHistory,validateHelpArchive,type HelpArchive,type HelpThread} from './helpStore';
import {helpContextKey,type HelpContext} from './helpContext';
type Topic={title:string;intro:string;steps:string[];note?:string};
type Tab='ask'|'guides'|'status';
function group(topic:Topic){
 const t=topic.title.toLowerCase();
 if(/character|level|advancement|spell|feature/.test(t))return 'Characters & Progression';
 if(/combat|check|rest|rules/.test(t))return 'Rules & Combat';
 if(/shop|equipment|magic|merchant/.test(t))return 'Shops & Items';
 if(/journal|npc|quest|world|campaign|adventure|dungeon master/.test(t))return 'Campaigns & World';
 if(/sav|backup|refresh|work|install|troubleshoot/.test(t))return 'Saving & Troubleshooting';
 return 'Getting Started';
}
function shortLabel(t:string){return t.length>55?t.slice(0,52)+'…':t;}
export function HelpHub({context,accessCode,topics,onClose}:{
 context:HelpContext;accessCode:string;topics:Topic[];onClose?:()=>void;
}){
 const [tab,setTab]=useState<Tab>('ask');
 const [scope,setScope]=useState<'auto'|'general'|'character'|'campaign'>('auto');
 const [history,setHistory]=useState<HelpArchive>(()=>loadHelpHistory());
 const [threadId,setThreadId]=useState<string>('');
 const [question,setQuestion]=useState('');
 const [search,setSearch]=useState('');
 const [notice,setNotice]=useState('');
 const [sending,setSending]=useState(false);
 const [onlineStatus,setOnlineStatus]=useState<'unknown'|'online'|'offline'>('unknown');
 const importRef=useRef<HTMLInputElement>(null);
 const effectiveContext=scope==='general'?{...context,character:undefined,campaign:undefined,screen:'General Help'}:
  scope==='character'?{...context,campaign:undefined,screen:'Character Help'}:
  scope==='campaign'?{...context,character:undefined,screen:'Campaign Help'}:context;
 const activeContextKey=helpContextKey(effectiveContext);
 const threads=history.threads;
 const relevant=threads.filter(t=>t.contextKey===activeContextKey);
 const active=threads.find(t=>t.id===threadId);
 const latestContext=useRef(context);latestContext.current=effectiveContext;
 useEffect(()=>{const sync=()=>setHistory(loadHelpHistory());window.addEventListener('four-keeps-help-history-changed',sync);window.addEventListener('storage',sync);return()=>{window.removeEventListener('four-keeps-help-history-changed',sync);window.removeEventListener('storage',sync);};},[]);
 useEffect(()=>{setThreadId(id=>threads.some(t=>t.id===id&&t.contextKey===activeContextKey)?id:(relevant[0]?.id||''));},[activeContextKey,history]);
 const categories=useMemo(()=>[...new Set(topics.map(group))], [topics]);
 function commit(updater:(old:HelpArchive)=>HelpArchive){try{const next=updater(loadHelpHistory());saveHelpHistory(next);setHistory(next);setNotice('');return true;}catch(e){setNotice('Help history could not be saved. Export a backup before clearing device storage. '+String(e));return false;}}
 function startThread(initial?:string){
  if(loadHelpHistory().threads.length>=75){setNotice('Help history is full. Export an archive and remove an older conversation before creating another.');return null;}
  const id=newHelpId(),now=new Date().toISOString();
  const title=initial?shortLabel(initial):'New conversation';
  const thread:HelpThread={id,contextKey:activeContextKey,title,createdAt:now,updatedAt:now,messages:[]};
  const ok=commit(old=>({version:1,threads:[thread,...old.threads].slice(0,75)}));
  if(ok)setThreadId(id);return ok?id:null;
 }
 function mutateThread(id:string,change:(t:HelpThread)=>HelpThread){return commit(old=>({version:1,threads:old.threads.map(t=>t.id===id?change(t):t)}));}
 async function submit(retryId?:string){
  if(sending)return;
  const value=retryId?active?.messages.find(m=>m.id===retryId)?.text:question.trim();
  if(!value)return;
  if(value.length>1800){setNotice('Keep the question under 1,800 characters.');return;}
  const targetId=active?.id||startThread(value);
  if(!targetId)return;
  const now=new Date().toISOString(),msgId=retryId||newHelpId();
  const saved=mutateThread(targetId,t=>({
   ...t,title:t.messages.length?t.title:shortLabel(value),updatedAt:now,
   messages:retryId?t.messages.map(m=>m.id===retryId?{...m,status:'pending'}:m):
   [...t.messages,{id:msgId,role:'user' as const,text:value,at:now,status:'pending' as const}].slice(-250)
  }));
  if(!saved)return;
  if(!retryId)setQuestion('');
  setSending(true);
  try{
   const savedThread=loadHelpHistory().threads.find(t=>t.id===targetId);
   const historyMessages=(savedThread?.messages||[]).filter(m=>m.id!==msgId&&m.status!=='pending').slice(-12).map(m=>({role:m.role,content:m.text}));
   const response=await fetch('/api/help',{method:'POST',headers:{'Content-Type':'application/json','x-four-keeps-access':accessCode},body:JSON.stringify({question:value,history:historyMessages,context:latestContext.current})});
   const result=await response.json() as {answer?:string;error?:string};
   if(!response.ok||!result.answer)throw Error(result.error||'Help could not answer. Your question is saved; retry when ready.');
   const answerId=newHelpId();
   mutateThread(targetId,t=>t.messages.some(m=>m.replyTo===msgId)?t:({...t,updatedAt:new Date().toISOString(),messages:[
    ...t.messages.map(m=>m.id===msgId?{...m,status:undefined}:m),
    {id:answerId,role:'assistant' as const,text:result.answer!,at:new Date().toISOString(),replyTo:msgId}
   ].slice(-250)}));
  }catch(error){
   mutateThread(targetId,t=>({...t,messages:t.messages.map(m=>m.id===msgId?{...m,status:'failed'}:m)}));
   setNotice('Question saved, but no answer received: '+String(error instanceof Error?error.message:error));
  }finally{setSending(false);}
 }
 async function checkStatus(){
  try{const r=await fetch('/release.json?health='+Date.now(),{cache:'no-store'});setOnlineStatus(r.ok?'online':'offline');}catch{setOnlineStatus('offline');}
 }
 async function importFile(file:File){
  if(file.size>1_000_000){setNotice('Help archive exceeds the 1 MB limit.');return;}
  try{const archive=validateHelpArchive(JSON.parse(await file.text()));const merged=mergeHelpHistory(archive);setHistory(merged);setNotice('Help conversations imported without deleting existing threads.');}
  catch(e){setNotice('Help import rejected: '+String(e));}
  if(importRef.current)importRef.current.value='';
 }
 const matching=topics.filter(t=>(t.title+' '+t.intro+' '+t.steps.join(' ')).toLowerCase().includes(search.toLowerCase().trim()));
 const diagnostics=[['Current screen',context.screen],['Character',context.character?.name||'Not selected'],['Campaign',context.campaign?.title||'None selected'],['Location',context.campaign?.location||'Not established'],['Saved campaigns',String(context.app.campaignCount)],['Saved character drafts',String(context.app.draftCount)],['Game access code',context.app.dmAccessConfigured?'Configured on this device':'Not configured'],['Network',context.app.online?'Online':'Offline'],['Campaign level',context.campaign?.level===undefined?'No active campaign':String(context.campaign.level)],
 ['Current HP',context.campaign?.hp===undefined?'Not available':String(context.campaign.hp)+' / '+String(context.campaign.maxHp??'?')],
 ['Campaign gold',context.campaign?.gold===undefined?'Unknown':String(context.campaign.gold)+' GP'],
 ['Combat',context.campaign?.combat?(context.campaign.combat as {active?:boolean}).active?'Encounter active':'No active encounter':'No active campaign'],
 ['Shop',context.campaign?.activeShop?'Storefront open':'No storefront open'],
 ['Recorded quests',String(Array.isArray(context.campaign?.questSummaries)?context.campaign.questSummaries.length:0)],
 ['Known NPC records',String(Array.isArray(context.campaign?.knownNpcNames)?context.campaign.knownNpcNames.length:Object.keys(context.campaign?.knownNpcNames||{}).length)],
 ['Inventory item types',String(Array.isArray(context.campaign?.inventory)?context.campaign.inventory.length:0)],
 ['Last campaign save',context.app.lastSave||'No active campaign'],['Release',context.app.release.slice(0,12)],['App connection',onlineStatus==='unknown'?'Not checked':onlineStatus]];
 return <section className="space-y-4 pb-8" aria-label="Four Keeps help center">
  <div className="flex items-center justify-between gap-2"><div><h2 cl