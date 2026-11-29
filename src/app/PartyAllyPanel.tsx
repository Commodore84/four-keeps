import {useState} from 'react';
import type {Campaign} from '../game/campaign';
import {recruitPartyAlly,setPartyAllyActive,dismissPartyAlly,updatePartyAllyHp,type PartyAllyProfile} from '../game/partyAllies';

/** Explicit DM-confirmed early-party NPCs. These are not silently simulated as full player classes. */
export function PartyAllyPanel({campaign,saving,onChange}:{
 campaign:Campaign;saving:boolean;onChange:(next:Campaign,message:string)=>Promise<boolean>|boolean|void
}){
 const [name,setName]=useState('');
 const [profile,setProfile]=useState<PartyAllyProfile>('guard');
 const [confirmed,setConfirmed]=useState(false);
 const [feedback,setFeedback]=useState('');
 const [working,setWorking]=useState(false);
 const [healConfirm,setHealConfirm]=useState('');
 const party=campaign.partyAllies??[];
 const unavailable=!!campaign.companionEncounter&&campaign.companionEncounter.status==='active'||
  campaign.adventureSession?.status==='encounter';
 async function apply(next:()=>Campaign,message:string){
  if(working||saving)return false;
  setWorking(true);setFeedback('');
  try{
   const result=await onChange(next(),message);
   if(result===false)throw Error('Party changes could not be saved.');
   return true;
  }catch(e){setFeedback(e instanceof Error?e.message:String(e));return false;}
  finally{setWorking(false)}
 }
 return <details className="rounded-xl border border-gold/30 bg-panel/80 p-3" aria-label="Party companions">
  <summary className="cursor-pointer font-semibold text-gold">Companions · {party.length}/3</summary>
  <div className="mt-3 space-y-3 text-sm">
   <p className="text-xs text-parchment/70">Optional DM-controlled NPC allies. No recruitment is automatic. These verified NPC profiles are not complete player classes and do not yet increase encounter XP budgets. Full class advancement, companion spells and personal inventory remain to be developed.</p>
   {party.map(ally=><div key={ally.id} className="rounded-lg border border-white/15 p-2 space-y-2" aria-label={'Companion '+ally.name}>
    <div className="flex justify-between gap-2"><strong>{ally.name}</strong><span>{ally.profile} · HP {ally.currentHp}/{ally.maxHp}</span></div>
    <div className="flex flex-wrap items-center gap-3">
     <label className="flex items-center gap-1"><input type="checkbox" checked={ally.active} disabled={saving||working||unavailable||!ally.currentHp}
      onChange={value=>void apply(()=>setPartyAllyActive(campaign,ally.id,value.target.checked),'Updated '+ally.name+' in party')}/>Active in combat</label>
     <button type="button" className="text-xs text-gold underline" disabled={saving||working||unavailable}
      onClick={()=>void apply(()=>dismissPartyAlly(campaign,ally.id,true),'Dismissed '+ally.name)}>Dismiss</button>
     <button type="button" className="text-xs text-gold underline" disabled={saving||working||unavailable||ally.currentHp===ally.maxHp}
      onClick={()=>setHealConfirm(ally.id)}>DM-confirmed HP recovery</button>
    </div>
    {healConfirm===ally.id&&<div className="flex items-center gap-2 text-xs">
     <span>DM confirms full HP restoration for {ally.name}?</span>
     <button type="button" disabled={saving||working} onClick={()=>{setHealConfirm('');void apply(()=>updatePartyAllyHp(campaign,ally.id,ally.maxHp,true),'Restored '+ally.name+' HP')}}>Confirm</button>
     <button type="button" onClick={()=>setHealConfirm('')}>Cancel</button>
    </div>}
   </div>)}
   {party.length<3&&<div className="space-y-2 border-t border-white/10 pt-2">
    <label className="block">Name of an established, willing NPC
     <input className="mt-1 w-full rounded border border-white/20 bg-ink p-2 text-base" aria-label="Companion name" value={name}
      onChange={e=>{setName(e.target.value);setConfirmed(false)}} placeholder="NPC name"/>
    </label>
    <label className="block">Verified NPC combat profile
     <select aria-label="Companion profile" className="mt-1 w-full rounded border border-white/20 bg-ink p-2 text-base" value={profile}
      onChange={e=>setProfile(e.target.value as PartyAllyProfile)}>
      <option value="guard">Guard · shield and spear</option>
      <option value="scout">Scout · bow and sword (Multiattack requires DM)</option>
      <option value="bandit">Bandit · sword and crossbow</option>
     </select>
    </label>
    <label className="flex items-center gap-2"><input type="checkbox" checked={confirmed} onChange={e=>setConfirmed(e.target.checked)}/>The DM confirms this NPC agreed to travel with the party</label>
    <button type="button" className="rounded-lg border border-gold/50 px-3 py-2 text-gold disabled:opacity-40"
     disabled={saving||working||unavailable||!confirmed||name.trim().length<2}
     onClick={()=>void apply(()=>recruitPartyAlly(campaign,{id:'ally-'+crypto.randomUUID().replaceAll('-','').slice(0,10),name,profile},confirmed),
      'Recruited '+name).then(ok=>{if(ok){setName('');setConfirmed(false)}})}>Add companion</button>
   </div>}
   {unavailable&&<p className="text-xs text-amber-200">Party composition is locked during an encounter.</p>}
   {feedback&&<p role="alert">{feedback}</p>}
  </div>
 </details>;
}

