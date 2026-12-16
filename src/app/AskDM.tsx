import {useEffect,useState} from 'react';
import type {CharacterDraft} from './CharacterCreator';

type Message={role:'user'|'assistant';content:string};

export function AskDM({draft,initialQuestion,accessCode,onAccessCodeChange}:{draft:CharacterDraft;initialQuestion?:string;accessCode:string;onAccessCodeChange?:(code:string)=>void}){
 const [question,setQuestion]=useState('');
 const [messages,setMessages]=useState<Message[]>([]);
 const [pending,setPending]=useState(false);
 const [error,setError]=useState('');
 const [needsReconnect,setNeedsReconnect]=useState(false);
 const [reconnectCode,setReconnectCode]=useState('');
 const [connectionChecking,setConnectionChecking]=useState(false);
 const [connectionStatus,setConnectionStatus]=useState('');

 async function verifyAccess(){
  if(!reconnectCode||connectionChecking)return;
  setConnectionChecking(true);
  setConnectionStatus('');
  try{
   const response=await fetch('/api/dm',{method:'GET',headers:{'x-four-keeps-access':reconnectCode},cache:'no-store'});
   const data=await response.json() as {ready?:boolean;error?:string};
   if(response.status===401){setConnectionStatus('This code does not match the access code configured on the live server.');return;}
   if(!response.ok||!data.ready){setConnectionStatus(data.error??'Unable to verify DM access.');return;}
   onAccessCodeChange?.(reconnectCode);
   setNeedsReconnect(false);
   setError('');
   setConnectionStatus('DM access verified and saved on this device. You can retry your question.');
  }catch{setConnectionStatus('Unable to reach the DM server. Check your connection and retry.');}
  finally{setConnectionChecking(false);}
 }

 async function ask(value:string){
  const prompt=value.trim();if(!prompt||pending)return;
  const prior=messages;
  setError('');setPending(true);
  try{
   if(!accessCode){setNeedsReconnect(true);setReconnectCode('');throw Error('DM access has not been configured on this device.');}
   const response=await fetch('/api/ask-dm',{method:'POST',headers:{'Content-Type':'application/json','x-four-keeps-access':accessCode},body:JSON.stringify({question:prompt,draft:{identity:draft.identity,selections:draft.selections,rules:draft.rules,step:draft.step},history:prior})});
   const data=await response.json() as {answer?:string;error?:string};
   if(response.status===401){
    setNeedsReconnect(true);
    setReconnectCode('');
    throw Error('Your saved game access code was rejected by the live DM server. The code in Settings may be outdated.');
   }
   if(!response.ok||!data.answer)throw Error(data.error??'The DM could not answer.');
   setMessages([...prior,{role:'user',content:prompt},{role:'assistant',content:data.answer}]);
   setQuestion('');
  }catch(e){setError(e instanceof Error?e.message:'Unable to reach Ask DM.');setQuestion(prompt);}
  finally{setPending(false);}
 }
 useEffect(()=>{if(initialQuestion)void ask(initialQuestion);},[initialQuestion]);
 return <section aria-label="Ask DM" className="space-y-3 rounded-xl border border-gold/40 bg-ink/50 p-3">
  <h4 className="font-serif text-lg">Ask DM</h4>
  <p className="text-xs text-parchment/70">Ask about spells, feats, equipment, tactics, or how your current choices work together. The DM sees this character's saved selections and this conversation, but cannot change your character.</p>
  {messages.length>0&&<div className="max-h-96 space-y-3 overflow-y-auto" aria-label="DM conversation">{messages.map((message,i)=><div key={i} className="rounded-lg border border-white/15 p-3 text-sm"><strong>{message.role==='assistant'?'DM':'You'}</strong><p className="mt-1 whitespace-pre-wrap">{message.content}</p></div>)}</div>}
  <form onSubmit={e=>{e.preventDefault();void ask(question)}} className="space-y-2"><label className="block text-sm" htmlFor="ask-dm-question">Your question</label><textarea id="ask-dm-question" value={question} onChange={e=>setQuestion(e.target.value)} rows={3} placeholder="How does this spell work at level 1, and is it a good choice for my character?" className="w-full rounded border border-white/30 bg-ink p-2 text-sm"/><button type="submit" disabled={pending||!question.trim()} className="rounded bg-gold px-4 py-2 text-sm font-semibold text-ink disabled:opacity-40">{pending?'DM is thinking…':'Ask DM'}</button></form>
  {error&&<p role="alert" className="text-sm text-amber-200">{error}</p>}
  {needsReconnect&&<div className="space-y-2 rounded-lg border border-amber-300/30 p-3" aria-label="Reconnect Dungeon Master">
    <p className="text-sm">The server requires the same private game access code configured for Four Keeps. This check does not use AI tokens.</p>
    <label htmlFor="ask-dm-reconnect" className="block text-sm">Verify or replace game access code</label>
    <input id="ask-dm-reconnect" type="password" autoComplete="off" value={reconnectCode} onChange={e=>setReconnectCode(e.target.value)} className="min-h-11 w-full rounded border border-white/30 bg-ink p-2 text-base" placeholder="Game access code"/>
    <button type="button" disabled={!reconnectCode||connectionChecking||!onAccessCodeChange} onClick={()=>void verifyAccess()} className="min-h-11 rounded-lg border border-gold/50 px-3 text-sm text-gold disabled:opacity-40">{connectionChecking?'Checking…':'Verify & Save'}</button>
    {connectionStatus&&<p role="status" className="text-sm text-parchment/80">{connectionStatus}</p>}
  </div>}
 </section>;
}
