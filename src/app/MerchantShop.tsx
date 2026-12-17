/** [deploy] Starting equipment cart review and confirmation release. */
import {cityMerchantTradeAvailable,fourCityFor,knownMerchantStore} from '../game/cityMerchants';
import {Star,TriangleAlert} from 'lucide-react';
import {equipmentRecommendation} from '../game/merchantRecommendations';
import {carriedWeight,carryingCapacity,purchaseWeightAfter,purchaseWeight,coinWeight} from '../game/carryingCapacity';
import {merchantCategory} from '../game/merchantCategories';
import {merchantItemDescription,merchantItemFacts} from '../game/merchantItemDetails';
import {equipmentPackContents,equipmentPackIndividualValue,packCartContents} from '../game/equipmentPacks';
import {prepareCitySupplyOrder,confirmCitySupplyOrder,collectCitySupplyOrder} from '../game/merchantSupply';
import {useEffect,useRef,useState} from 'react';
import {classSummary} from '../game/creationClasses';
import type {Item} from '../game/creationEquipment';
import {ADVENTURE_SITES,beginTravelingMerchantRoute} from '../game/adventureSession';
import type {Campaign} from '../game/campaign';
import {merchantPurchaseStep,merchantStock,remainingMerchantStock,walletCopper,availableMerchants,settlementTier,MERCHANT_LABELS,merchantCatalogFor,merchantResaleOffer,sellMerchantEquipment,completeQuestMagicSale,pendingQuestMagicOffer,authorizeQuestMagicSale,formatFrontierPrice} from '../game/frontierShop';

function merchantTrainingWarning(campaign:Campaign,item:Item):string|null {
 const character=campaign.character;
 const cls=character?.classId?classSummary(character.classId):null;
 if(!character||!cls)return null;
 if(item.category==='shield')return cls.armor.some(a=>a.toLowerCase()==='shields')?null:'You do not have Shield training. Check your character features before using this shield.';
 if(item.armorGroup){
  return cls.armor.some(a=>['all armor',item.armorGroup!.toLowerCase()].includes(a.toLowerCase()))
   ?null:`You lack ${item.armorGroup} Armor training. Wearing this armor without training imposes penalties; other features may grant training.`;
 }
 if(item.weaponGroup){
  const proficiencies=(character.weaponProficiencies??cls.weapons).map(p=>p.toLowerCase());
  const props=(item.properties??[]).map(p=>p.toLowerCase());
  const trained=proficiencies.includes(item.name.toLowerCase())
   ||proficiencies.includes(item.weaponGroup)
   ||(item.weaponGroup==='martial'&&(
     (proficiencies.includes('martial light')&&props.includes('light'))
     ||(proficiencies.includes('martial (finesse or light)')&&props.some(p=>p==='finesse'||p==='light'))
   ));
  return trained?null:`You lack training with ${item.name}. Attacks with this weapon do not add your Proficiency Bonus unless another feature grants training.`;
 }
 return null;
}

/** The character builder reuses this exact storefront with starting funds and
 * a draft checkout callback. No merchant, DM transaction, or city stock is
 * needed until the adventure begins. */
export interface StartingShopMode {
 fundsCp:number;
 catalog:readonly Item[];
 onSell:(itemId:string,quantity:number)=>void;
 weight:number;
 capacity:number;
 owned:Readonly<Record<string,number>>;
 onCheckout:(lines:{itemId:string;quantity:number}[])=>void;
}
export function MerchantShop({campaign,saving,onClose,onPrepare,onRevise,onSettle,onDiscuss,onSupplyChange,showDmRecommendations=true,startingShop}:{campaign:Campaign;saving:boolean;onClose:()=>void;onPrepare:(items:{itemId:string;quantity:number}[],merchant:ReturnType<typeof availableMerchants>[number])=>Promise<void>;onRevise:(items:{itemId:string;quantity:number}[])=>Promise<void>;onSettle:(confirmed:boolean)=>Promise<void>;onDiscuss:(items:{itemId:string;quantity:number}[],merchant:ReturnType<typeof availableMerchants>[number])=>Promise<void>;onSupplyChange:(next:Campaign,message:string)=>Promise<boolean>|boolean|void;showDmRecommendations?:boolean;startingShop?:StartingShopMode}){
 const [startingError,setStartingError]=useState('');

 const merchantKey=startingShop?'four-keeps:builder-cart:shared:v1:'+campaign.id:'four-keeps:cart:v1:'+campaign.id+':'+(campaign.location??'')+':'+(campaign.merchantShopType??'general');
 const [cart,setCart]=useState<Record<string,number>>(()=>{
  try{const raw=localStorage.getItem(merchantKey);if(!raw)return {};const parsed:unknown=JSON.parse(raw);if(!parsed||typeof parsed!=='object'||Array.isArray(parsed))return {};return Object.fromEntries(Object.entries(parsed).filter(([id,n])=>/^[a-z0-9-]+$/.test(id)&&typeof n==='number'&&Number.isSafeInteger(n)&&n>=0&&n<=1000000));}catch{return {};}
 });
 useEffect(()=>{try{localStorage.setItem(merchantKey,JSON.stringify(cart));}catch{/* Storage may be disabled; shopping still works in memory. */}},[cart,merchantKey]);
 const [orderQuantity,setOrderQuantity]=useState<Record<string,number>>({});
 const [orderError,setOrderError]=useState('');
 const orderAction=(action:()=>Campaign,message:string)=>{try{setOrderError('');void Promise.resolve(onSupplyChange(action(),message)).catch(e=>setOrderError(String(e)));}catch(e){setOrderError(String(e));}};
 const tier=settlementTier(campaign);
 const merchant=campaign.merchantShopType??'general';
 const store=knownMerchantStore(campaign,merchant);
 const merchantHeading=startingShop?'Starting Equipment Shop':store?store.storeName+' · '+store.keeperName:
  tier==='city'?(campaign.location||'City')+' · '+MERCHANT_LABELS[merchant]:
  tier==='traveling'?'Traveling · '+MERCHANT_LABELS[merchant]:'Frontier Village · '+MERCHANT_LABELS[merchant];
 const [mode,setMode]=useState<'buy'|'sell'>(campaign.magicSaleAuthorization&&!startingShop?'sell':'buy');
 const selling=mode==='sell';
 const [sellQuantities,setSellQuantities]=useState<Record<string,number>>({});
 const [sellConfirmation,setSellConfirmation]=useState<{name:string;quantity:number;proceeds:number;equipped:boolean}|null>(null);
 const [sellError,setSellError]=useState('');
 const questOffer=pendingQuestMagicOffer(campaign);
 const [search,setSearch]=useState('');
 const [sort,setSort]=useState<'name'|'price-up'|'price-down'>('name');
 const [activeCategory,setActiveCategory]=useState<string|null>(null);
 const categoryStripRef=useRef<HTMLElement>(null);
 const inventoryRef=useRef<HTMLDivElement>(null);
 const [explainedPick,setExplainedPick]=useState<string|null>(null);
 const [explainedTraining,setExplainedTraining]=useState<string|null>(null);
 const [expandedCart,setExpandedCart]=useState(false);
 const [reviewStartingCart,setReviewStartingCart]=useState(false);

 const pending=campaign.pendingMerchantPurchase;
 const funds=startingShop?.fundsCp??walletCopper(campaign.inventoryLedger?.currency);
 const includedByPacks=packCartContents(cart);
 const lines=(startingShop?startingShop.catalog:merchantCatalogFor(tier,merchant,campaign.location)).map(item=>{
  const quantity=cart[item.id]??0;
  const discount=startingShop?0:campaign.merchantDiscount?.itemId===item.id?campaign.merchantDiscount.percent:0;
  const unit=item.costCp-Math.floor(item.costCp*discount/100);
  const stock=startingShop?999:remainingMerchantStock(campaign,item.id,merchant);
  const owned=startingShop?startingShop.owned[item.id]??0:campaign.inventoryLedger?.gear.find(gear=>gear.name===item.name)?.quantity??0;
  return {item,quantity,unit,stock,owned,packIncluded:includedByPacks.get(item.id)};
 });
 const selected=lines.filter(line=>line.quantity>0);
 const query=search.trim().toLowerCase();
 const visible=lines.filter(line=>{
  const item=line.item;
  const aliases=item.name==='Potion of Healing'?'healing potion':item.name==='Plate Armor'?'plate':'';
  return [item.name,aliases,merchantCategory(item),...(item.properties??[]),...(item.armorGroup?[item.armorGroup+' armor']:[])].join(' ').toLowerCase().includes(query);
 });
 const grouped=Object.entries(visible.reduce<Record<string,typeof visible>>((groups,line)=>{const name=merchantCategory(line.item);(groups[name]??=[]).push(line);return groups;},{})).map(([group,entries])=>[group,entries.sort((a,b)=>sort==='name'?a.item.name.localeCompare(b.item.name):((a.unit-b.unit)*(sort==='price-up'?1:-1)||a.item.name.localeCompare(b.item.name)))] as [string,typeof visible]).sort(([a],[b])=>a.localeCompare(b));
 const categoryNames=grouped.map(([name])=>name);
 const categorySignature=categoryNames.join('\u001f');
 const syncCategoryFromInventory=()=>{
  const container=inventoryRef.current;
  if(!container||!categoryNames.length)return;
  const sections=Array.from(container.querySelectorAll<HTMLElement>('[data-merchant-section]'));
  if(!sections.length)return;
  const viewportTop=container.getBoundingClientRect().top;
  let activeIndex=0;
  for(let index=0;index<sections.length;index++){
   if(sections[index].getBoundingClientRect().top<=viewportTop+16)activeIndex=index;
   else break;
  }
  if(container.scrollTop+container.clientHeight>=container.scrollHeight-3)activeIndex=sections.length-1;
  setActiveCategory(current=>current===categoryNames[activeIndex]?current:categoryNames[activeIndex]);
 };
 useEffect(()=>{
  const container=inventoryRef.current;
  if(!container)return;
  const frame=requestAnimationFrame(syncCategoryFromInventory);
  return ()=>cancelAnimationFrame(frame);
 },[categorySignature,mode]);
 useEffect(()=>{
  const strip=categoryStripRef.current;
  if(!strip||!activeCategory)return;
  const index=categoryNames.indexOf(activeCategory);
  const button=strip.querySelectorAll<HTMLButtonElement>('button')[index];
  if(!button)return;
  const stripRect=strip.getBoundingClientRect();
  const rect=button.getBoundingClientRect();
  strip.scrollTo({left:strip.scrollLeft+rect.left-stripRect.left-(stripRect.width-rect.width)/2,behavior:'smooth'});
 },[activeCategory,categorySignature]);
 const total=selected.reduce((sum,line)=>sum+line.unit*line.quantity,0);
 const currentLoad=startingShop?{weight:startingShop.weight,unknown:[] as string[]}:carriedWeight(campaign);
 const maxLoad=startingShop?.capacity??carryingCapacity(campaign);
 const projectedLoad=startingShop?{weight:startingShop.weight+selected.reduce((sum,line)=>sum+(purchaseWeight(line.item.id,line.quantity)??0),0),capacity:startingShop.capacity,unknown:[] as string[]}:purchaseWeightAfter(campaign,selected.map(line=>({itemId:line.item.id,quantity:line.quantity})),total);
 const alreadyOverCapacity=maxLoad!==null&&currentLoad.weight>maxLoad;
 const currentCoinWeight=startingShop?0:coinWeight(campaign);
 const selectedAddedWeight=selected.reduce((sum,line)=>sum+(purchaseWeight(line.item.id,line.quantity)??0),0);
 const overCapacity=projectedLoad?.capacity!==null&&projectedLoad?.capacity!==undefined&&projectedLoad.weight>projectedLoad.capacity;
 const pendingLoad=purchaseWeightAfter(campaign,(pending?.lines??(pending?[{itemId:pending.itemId,quantity:pending.quantity}]:[])),pending?.lines?.reduce((sum,line)=>sum+line.quantity*line.unitCostCp,0)??(pending?pending.quantity*pending.unitCostCp:0));
 const pendingOverCapacity=pendingLoad?.capacity!=null&&pendingLoad.weight>pendingLoad.capacity;
 const eligible=selected.length>0&&total<=funds&&selected.every(line=>line.quantity<=line.stock);
 const pendingLines=pending?.lines??(pending?[{itemId:pending.itemId,quantity:pending.quantity,unitCostCp:pending.unitCostCp}]:[]);
 const pendingTotal=pendingLines.reduce((sum,line)=>sum+line.quantity*line.unitCostCp,0);
 const packSummary=(id:string,quantity:number)=>{const contents=equipmentPackContents(id);return contents?contents.map(part=>({name:merchantCatalogFor(tier,merchant,campaign.location).find(x=>x.id===part.item.id)?.name??part.item.id,quantity:part.quantity*quantity})):[];};
 const maxAffordable=(itemId:string,unit:number,stock:number,quantity:number)=>{
  const step=merchantPurchaseStep(itemId);
  if(unit<=0||stock<step)return quantity;
  const max=Math.min(stock,Math.floor((funds-(total-unit*quantity))/unit/step)*step);
  let lo=0,hi=Math.max(0,Math.floor(max/step));
  while(lo<hi){const mid=Math.ceil((lo+hi)/2);const next=selected.filter(x=>x.item.id!==itemId).map(x=>({itemId:x.item.id,quantity:x.quantity})).concat(mid?[{itemId,quantity:mid*step}]:[]);
   const cost=total-unit*quantity+mid*step*unit;
   const projection=startingShop?{weight:startingShop.weight+next.reduce((sum,line)=>sum+(purchaseWeight(line.itemId,line.quantity)??0),0),capacity:startingShop.capacity,unknown:[] as string[]}:purchaseWeightAfter(campaign,next,cost);
   if(projection?.capacity!=null&&projection.weight>projection.capacity)hi=mid-1;else lo=mid;
  }
  return lo*step;
 };
 // One shared rule governs the screen and the transaction: the player
 // explicitly opened this shop, or entered a registered named merchant.
 if(!startingShop&&tier==='city'&&fourCityFor(campaign.location)&&!cityMerchantTradeAvailable(campaign)&&!pending)
  return <section aria-label="Visit a specialist shop" className="flex h-full min-h-0 flex-col gap-3 rounded-xl border border-gold/35 bg-panel p-4">
    <h3 className="font-semibold text-gold">Visit a merchant to browse</h3>
    <p className="text-sm">Visit a shop through the Adventure conversation before browsing.</p>
    <button type="button" disabled={saving} onClick={onClose} className="min-h-11 rounded border border-gold px-3 text-gold">Return to Adventure</button>
   </section>;
 if(startingShop&&reviewStartingCart){
  const count=selected.reduce((sum,line)=>sum+line.quantity/merchantPurchaseStep(line.item.id),0);
  return <section aria-label="Starting equipment checkout review" className="flex h-full min-h-0 flex-col gap-2 rounded-xl border border-gold/35 bg-panel p-2">
   <header className="flex shrink-0 items-center justify-between gap-2 border-b border-gold/30 pb-2">
    <div><h2 className="font-semibold text-parchment">Review Your Cart</h2><p className="text-xs text-parchment/65">{count} items · Final review before purchasing</p></div>
    <button type="button" onClick={()=>{setReviewStartingCart(false);setStartingError('');}} className="min-h-11 rounded-lg border border-gold/50 px-3 text-sm text-gold">Continue Shopping</button>
   </header>
   <div aria-label="Cart items for review" className="min-h-0 flex-1 space-y-2 overflow-y-auto overscroll-contain px-1">
    {selected.length===0&&<p className="py-6 text-center text-sm text-parchment/70">Your cart is empty. Continue shopping to add equipment.</p>}
    {selected.map(({item,quantity,unit,stock})=>{
     const step=merchantPurchaseStep(item.id);
     const canIncrease=quantity+step<=stock&&total+step*unit<=funds;
     return <article key={item.id} className="rounded-lg border border-white/20 bg-ink/25 p-3">
      <div className="flex items-start justify-between gap-2"><div className="min-w-0"><h3 className="font-semibold">{item.name}</h3><p className="text-xs text-parchment/65">{formatFrontierPrice(unit*step)} {step>1?'per bundle of '+step:'each'} · {purchaseWeight(item.id,quantity)?.toFixed(1)??'?'} lb</p></div><strong className="shrink-0 tabular-nums text-gold">{formatFrontierPrice(unit*quantity)}</strong></div>
      <div className="mt-2 flex flex-wrap items-center justify-between gap-2"><button type="button" aria-label={'Remove '+item.name+' from cart'} className="min-h-11 rounded border border-red-400/40 px-3 text-xs text-red-200" onClick={()=>setCart(old=>({...old,[item.id]:0}))}>Remove</button>
       <div className="flex items-center gap-2">
        <button type="button" aria-label={'Decrease '+item.name+' in cart'} disabled={saving} className="min-h-11 min-w-11 rounded border border-white/30 disabled:opacity-40" onClick={()=>setCart(old=>({...old,[item.id]:Math.max(0,(old[item.id]??0)-step)}))}>−</button>
        <span aria-label={item.name+' checkout quantity'} className="min-w-6 text-center tabular-nums">{quantity/step}</span>
        <button type="button" aria-label={'Increase '+item.name+' in cart'} disabled={saving||!canIncrease} className="min-h-11 min-w-11 rounded border border-white/30 disabled:opacity-40" onClick={()=>setCart(old=>({...old,[item.id]:(old[item.id]??0)+step}))}>+</button>
       </div>
      </div>
     </article>;
    })}
   </div>
   <footer className="shrink-0 space-y-2 border-t border-gold/30 pt-2 text-sm">
    <div className="flex justify-between"><span>Order total</span><strong className="tabular-nums text-gold">{formatFrontierPrice(total)}</strong></div>
    <div className="flex justify-between text-parchment/70"><span>Gold after purchase</span><strong className="tabular-nums">{formatFrontierPrice(Math.max(0,funds-total))}</strong></div>
    <div className="flex justify-between text-parchment/70"><span>Carried weight after purchase</span><span className={overCapacity?'text-red-300':''}>{projectedLoad?.weight.toFixed(1)??'?'} / {maxLoad??'?'} lb</span></div>
    {overCapacity&&<p role="alert" className="text-red-300">Over carrying capacity. Remove equipment before checkout.</p>}
    {total>funds&&<p role="alert" className="text-red-300">Insufficient funds. Remove items before checkout.</p>}
    {startingError&&<p role="alert" className="text-red-300">{startingError}</p>}
    <button type="button" disabled={saving||!eligible||overCapacity} className="min-h-12 w-full rounded-lg bg-gold px-3 py-2 font-semibold text-ink disabled:opacity-40" onClick={()=>{
      try{startingShop.onCheckout(selected.map(line=>({itemId:line.item.id,quantity:line.quantity})));setCart({});setStartingError('');setReviewStartingCart(false);}
      catch(e){setStartingError(e instanceof Error?e.message:String(e));}
     }}>Confirm Purchase · {formatFrontierPrice(total)}</button>
   </footer>
  </section>;
 }
 if(pending)return <section aria-label={tier==='city'?(campaign.location||'City')+' marketplace':tier==='traveling'?'Traveling merchant':'Frontier Village general store'} className="flex h-full min-h-0 flex-col rounded-xl border border-gold/35 bg-panel p-1 gap-1 pb-0"><div aria-label="Confirm merchant purchase" className="flex flex-1 min-h-0 flex-col gap-1 bg-panel"><div className="shrink-0 flex items-center justify-between gap-2 px-2 py-1"><h3 className="font-semibold">Review purchase</h3><span aria-label="Review line count" className="text-xs text-parchment/70">{pendingLines.length} types · {pendingLines.reduce((sum,line)=>sum+line.quantity/merchantPurchaseStep(line.itemId),0)} selections</span></div><div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-2">{pendingLines.map(line=><div key={line.itemId} className="border-b border-white/15 py-2 text-sm"><p className="font-medium break-words">{line.itemId==='arrows'?(line.quantity/20)+' pack of 20':line.quantity+' ×'} {merchantStock(campaign).find(item=>item.id===line.itemId)?.name} — {formatFrontierPrice(line.quantity*line.unitCostCp)}</p><p className="text-xs text-parchment/70">Each {formatFrontierPrice(line.unitCostCp*(merchantPurchaseStep(line.itemId)))} · Unit weight {purchaseWeight(line.itemId,merchantPurchaseStep(line.itemId))?.toFixed(1)??'Unknown'} lb · Line weight {purchaseWeight(line.itemId,line.quantity)?.toFixed(1)??'Unknown'} lb</p><div className="flex items-center justify-end gap-2 pt-1"><button type="button" aria-label={'Remove one '+line.itemId+' from review'} disabled={saving} onClick={()=>void onRevise(pendingLines.map(item=>item.itemId===line.itemId?{itemId:item.itemId,quantity:item.quantity-merchantPurchaseStep(line.itemId)}:{itemId:item.itemId,quantity:item.quantity}).filter(item=>item.quantity>0))} className="min-h-11 min-w-11 rounded border border-white/30 disabled:opacity-40">−</button><span aria-label={line.itemId+' review quantity'}>{line.itemId==='arrows'?line.quantity/20:line.quantity}</span><button type="button" aria-label={'Add one '+line.itemId+' to review'} disabled={saving||line.quantity+(merchantPurchaseStep(line.itemId))>remainingMerchantStock(campaign,line.itemId,merchant)} onClick={()=>void onRevise(pendingLines.map(item=>({itemId:item.itemId,quantity:item.quantity+(item.itemId===line.itemId?(merchantPurchaseStep(line.itemId)):0)})))} className="min-h-11 min-w-11 rounded border border-white/30 disabled:opacity-40">+</button><button type="button" aria-label={'Remove '+line.itemId+' from review'} disabled={saving} onClick={()=>void onRevise(pendingLines.filter(item=>item.itemId!==line.itemId).map(item=>({itemId:item.itemId,quantity:item.quantity})))} className="min-h-11 rounded border border-white/30 px-3 text-xs disabled:opacity-40">Remove</button></div>{packSummary(line.itemId,line.quantity).length>0&&<details className="text-xs"><summary>View pack contents</summary>{packSummary(line.itemId,line.quantity).map(part=><p key={part.name} className="pl-3 text-xs text-parchment/70">Includes {part.quantity} × {part.name}</p>)}</details>}</div>)}</div><div className="shrink-0 grid gap-1 rounded-lg border border-gold/35 px-2 py-1 text-xs"><p className="flex justify-between gap-2 font-semibold"><span>Total · {pendingLines.length} types</span><span className="text-gold tabular-nums">{formatFrontierPrice(pendingTotal)}</span></p><p className="text-parchment/70">Items add {pendingLines.reduce((sum,line)=>sum+(purchaseWeight(line.itemId,line.quantity)??0),0).toFixed(1)} lb</p><p className="text-xs text-parchment/70">Remaining: {formatFrontierPrice(Math.max(0,funds-pendingTotal))} · Projected weight: {pendingLoad?.weight.toFixed(1)??'?'} / {pendingLoad?.capacity??'?'} lb</p>{pendingLoad?.unknown.length?<p role="note" className="text-xs text-amber-200">Unknown weights: {pendingLoad.unknown.join(', ')}</p>:null}{pendingOverCapacity&&<p role="alert" className="text-xs font-semibold text-red-300">Over carrying capacity: {pendingLoad!.weight.toFixed(1)} / {pendingLoad!.capacity} lb. Review your load before confirming.</p>}<div className="grid grid-cols-2 gap-2"><button type="button" disabled={saving} onClick={()=>{setCart(Object.fromEntries(pendingLines.map(line=>[line.itemId,line.quantity])));void onSettle(false);}} className="min-h-10 rounded-lg border border-white/30 px-2 py-1">Cancel</button><button type="button" disabled={saving} onClick={()=>void onSettle(true)} className="min-h-10 rounded-lg bg-gold px-2 py-1 font-semibold text-ink">Confirm purchase</button></div></div></div></section>;
 return <section aria-label={tier==='city'?(campaign.location||'City')+' marketplace':tier==='traveling'?'Traveling merchant':'Frontier Village general store'} className="flex h-full min-h-0 flex-col rounded-xl border border-gold/35 bg-panel p-1 gap-1 pb-0">

  {mode==='sell'?startingShop?<div className="flex min-h-0 flex-1 flex-col gap-2">
  <div className="flex shrink-0 items-center justify-between gap-2 px-2 py-1">
   <div className="min-w-0"><h2 className="truncate text-sm font-semibold text-gold">Starting Equipment Shop</h2><p className="text-xs text-parchment/70">Available: {formatFrontierPrice(funds)}</p></div>
   <div className="flex shrink-0 items-center gap-1" role="tablist" aria-label="Shop transaction type"><button type="button" role="tab" aria-selected={false} onClick={()=>setMode('buy')} className="min-h-11 rounded border border-white/25 px-3 text-sm">Buy</button><button type="button" role="tab" aria-selected={true} className="min-h-11 rounded border border-gold px-3 text-sm text-gold">Sell</button></div>
   <button type="button" onClick={onClose} className="min-h-11 rounded border border-white/25 px-2 text-xs">Back to Builder</button>
  </div>
  <div role="tabpanel" aria-label="Sell equipment" className="min-h-0 flex-1 overflow-y-auto overscroll-contain space-y-2 p-2">
   <p className="text-xs text-parchment/70">Sell owned ordinary equipment for half its listed price. Starting package gear is eligible. Magical items are not bought here.</p>
   {Object.entries(startingShop.owned).filter(([id,n])=>n>0&&startingShop.catalog.some(item=>item.id===id)).map(([id,owned])=>{
     const item=startingShop.catalog.find(i=>i.id===id)!;
     const quantity=Math.max(1,Math.min(owned,sellQuantities[id]??1));
     const proceeds=Math.floor(item.costCp/2)*quantity;
     return <div key={id} className="flex flex-wrap items-center gap-2 rounded-lg border border-white/20 p-2 text-sm">
      <div className="min-w-0 flex-1"><strong>{item.name}</strong><p className="text-xs text-parchment/65">Owned {owned} · {merchantCategory(item)} · Half price</p></div>
      <label className="flex items-center gap-1 text-xs">Quantity<input aria-label={'Sell quantity '+item.name} className="w-14 rounded border border-white/30 bg-ink p-2 text-sm" inputMode="numeric" type="number" min={1} max={owned} value={quantity} onChange={e=>setSellQuantities(old=>({...old,[id]:Math.max(1,Math.min(owned,Number(e.target.value)||1))}))}/></label>
      <button type="button" onClick={()=>{setSellError('');setSellConfirmation({name:item.name,quantity,proceeds,equipped:false});}} className="min-h-11 rounded border border-gold/60 px-3 text-gold">Sell · {formatFrontierPrice(proceeds)}</button>
     </div>;
   })}
   {!Object.entries(startingShop.owned).some(([id,n])=>n>0&&startingShop.catalog.some(item=>item.id===id))&&<p className="text-sm text-parchment/70">No eligible equipment to sell.</p>}
   {sellError&&<p role="alert" className="text-red-300">{sellError}</p>}
   {sellConfirmation&&<div role="alertdialog" aria-label="Confirm equipment sale" className="sticky bottom-0 z-50 space-y-2 rounded border border-gold bg-panel p-3">
     <p>Sell {sellConfirmation.quantity} × {sellConfirmation.name} for {formatFrontierPrice(sellConfirmation.proceeds)}?</p>
     <p className="text-xs text-parchment/65">Sale is final. The item is removed from your starting inventory.</p>
     <div className="flex gap-2"><button type="button" onClick={()=>setSellConfirmation(null)} className="min-h-11 rounded border px-3">Cancel</button>
      <button type="button" className="min-h-11 rounded border border-gold px-3 text-gold" onClick={()=>{
       try{
        const item=startingShop.catalog.find(i=>i.name===sellConfirmation.name);
        if(!item)throw Error('Equipment is no longer sold in this shop.');
        startingShop.onSell(item.id,sellConfirmation.quantity);
        setSellConfirmation(null);setSellError('');
       }catch(e){setSellError(e instanceof Error?e.message:String(e));}
      }}>Confirm sale</button></div>
   </div>}
  </div>
 </div>:<>
  <div className="flex min-w-0 items-center gap-1 px-1" aria-label="Current merchant">
   <h2 className="min-w-0 flex-1 truncate text-xs font-semibold">{merchantHeading}</h2>
   <div role="tablist" aria-label="Shop transaction type" className="flex shrink-0 gap-1">
    <button type="button" role="tab" aria-selected={false} className="min-h-9 rounded border border-white/25 px-2 py-1 text-xs" onClick={()=>setMode('buy')}>Buy</button>
    <button type="button" role="tab" aria-selected={true} className="min-h-9 rounded border border-gold px-2 py-1 text-xs text-gold" onClick={()=>setMode('sell')}>Sell</button>
   </div>
   <button type="button" onClick={onClose} disabled={saving||!!pending||!!campaign.pendingMerchantSupplyOrder||!!sellConfirmation} className="min-h-9 shrink-0 rounded border border-white/25 px-2 py-1 text-xs">Leave shop</button>
  </div>
  <div role="tabpanel" aria-label="Sell equipment" className="min-h-0 flex-1 overflow-y-auto overscroll-contain space-y-2 p-2"><h3 className="font-semibold">Sell ordinary equipment</h3><p className="text-xs text-parchment/70">Undamaged ordinary gear: half listed price. Magic items require a DM-led buyer or quest. Equipped items require confirmation.</p>
  <p className="text-xs text-parchment/70">Current load: {currentLoad.weight.toFixed(1)} / {maxLoad??'?'} lb · Selling reduces item weight but adds coin weight.</p>
  {questOffer&&<section aria-label="Quest magic-item sale" className="rounded border border-gold p-3 space-y-2 text-sm">
    <p className="font-semibold">Quest buyer: {questOffer.buyer}</p>
    <p>{questOffer.quantity} × {questOffer.itemName} — {formatFrontierPrice(questOffer.proceedsCp)}</p>
    <p>Quest: {questOffer.questId}. This sale is final and removes the item from inventory.</p>
    <button type="button" disabled={saving} className="rounded border border-gold px-3 py-2" onClick={()=>{try{setSellError('');const authorized=campaign.magicSaleAuthorization?campaign:authorizeQuestMagicSale(campaign,questOffer);const updated=completeQuestMagicSale(authorized,questOffer.approvalId);void Promise.resolve(onSupplyChange(updated,'Completed quest-authorized magic-item sale.')).catch(e=>setSellError(String(e)));}catch(e){setSellError(String(e));}}}>Confirm quest sale</button>
  </section>}
  {sellError&&<p role="alert" className="text-xs text-red-300">{sellError}</p>}
  {campaign.inventoryLedger?.gear.map(gear=>{
   let offer:ReturnType<typeof merchantResaleOffer>|null=null;
   try{offer=merchantResaleOffer(campaign,gear.name,1,merchant);}catch{return null;}
   const quantity=Math.min(gear.quantity,Math.max(1,sellQuantities[gear.name]??1));
   let total:ReturnType<typeof merchantResaleOffer>;
   try{total=merchantResaleOffer(campaign,gear.name,quantity,merchant);}catch{return null;}
   return <div key={gear.name} className="flex flex-wrap items-center gap-2 rounded border border-white/20 p-2 text-sm"><span className="min-w-0 flex-1">{gear.name} · Owned {gear.quantity}{offer.equipped?' · Equipped':''}</span><label className="text-xs">Sell <input aria-label={'Sell quantity for '+gear.name} type="number" min={1} max={gear.quantity} value={quantity} onChange={e=>setSellQuantities(prev=>({...prev,[gear.name]:Math.min(gear.quantity,Math.max(1,Number(e.target.value)||1))}))} className="w-16 rounded border border-white/30 bg-ink p-1"/></label><button type="button" disabled={saving||!!pending||!!sellConfirmation} className="rounded border border-gold/60 px-2 py-1 text-gold" onClick={()=>{setSellError('');setSellConfirmation({name:gear.name,quantity,proceeds:total.proceedsCp,equipped:total.equipped});}}>Sell · {formatFrontierPrice(total.proceedsCp)}</button></div>;
  })}
  {sellConfirmation&&<div role="alertdialog" aria-label="Confirm equipment sale" className="sticky bottom-0 z-50 rounded border border-gold bg-panel p-3 space-y-2"><p>Sell {sellConfirmation.quantity} × {sellConfirmation.name} for {formatFrontierPrice(sellConfirmation.proceeds)}?</p>{sellConfirmation.equipped&&<p className="text-sm text-amber-200">This item is equipped. Selling it will unequip it.</p>}<div className="flex gap-2"><button type="button" className="rounded border p-2" onClick={()=>setSellConfirmation(null)}>Cancel</button><button type="button" disabled={saving} className="rounded border border-gold p-2 text-gold" onClick={()=>{try{const next=sellMerchantEquipment(campaign,sellConfirmation.name,sellConfirmation.quantity,merchant,sellConfirmation.equipped);const label=sellConfirmation.name;setSellError('');void Promise.resolve(onSupplyChange(next,'Sold '+sellConfirmation.quantity+' × '+label+' for '+formatFrontierPrice(sellConfirmation.proceeds)+'.')).then(()=>setSellConfirmation(null)).catch(e=>setSellError(String(e)));}catch(e){setSellError(String(e));}}}>Confirm sale</button></div></div>}</div></>:<>
  <div className={(pending?"relative ":"sticky top-0 ")+"z-40 -mx-1 space-y-1 rounded-md border border-gold/25 bg-panel px-1 py-1 shadow-lg"} aria-label="Persistent shopping toolbar">
  <div className="flex min-w-0 items-center justify-between gap-1 px-1" aria-label="Current merchant">
    <div className="min-w-0 flex-1"><h2 className="truncate text-xs font-semibold">{merchantHeading}</h2><p className="truncate text-[11px] text-parchment/75">Available: {formatFrontierPrice(funds)}</p></div>
    <div role="tablist" aria-label="Shop transaction type" className="flex shrink-0 gap-1"><button type="button" role="tab" aria-selected={!selling} className={'min-h-9 rounded border px-2 py-1 text-xs '+(!selling?'border-gold text-gold':'border-white/25')} onClick={()=>setMode('buy')}>Buy</button><button type="button" role="tab" aria-selected={selling} className={'min-h-9 rounded border px-2 py-1 text-xs '+(selling?'border-gold text-gold':'border-white/25')} onClick={()=>setMode('sell')}>Sell</button></div>
    <button type="button" onClick={onClose} disabled={saving||!!pending||!!campaign.pendingMerchantSupplyOrder||!!sellConfirmation} className="min-h-9 shrink-0 rounded border border-white/25 px-2 py-1 text-xs">{startingShop?'Back to Builder':'Leave shop'}</button>
  </div>
  <div className="flex min-w-0 items-center gap-1" aria-label="Persistent merchandise navigation">
   <input aria-label="Search merchandise" placeholder="Search items" value={search} onChange={e=>setSearch(e.target.value)} className="min-w-0 flex-1 rounded-md border border-white/25 bg-ink px-2 py-1 text-xs"/>
   <select aria-label="Sort items within categories" value={sort} onChange={e=>setSort(e.target.value as typeof sort)} className="w-24 shrink-0 rounded-md border border-white/25 bg-ink px-1 py-1 text-xs"><option value="name">A–Z</option><option value="price-up">Price ↑</option><option value="price-down">Price ↓</option></select>
  </div>
  <nav ref={categoryStripRef} aria-label="Jump to merchandise sections" className="flex min-w-0 gap-1 overflow-x-auto" style={{scrollbarWidth:'thin'}}>
   {grouped.map(([group],index)=><button key={group} type="button" onClick={()=>{setActiveCategory(group);const container=inventoryRef.current;const section=document.getElementById('merchant-group-'+index);if(container&&section)container.scrollTo({top:container.scrollTop+section.getBoundingClientRect().top-container.getBoundingClientRect().top,behavior:'smooth'});}} aria-current={activeCategory===group?'location':undefined} className={'shrink-0 rounded-md border px-2 py-1 text-xs '+(activeCategory===group?'border-gold bg-gold/20 text-gold':'border-gold/40 text-gold')}>{group}</button>)}
  </nav></div>
  <div ref={inventoryRef} onScroll={syncCategoryFromInventory} className="min-h-0 flex-1 overflow-y-auto overscroll-contain rounded-lg border border-white/20 bg-[#242a30] focus-visible:outline focus-visible:outline-2 focus-visible:outline-gold" role="region" aria-label="Merchant inventory" tabIndex={0}>
   {grouped.map(([group,entries])=><section key={group} id={"merchant-group-"+grouped.findIndex(([name])=>name===group)} aria-label={group} data-merchant-section={group} className="scroll-mt-0 border-b border-white/20"><h4 className={'border-l-4 px-3 py-2 font-semibold '+(/ammunition/i.test(group)?'border-[#7094b2] bg-[#273744] text-[#b8d6ed]':/armor|shield/i.test(group)?'border-[#8d9eb4] bg-[#303a47] text-[#d3dfef]':/weapon/i.test(group)?'border-[#ba866d] bg-[#3a302f] text-[#f0c6b3]':/potion|alchem|food|drink/i.test(group)?'border-[#ac9870] bg-[#38362d] text-[#e8d8a9]':/climb|camp|travel|container|lighting/i.test(group)?'border-[#7d9e87] bg-[#293a34] text-[#c2e2cb]':'border-[#9684ae] bg-[#34303e] text-[#ddd0ed]')}>{group} ({entries?.length??0})</h4>
   {entries?.map(({item,quantity,unit,stock,owned,packIncluded})=><div key={item.id} id={'merchant-item-'+item.id} className="scroll-mt-0 space-y-0.5 border-t border-white/10 bg-[#272c32] px-2 py-1.5" aria-label={item.name}>
    <div className="flex items-baseline justify-between gap-x-2 text-sm" aria-label={item.name+' availability'}>
     <div className="flex min-w-0 flex-wrap items-baseline gap-x-2">
      <strong>{item.name}</strong>
      {(()=>{const warning=merchantTrainingWarning(campaign,item);return warning?<button type="button" aria-label={'Training warning for '+item.name} aria-expanded={explainedTraining===item.id} onClick={()=>setExplainedTraining(current=>current===item.id?null:item.id)} title="Training warning" className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded text-red-400 focus-visible:outline focus-visible:outline-2 focus-visible:outline-red-400"><TriangleAlert size={17} aria-hidden="true"/></button>:null;})()}
      {showDmRecommendations&&(()=>{const pick=equipmentRecommendation(campaign,item,stock);return pick?<span className="inline-flex shrink-0 items-center"><button type="button" title={pick.reason} aria-label={`DM recommendation: ${pick.stars} of 3 stars for ${item.name}. ${pick.reason}`} aria-expanded={explainedPick===item.id} onClick={()=>setExplainedPick(old=>old===item.id?null:item.id)} className="inline-flex items-center gap-0.5 rounded px-0.5 focus-visible:outline focus-visible:outline-2 focus-visible:outline-gold">{Array.from({length:pick.stars},(_,i)=><Star key={i} size={12} fill="currentColor" aria-hidden="true" className={pick.stars===3?'text-amber-300':pick.stars===2?'text-sky-300':'text-slate-300'}/>)}</button></span>:null;})()}
      <span className="whitespace-nowrap text-xs tabular-nums text-parchment/70">{equipmentPackContents(item.id)?'Bundle · contents tracked separately':`${owned} owned`}{!equipmentPackContents(item.id)&&Object.values(campaign.encounterLoadout??{}).includes(item.id)?' · Equipped':''} · {merchantPurchaseStep(item.id)>1?Math.floor(stock/merchantPurchaseStep(item.id))+' packs in stock':stock+' in stock'} · {item.weight*(merchantPurchaseStep(item.id))} lb{merchantPurchaseStep(item.id)>1?' / '+merchantPurchaseStep(item.id):''}</span>
     </div>
     <span className="shrink-0 tabular-nums text-gold">{formatFrontierPrice(unit*(merchantPurchaseStep(item.id)))}{merchantPurchaseStep(item.id)>1?' / '+merchantPurchaseStep(item.id):''}</span>
    </div>
    {explainedTraining===item.id&&(()=>{const warning=merchantTrainingWarning(campaign,item);return warning?<p role="note" aria-label={item.name+' training explanation'} className="rounded border border-red-400/50 bg-ink/80 p-2 text-xs leading-relaxed text-parchment">{warning}</p>:null;})()}
    {showDmRecommendations&&explainedPick===item.id&&(()=>{const pick=equipmentRecommendation(campaign,item,stock);return pick?<p role="note" className="rounded border border-gold/50 bg-ink/80 p-2 text-xs leading-relaxed text-parchment"><strong className="mr-1">{pick.stars===3?'Top match':pick.stars===2?'Strong match':'Situational match'} ({pick.stars}/3).</strong>{pick.reason}<span className="block pt-1 font-semibold text-gold">{stock<merchantPurchaseStep(item.id)?'Not in stock — future goal':unit*merchantPurchaseStep(item.id)>funds?'Not affordable yet — save for later':merchantTrainingWarning(campaign,item)?'Check training before equipping':'In stock and within current budget'} · Suggested only; purchases require your confirmation.</span></p>:null;})()}
    {(quantity>0||packIncluded)&&<div role="status" className="text-xs font-semibold text-gold" aria-label={item.name+' cart status'}>{quantity>0?`${quantity} directly in cart`:''}{quantity>0&&packIncluded?' · ':''}{packIncluded?`${packIncluded.quantity} included via ${packIncluded.packs.join(', ')}`:''}{quantity>0&&packIncluded?' · Both selections will be purchased':''}</div>}
    {item.armorGroup&&<div className="space-y-0.5 text-xs" aria-label={item.name+' armor classification'}>
      <p className="font-bold tracking-wide text-gold">{item.armorGroup.toUpperCase()} ARMOR · AC {item.baseAC}{item.armorGroup==='Light'?' + DEX':item.armorGroup==='Medium'?' + DEX (max 2)':''}{item.strength?' · STR '+item.strength:''}{item.stealthDisadvantage?' · Stealth Disadvantage':''}</p>

     </div>}
     {item.weaponGroup&&<p className="text-[11px] font-medium tracking-wide text-parchment/70">{item.weaponGroup.toUpperCase()} WEAPON</p>}
     <p className="whitespace-pre-wrap break-words text-xs leading-snug text-parchment/85" aria-label={item.name+' description'}>{merchantItemDescription(item)}</p>
    {equipmentPackContents(item.id)&&<div className="rounded-md border border-white/15 bg-[#222b31] p-2 text-xs" aria-label={item.name+' bundle contents'}>
      <p className="mb-1 font-semibold text-parchment">Included equipment · added individually to inventory</p>
      <ul className="grid grid-cols-2 gap-x-3 gap-y-1">{equipmentPackContents(item.id)!.map(({item:component,quantity})=><li key={component.id} className="flex justify-between gap-2"><span>{component.name}</span><span className="shrink-0 text-gold">×{quantity}</span></li>)}</ul>
      {equipmentPackIndividualValue(item.id)!==null&&<p className="mt-2 border-t border-white/15 pt-1 text-parchment/75">Individual item value: {formatFrontierPrice(equipmentPackIndividualValue(item.id)!)}{equipmentPackIndividualValue(item.id)!>item.costCp?' · Bundle savings: '+formatFrontierPrice(equipmentPackIndividualValue(item.id)!-item.costCp):''}</p>}
    </div>}
    <div className="flex items-center justify-between gap-2">
     <p className="min-w-0 text-xs leading-snug text-parchment/75">{merchantItemFacts(item).join(' · ')}</p>
     <div className="flex shrink-0 items-center gap-1">
      {quantity>1&&<span className="text-xs tabular-nums text-parchment/70" aria-label={item.name+' subtotal'}>{formatFrontierPrice(unit*quantity)}</span>}
      <button type="button" aria-label={'Remove '+item.name} disabled={saving||!!pending||quantity===0} onClick={()=>setCart(old=>({...old,[item.id]:Math.max(0,quantity-(merchantPurchaseStep(item.id)))}))} className="h-10 w-10 rounded-lg border border-white/30 text-lg disabled:opacity-40">−</button>
      <span className="min-w-4 text-center tabular-nums" aria-label={item.name+' quantity'}>{quantity/merchantPurchaseStep(item.id)}</span>
      <button type="button" aria-label={'Add '+item.name} disabled={saving||!!pending||quantity+(merchantPurchaseStep(item.id))>maxAffordable(item.id,unit,stock,quantity)} onClick={()=>setCart(old=>({...old,[item.id]:quantity+(merchantPurchaseStep(item.id))}))} className="h-10 w-10 rounded-lg border border-white/30 text-lg disabled:opacity-40">+</button>
     </div>
    </div>
   </div>)}</section>)}
{visible.length===0&&<p className="text-sm text-parchment/60">No merchandise matches your search.</p>}
  {!startingShop&&tier==='traveling'&&<section aria-label="Traveling merchant supply route" className="scroll-mt-56 space-y-2 rounded-lg border border-white/20 p-3">
   <h3 className="font-semibold">Traveling merchant route</h3>
   {campaign.merchantTraderRoute&&campaign.merchantTraderRoute.nextStopIndex<campaign.merchantTraderRoute.stops.length?
    <p className="text-xs">Next verified stop: {ADVENTURE_SITES[campaign.merchantTraderRoute.stops[campaign.merchantTraderRoute.nextStopIndex]].name}. Stock is resupplied only on arrival.</p>:
    <button disabled={saving||!campaign.adventureSession||campaign.adventureSession.status!=='exploring'} className="scroll-mt-56 rounded border p-2 text-xs" onClick={()=>orderAction(()=>{const site=campaign.adventureSession!.site;const destination=ADVENTURE_SITES[site].neighbors[0];return beginTravelingMerchantRoute(campaign,'trader-'+crypto.randomUUID(),[site,destination]);},'Merchant supply route recorded. Travel to the next stop to resupply.')}>Begin verified supply route</button>}
  </section>}
  {!startingShop&&tier==='city'&&<section aria-label="City supplier orders" className="scroll-mt-56 space-y-3 rounded-lg border border-white/20 p-3">
   <h3 className="font-semibold">Supplier orders</h3>
   <p className="text-xs text-parchment/70">Out-of-stock equipment can be ordered at its listed price. Payment is taken only after confirmation; collect it here once delivered.</p>
   {orderError&&<p role="alert" className="text-xs text-red-300">{orderError}</p>}
   {campaign.pendingMerchantSupplyOrder? <div className="space-y-2" aria-label="Confirm supplier order">
    <p className="text-sm">{campaign.pendingMerchantSupplyOrder.quantity} × {merchantCatalogFor('city',campaign.pendingMerchantSupplyOrder.merchant as typeof merchant).find(x=>x.id===campaign.pendingMerchantSupplyOrder?.itemId)?.name} · {formatFrontierPrice(campaign.pendingMerchantSupplyOrder.quantity*campaign.pendingMerchantSupplyOrder.unitCostCp)}</p>
    <p className="text-xs">Ready at game minute {campaign.pendingMerchantSupplyOrder.readyAtMinutes}. You will pay upon confirmation.</p>
    <div className="flex gap-2"><button disabled={saving} className="rounded-lg border p-2" onClick={()=>orderAction(()=>confirmCitySupplyOrder(campaign,campaign.pendingMerchantSupplyOrder!.id,false),'Supplier order canceled.')}>Cancel order</button><button disabled={saving} className="rounded-lg bg-gold text-ink p-2" onClick={()=>orderAction(()=>confirmCitySupplyOrder(campaign,campaign.pendingMerchantSupplyOrder!.id,true),'Supplier order placed and paid.')}>Confirm order</button></div>
   </div>:<div className="space-y-2">{lines.filter(x=>x.stock<merchantPurchaseStep(x.item.id)).map(({item})=><div key={item.id} className="flex items-center justify-between gap-2 text-xs"><span>{item.name} · {formatFrontierPrice(item.costCp*merchantPurchaseStep(item.id))}{merchantPurchaseStep(item.id)>1?' / '+merchantPurchaseStep(item.id):''}</span><div className="flex gap-2 items-center"><input type="number" aria-label={'Order quantity '+item.name} min={1} max={20} value={orderQuantity[item.id]??1} onChange={e=>setOrderQuantity(o=>({...o,[item.id]:Number(e.target.value)}))} className="w-14 rounded bg-ink border p-1"/><button disabled={saving||!!pending} className="scroll-mt-56 rounded border p-2" onClick={()=>orderAction(()=>prepareCitySupplyOrder({...campaign,merchantShopType:merchant},item.id,(orderQuantity[item.id]??1)*merchantPurchaseStep(item.id),crypto.randomUUID()),'Review supplier order.')}>Order</button></div></div>)}</div>}
   {(campaign.merchantSupplyOrders??[]).filter(o=>o.settlement===(campaign.location||'unknown').trim().toLowerCase()).map(o=><div key={o.id} className="flex justify-between items-center gap-2 text-xs"><span>{o.quantity} × {merchantCatalogFor('city',o.merchant as typeof merchant).find(x=>x.id===o.itemId)?.name??o.itemId} · {o.status==='collected'?'Collected':'Ready at minute '+o.readyAtMinutes}</span>{o.status==='ordered'&&<button className="rounded border p-2" disabled={saving||(campaign.elapsedMinutes??0)<o.readyAtMinutes} onClick={()=>orderAction(()=>collectCitySupplyOrder(campaign,o.id),'Collected supplier order.')}>Collect</button>}</div>)}
  </section>}
</div>

  {pending?null:<div className="shrink-0 z-40 -mx-1 mb-0 grid gap-1 rounded-lg border-t border-gold/35 bg-panel px-2 py-1 text-xs leading-tight" aria-label="Compact purchase summary"><div aria-label="Cart item details"><button type="button" aria-expanded={expandedCart} onClick={()=>setExpandedCart(value=>!value)} className="flex w-full items-center justify-between gap-2 py-0.5 text-left text-gold"><span>Cart details ({selected.reduce((sum,x)=>sum+x.quantity/merchantPurchaseStep(x.item.id),0)} items)</span><strong className="shrink-0 text-parchment tabular-nums">{formatFrontierPrice(total)}</strong></button>{expandedCart&&<div className="space-y-1 border-t border-white/20 py-1">{selected.slice(0,3).map(line=><div key={line.item.id}><p>{line.quantity} × {line.item.name} · {formatFrontierPrice(line.quantity*line.unit)}</p>{packSummary(line.item.id,line.quantity).slice(0,2).map(part=><p key={part.name} className="pl-2 text-parchment/70">Includes {part.quantity} × {part.name}</p>)}{packSummary(line.item.id,line.quantity).length>2&&<p className="pl-2 text-parchment/70">+ {packSummary(line.item.id,line.quantity).length-2} more pack components (shown in review)</p>}{line.packIncluded&&<p className="text-amber-200">Also included via {line.packIncluded.packs.join(', ')}</p>}</div>)}{selected.length>3&&<p className="text-parchment/75">+ {selected.length-3} more item types. Review purchase shows the complete order.</p>}<p className="text-parchment/70">Current load {currentLoad.weight.toFixed(1)} lb (coins {currentCoinWeight.toFixed(1)} lb) · Cart adds {selectedAddedWeight.toFixed(1)} lb.</p>{projectedLoad&&selected.length&&Math.abs(projectedLoad.weight-(currentLoad.weight+selectedAddedWeight))>0.05&&<p className="text-parchment/70">Checkout adjusts remaining coin denominations and their weight.</p>}{projectedLoad?.unknown.length?<p className="text-amber-200">Unknown weights: {projectedLoad.unknown.join(', ')}</p>:null}{currentLoad.unknown.length>0&&<p className="text-amber-300">Weight unknown for {currentLoad.unknown.length} item(s)</p>}{alreadyOverCapacity&&!overCapacity&&<p className="text-amber-200">Current load exceeds capacity, but purchase brings it within capacity.</p>}</div>}</div><div className="flex flex-wrap justify-between gap-x-2 text-parchment/70"><span>Gold: <span aria-label="Current wallet">{formatFrontierPrice(funds)}</span> → <span aria-label="Projected wallet">{formatFrontierPrice(Math.max(0,funds-total))}</span></span><span aria-label="Carrying weight" className={overCapacity?"text-red-300":""}>Load: {currentLoad.weight.toFixed(1)} → {projectedLoad?.weight.toFixed(1)??"?"} / {maxLoad??"?"} lb</span></div>{overCapacity&&<div role="alert" className="font-semibold text-red-300">Over carrying capacity. Remove heavy items or sell gear before checkout.</div>}{total>funds&&<span role="alert" className="text-red-300">Insufficient funds. Remove {formatFrontierPrice(total-funds)} from your cart.</span>}{startingError&&<p role="alert" className="text-red-300">{startingError}</p>}{startingShop?<button type="button" disabled={saving||!selected.length} onClick={()=>{setStartingError('');setReviewStartingCart(true);}} className="min-h-11 w-full rounded-lg bg-gold px-3 py-2 text-sm font-semibold text-ink disabled:opacity-40">Review Cart ({selected.reduce((sum,line)=>sum+line.quantity/merchantPurchaseStep(line.item.id),0)})</button>:<div className="grid grid-cols-[1fr_2fr] gap-2"><button type="button" aria-label="Discuss order with DM" title="Discuss order with DM" disabled={saving||!!pending||!selected.length} onClick={()=>void onDiscuss(selected.map(line=>({itemId:line.item.id,quantity:line.quantity})),merchant)} className="rounded-lg border border-gold/50 px-2 py-2 text-xs disabled:opacity-40">Discuss</button><button type="button" disabled={saving||!eligible} onClick={()=>void onPrepare(selected.map(line=>({itemId:line.item.id,quantity:line.quantity})),merchant)} className="rounded-lg bg-gold px-3 py-2 text-xs font-semibold text-ink disabled:opacity-40">Review purchase</button></div>}</div>}

 </>}
 </section>;
}
