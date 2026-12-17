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
  <div className="flex items-center justify-between gap-2"><div><h2 className="four-keeps-interior-heading">Help &amp; Guidance</h2><p className="mt-2 text-sm text-parchment/75">Rules, characters, campaigns and app support in one place.</p></div>{onClose&&<button type="button" className="min-h-11 shrink-0 rounded-lg border border-gold/50 px-3 text-gold" onClick={onClose}>Back</button>}</div>
  <div className="rounded-xl border border-gold/40 bg-panel p-3 text-sm">
   <strong className="text-gold">Current context (read-only)</strong>
   <p className="mt-1 text-parchment">{effectiveContext.character?.name||'General help'}{effectiveContext.character?.classId?' · '+effectiveContext.character.classId:''}{effectiveContext.character?.builderStep?' · '+effectiveContext.character.builderStep:''}</p>
   <p className="text-xs text-parchment/70">{effectiveContext.campaign?'Campaign: '+effectiveContext.campaign.title+' · '+(effectiveContext.campaign.location||'Location unknown'):'No active campaign'} · {effectiveContext.screen}</p>
  </div>
  <label className="block text-sm text-parchment/80">Use context
   <select aria-label="Help context" value={scope} onChange={e=>{setScope(e.target.value as typeof scope);setThreadId('');}} className="mt-1 w-full rounded-lg border border-gold/30 bg-panel p-3 text-base">
    <option value="auto">Automatic · current character and campaign</option>
    <option value="general">General D&amp;D and app questions</option>
    {context.character&&<option value="character">Character only · {context.character.name}</option>}
    {context.campaign&&<option value="campaign">Campaign only · {context.campaign.title}</option>}
   </select></label>
  <div role="tablist" aria-label="Help sections" className="grid grid-cols-3 gap-2">
   {(['ask','guides','status'] as const).map(t=><button key={t} type="button" role="tab" aria-selected={tab===t} onClick={()=>setTab(t)} className={`min-h-11 rounded-lg border px-2 text-sm ${tab===t?'border-gold bg-gold/15 text-gold':'border-white/25 text-parchment'}`}>{t==='ask'?'Ask Help':t==='guides'?'Guides & FAQ':'Status'}</button>)}
  </div>
  {notice&&<p role="status" className="rounded-lg border border-gold/30 p-3 text-sm text-gold">{notice}</p>}
  {tab==='ask'&&<div className="space-y-4">
   <div className="flex flex-wrap items-center gap-2"><label className="flex-1 text-sm">Conversation
    <select aria-label="Help conversations" className="mt-1 w-full rounded-lg border border-white/30 bg-panel p-3 text-base" value={threadId} onChange={e=>setThreadId(e.target.value)}><option value="">New conversation</option>{relevant.map(t=><option key={t.id} value={t.id}>{t.title}</option>)}</select>
   </label><button type="button" onClick={()=>{setThreadId('');setQuestion('');}} className="min-h-11 self-end rounded-lg border border-gold/40 px-3 text-sm text-gold">New</button></div>
   {active&&<div className="flex gap-2">
    <button type="button" className="min-h-11 rounded-lg border border-white/25 px-3 text-sm" onClick={()=>{const title=window.prompt('Conversation name',active.title);if(title?.trim()&&title.length<=150)mutateThread(active.id,t=>({...t,title:title.trim()}));}}>Rename conversation</button>
    <button type="button" className="min-h-11 rounded-lg border border-red-400/40 px-3 text-sm text-red-200" onClick={()=>{if(!window.confirm('Delete this Help conversation? Export a backup first if you need it later.'))return;commit(old=>({...old,threads:old.threads.filter(t=>t.id!==active.id)}));setThreadId('');}}>Delete</button>
   </div>}
   {active?.messages.map(m=><div key={m.id} className="rounded-xl border border-white/20 bg-panel p-3">
    <strong className="text-sm text-gold">{m.role==='assistant'?'Four Keeps Guide':'You'}</strong>
    <div className="mt-2">{m.role==='assistant'?<DMAnswer content={m.text}/>:<p className="whitespace-pre-wrap break-words text-sm leading-relaxed">{m.text}</p>}</div>
    {m.status==='pending'&&<p className="mt-2 text-xs text-gold">Awaiting answer · you can retry if this was interrupted</p>}
    {(m.status==='failed'||m.status==='pending')&&<button type="button" disabled={sending} onClick={()=>void submit(m.id)} className="mt-2 min-h-11 rounded-lg border border-gold/40 px-3 text-sm text-gold">Retry this question</button>}
   </div>)}
   <label className="block text-sm">Your question<textarea aria-label="Ask Help question" maxLength={1800} value={question} onChange={e=>setQuestion(e.target.value)} rows={3} placeholder="What would you like help with?" className="mt-2 w-full rounded-lg border border-white/30 bg-ink px-3 py-3 text-base"/></label>
   <button type="button" disabled={sending||!question.trim()} onClick={()=>void submit()} className="min-h-11 rounded-lg bg-gold px-5 py-3 font-semibold text-ink disabled:opacity-50">{sending?'Answering…':'Ask Help'}</button>
   <p className="text-xs text-parchment/70">Questions and replies save locally. Help cannot change your character, inventory, or campaign.</p>
  </div>}
  {tab==='guides'&&<div className="space-y-4">
    <label className="block text-sm">Search help topics<input type="search" value={search} onChange={e=>setSearch(e.target.value)} aria-label="Search help topics" placeholder="Search character, shops, saving…" className="mt-2 w-full rounded-lg border border-white/25 bg-panel p-3 text-base"/></label>
    {categories.map(groupName=><div key={groupName} className="space-y-2">
     <h3 className="font-serif text-lg text-gold">{groupName}</h3>
     {matching.filter(t=>group(t)===groupName).map(topic=><details key={topic.title} className="rounded-lg border border-white/20 bg-panel p-3"><summary className="cursor-pointer font-semibold">{topic.title}</summary><p className="mt-2 text-sm leading-relaxed">{topic.intro}</p><ol className="mt-2 list-decimal space-y-2 pl-5 text-sm leading-relaxed">{topic.steps.map((step,i)=><li key={i}>{step}</li>)}</ol>{topic.note&&<p className="mt-2 border-t border-white/10 pt-2 text-xs text-parchment/70">{topic.note}</p>}<button type="button" onClick={()=>{setQuestion('Can you explain '+topic.title.toLowerCase()+' in the context of my current game?');setThreadId('');setTab('ask');}} className="mt-3 min-h-11 rounded-lg border border-gold/40 px-3 text-sm text-gold">Ask a follow-up</button></details>)}
    </div>)}
    {matching.length===0&&<p>No guides matched. Try a broader term.</p>}
   </div>}
  {tab==='status'&&<div className="space-y-3">
   <p className="text-sm text-parchment/75">Only saved app information is shown. Unknown or unavailable data is labeled explicitly.</p>
   <dl className="rounded-lg border border-white/20 bg-panel p-3">{diagnostics.map(([label,value])=><div key={label} className="flex flex-wrap justify-between gap-2 border-b border-white/10 py-2 text-sm"><dt className="text-parchment/75">{label}</dt><dd className="min-w-0 break-all text-right">{value}</dd></div>)}</dl>
   <button type="button" className="min-h-11 rounded-lg border border-gold/50 px-4 text-sm text-gold" onClick={()=>void checkStatus()}>Check app connection</button>
   <p className="text-xs text-parchment/65">Connection checks do not verify AI billing, private server keys or gameplay mechanics.</p>
  </div>}
  <details className="rounded-xl border border-white/20 bg-panel p-3"><summary className="cursor-pointer text-sm font-semibold">Help history backup &amp; recovery</summary>
   <p className="my-2 text-xs leading-relaxed text-parchment/70">Export all Help conversations before reinstalling or clearing storage. Imports validate and merge without overwriting existing threads.</p>
   <div className="flex flex-wrap gap-2"><button type="button" onClick={downloadHelpArchive} className="min-h-11 rounded-lg border border-gold/40 px-3 text-sm text-gold">Export Help</button><button type="button" onClick={()=>importRef.current?.click()} className="min-h-11 rounded-lg border border-white/30 px-3 text-sm">Import Help</button></div>
   <input ref={importRef} type="file" accept=".json,application/json" className="sr-only" aria-label="Import Help backup" onChange={e=>{const f=e.target.files?.[0];if(f)void importFile(f);}}/>
  </details>
 </section>;
}
