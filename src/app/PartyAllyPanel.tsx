import {useState} from 'react';
import type {Campaign} from '../game/campaign';
import {recruitPartyAlly,setPartyAllyActive,dismissPartyAlly,updatePartyAllyHp,type PartyAllyProfile} from '../game/partyAllies';
import {proposePartyPractice} from '../game/partyPracticeEncounter';
import type {TargetDifficulty} from '../game/encounterPlanner2024';
import type {BattlefieldEnvironment} from '../game/battlefieldGenerator';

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
 const [practiceDifficulty,setPracticeDifficulty]=useState<TargetDifficulty>('Low');
 const [practiceEnvironment,setPracticeEnvironment]=useState<BattlefieldEnvironment>('roadside-bandit');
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
   {campaign.characterIdentity&&<details className="rounded border border-white/15 p-2" aria-label="Practice party combat">
    <summary className="cursor-pointer text-xs font-semibold text-gold">Generate party practice encounter</summary>
    <div className="mt-2 space-y-2 text-xs">
     <p>Use a fresh, verified battlefield and the existing Adventure combat engine. Companions participate if active. NPC support budget allowances are provisional, not official character levels. Only fully supported monster mechanics are selected.</p>
     <label className="block">Encounter difficulty
      <select className="mt-1 w-full rounded bg-ink p-2 text-base" aria-label="Practice difficulty" value={practiceDifficulty} onChange={e=>setPracticeDifficulty(e.target.value as TargetDifficulty)}>
       <option value="Low">Low</option><option value="Moderate">Moderate</option><option value="High">High</option>
      </select>
     </label>
     <label className="block">Battlefield environment
      <select className="mt-1 w-full rounded bg-ink p-2 text-base" aria-label="Practice environment" value={practiceEnvironment} onChange={e=>setPracticeEnvironment(e.target.value as BattlefieldEnvironment)}>
       <option value="warehouse-vermin">Warehouse</option><option value="roadside-bandit">Roadside</option><option value="ruins-goblin-scouts">Ruins</option>
      </select>
     </label>
     <button type="button" className="rounded border border-gold/50 px-3 py-2 text-gold disabled:opacity-40"
      disabled={saving||working||unavailable||!!campaign.adventureSession?.pendingEncounter}
      onClick={()=>void apply(()=>proposePartyPractice(campaign,practiceDifficulty,practiceEnvironment,
       'playtest-'+crypto.randomUUID().replaceAll('-','').slice(0,12)),'Party encounter proposed').then(ok=>{
        if(ok)setFeedback('Encounter ready. Open Adventure to choose your starting position.');
       })}>Prepare party encounter</button>
    </div>
   </details>}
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

