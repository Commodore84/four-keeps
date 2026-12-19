import {useState} from 'react';
import {CompanionInventoryPanel} from './CompanionInventoryPanel';
import {hasCompanionInventory} from '../game/companionInventory';
import type {Campaign} from '../game/campaign';
import {isPermanentCompanion,recruitPartyAlly,setPartyAllyActive,dismissPartyAlly,updatePartyAllyHp,advancePartyAlly,restorePartyAllyResources,restorePartyAllyShortRest,restoreTravelingCompanions} from '../game/partyAllies';
import {npcClassResourceCaps} from '../game/npcClassResources';
import {npcSubclassForClass,type NpcSubclassId} from '../game/npcSubclasses';
import {proposePartyPractice} from '../game/partyPracticeEncounter';
import type {TargetDifficulty} from '../game/encounterPlanner2024';
import type {BattlefieldEnvironment} from '../game/battlefieldGenerator';
import {NPC_CLASS_IDS,NPC_CLASS_KITS,type NpcClassId} from '../game/npcClassKits';
import {partyAdventureContext} from '../game/partyAdventure';

/** Explicit DM-confirmed early-party NPCs. These are not silently simulated as full player classes. */
export function PartyAllyPanel({campaign,saving,onChange}:{
 campaign:Campaign;saving:boolean;onChange:(next:Campaign,message:string)=>Promise<boolean>|boolean|void
}){
 const [name,setName]=useState('');
 const [npcClass,setNpcClass]=useState<NpcClassId>('fighter');
 const [confirmed,setConfirmed]=useState(false);
 const [membership,setMembership]=useState<'permanent'|'temporary'|'escort'|'hireling'|'summon'>('permanent');
 const [feedback,setFeedback]=useState('');
 const [working,setWorking]=useState(false);
 const [healConfirm,setHealConfirm]=useState('');
 const [advanceConfirm,setAdvanceConfirm]=useState('');
 const [subclassChoice,setSubclassChoice]=useState<NpcSubclassId|''>('');
 const [restConfirm,setRestConfirm]=useState('');
 const [groupRest,setGroupRest]=useState<'short'|'long'|null>(null);
 const [shortRestConfirm,setShortRestConfirm]=useState('');
 const [practiceDifficulty,setPracticeDifficulty]=useState<TargetDifficulty>('Low');
 const [practiceEnvironment,setPracticeEnvironment]=useState<BattlefieldEnvironment>('roadside-bandit');
 const party=campaign.partyAllies??[];
 const partyState=partyAdventureContext(campaign);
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
  <summary className="cursor-pointer font-semibold text-gold">Party · {partyState.travelingCount}/4 traveling · {party.length}/3 NPC slots</summary>
  <div className="mt-3 space-y-3 text-sm">
   <div className="rounded-lg border border-gold/25 bg-black/15 px-2 py-2 text-xs" aria-label="Active adventuring party">
    <strong>Adventuring party · {partyState.travelingCount}/4</strong>
    <p className="mt-1">{partyState.player.name} · Player character</p>
    {partyState.members.map(a=><p key={a.id} className="mt-1">{a.name} · {a.classId} · {a.active?a.conscious?'Traveling':'Traveling (unconscious)':'Reserve'} · HP {a.currentHp}/{a.maxHp}</p>)}
    <p className="mt-1 text-parchment/70">The DM controls NPC actions. Only traveling, conscious companions enter combat; reserves remain outside the scene.</p>
   </div>
   {party.some(a=>a.active&&a.classId)&&<div className="flex flex-wrap gap-3 text-xs">
    <button type="button" className="text-gold underline" disabled={saving||working||unavailable} onClick={()=>setGroupRest('short')}>Recover traveling NPCs after short rest</button>
    <button type="button" className="text-gold underline" disabled={saving||working||unavailable} onClick={()=>setGroupRest('long')}>Restore traveling NPCs after long rest</button>
   </div>}
   {groupRest&&<div className="space-y-1 text-xs">
    <p>DM confirms a completed {groupRest==='short'?'Short':'Long'} Rest for all traveling NPC companions? This updates their class resources only. Player character rest and HP remain separate.</p>
    <button type="button" disabled={saving||working} onClick={()=>{const kind=groupRest;setGroupRest(null);void apply(()=>restoreTravelingCompanions(campaign,kind,true),'Recovered traveling NPC resources')}}>Confirm party NPC rest</button>
    <button type="button" className="ml-3" onClick={()=>setGroupRest(null)}>Cancel</button>
   </div>}
   <p className="text-xs text-parchment/70">You choose which individual characters to invite. The DM establishes whether they are willing; nobody joins automatically. Champion Fighters and Thief Rogues have simplified combat progression through level 11 after subclass selection; other NPC kits remain at levels 1–3. Full PC class features and spell lists are not implemented.</p>
   {party.map(ally=><div key={ally.id} className="rounded-lg border border-white/15 p-2 space-y-2" aria-label={'Companion '+ally.name}>
    <div className="flex justify-between gap-2"><strong>{ally.name}</strong><span>{ally.classId?NPC_CLASS_KITS[ally.classId].label+' · Lv '+(ally.level??1):ally.profile} · HP {ally.currentHp}/{ally.maxHp}</span></div>
    <p className="text-xs text-parchment/70">{isPermanentCompanion(ally)?`Permanent · Party level ${ally.partyLevel??campaign.character?.level??1} · ${ally.xp??campaign.xp??0} XP`:`${ally.membership??'temporary'} · Independent advancement`}{ally.mechanicsPending?' · Combat kit limited to verified mechanics':''}</p>
    {ally.classId&&ally.level&&<p className="text-xs text-parchment/70">
     Resources used: {Object.entries(npcClassResourceCaps(ally.classId,ally.level)).map(([key,maximum])=>
      key+' '+(ally.resourceUsed?.[key as keyof typeof ally.resourceUsed]??0)+'/'+maximum).join(' · ')||'None'}
    </p>}
    {hasCompanionInventory(ally)&&campaign.inventoryLedger&&<CompanionInventoryPanel campaign={campaign} ally={ally} disabled={saving||working||unavailable||!ally.active} apply={apply}/>}
    <div className="flex flex-wrap items-center gap-3">
     <label className="flex items-center gap-1"><input type="checkbox" checked={ally.active} disabled={saving||working||unavailable||!ally.currentHp}
      onChange={value=>void apply(()=>setPartyAllyActive(campaign,ally.id,value.target.checked),'Updated '+ally.name+' in party')}/>Travels with party</label>
     <button type="button" className="text-xs text-gold underline" disabled={saving||working||unavailable}
      onClick={()=>void apply(()=>dismissPartyAlly(campaign,ally.id,true),'Dismissed '+ally.name)}>Dismiss</button>
     {ally.subclassId&&<span className="text-xs">Subclass: {npcSubclassForClass(ally.classId!)[0]?.label} — {npcSubclassForClass(ally.classId!)[0]?.automated.length??0} verified feature(s); remaining effects require DM adjudication</span>}
     {ally.classId&&ally.level&&ally.level<3&&(!isPermanentCompanion(ally)||(ally.level===2&&(campaign.character?.level??1)>=3))&&<button type="button" className="text-xs text-gold underline"
      disabled={saving||working||unavailable} onClick={()=>{setSubclassChoice('');setAdvanceConfirm(ally.id)}}>{isPermanentCompanion(ally)?'Choose level 3 subclass':'Advance to level '+(ally.level+1)}</button>}
     {ally.classId&&<button type="button" className="text-xs text-gold underline"
      disabled={saving||working||unavailable} onClick={()=>setRestConfirm(ally.id)}>Restore class resources after long rest</button>}
     {ally.classId&&<button type="button" className="text-xs text-gold underline"
      disabled={saving||working||unavailable} onClick={()=>setShortRestConfirm(ally.id)}>Recover short-rest resources</button>}
     <button type="button" className="text-xs text-gold underline" disabled={saving||working||unavailable||ally.currentHp===ally.maxHp}
      onClick={()=>setHealConfirm(ally.id)}>DM-confirmed HP recovery</button>
    </div>
    {advanceConfirm===ally.id&&<div className="flex items-center gap-2 text-xs">
     <span>{isPermanentCompanion(ally)?`Choose ${ally.name}'s subclass for their earned party level.`:`DM confirms ${ally.name} earned level ${(ally.level??1)+1}?`} Class advancement remains partially implemented.</span>
     {ally.level===2&&ally.classId&&<label>Subclass <select aria-label="Companion subclass" value={subclassChoice} onChange={e=>setSubclassChoice(e.target.value as NpcSubclassId)}><option value="">Choose subclass</option>{npcSubclassForClass(ally.classId).map(s=><option key={s.id} value={s.id}>{s.label}</option>)}</select></label>}
     <button type="button" disabled={saving||working||(ally.level===2&&!subclassChoice)} onClick={()=>{setAdvanceConfirm('');void apply(()=>advancePartyAlly(campaign,ally.id,true,subclassChoice||undefined),'Advanced NPC companion')}}>Confirm level</button>
     <button type="button" onClick={()=>setAdvanceConfirm('')}>Cancel</button>
    </div>}
    {shortRestConfirm===ally.id&&<div className="flex items-center gap-2 text-xs">
     <span>DM confirms {ally.name} completed a Short Rest? Only eligible class resources recover.</span>
     <button type="button" disabled={saving||working} onClick={()=>{setShortRestConfirm('');void apply(()=>restorePartyAllyShortRest(campaign,ally.id,true),'Recovered NPC short-rest resources')}}>Confirm short rest</button>
     <button type="button" onClick={()=>setShortRestConfirm('')}>Cancel</button>
    </div>}
    {restConfirm===ally.id&&<div className="flex items-center gap-2 text-xs">
     <span>DM confirms {ally.name} completed a Long Rest?</span>
     <button type="button" disabled={saving||working} onClick={()=>{setRestConfirm('');void apply(()=>restorePartyAllyResources(campaign,ally.id,true),'Restored NPC class resources')}}>Confirm rest</button>
     <button type="button" onClick={()=>setRestConfirm('')}>Cancel</button>
    </div>}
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
    <label className="block">Class of the character you'd like to invite
     <select aria-label="Companion class" className="mt-1 w-full rounded border border-white/20 bg-ink p-2 text-base" value={npcClass}
      onChange={e=>{setNpcClass(e.target.value as NpcClassId);setConfirmed(false)}}>
      {NPC_CLASS_IDS.map(id=><option key={id} value={id}>{NPC_CLASS_KITS[id].label} · {NPC_CLASS_KITS[id].role}</option>)}
     </select>
    </label>
    <label className="block">Party membership
     <select aria-label="Party membership" className="mt-1 w-full rounded border border-white/20 bg-ink p-2 text-base" value={membership} onChange={e=>{setMembership(e.target.value as typeof membership);setConfirmed(false)}}>
      <option value="permanent">Permanent — shares player XP and level</option><option value="temporary">Temporary — independent</option><option value="escort">Escort</option><option value="hireling">Hireling</option><option value="summon">Summon</option>
     </select>
    </label>
    <p className="text-xs text-parchment/65">Level 1 combat kit: AC {NPC_CLASS_KITS[npcClass].ac}, HP {NPC_CLASS_KITS[npcClass].hp},
     {' '+NPC_CLASS_KITS[npcClass].weapons.map(w=>w.name).join(' / ')}.
     Not yet automated: {NPC_CLASS_KITS[npcClass].unimplemented.join(', ')}.</p>
    <label className="flex items-center gap-2"><input type="checkbox" checked={confirmed} onChange={e=>setConfirmed(e.target.checked)}/>The NPC has agreed to join, as confirmed by the DM</label>
    <button type="button" className="rounded-lg border border-gold/50 px-3 py-2 text-gold disabled:opacity-40"
     disabled={saving||working||unavailable||!confirmed||name.trim().length<2}
     onClick={()=>void apply(()=>recruitPartyAlly(campaign,{id:'ally-'+crypto.randomUUID().replaceAll('-','').slice(0,10),name,classId:npcClass,membership},confirmed),
      'Recruited '+name).then(ok=>{if(ok){setName('');setConfirmed(false)}})}>Invite selected character</button>
   </div>}
   {unavailable&&<p className="text-xs text-amber-200">Party composition is locked during an encounter.</p>}
   {feedback&&<p role="alert">{feedback}</p>}
  </div>
 </details>;
}

