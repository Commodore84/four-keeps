import {useState} from 'react';
import type {Campaign} from '../game/campaign';
import {identifyDiscoveredMagic} from '../game/magicDiscovery';
export function MagicDiscoveryPanel({campaign,saving,onChange}:{campaign:Campaign;saving:boolean;onChange:(next:Campaign,message:string)=>Promise<boolean>|boolean|void}){
 const [safe,setSafe]=useState(false),[working,setWorking]=useState(false),[error,setError]=useState('');
 const items=campaign.magicDiscoveries?.filter(d=>!d.identified)??[];
 if(!items.length)return null;
 return <div className="rounded border border-gold/35 p-2 space-y-2" aria-label="Unidentified discoveries">
  <h4 className="font-semibold">Unidentified possessions</h4>
  <label className="text-xs"><input type="checkbox" checked={safe} onChange={e=>setSafe(e.target.checked)}/> DM confirms a safe short rest spent studying one item</label>
  {items.map(item=><div key={item.id} className="flex justify-between items-center gap-2 text-sm"><span>{item.appearance}</span><button type="button" className="p-2 text-gold" disabled={working||saving||!safe} onClick={()=>void (async()=>{setWorking(true);setError('');try{const next=identifyDiscoveredMagic(campaign,item.id,safe);if(await onChange(next,'Identified '+item.name)===false)throw Error('Identification could not be saved.');setSafe(false);}catch(e){setError(String(e))}finally{setWorking(false)}})()}>Identify</button></div>)}
  {error&&<p role="alert" className="text-amber-200 text-xs">{error}</p>}
 </div>;
}
