import {useState} from 'react';
import type {Campaign} from '../game/campaign';
import type {PartyAlly} from '../game/partyAllies';
import {companionInventory,companionEquipmentChoices,companionArmorClass,companionWeapons,transferCompanionItem,transferCompanionCoins,equipCompanionItem,useCompanionHealingPotion,companionProtectionItems,wearCompanionMagic,attuneCompanionMagic} from '../game/companionInventory';
import {formatFrontierPrice,walletCopper} from '../game/frontierShop';
import {isHealingPotion} from '../game/healingPotions';

export function CompanionInventoryPanel({campaign,ally,disabled,apply}:{campaign:Campaign;ally:PartyAlly;disabled:boolean;apply:(next:()=>Campaign,message:string)=>Promise<boolean>}){
 const [toCompanion,setDirection]=useState(true),[name,setName]=useState(''),[quantity,setQuantity]=useState(1),[copper,setCopper]=useState(100),[safeRest,setSafeRest]=useState(false);
 const inv=companionInventory(ally),gear=toCompanion?campaign.inventoryLedger?.gear??[]:inv.gear;
 const row=gear.find(g=>g.name===name&&g.quantity>0),potions=inv.gear.filter(g=>g.quantity>0&&isHealingPotion(g.name));
 return <details className="rounded border border-white/15 p-2 text-xs" aria-label={ally.name+' inventory'}>
  <summary className="cursor-pointer text-gold">Inventory & equipment</summary>
  <div className="space-y-2 pt-2">
   <p>Wallet: {formatFrontierPrice(walletCopper(inv.currency))} · AC {companionArmorClass({...ally,inventory:inv},0)}</p>
   <p>{companionWeapons({...ally,inventory:inv},[]).map(w=>w.name+' '+(w.bonus>=0?'+':'')+w.bonus+' · '+w.dice+(w.modifier>=0?'+':'')+w.modifier).join(' / ')}</p>
   <p>{inv.gear.map(g=>g.name+' × '+g.quantity).join(' · ')||'No equipment'}</p>
   {(['melee','ranged','armor','shield'] as const).map(slot=><label key={slot} className="block capitalize">{slot} <select aria-label={ally.name+' '+slot} className="bg-ink rounded p-2 max-w-full" disabled={disabled} value={inv.loadout[slot]??''} onChange={e=>void apply(()=>equipCompanionItem(campaign,ally.id,slot,e.target.value),'Equipment updated')}>
    <option value="">Unequipped</option>{companionEquipmentChoices(ally,slot).map(item=><option key={item.id} value={item.id}>{item.name}</option>)}
   </select></label>)}
   <label className="block">Transfer <select aria-label={ally.name+' transfer direction'} className="bg-ink p-2 rounded" value={toCompanion?'to':'from'} onChange={e=>{setDirection(e.target.value==='to');setName('')}}><option value="to">Player to {ally.name}</option><option value="from">{ally.name} to player</option></select></label>
   <label className="block">Item <select aria-label={ally.name+' transfer item'} value={name} className="bg-ink rounded p-2 max-w-full" onChange={e=>setName(e.target.value)}><option value="">Choose item</option>{gear.filter(g=>g.quantity>0).map(g=><option key={g.name}>{g.name}</option>)}</select></label>
   <label>Quantity <input aria-label={ally.name+' transfer quantity'} type="number" min="1" max={row?.quantity??1} value={quantity} onChange={e=>setQuantity(Number(e.target.value))} className="w-20 bg-ink p-2 rounded"/></label>
   <button type="button" className="p-2 text-gold" disabled={disabled||!row||quantity<1||quantity>row.quantity||!Number.isSafeInteger(quantity)} onClick={()=>row&&void apply(()=>transferCompanionItem(campaign,ally.id,row.name,quantity,toCompanion,row.quantity),'Transferred equipment')}>Transfer item</button>
   <div><label>Coins (CP) <input aria-label={ally.name+' copper transfer'} type="number" min="1" value={copper} onChange={e=>setCopper(Number(e.target.value))} className="w-24 bg-ink p-2 rounded"/></label><button className="p-2 text-gold" type="button" disabled={disabled||!Number.isSafeInteger(copper)||copper<=0} onClick={()=>void apply(()=>transferCompanionCoins(campaign,ally.id,copper,toCompanion),'Transferred coins')}>Transfer coins</button></div>
   {companionProtectionItems.some(item=>inv.gear.some(g=>g.name===item))&&<div className="space-y-2"><label><input type="checkbox" checked={safeRest} onChange={e=>setSafeRest(e.target.checked)}/> DM confirms safe short rest for attunement</label>
   {companionProtectionItems.filter(item=>inv.gear.some(g=>g.name===item)).map(item=><div key={item}><strong>{item}</strong> · {inv.magic?.[item]?.attuned?'Attuned':'Not attuned'} · {inv.magic?.[item]?.worn?'Worn':'Not worn'}
    <button type="button" className="p-2 text-gold" disabled={disabled} onClick={()=>void apply(()=>wearCompanionMagic(campaign,ally.id,item,!inv.magic?.[item]?.worn),'Changed magic wearable')}>{inv.magic?.[item]?.worn?'Remove':'Wear'}</button>
    <button type="button" className="p-2 text-gold" disabled={disabled||!safeRest} onClick={()=>void apply(()=>attuneCompanionMagic(campaign,ally.id,item,!!inv.magic?.[item]?.attuned,safeRest),'Attunement saved').then(ok=>{if(ok)setSafeRest(false)})}>{inv.magic?.[item]?.attuned?'End attunement':'Attune'}</button>
   </div>)}</div>}
   {potions.map(p=><button key={p.name} type="button" className="block p-2 text-gold" disabled={disabled||ally.currentHp<1||ally.currentHp>=ally.maxHp} onClick={()=>isHealingPotion(p.name)&&void apply(()=>useCompanionHealingPotion(campaign,ally.id,p.name as Parameters<typeof useCompanionHealingPotion>[2],p.quantity,ally.currentHp,()=>Math.floor(Math.random()*4)+1),'Companion used healing potion')}>Drink {p.name}</button>)}
  </div>
 </details>;
}
