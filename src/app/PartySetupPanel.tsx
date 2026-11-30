import type {PartyCreationMode,PartySetupProfile} from '../game/startingParty';
import {PARTY_APPROACHES,DEFAULT_PARTY_PROFILES} from '../game/startingParty';
import {PARTY_ROLES} from '../game/partyAllies';

export function PartySetupPanel({mode,onMode,profiles,onProfiles,labMode=false,companionCount=3}:{
 mode:PartyCreationMode;onMode:(mode:PartyCreationMode)=>void;
 profiles:PartySetupProfile[];onProfiles:(profiles:PartySetupProfile[])=>void;labMode?:boolean;companionCount?:number
}){
 const update=(index:number,key:keyof PartySetupProfile,value:string)=>
  onProfiles(profiles.map((profile,i)=>i===index?{...profile,[key]:value}:profile));
 return <fieldset className="space-y-3 rounded-lg border border-white/20 p-3">
  <legend className="px-1 text-sm font-semibold">{labMode?'Test companion profiles':'Starting party'}</legend>
  <label className="block text-sm">{labMode?'Generate test companions':'How should your companions join?'}
   <select aria-label="Starting party style" value={mode} onChange={e=>onMode(e.target.value as PartyCreationMode)}
    className="mt-1 w-full rounded-lg border border-white/20 bg-ink p-2">
    {!labMode&&<option value="recruit-later">Start alone; recruit naturally</option>}
    <option value="dm-generated">DM-generated: three varied companions</option>
    <option value="custom">Custom: choose three preferred profiles</option>
   </select>
  </label>
  {mode==='dm-generated'&&<p className="text-xs text-parchment/70">The DM establishes independently acting test companions with varied classes, roles and personalities. None are optimized automatically.</p>}
  {mode==='custom'&&<div className="space-y-3">
   {profiles.slice(0,companionCount).map((p,i)=><div key={i} className="grid grid-cols-2 gap-2">
    <label className="text-xs">Companion {i+1} role
     <select aria-label={'Companion '+(i+1)+' role'} value={p.role} onChange={e=>update(i,'role',e.target.value)}
      className="mt-1 w-full rounded border border-white/20 bg-ink p-2">
      <option value="any">Any role</option>
      {PARTY_ROLES.map(role=><option key={role} value={role}>{role[0].toUpperCase()+role.slice(1)}</option>)}
     </select>
    </label>
    <label className="text-xs">Initial style
     <select aria-label={'Companion '+(i+1)+' initial style'} value={p.approach} onChange={e=>update(i,'approach',e.target.value)}
      className="mt-1 w-full rounded border border-white/20 bg-ink p-2">
      {PARTY_APPROACHES.map(approach=><option key={approach} value={approach}>
       {approach==='dm'?'DM decides':approach[0].toUpperCase()+approach.slice(1)}
      </option>)}
     </select>
    </label>
   </div>)}
   <button type="button" className="text-xs text-gold underline" onClick={()=>onProfiles(DEFAULT_PARTY_PROFILES.map(p=>({...p})))}>Reset profiles</button>
  </div>}
  {mode!=='recruit-later'&&<p className="text-xs text-parchment/65">Profiles guide initial NPC creation; all companions retain their own decisions. Settings can later adjust temperament without granting any bonuses.</p>}
 </fieldset>;
}
