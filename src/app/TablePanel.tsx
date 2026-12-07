import {useEffect,useRef,useState,type FormEvent} from 'react';
import {Send,Users} from 'lucide-react';
import type {Campaign} from '../game/campaign';
import {readTableConversation,saveTableConversation,sanitizeTableConversation,type TableConversation,type TableMessage} from '../game/tableConversation';

type TableReply={speaker:string;text:string};
function rosterFor(campaign:Campaign){
 return (campaign.partyAllies??[]).filter(a=>a.active).slice(0,3).map(a=>{
  const known=campaign.world?.npcs.find(n=>n.name.toLowerCase()===a.name.toLowerCase());
  return {
    name:a.name,classId:a.classId??a.profile,role:a.preferredRole??'any',
    temperament:a.temperamentMode==='custom'?a.temperament??null:null,
    identity:known?{role:known.role,relationship:known.relationship,notes:known.notes.slice(0,4)}:null
  };
 });
}
function createMessage(kind:TableMessage['kind'],speaker:string,text:string):TableMessage{
 return {id:crypto.randomUUID(),kind,speaker,text};
}
export function TablePanel({campaign,accessCode}:{campaign:Campaign|null;accessCode:string}){
 const [conversation,setConversation]=useState<TableConversation>(()=>campaign?.id?readTableConversation(campaign.id):{messages:[],plan:''});
 const [draft,setDraft]=useState('');
 const [pending,setPending]=useState(false);
 const [error,setError]=useState('');
 const bottom=useRef<HTMLDivElement>(null);
 const busy=useRef(false);
 const campaignId=campaign?.id??null;
 useEffect(()=>{if(campaignId)saveTableConversation(campaignId,conversation);},[campaignId,conversation]);
 useEffect(()=>{bottom.current?.scrollIntoView({block:'nearest'});},[conversation.messages.length]);
 const companions=campaign?rosterFor(campaign):[];
 async function submit(event:FormEvent<HTMLFormElement>){
  event.preventDefault();
  const message=draft.trim();
  if(!campaignId||!campaign||!message||pending||busy.current)return;
  busy.current=true;setPending(true);setDraft('');setError('');
  const initial={...conversation,messages:[...conversation.messages,createMessage('user','You',message)]};
  setConversation(initial);
  try{
   const response=await fetch('/api/table',{method:'POST',headers:{'Content-Type':'application/json','x-four-keeps-access':accessCode},body:JSON.stringify({
    message,
    history:conversation.messages.slice(-24),
    companions,
    context:{location:campaign.location,summary:campaign.title??'',recentEvents:campaign.journal.filter(e=>e.kind==='system'||e.kind==='dm').slice(-6).map(e=>e.text),currentPlan:conversation.plan}
   })});
   const data=await response.json();
   if(!response.ok)throw Error(data.error||'Table is unavailable.');
   const names=new Set(['DM',...companions.map(a=>a.name+"'s Player")]);
   const replies=(Array.isArray(data.replies)?data.replies:[]).filter((r:TableReply)=>names.has(r.speaker)&&typeof r.text==='string'&&r.text.trim()).slice(0,4);
   if(replies.length===0)throw Error('The table did not return a response.');
   const next=sanitizeTableConversation({messages:[...initial.messages,...replies.map((r:TableReply)=>createMessage(r.speaker==='DM'?'dm':'player',r.speaker,r.text))],plan:typeof data.plan==='string'&&data.plan.trim()?data.plan:conversation.plan});
   setConversation(next);
  }catch(cause){
   setConversation(initial);
   setError(cause instanceof Error?cause.message:'Table is unavailable.');
  }finally{busy.current=false;setPending(false);}
 }
 if(!campaign)return <section aria-label="Table" className="space-y-2"><h2 className="font-serif text-xl">Table</h2><p className="text-sm text-parchment/70">Start or open an adventure to talk with its DM and players.</p></section>;
 return <section aria-label="Table" className="flex min-h-[60vh] flex-col gap-3">
  <header className="space-y-1">
   <h2 className="font-serif text-xl font-semibold">Table</h2>
   <p className="text-xs text-parchment/65">Out of character. Discuss strategy and rules without advancing the adventure.</p>
  </header>
  {companions.length>0?<div aria-label="Players at the table" className="flex flex-wrap items-center gap-1.5">
    <Users size={14} aria-hidden="true" className="text-gold"/>
    {companions.map(ally=><span key={ally.name} className="rounded-md border border-gold/25 px-2 py-1 text-[11px] text-parchment/80">{ally.name}'s Player</span>)}
   </div>:<p className="text-xs text-parchment/60">No companions yet. Ask the DM questions here; other players join when companions are recruited.</p>}
  {conversation.plan&&<div className="rounded-lg border border-gold/30 bg-gold/5 p-2 text-xs" aria-label="Agreed party strategy">
   <span className="font-semibold text-gold">Discussed Plan</span><p className="mt-1 text-parchment/85">{conversation.plan}</p>
   <button type="button" className="mt-2 text-xs text-gold underline" disabled={pending} onClick={()=>setConversation(v=>({...v,plan:''}))}>Clear Plan</button>
  </div>}
  <div aria-label="Table conversation" aria-live="polite" className="flex-1 space-y-3">
   {conversation.messages.length===0&&<p className="rounded-xl border border-white/10 bg-panel p-3 text-sm text-parchment/70">The DM is here. Ask a rules question, discuss an approach, or talk strategy with the other players.</p>}
   {companions.length>0&&conversation.messages.every(m=>m.kind!=='player')&&<button type="button" disabled={pending} onClick={()=>setDraft('Could the other players introduce how they like to play their characters and what they hope to contribute to our group?')} className="rounded-lg border border-gold/30 px-3 py-2 text-sm text-gold disabled:opacity-40">Meet the Players</button>}
   {conversation.messages.map(m=><article key={m.id} className={m.kind==='user'?'ml-5 rounded-xl bg-gold/10 p-3':'mr-3 rounded-xl border border-white/10 bg-panel p-3'}>
    <div className="mb-1 text-xs font-semibold text-gold">{m.speaker}</div>
    <p className="whitespace-pre-wrap text-sm text-parchment">{m.text}</p>
   </article>)}
   {pending&&<p role="status" className="text-xs text-gold">The table is thinking…</p>}
   <div ref={bottom}/>
  </div>
  {error&&<p role="alert" className="text-xs text-red-300">{error} Your message is still here; retry by sending again.</p>}
  <form onSubmit={event=>void submit(event)} className="sticky bottom-0 flex items-end gap-2 rounded-lg bg-ink/95 py-2">
    <label className="sr-only" htmlFor="table-message">Talk to the table</label>
    <textarea id="table-message" aria-label="Talk to the table" rows={2} maxLength={1200} value={draft} disabled={pending} onChange={e=>setDraft(e.target.value)} placeholder="Talk to the table…" className="min-h-12 min-w-0 flex-1 resize-none rounded-xl border border-gold/30 bg-panel px-3 py-2 text-base text-parchment outline-none focus:border-gold"/>
    <button type="submit" disabled={!draft.trim()||pending||!accessCode} aria-label="Send to Table" className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-gold text-ink disabled:opacity-40"><Send size={18}/></button>
  </form>
 </section>;
}
