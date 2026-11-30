import {useState} from 'react';
import type {Campaign} from '../game/campaign';
import {setPartyAllyTemperament,type PartyTemperament} from '../game/partyAllies';

const dimensions=[
 {key:'proactive',left:'Reactive',right:'Proactive'},
 {key:'risk',left:'Cautious',right:'Aggressive'},
 {key:'independent',left:'Cooperative',right:'Independent'}
] as const;
export function PartyTemperamentSettings({campaign,saving,onChange}:{
 campaign:Campaign|null;saving:boolean;onChange:(next:Campaign,message:string)=>Promise<boolean>|boolean|void
}){
 const [feedback,setFeedback]=useState('');
 if(!campaign)return null;
 const party=campaign.partyAllies??[];
 return <section className="space-y-3 rounded-lg border border-white/20 p-3">
  <h3 className="font-semibold">Party & NPC temperament</h3>
  <p className="text-xs text-parchment/70">Each companion makes their own decisions. These preferences never improve attack rolls, damage, resources, or initiative. Existing relationships and personality remain intact.</p>
  {party.length===0?<p className="text-xs text-parchment/65">Recruit companions to configure their temperament.</p>:party.map(ally=>{
   const custom=ally.temperamentMode==='custom';
   const values=ally.temperament??{proactive:50,risk:50,independent:50};
   const save=(mode:'dm'|'custom',next?:PartyTemperament)=>{
    try{void onChange(setPartyAllyTemperament(campaign,ally.id,mode,next),'Updated '+ally.name+' temperament');setFeedback('')}catch(e){setFeedback(String(e))}
   };
   return <div key={ally.id} className="space-y-2 border-t border-white/15 pt-3">
    <div className="flex items-center justify-between gap-2"><strong className="text-sm">{ally.name}</strong>
     <label className="text-xs">Temperament
      <select aria-label={'Temperament mode for '+ally.name} value={custom?'custom':'dm'} disabled={saving}
       onChange={e=>save(e.target.value as 'dm'|'custom',e.target.value==='custom'?values:undefined)}
       className="ml-2 rounded border border-white/20 bg-ink px-2 py-1">
       <option value="dm">DM Default</option><option value="custom">Customize</option>
      </select>
     </label>
    </div>
    {custom&&dimensions.map(({key,left,right})=><label key={key} className="block text-xs">
     <span className="flex justify-between gap-2"><span>{left}</span><span>{right}</span></span>
     <input aria-label={key+' temperament for '+ally.name} type="range" min="0" max="100" step="5"
      disabled={saving} value={values[key]} className="w-full accent-gold"
      onChange={e=>save('custom',{...values,[key]:Number(e.target.value)})}/>
    </label>)}
   </div>;
  })}
  {feedback&&<p role="alert" className="text-xs">{feedback}</p>}
 </section>;
}
