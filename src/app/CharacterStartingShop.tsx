import {useEffect,useMemo,useState} from 'react';
import {OFFICIAL_EQUIPMENT_2024} from '../game/officialEquipment2024';
import {merchantCategory} from '../game/merchantCategories';
import {equipmentPackContents,packCartContents} from '../game/equipmentPacks';
import {formatFrontierPrice} from '../game/frontierShop';
import {ITEM_BY_ID,CLASS_PACKAGES,BACKGROUND_PACKAGES,remainingCp,carryingCapacity,carryingWeight,type EquipmentDraft} from '../game/creationEquipment';
import type {Scores} from '../game/creationAbilities';

type Cart=Record<string,number>;
const CATALOG=OFFICIAL_EQUIPMENT_2024;
const CATEGORY_ORDER=['Equipment packs','Armor and shields','Simple melee weapons','Simple ranged weapons','Martial melee weapons','Martial ranged weapons','Ammunition','Camping and provisions','Lighting and fire','Climbing and rope','Containers','Specialist kits','Artisan tools','Spellcasting equipment','Potions and alchemy','Spell scrolls','Utility equipment'];
const entry=(id:string)=>CATALOG.find(item=>item.id===id);
const price=(cart:Cart)=>Object.entries(cart).reduce((sum,[id,n])=>sum+(entry(id)?.costCp??0)*n,0);
export function startingEquipmentShopAvailable(eq:EquipmentDraft,classId:string,backgroundId:string):boolean{
 const classChoice=CLASS_PACKAGES[classId]?.[eq.classPackage??-1];
 const backgroundChoice=BACKGROUND_PACKAGES[backgroundId]?.[eq.backgroundPackage??-1];
 // Wait for both choices before opening a combined wallet: choosing the second
 // package resets draft purchases in the existing builder flow.
 return Boolean(classChoice&&backgroundChoice&&[classChoice,backgroundChoice].some(pkg=>pkg.gold>0&&!Object.keys(pkg.items).length));
}
/** Apply the whole cart atomically, keeping exact copper prices and saved item IDs. */
export function checkoutStartingEquipment(eq:EquipmentDraft,classId:string,backgroundId:string,cart:Cart):EquipmentDraft{
 if(!startingEquipmentShopAvailable(eq,classId,backgroundId))throw Error('Select a GP starting-equipment option first.');
 const valid=Object.entries(cart);
 if(!valid.length)throw Error('Add equipment to your cart first.');
 for(const [id,n] of valid)if(!entry(id)||!Number.isSafeInteger(n)||n<=0||n>999)throw Error('Invalid item or quantity.');
 if(price(cart)>remainingCp(eq,classId,backgroundId))throw Error('Not enough starting gold for this cart.');
 const purchases={...eq.purchases};
 for(const [id,n] of valid)purchases[id]=(purchases[id]??0)+n;
 return {...eq,purchases};
}
function quantityLabel(n:number){return n+' ×';}

export function CharacterStartingShop({draftId,equipment,classId,backgroundId,scores,onChange}:{
 draftId:string;equipment:EquipmentDraft;classId:string;backgroundId:string;scores:Scores;onChange:(next:EquipmentDraft)=>void;
}){
 const cartKey='four-keeps:builder-cart:v1:'+draftId+':'+classId+':'+backgroundId+':'+equipment.classPackage+':'+equipment.backgroundPackage;
 const [open,setOpen]=useState(false);
 const [cart,setCart]=useState<Cart>(()=>{
  try{
   const parsed:unknown=JSON.parse(localStorage.getItem(cartKey)||'{}');
   if(!parsed||typeof parsed!=='object'||Array.isArray(parsed))return {};
   return Object.fromEntries(Object.entries(parsed).filter(([id,n])=>!!entry(id)&&typeof n==='number'&&Number.isSafeInteger(n)&&n>0&&n<=999));
  }catch{return {};}
 });
 useEffect(()=>{try{localStorage.setItem(cartKey,JSON.stringify(cart));}catch{/* Checkout still works without storage. */}},[cart,cartKey]);
 const [search,setSearch]=useState('');
 const [category,setCategory]=useState('All');
 const [sort,setSort]=useState<'name'|'low'|'high'>('name');
 const [shown,setShown]=useState(24);
 const [error,setError]=useState('');
 const funds=remainingCp(equipment,classId,backgroundId);
 const currentWeight=carryingWeight(equipment,classId,backgroundId);
 const cap=carryingCapacity(scores);
 const cartPrice=price(cart);
 const cartWeight=Object.entries(cart).reduce((sum,[id,n])=>sum+(entry(id)?.weight??0)*n,0);
 const included=packCartContents(cart);
 const categories=useMemo(()=>['All',...new Set(CATALOG.map(merchantCategory))].sort((a,b)=>a==='All'?-1:b==='All'?1:(CATEGORY_ORDER.indexOf(a)<0?999:CATEGORY_ORDER.indexOf(a))-(CATEGORY_ORDER.indexOf(b)<0?999:CATEGORY_ORDER.indexOf(b))||a.localeCompare(b)),[]);
 const lines=useMemo(()=>CATALOG.filter(item=>(category==='All'||merchantCategory(item)===category)&&(!search.trim()||(item.name+' '+merchantCategory(item)).toLowerCase().includes(search.trim().toLowerCase()))).sort((a,b)=>sort==='low'?a.costCp-b.costCp||a.name.localeCompare(b.name):sort==='high'?b.costCp-a.costCp||a.name.localeCompare(b.name):a.name.localeCompare(b.name)),[category,search,sort]);
 const setQty=(id:string,amount:number)=>{setError('');setCart(current=>{const updated={...current},next=Math.max(0,Math.min(999,(current[id]??0)+amount));if(next)updated[id]=next;else delete updated[id];return updated;});};
 const selected=Object.entries(cart).filter(([,n])=>n>0);
 const checkout=()=>{
  try{
   if(currentWeight+cartWeight>cap)throw Error('This purchase would exceed your carrying capacity. Reduce the cart before checkout.');
   const next=checkoutStartingEquipment(equipment,classId,backgroundId,cart);
   onChange(next);setCart({});setError('');setOpen(false);
  }catch(err){setError(err instanceof Error?err.message:String(err));}
 };
 const removePurchase=(id:string)=>{
  const purchased=equipment.purchases[id]??0;
  if(!purchased)return;
  const next={...equipment.purchases};if(purchased===1)delete next[id];else next[id]=purchased-1;
  onChange({...equipment,purchases:next});
 };
 return <section aria-label="Starting equipment shop" className="space-y-3 rounded-xl border border-gold/40 bg-ink/35 p-3">
  <div className="flex items-center justify-between gap-2">
   <div><h5 className="font-semibold text-gold">Starting Equipment Shop</h5><p className="text-xs text-parchment/65">Full 2024 equipment catalog · starting GP only</p></div>
   <button type="button" aria-expanded={open} onClick={()=>{setOpen(value=>!value);setError('');}} className="min-h-11 shrink-0 rounded-lg bg-gold px-3 py-2 text-sm font-semibold text-ink">{open?'Close Shop':'Browse Shop'}</button>
  </div>
  <p className="text-sm">Available: <strong>{formatFrontierPrice(funds)}</strong> · Carrying {currentWeight.toFixed(1)} / {cap} lb.</p>
  {Object.keys(equipment.purchases).length>0&&<div className="space-y-1">
   <p className="text-xs font-semibold text-parchment/80">Purchased for this character</p>
   {Object.entries(equipment.purchases).filter(([,n])=>n>0).map(([id,n])=><div key={id} className="flex items-center justify-between gap-2 text-xs"><span>{quantityLabel(n)} {ITEM_BY_ID[id]?.name??id}</span><button type="button" className="min-h-9 rounded border border-white/25 px-2" aria-label={'Refund one '+(ITEM_BY_ID[id]?.name??id)} onClick={()=>removePurchase(id)}>Refund 1</button></div>)}
  </div>}
  {open&&<div className="space-y-3 border-t border-gold/20 pt-3">
   <div className="flex gap-2">
    <input type="search" value={search} onChange={e=>{setSearch(e.target.value);setShown(24);}} placeholder="Search items" aria-label="Search starting equipment" className="min-w-0 flex-1 rounded-lg border border-white/25 bg-ink px-3 py-2 text-base"/>
    <select value={sort} onChange={e=>{setSort(e.target.value as 'name'|'low'|'high');setShown(24);}} aria-label="Sort equipment" className="w-28 rounded-lg border border-white/25 bg-ink px-2 text-sm"><option value="name">Name</option><option value="low">Price ↑</option><option value="high">Price ↓</option></select>
   </div>
   <div className="flex gap-2 overflow-x-auto pb-2" aria-label="Equipment categories">
    {categories.map(cat=><button key={cat} type="button" aria-pressed={category===cat} onClick={()=>{setCategory(cat);setShown(24);}} className={'min-h-10 shrink-0 rounded-full border px-3 text-xs '+(category===cat?'border-gold bg-gold/20 text-gold':'border-white/20 text-parchment/80')}>{cat}</button>)}
   </div>
   <div className="space-y-1 rounded-lg border border-white/15 p-2" aria-label="Equipment shop inventory">
    {lines.length===0&&<p className="p-3 text-sm text-parchment/60">No matching equipment.</p>}
    {lines.slice(0,shown).map(item=>{
     const n=cart[item.id]??0;const contents=equipmentPackContents(item.id);
     return <div key={item.id} className="space-y-1 border-b border-white/10 px-1 py-2 last:border-b-0">
      <div className="flex items-center gap-2">
       <div className="min-w-0 flex-1"><p className="text-sm font-medium">{item.name}</p><p className="text-xs text-parchment/60">{formatFrontierPrice(item.costCp)} · {item.weight} lb.{(equipment.purchases[item.id]??0)>0?' · Owned '+equipment.purchases[item.id]:''}</p></div>
       <button type="button" className="min-h-10 w-10 rounded border border-white/25 text-xl" aria-label={'Remove '+item.name} disabled={!n} onClick={()=>setQty(item.id,-1)}>−</button>
       <span className="w-5 text-center text-sm">{n}</span>
       <button type="button" className="min-h-10 w-10 rounded border border-gold/50 text-xl text-gold" aria-label={'Add '+item.name} onClick={()=>setQty(item.id,1)}>+</button>
      </div>
      {contents&&<details className="text-xs text-parchment/65"><summary className="cursor-pointer">Pack contents ({contents.length} types)</summary><p className="mt-1 leading-5">{contents.map(c=>c.quantity+' × '+c.item.name).join(', ')}</p></details>}
      {included.has(item.id)&&<p className="text-xs text-gold">Included through pack: {included.get(item.id)!.quantity}</p>}
     </div>;
    })}
    {lines.length>shown&&<button type="button" className="mt-2 min-h-11 w-full rounded-lg border border-gold/40 px-3 text-sm text-gold" onClick={()=>setShown(n=>n+24)}>Show More ({lines.length-shown} remaining)</button>}
   </div>
   <div className="sticky bottom-0 z-10 space-y-2 rounded-lg border border-gold/30 bg-panel p-3">
    <div className="flex justify-between gap-2 text-sm"><strong>Cart: {selected.reduce((sum,[,n])=>sum+n,0)} items</strong><strong>{formatFrontierPrice(cartPrice)}</strong></div>
    <p className="text-xs text-parchment/70">After checkout: {formatFrontierPrice(Math.max(0,funds-cartPrice))} · Weight {(currentWeight+cartWeight).toFixed(1)} / {cap} lb.</p>
    {selected.length>0&&<details><summary className="cursor-pointer text-xs text-gold">Review cart</summary>{selected.map(([id,n])=><p key={id} className="text-xs">{n} × {entry(id)?.name} · {formatFrontierPrice((entry(id)?.costCp??0)*n)}</p>)}</details>}
    {cartPrice>funds&&<p role="status" className="text-xs text-amber-200">Insufficient starting GP.</p>}
    {currentWeight+cartWeight>cap&&<p role="status" className="text-xs text-amber-200">Over carrying capacity.</p>}
    {error&&<p role="alert" className="text-xs text-amber-200">{error}</p>}
    <button type="button" onClick={checkout} disabled={!selected.length||cartPrice>funds||currentWeight+cartWeight>cap} className="min-h-11 w-full rounded-lg bg-gold px-3 py-2 font-semibold text-ink disabled:opacity-40">Purchase Equipment</button>
   </div>
  </div>}
 </section>;
}
