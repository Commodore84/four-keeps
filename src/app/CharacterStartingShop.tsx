import {useMemo,useState} from 'react';
import {createPortal} from 'react-dom';
import type {CharacterDraft} from './CharacterCreator';
import {MerchantShop} from './MerchantShop';
import {newCampaign} from '../game/campaign';
import {CLASS_PACKAGES,BACKGROUND_PACKAGES,inventory,remainingCp,carryingCapacity,carryingWeight,type EquipmentDraft} from '../game/creationEquipment';
import type {Scores} from '../game/creationAbilities';

type Cart=Record<string,number>;
/** The starter shop stocks official 2024 mundane equipment, not magic consumables or scrolls. */
export const STARTING_EQUIPMENT_CATALOG=OFFICIAL_EQUIPMENT_2024.filter(item=>!(/magic item|spell scroll/i.test(item.category)||item.id==='potion-of-healing'||item.id.startsWith('spell-scroll-')));
const STARTING_EQUIPMENT_IDS=new Set(STARTING_EQUIPMENT_CATALOG.map(item=>item.id));
/** Preserve granted package items; account for resales as a separate durable ledger. */
export function sellStartingEquipment(eq:EquipmentDraft,classId:string,backgroundId:string,itemId:string,quantity:number):EquipmentDraft{
 if(!startingEquipmentShopAvailable(eq,classId,backgroundId))throw Error('Select GP starting equipment before trading.');
 if(!STARTING_EQUIPMENT_IDS.has(itemId))throw Error('The starting shop does not buy that item.');
 if(!Number.isSafeInteger(quantity)||quantity<1)throw Error('Invalid sale quantity.');
 if((inventory(eq,classId,backgroundId)[itemId]??0)<quantity)throw Error('Not enough owned equipment to sell.');
 const sold={...eq.sold,[itemId]:(eq.sold?.[itemId]??0)+quantity};
 if(!Number.isSafeInteger(sold[itemId]))throw Error('Sale quantity overflow.');
 const next:EquipmentDraft={...eq,sold,equipped:{...eq.equipped,weapons:[...eq.equipped.weapons]}};
 const after=inventory(next,classId,backgroundId);
 if(next.equipped.armor===itemId&&(after[itemId]??0)<1)delete next.equipped.armor;
 if(next.equipped.shield===itemId&&(after[itemId]??0)<1)delete next.equipped.shield;
 const equippedCount=next.equipped.weapons.filter(id=>id===itemId).length;
 if(equippedCount>(after[itemId]??0)){
  let remove=equippedCount-(after[itemId]??0);
  next.equipped.weapons=next.equipped.weapons.filter(id=>id!==itemId||remove--<=0);
 }
 return next;
}
export function startingEquipmentShopAvailable(eq:EquipmentDraft,classId:string,backgroundId:string):boolean{
 const classChoice=CLASS_PACKAGES[classId]?.[eq.classPackage??-1];
 const backgroundChoice=BACKGROUND_PACKAGES[backgroundId]?.[eq.backgroundPackage??-1];
 return Boolean(classChoice&&backgroundChoice&&[classChoice,backgroundChoice].some(pkg=>pkg.gold>0&&!Object.keys(pkg.items).length));
}
/** Apply builder purchases atomically using official 2024 prices and saved equipment IDs. */
export function checkoutStartingEquipment(eq:EquipmentDraft,classId:string,backgroundId:string,cart:Cart):EquipmentDraft{
 if(!startingEquipmentShopAvailable(eq,classId,backgroundId))throw Error('Select a GP starting-equipment option first.');
 const valid=Object.entries(cart);
 if(!valid.length)throw Error('Add equipment to your cart first.');
 for(const [id,n] of valid)if(!ITEM_BY_ID[id]||!STARTING_EQUIPMENT_IDS.has(id)||!Number.isSafeInteger(n)||n<=0||n>999)throw Error('Invalid item or quantity.');
 const spent=valid.reduce((sum,[id,n])=>sum+ITEM_BY_ID[id].costCp*n,0);
 if(spent>remainingCp(eq,classId,backgroundId))throw Error('Not enough starting gold for this cart.');
 const purchases={...eq.purchases};
 for(const [id,n] of valid)purchases[id]=(purchases[id]??0)+n;
 return {...eq,purchases};
}
import {ITEM_BY_ID} from '../game/creationEquipment';
import {OFFICIAL_EQUIPMENT_2024} from '../game/officialEquipment2024';

/** [deploy] Shop fills lower viewport with checkout padded above iPhone home indicator. */
/** Full-screen reuse of the in-game merchant UI, not an independent shop.
 * Its only difference is the wallet and checkout destination (character draft).
 */
export function CharacterStartingShop({draftId,equipment,classId,backgroundId,scores,draft,onChange}:{
 draftId:string;equipment:EquipmentDraft;classId:string;backgroundId:string;scores:Scores;draft?:CharacterDraft;onChange:(next:EquipmentDraft)=>void;
}){
 const [open,setOpen]=useState(false);
 const funds=remainingCp(equipment,classId,backgroundId);
 const owned=inventory(equipment,classId,backgroundId);
 const weight=carryingWeight(equipment,classId,backgroundId);
 const capacity=carryingCapacity(scores);
 const campaign=useMemo(()=>{
  const base=newCampaign('Starting Equipment','builder-'+draftId);
  const currency={PP:0,GP:Math.floor(funds/100),EP:0,SP:Math.floor(funds%100/10),CP:funds%10};
  const lowerScores={str:scores.Str,dex:scores.Dex,con:scores.Con,int:scores.Int,wis:scores.Wis,cha:scores.Cha};
  return {...base,location:'Starting Equipment',merchantShopType:'general' as const,
   ...(draft?{characterBuild:draft,characterIdentity:{name:draft.identity.name||'Your character',speciesId:draft.selections.speciesId??'',backgroundId:draft.selections.backgroundId??'',classId,draftId:draft.id,pronouns:draft.identity.pronouns,appearance:draft.identity.appearance,personality:draft.identity.personality,backstory:draft.identity.backstory}}:{}),
   character:{...base.character!,classId,scores:lowerScores},
   inventoryLedger:{currency,gear:Object.entries(owned).flatMap(([id,quantity])=>{const item=ITEM_BY_ID[id];return item&&quantity>0?[{name:item.name,quantity}]:[];})}};
 },[draftId,classId,funds,draft,owned,scores.Str,scores.Dex,scores.Con,scores.Int,scores.Wis,scores.Cha]);
 const checkout=(lines:{itemId:string;quantity:number}[])=>{
  const cart=Object.fromEntries(lines.map(line=>[line.itemId,line.quantity]));
  onChange(checkoutStartingEquipment(equipment,classId,backgroundId,cart));
 };
 return <section aria-label="Starting equipment shop" className="space-y-2 rounded-lg border border-gold/40 bg-panel p-3">
  <div className="flex items-center justify-between gap-3">
   <div className="min-w-0"><h5 className="text-sm font-semibold text-gold">Starting Equipment Shop</h5><p className="text-xs text-parchment/70">Available: {Math.floor(funds/100)} GP · Full 2024 catalog</p></div>
   <button type="button" className="min-h-11 shrink-0 rounded-lg bg-gold px-3 py-2 text-sm font-semibold text-ink" onClick={()=>setOpen(true)}>Browse Shop</button>
  </div>
  {open&&createPortal(<>
   <div aria-hidden="true" data-testid="starting-shop-backdrop" className="fixed inset-0 z-[99] bg-ink"/>
   <div className="fixed inset-x-0 bottom-0 z-[100] flex min-h-0 flex-col overflow-hidden bg-ink px-2 pb-[max(0.75rem,env(safe-area-inset-bottom))]" style={{top:'max(80px, calc(env(safe-area-inset-top) + 40px))'}} role="dialog" aria-modal="true" aria-label="Starting equipment store">
   <MerchantShop campaign={campaign} saving={false} onClose={()=>setOpen(false)}
    onPrepare={async()=>{}} onRevise={async()=>{}} onSettle={async()=>{}} onDiscuss={async()=>{}} onSupplyChange={()=>{}}
    showDmRecommendations={true}
    startingShop={{fundsCp:funds,owned,weight,capacity,catalog:STARTING_EQUIPMENT_CATALOG,onCheckout:checkout,onSell:(itemId,quantity)=>onChange(sellStartingEquipment(equipment,classId,backgroundId,itemId,quantity))}}/>
  </div></>,document.body)}
 </section>;
}
