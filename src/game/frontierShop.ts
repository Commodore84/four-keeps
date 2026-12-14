import {cityStoreTypes,fourCityFor,knownMerchantStore,activeCityMerchant,cityMerchantTradeAvailable,merchantCityContext} from './cityMerchants';
import {hasEarnedFeat} from './featEngine';
import {forgetSoldMagicEquipment} from './magicEquipment';
import type {Campaign} from './campaign';
import {MAGIC_ITEMS} from './magicWishlist';
import {ITEM_BY_ID} from './creationEquipment';
import {OFFICIAL_EQUIPMENT_2024} from './officialEquipment2024';
import {equipmentPackContents} from './equipmentPacks';
import {purchaseWeightAfter,carriedWeight} from './carryingCapacity';

export function formatFrontierPrice(copper:number):string {
 if(!Number.isSafeInteger(copper)||copper<0)throw Error('Invalid copper amount.');
 const gp=Math.floor(copper/100),sp=Math.floor(copper%100/10),cp=copper%10;
 return [gp?gp+' GP':'',sp?sp+' SP':'',cp?cp+' CP':''].filter(Boolean).join(' ')||'0 CP';
}
export function walletCopper(currency:Partial<Record<'CP'|'SP'|'EP'|'GP'|'PP',number>> = {}):number {
 return (currency.CP??0)+10*(currency.SP??0)+50*(currency.EP??0)+100*(currency.GP??0)+1000*(currency.PP??0);
}
/** Authoritative SRD 5.2.1 item definitions; local availability is a world-design choice.
 * Established village stock is deliberately narrower than Dasahi's larger marketplace.
 * Never synthesize a price or create an item outside the official 2024 catalog.
 */
export const FRONTIER_SHOP_IDS=[
 'dagger','rope','torch','rations','waterskin','arrows','bolts','bullets-sling','potion-of-healing',
 'backpack','bedroll','blanket','basket','bucket','candle','chain','crowbar','flask',
 'grappling-hook','healer-s-kit','hunting-trap','jug','ladder','lamp','lantern-hooded',
 'lock','manacles','map','mirror','oil','paper','parchment','pole','pot-iron',
 'pouch','quiver','sack','shovel','signal-whistle','spikes-iron','string',
 'tent','tinderbox','vial','ball-bearings','caltrops','chest','bell',
 'clothes-travelers','explorer-s-pack','dungeoneer-s-pack','case-crossbow-bolt'
] as const;
export type MerchantType='general'|'weaponsmith'|'armorer'|'apothecary'|'arcanist'|'outfitter'|'stable'|'trader';
export const MERCHANT_LABELS:Record<MerchantType,string>={
 general:'General store',weaponsmith:'Weaponsmith',armorer:'Armorer',apothecary:'Apothecary',
 arcanist:'Arcane supplier',outfitter:'Outfitter',stable:'Stables',trader:'Traveling trader'
};
export type SettlementTier='city'|'town'|'village'|'traveling';
export function settlementTier(campaign:Campaign):SettlementTier {
 if(campaign.merchantSettlementTier==='traveling')return 'traveling';
 if(fourCityFor(campaign.location))return 'city';
 if(campaign.merchantSettlementTier)return campaign.merchantSettlementTier;
 if(/\b(?:Dasahi|Chasha.r|Miwillia|Ancolo)\b/i.test(campaign.location))return 'city';
 if(/\b(?:Frontier Village|village)\b/i.test(campaign.location))return 'village';
 return campaign.characterBuild?'city':'village';
}
// Shop category routing retains the original catalog's classifications.
const isMagic=(item:(typeof OFFICIAL_EQUIPMENT_2024)[number])=>/magic item|spell scroll/i.test(item.category);
// The official equipment table files magical potions and scrolls as "gear".
// This classification is specifically for discount eligibility, not shop stock.
const isMagicalForCrafter=(item:(typeof OFFICIAL_EQUIPMENT_2024)[number])=>
 isMagic(item)||item.id==='potion-of-healing'||item.id.startsWith('spell-scroll-');
/** Authoritative specialist overrides for 2024 equipment whose generic
 * "gear"/"tool" category does not describe its actual retail specialty.
 * Never fall back to general merchandise for spell scrolls or alchemy.
 */
const SPECIALIST_ITEM_OVERRIDES:Readonly<Record<string,MerchantType>>={
 'spell-scroll-cantrip':'arcanist',
 'spell-scroll-level-1':'arcanist',
 'poison-basic':'apothecary',
 'poisoner-s-kit':'apothecary',
};
export function merchantTypeForItem(item:(typeof OFFICIAL_EQUIPMENT_2024)[number]):MerchantType {
 const override=SPECIALIST_ITEM_OVERRIDES[item.id];
 if(override)return override;
 const n=item.name.toLowerCase(),c=item.category.toLowerCase();
 if(c==='weapon'||c==='ammunition'||/sling bullets|crossbow bolt/.test(n))return 'weaponsmith';
 if(c==='armor'||c==='shield')return 'armorer';
 if(/potion|antitoxin|healer|herbal|acid|alchemist|holy water/.test(n))return 'apothecary';
 if(/arcane|component|focus|spellbook|holy symbol|druidic/.test(n))return 'arcanist';
 if(/mount|horse|pony|mule|donkey|saddle|bit and bridle|feed|wagon|cart|vehicle/.test(n))return 'stable';
 if(c==='tool'||/clothes|tent|bedroll|climber|hunting trap/.test(n))return 'outfitter';
 return 'general';
}
/** Major cities have actual specialist storefronts rather than a universal catalog.
 * Existing noncity merchants keep their original scope for compatibility.
 */
export function availableMerchants(tier:SettlementTier,location?:string):MerchantType[] {
 const city=location&&tier==='city'?cityStoreTypes(location):null;
 return city??(tier==='city'?['general','weaponsmith','armorer','apothecary','arcanist','outfitter','stable']:
 tier==='town'?['general','weaponsmith','armorer','apothecary','outfitter']:
 tier==='village'?['general','trader']:['trader']);
}
/** Single authoritative routing function for the four-city retail network.
 * Each 2024 item has one specialty, even if that specialty is absent in a city.
 */
export function citySpecialistForItem(item:(typeof OFFICIAL_EQUIPMENT_2024)[number]):MerchantType{
 const type=merchantTypeForItem(item);
 return type==='weaponsmith'||type==='armorer'?'outfitter':type==='outfitter'||type==='stable'?'general':type;
}
export function merchantCatalogFor(tier:SettlementTier,type:MerchantType,location?:string) {
 if(!availableMerchants(tier,location).includes(type))return [];
 const all=OFFICIAL_EQUIPMENT_2024.filter(item=>!isMagic(item));
 if(tier==='city'){
  // Four named cities combine arms and armor in Outfitters. Legacy unnamed
  // cities retain independent weaponsmith and armorer storefronts, but never
  // restore the old universal general-store catalog.
  const city=location?fourCityFor(location):null;
  return all.filter(item=>(city?citySpecialistForItem(item):merchantTypeForItem(item))===type);
 }
 if(type==='trader')return all.filter(item=>['torch','rations','waterskin','candle','oil','tinderbox','bandages','potion-of-healing'].includes(item.id));
 if(tier==='village')return all.filter(item=>FRONTIER_SHOP_IDS.includes(item.id as (typeof FRONTIER_SHOP_IDS)[number])&&merchantTypeForItem(item)===type);
 return all.filter(item=>item.costCp<=5000&&merchantTypeForItem(item)===type);
}
export const frontierShopStock=FRONTIER_SHOP_IDS.map(id=>ITEM_BY_ID[id]).filter((item):item is NonNullable<typeof item>=>Boolean(item)&&OFFICIAL_EQUIPMENT_2024.includes(item));
export const cityShopStock=OFFICIAL_EQUIPMENT_2024.filter(item=>!isMagic(item));
export function merchantStock(campaign:Campaign,type?:MerchantType){
 const tier=settlementTier(campaign);
 return type?merchantCatalogFor(tier,type,campaign.location):
 campaign.merchantShopType?merchantCatalogFor(tier,campaign.merchantShopType,campaign.location):
 tier==='city'?merchantCatalogFor(tier,'general',campaign.location):
 availableMerchants(tier,campaign.location).flatMap(t=>merchantCatalogFor(tier,t,campaign.location));
}
export function merchantStockKey(tier:SettlementTier,type:MerchantType,itemId:string){return tier+':'+type+':'+itemId;}
/** The settlement identity is separate from its tier; old saves retain legacy keys. */
export function merchantStockKeyForCampaign(campaign:Campaign,type:MerchantType,itemId:string):string {
 const location=(campaign.location||'unknown').trim().toLowerCase().replace(/\s+/g,'-').replace(/[^a-z0-9-]/g,'');
 return settlementTier(campaign)==='traveling'?'traveler:'+campaign.id+':'+merchantStockKey('traveling',type,itemId):'location:'+location+':'+merchantStockKey(settlementTier(campaign),type,itemId);
}

export function merchantForItem(campaign:Campaign,itemId:string):MerchantType|null{
 const tier=settlementTier(campaign);
 return availableMerchants(tier,campaign.location).find(type=>merchantCatalogFor(tier,type,campaign.location).some(item=>item.id===itemId))??null;
}
export const FRONTIER_INITIAL_STOCK:Record<string,number>=Object.fromEntries(OFFICIAL_EQUIPMENT_2024.map(item=>[item.id,
 item.id==='potion-of-healing'?3:item.category==='ammunition'?60:item.category==='weapon'?5:item.category==='armor'?3:item.category==='tool'?4:item.costCp>=5000?1:item.costCp>=1000?3:12]));
Object.assign(FRONTIER_INITIAL_STOCK,{dagger:8,rope:12,torch:30,rations:25,waterskin:10,arrows:100,bolts:60,'bullets-sling':5});
/** Stock is tied to elapsed campaign minutes, never wall-clock time. */
export function merchantRestockIntervalMinutes(tier:SettlementTier,itemId:string):number {
 if(tier==='traveling')return 7*1440;
 if(tier==='village')return 7*1440;
 if(tier==='town')return 3*1440;
 const item=OFFICIAL_EQUIPMENT_2024.find(x=>x.id===itemId);
 return (item?.costCp??0)>=5000?7*1440:
  ['weapon','armor','shield','tool'].includes(item?.category.toLowerCase()??'')?3*1440:1440;
}
export function merchantInitialStock(tier:SettlementTier,itemId:string,type:MerchantType,location?:string):number {
 const item=merchantCatalogFor(tier,type,location).find(x=>x.id===itemId);
 if(!item)return 0;
 const cost=item.costCp;
 if(tier==='city')return cost>=5000?2:cost>=1000?8:
  item.category==='ammunition'?60:
  ['weapon','armor','shield','tool'].includes(item.category.toLowerCase())?12:40;
 const purchaseStep=merchantPurchaseStep(itemId);
 if(purchaseStep>1)return Math.floor((FRONTIER_INITIAL_STOCK[itemId]??0)/purchaseStep)*purchaseStep;
 if(tier==='traveling'||type==='trader')return itemId==='arrows'?100:itemId==='potion-of-healing'?1:Math.min(5,FRONTIER_INITIAL_STOCK[itemId]??0);
 if(tier==='village')return itemId==='arrows'?100:Math.min(8,FRONTIER_INITIAL_STOCK[itemId]??0);
 return itemId==='arrows'?100:Math.min(20,FRONTIER_INITIAL_STOCK[itemId]??0);
}
export function remainingMerchantStock(campaign:Campaign,itemId:string,type?:MerchantType):number {
 const tier=settlementTier(campaign),merchant=type??campaign.merchantShopType??merchantForItem(campaign,itemId);
 if(!merchant)return 0;
 const key=merchantStockKeyForCampaign(campaign,merchant,itemId);
 const legacyKey=merchantStockKey(tier,merchant,itemId);
 const initial=merchantCatalogFor(tier,merchant,campaign.location).some(x=>x.id===itemId)?merchantInitialStock(tier,itemId,merchant,campaign.location):0;
 if(!initial)return 0;
 const oldLocation=(campaign.location||'unknown').trim().toLowerCase().replace(/\s+/g,'-').replace(/[^a-z0-9-]/g,'');
 const legacyLocationKey='location:'+oldLocation+':'+legacyKey;
 const stored=campaign.merchantStockRemaining?.[key]??campaign.merchantStockRemaining?.[legacyLocationKey]??campaign.merchantStockRemaining?.[legacyKey]??campaign.merchantStockRemaining?.[itemId];
 if(stored===undefined)return initial;
 const last=campaign.merchantStockRestockedAt?.[key]??campaign.merchantStockRestockedAt?.[legacyLocationKey]??campaign.merchantStockRestockedAt?.[legacyKey]??0;
 const now=Math.max(0,campaign.elapsedMinutes??0);
 const interval=merchantRestockIntervalMinutes(tier,itemId);
 if(tier!=='traveling'&&now>=last+interval)return initial;
 return Math.max(0,Math.min(initial,stored));
}
export function refreshMerchantStock(campaign:Campaign):Campaign {
 if(settlementTier(campaign)==='traveling')return campaign;
 const now=Math.max(0,campaign.elapsedMinutes??0);
 const remaining={...campaign.merchantStockRemaining};
 const restocked={...campaign.merchantStockRestockedAt};
 let changed=false;
 for(const type of availableMerchants(settlementTier(campaign),campaign.location)){
  for(const item of merchantCatalogFor(settlementTier(campaign),type,campaign.location)){
   const key=merchantStockKeyForCampaign(campaign,type,item.id);
   const interval=merchantRestockIntervalMinutes(settlementTier(campaign),item.id);
   const legacyKey=merchantStockKey(settlementTier(campaign),type,item.id);
   const last=restocked[key]??restocked[legacyKey]??0;
   if(now<last+interval)continue;
   const cycles=Math.floor((now-last)/interval);
   restocked[key]=last+cycles*interval;
   remaining[key]=merchantInitialStock(settlementTier(campaign),item.id,type,campaign.location);
   changed=true;
  }
 }
 return changed?{...campaign,merchantStockRemaining:remaining,merchantStockRestockedAt:restocked}:campaign;
}
/** Apply the Crafter discount to nonmagical merchandise, then any negotiated discount. */
export function merchantUnitCost(campaign:Campaign,item:(typeof OFFICIAL_EQUIPMENT_2024)[number]):number{
 const crafter=hasEarnedFeat(campaign,'crafter')&&!isMagicalForCrafter(item);
 const base=item.costCp-(crafter?Math.floor(item.costCp*0.2):0);
 const negotiated=campaign.merchantDiscount?.itemId===item.id?campaign.merchantDiscount.percent:0;
 if(!Number.isInteger(negotiated)||negotiated<0||negotiated>20)throw Error('Invalid merchant discount.');
 return base-Math.floor(base*negotiated/100);
}
export function merchantCatalog(campaign:Campaign):string {return merchantStock(campaign).map(item=>item.name+": "+formatFrontierPrice(merchantUnitCost(campaign,item))+(item.packQuantity?" per pack of "+item.packQuantity:" each")+" ("+remainingMerchantStock(campaign,item.id)+" available)").join("; ");}
/** Detect a merchant conversation without treating every city scene as a storefront. */
const merchantDialogue=/\b(?:merchant|shopkeeper|weaponsmith|blacksmith|armorer|armourer|apothecary|outfitter|trader|shop owner|shopkeeper|shop|store|wares|stocked weapons|inventory|shelves)\b/i;
const merchantExit=/\b(?:leave|left|walk away|head away|depart|goodbye|farewell|exit the (?:shop|store)|step outside)\b/i;
const merchantOffer=/\b(?:browse|look (?:at|through)|show (?:you|me)|see (?:what|the)|view|take a look|have a look|wares|stock|goods|inventory|merchandise|supplies|catalog)\b/i;
/** A merchant's in-world invitation to shop must provide a browse control, not open the UI. */
function merchantOfferedBrowse(dmNarration:string,playerMessage:string):boolean {
 const invitation=/\b(?:ask to browse|browse (?:the |my |our |your )?(?:weapons|wares|stock|goods|inventory)|(?:show|see|look at|take a look at|have a look at) (?:the |my |our |your )?(?:weapons|wares|stock|goods|inventory)|(?:quote|show|tell) (?:you |me )?(?:the |my |our |current )?prices|what are you looking for|what would you like to (?:buy|see)|what do you need|what can i (?:get|show) you)\b/i.test(dmNarration);
 const playerShopping=/\b(?:shop|shopping|buy|browse|purchase|look at (?:the |your )?(?:stock|wares|goods)|see what (?:you|they) have)\b/i.test(playerMessage);
 const sellerPresent=/\b(?:merchant|shopkeeper|shop owner|weaponsmith|blacksmith|armorer|trader|shop|store|stock of weapons)\b/i.test(dmNarration);
 return sellerPresent && (invitation || (playerShopping && /\b(?:welcome|what are you looking for|shelves|wares|stock|goods|shop|store)\b/i.test(dmNarration)));
}
/** For older saved conversations, recover the browse invitation from the visible last DM turn. */
export function merchantBrowseInvitationAvailable(campaign:Campaign):boolean {
 if(campaign.merchantShopOpen||campaign.pendingMerchantPurchase||!campaign.characterIdentity||campaign.adventureSession?.site!=='frontier'||campaign.adventureSession.status!=='exploring')return false;
 // A genuine shopkeeper conversation may precede the DM's optional store-name
 // metadata. Allow browsing those already-established merchant scenes, but not
 // a generic city arrival, directions request, or passerby outside a shop.
 const entries=campaign.journal.filter(entry=>entry.kind==='dm'||entry.kind==='player');
 const latest=entries.at(-1),previous=entries.at(-2);
 // Recover old saves where closing the inventory incorrectly marked the
 // entire in-world merchant encounter inactive. Require explicit in-shop
 // narration AND a player's actual browse request; directions never qualify.
 const confirmedShopRebrowse=latest?.kind==='dm'&&previous?.kind==='player'&&
   classifyMerchantIntent(previous.text)==='browse'&&
   /\b(?:inside|within|remain(?:s)? in|at the counter)\b[\s\S]{0,90}\b(?:shop|store|merchant|counter)\b|\b(?:shop|store)\b[\s\S]{0,90}\b(?:inside|counter)\b/i.test(latest.text)&&
   /\b(?:shopkeeper|merchant|browse|stock|wares|goods|shelves|inventory|sell)\b/i.test(latest.text);
 const conversationalShop=campaign.merchantConversation?.active===true&&
   campaign.merchantConversation.location===campaign.location&&
   campaign.merchantConversation.site==='frontier'&&
   latest?.kind==='dm'&&previous?.kind==='player'&&
   merchantOfferedBrowse(latest.text,previous.text);
 if(settlementTier(campaign)==='city'&&fourCityFor(campaign.location)&&
   !activeCityMerchant(campaign)&&!conversationalShop&&!confirmedShopRebrowse)return false;
 if(campaign.merchantBrowseOffer)return true;
 if(campaign.merchantConversation?.active===false&&!confirmedShopRebrowse)return false;
 return Boolean(confirmedShopRebrowse||latest?.kind==='dm'&&previous?.kind==='player'&&merchantOfferedBrowse(latest.text,previous.text));
}
/** Human-readable merchant identity for the opt-in action; never invent a business name. */
export function merchantStoreType(campaign:Campaign,dmNarration?:string):MerchantType {
 if(fourCityFor(campaign.location))return campaign.merchantConversation?.shopType??campaign.merchantShopType??'general';
 const established=campaign.merchantShopType??campaign.merchantConversation?.shopType;
 if(established&&established!=='general')return established;
 const latest=dmNarration??[...campaign.journal].reverse().find(entry=>entry.kind==='dm')?.text??'';
 if(/\b(?:weaponsmith|weapon rack|weapons? in stock|weapons? first|browse weapons|stock of weapons)\b/i.test(latest)&&availableMerchants(settlementTier(campaign)).includes('weaponsmith'))return 'weaponsmith';
 return established??'general';
}
export function merchantStoreLabel(campaign:Campaign):string {
 const established=knownMerchantStore(campaign,merchantStoreType(campaign));
 if(established)return established.storeName;
 const merchant=MERCHANT_LABELS[merchantStoreType(campaign)].replace(/\b\w/g,letter=>letter.toUpperCase());
 const location=(campaign.location??'').trim();
 return location&&location.toLowerCase()!==merchant.toLowerCase()?location+' '+merchant:merchant;
}
/** Track the merchant scene in campaign state instead of depending on the last five messages. */
export function trackMerchantConversation(campaign:Campaign,playerMessage:string,dmNarration:string):Campaign {
 if(!campaign.characterIdentity)return campaign;
 if(campaign.adventureSession?.status!=='exploring'||campaign.adventureSession.site!=='frontier'){
  return campaign.merchantConversation?.active?{...campaign,merchantConversation:{...campaign.merchantConversation,active:false,lastOfferDmId:undefined}}:campaign;
 }
 const location=campaign.location;
 const previous=campaign.merchantConversation;
 const sameScene=previous?.active&&previous.location===location&&previous.site===campaign.adventureSession.site;
 const playerLeaving=merchantExit.test(playerMessage)&&!/(?:don't|do not|not going to)\s+(?:leave|walk away)/i.test(playerMessage);
 if(playerLeaving)return {...campaign,merchantBrowseOffer:false,merchantConversation:{location,site:'frontier',active:false}};
 const merchantPresent=merchantDialogue.test(dmNarration)&&(
  merchantOffer.test(dmNarration)
  || /\b(?:merchant|shopkeeper|weaponsmith|blacksmith|armorer|armourer|apothecary|outfitter|trader)\b[\s\S]{0,75}\b(?:says|asks|replies|nods|tells|smiles|greets|shows|offers|invites|answers|gestures)\b/i.test(dmNarration)
 );
 if(!sameScene&&!merchantPresent)return campaign;
 const lastDm=[...campaign.journal].reverse().find(entry=>entry.kind==='dm');
 const offerId=merchantPresent&&merchantOffer.test(dmNarration)?lastDm?.id:undefined;
 return {...campaign,merchantBrowseOffer:campaign.merchantBrowseOffer||merchantOfferedBrowse(dmNarration,playerMessage),merchantConversation:{location,site:'frontier',active:true,shopType:campaign.merchantShopType,lastOfferDmId:offerId}};
}
export function isEstablishedMerchantConversation(campaign:Campaign):boolean {
 if(!campaign.characterIdentity||campaign.adventureSession?.site!=='frontier'||campaign.adventureSession.status!=='exploring')return false;
 const context=campaign.merchantConversation;
 if(context&&context.location===campaign.location&&context.site===campaign.adventureSession.site)return context.active;
 if(context&&context.location!==campaign.location)return false;
 // Backwards compatibility for campaigns saved before merchant context existed.
 const recent=campaign.journal.filter(entry=>entry.kind==='dm'||entry.kind==='player').slice(-5);
 return recent.some(entry=>merchantDialogue.test(entry.text));
}
export function merchantInvitationIsCurrent(campaign:Campaign):boolean {
 const context=campaign.merchantConversation;
 const latestDm=[...campaign.journal].reverse().find(entry=>entry.kind==='dm');
 return Boolean(isEstablishedMerchantConversation(campaign)&&latestDm&&context?.lastOfferDmId===latestDm.id);
}
export function acceptsMerchantBrowseInvitation(message:string,lastDmTurn:string):boolean {
 const reply=message.trim().toLowerCase().replace(/[.!?]+$/,'').trim();
 const affirmative=/^(?:yes|yeah|yep|yup|sure|okay|ok|please|absolutely|certainly|definitely|of course|sounds good|sounds great|i'd love to|i would love to|let's do it|let's browse|let's look|go ahead|why not|show me|yes please|sure thing)(?:[,! ]+.*)?$/i.test(reply);
 const shoppingAcceptance=/^(?:sure|yes|yeah|yep|okay|ok|absolutely|certainly|sounds good|of course)[,! ]+(?:i (?:could|can|would|might|do) (?:use|need|want|like)|i'm (?:looking|shopping)|let me (?:look|see)|i'll (?:take|have) a look)\b/i.test(reply);
 const offered=/\b(?:browse|look (?:at|through)|show (?:you|me)|see|view|interested in|want to|like to)\b[\s\S]{0,130}\b(?:wares|stock|goods|inventory|merchandise|store|shop|weapons|armor|supplies|items|catalog)\b/i.test(lastDmTurn)
 || /\b(?:shop|store|merchant|shopkeeper)\b[\s\S]{0,100}\b(?:browse|buy|purchase|see what|look at)\b/i.test(lastDmTurn)
 || /\b(?:do|would) you (?:want|like) to (?:shop|browse|buy|see what(?: i| we)? (?:have|sell))\b/i.test(lastDmTurn)
 || /\b(?:come|step|stop|feel free to)\s+(?:on\s+)?(?:in\s+and\s+)?(?:have|take|for)\s+a\s+look\b/i.test(lastDmTurn)
 || /\b(?:merchant|shopkeeper)\b[\s\S]{0,260}\b(?:come have a look|take a look|dry goods|trail bits|supplies|wares)\b/i.test(lastDmTurn);
 return (affirmative || shoppingAcceptance) && offered;
}
export function isMerchantBrowseRequest(message:string):boolean {return /\b(what (?:do you|have you|are you) (?:sell|stock|carry|have)|show (?:me )?(?:your )?(?:wares|inventory|stock)|(?:list|catalog|inventory|price list|prices|wares|for sale)|brows(?:e|ing)|(?:take|have) a look at (?:your |the )?(?:goods|wares|stock|merchandise)|look (?:at|through) (?:your |the )?(?:goods|wares|stock|merchandise))\b/i.test(message);}
export function merchantNegotiationTarget(message:string):string|null {
 if(!isMerchantNegotiationRequest(message))return null;
 const matches=frontierShopStock.filter(item=>{
  const names=[item.name.replace(/\s*\(20\)$/,''),item.id==='bullets-sling'?'sling bullets':'',item.id==='bolts'?'crossbow bolts':''].filter(Boolean);
  return names.some(name=>new RegExp('\\b'+name.replace(/[.*+?^\$()|[\]{}]/g,'\\$&')+'s?\\b','i').test(message));
 });
 return matches.length===1?matches[0].id:null;
}
/** Classify requests before any deterministic purchase workflow. */
export type MerchantIntent = 'information'|'find-service'|'commission'|'browse'|'purchase'|'clarify'|'conversation';
export function classifyMerchantIntent(message:string):MerchantIntent {
 const text=message.trim();
 if(!text)return 'conversation';
 const seeking=/\b(?:where|who|which|how|can i find|could i find|look(?:ing)? (?:around |for )|find|search|ask around|directions|recommend|know (?:of|where)|anywhere|someone|somewhere|place|shop|store|merchant|craftsperson|artisan|leatherworker|armorer|blacksmith)\b/i;
 const service=/\b(?:made|make (?:me |a |an |some |custom )|custom|commission|crafted|craft|repair|alter|fit(?:ted)?|tailor|workshop|leatherwork)\b/i;
 const informational=/^(?:can|could|would|should|where|who|what|how|do|does|is|are|tell|explain)\b/i;
 const explicitBuy=/\b(?:i\s+(?:want|wish|need|intend|plan)\s+to\s+(?:buy|purchase)|i(?:'d| would)\s+like\s+to\s+(?:buy|purchase)|i(?:'ll| will| am going to)\s+(?:buy|purchase|take|have)|(?:buy|purchase)\s+(?:me\s+)?(?:a\s+|an\s+|the\s+|some\s+|\d+\s+)?\S+|i(?:'ll| will)\s+have\b)/i;
 // An unspecific request to shop should open the catalog, not demand an item first.
 if(/\b(?:buy|purchase|shop for|get|pick up)\s+(?:some\s+|a bit of\s+)?(?:gear|equipment|supplies|stuff|things|items|goods|wares)\b/i.test(text) && !/\b(?:where|who|which|find|look(?:ing)? for|search(?:ing)? for|place to buy)\b/i.test(text))return 'browse';
 // Browsing in a merchant scene may be phrased as casual roleplay rather than a catalog request.
 // Require shop-related wording or a direct 'what you have' inquiry: looking around town
 // for a craftsperson or investigating the surroundings must not open a storefront.
 if(/\b(?:look|looking|browse|browsing|have a look|take a look)\s+around\b[\s\S]{0,90}\b(?:see|check|find out|discover)\s+(?:what|which)\s+(?:you|you've|you have|the (?:shop|store|merchant))\s+(?:have|got|stock|carry|sell|offers?)\b/i.test(text)
   || /\b(?:look|looking|browse|browsing)\s+around\s+(?:the|your|this)\s+(?:shop|store|stall|wares|goods|inventory)\b/i.test(text)
   || /\b(?:see|check out|have a look at)\s+what\s+you\s+(?:have|got|stock|carry|sell)\b/i.test(text))return 'browse';
 // Returning to an in-world shop catalog is browsing, even without the exact
 // words "inventory" or "wares". Only use this inside a verified merchant scene.
 if(/\b(?:look|see|show|browse|check|view)\b[\s\S]{0,100}\b(?:again|list|things|items|goods|stock|inventory|wares|catalog)\b[\s\S]{0,90}\b(?:sell|selling|have|stock|carry|available)\b/i.test(text)||
    /\b(?:look|see|show|browse|check|view)\b[\s\S]{0,90}\b(?:list|stock|inventory|wares|catalog)\b/i.test(text))return 'browse';
 // Natural first-person shop browsing still needs the catalog invitation, not DM stock prose.
 if(/^i\s+(?:(?:want|would like|plan|intend|am going)\s+to\s+)?(?:see|look at|check out|look over|inspect)\s+what\s+(?:they|you|the (?:merchant|shopkeeper|store|shop))\s+(?:have|has|got|stock|carry|sell)\b[.!?]*$/i.test(text))return 'browse';
 if(isMerchantBrowseRequest(text)||/^(?:can|could|may) i (?:see|view|look at) (?:your |the )?(?:merchandise|goods|wares|stock|inventory|items|catalog)\??$/i.test(text))return 'browse';
 if(/^(?:(?:not sure|i(?:'m| am) not sure|i don't know)[,.!? ]+)?(?:so[, ]+)?(?:what (?:do|have) you (?:have|got|carry|stock|sell)|what(?:'s| is) (?:available|for sale|in stock)|what have you got)(?:\s+(?:here|today|in stock))?[?.!]*$/i.test(text))return 'browse';
 if(seeking.test(text)&&(!explicitBuy.test(text)||/\b(?:where|who|which|how|find|look(?:ing)?|search|ask around|directions|recommend|know (?:of|where)|anywhere|someone|somewhere|go to|head to|visit)\b/i.test(text)))return 'find-service';
 if(service.test(text))return 'commission';
 if(isMerchantBrowseRequest(text))return 'browse';
 if(explicitBuy.test(text))return 'purchase';
 if(/\b(?:want|need|looking for|interested in)\b/i.test(text)&&!informational.test(text))return 'clarify';
 if(informational.test(text))return 'information';
 return 'conversation';
}
export function isMerchantPurchaseRequest(message:string):boolean {
 return classifyMerchantIntent(message)==='purchase';
}
export function isMerchantNegotiationRequest(message:string):boolean {return /\b(haggle|negotiate|discount|lower (?:the )?price|better price|persuade|bargain)\b/i.test(message);}
export function frontierMerchantContext(campaign:Campaign){
 if(campaign.adventureSession?.site!=='frontier'||campaign.adventureSession.status!=='exploring'||!campaign.characterIdentity)return null;
 const city=merchantCityContext(campaign);
 const merchant=campaign.merchantShopType??'general';
 const current=city?.currentStore;
 return {location:campaign.location,city,shop:current?.storeName??MERCHANT_LABELS[merchant],
  merchants:availableMerchants(settlementTier(campaign),campaign.location).map(type=>({
   type,name:knownMerchantStore(campaign,type)?.storeName??MERCHANT_LABELS[type],
   keeperName:knownMerchantStore(campaign,type)?.keeperName??null})),
  keeper:current?{name:current.keeperName,temperament:'Defined through DM roleplay; preserve their identity across the campaign.'}:null,
  items:cityMerchantTradeAvailable(campaign)||!city?merchantStock(campaign).map(item=>({
   id:item.id,name:item.name,costCp:item.costCp,packQuantity:item.packQuantity??1,
   remaining:remainingMerchantStock(campaign,item.id)})):[],
  walletCp:walletCopper(campaign.inventoryLedger?.currency),
  supplierOrders:(campaign.merchantSupplyOrders??[]).filter(order=>order.settlement===(campaign.location||'unknown').trim().toLowerCase()).map(order=>({
   id:order.id,itemId:order.itemId,quantity:order.quantity,status:order.status,readyAtMinutes:order.readyAtMinutes,
   ready:(campaign.elapsedMinutes??0)>=order.readyAtMinutes})),
  pendingSupplierQuote:campaign.pendingMerchantSupplyOrder?{itemId:campaign.pendingMerchantSupplyOrder.itemId,
   quantity:campaign.pendingMerchantSupplyOrder.quantity,unitCostCp:campaign.pendingMerchantSupplyOrder.unitCostCp,
   readyAtMinutes:campaign.pendingMerchantSupplyOrder.readyAtMinutes}:null,
  supplierRule:'A supplier order is offered only by the specialist who sells the requested item, with confirmation and in-game collection.',
  purchaseRule:'Each specialist only buys and sells its own category. A player must physically visit another shop before purchasing there. DM names are persistent. Purchases require explicit confirmation; never grant equipment or deduct gold from narration.'};
}
/** Enforce capacity against the authoritative campaign snapshot, not only the shop UI. */
function requireCarryingCapacity(campaign:Campaign,items:{itemId:string;quantity:number}[],costCp:number):void {
 const current=carriedWeight(campaign);
 const projected=purchaseWeightAfter(campaign,items,costCp);
 if(!projected||projected.capacity===null)throw Error('Cannot verify carrying capacity for this character.');
 if(current.unknown.length||projected.unknown.length)throw Error('Resolve unknown equipment weights before purchasing: '+projected.unknown.join(', '));
 if(projected.weight>projected.capacity+1e-8&&projected.weight>current.weight+1e-8)throw Error(`Purchase exceeds carrying capacity (${projected.weight.toFixed(1)} / ${projected.capacity} lb).`);
}
// Stock and cart quantities are individual units for these items.
const ammunitionPurchaseSteps = new Map([['arrows',20],['bolts',20],['bullets-firearm',10],['needles',50]]);

export function merchantPurchaseStep(itemId:string):number {
 return ammunitionPurchaseSteps.get(itemId)??1;
}

function requirePurchasePack(itemId:string,quantity:number):void {
 const step=merchantPurchaseStep(itemId);
 if(quantity%step!==0)throw Error(`This ammunition is sold in packs of ${step}.`);
}

export function buyFrontierItem(campaign:Campaign,itemId:string,quantity=1,now=new Date().toISOString()):Campaign{
 if(!campaign.characterIdentity||campaign.adventureSession?.site!=='frontier'||campaign.adventureSession.status!=='exploring')throw Error('The merchant is not available here.');
 if(!Number.isSafeInteger(quantity)||quantity<1)throw Error('Invalid purchase quantity.');
 if(settlementTier(campaign)==='city'&&fourCityFor(campaign.location)&&!cityMerchantTradeAvailable(campaign))throw Error('Visit a shop before purchasing equipment.');
 const item=merchantStock(campaign).find(i=>i.id===itemId);if(!item)throw Error('Item is not sold at this shop.');
 requirePurchasePack(itemId,quantity);
 if(quantity>remainingMerchantStock(campaign,itemId))throw Error('The merchant does not have enough stock.');
 const ledger=campaign.inventoryLedger;if(!ledger)throw Error('Campaign inventory is missing.');
 const denominations=[['PP',1000],['GP',100],['EP',50],['SP',10],['CP',1]] as const;
 const funds=denominations.reduce((sum,[coin,cp])=>sum+ledger.currency[coin]*cp,0);
 const approved=campaign.merchantDiscount?.itemId===itemId?campaign.merchantDiscount.percent:0;
 if(!Number.isInteger(approved)||approved<0||approved>20)throw Error('Invalid merchant discount.');
 const unitCost=item.costCp-Math.floor(item.costCp*approved/100);
 const cost=unitCost*quantity;if(!Number.isSafeInteger(cost)||cost>funds)throw Error('Not enough money for this purchase.');
 requireCarryingCapacity(campaign,[{itemId,quantity}],cost);
 let remaining=funds-cost;
 const currency={...ledger.currency};for(const [coin,cp] of denominations){currency[coin]=Math.floor(remaining/cp);remaining%=cp;}
 const gear=ledger.gear.map(i=>({...i}));
 const pack=equipmentPackContents(itemId);
 const additions=pack??[{item,quantity:item.packQuantity??1}];
 for(const entry of additions){
  const owned=gear.find(i=>i.name===entry.item.name);
  const granted=quantity*entry.quantity;
  if(owned)owned.quantity+=granted;else gear.push({name:entry.item.name,quantity:granted});
 }
 return {...campaign,merchantStockRemaining:{...campaign.merchantStockRemaining,[merchantStockKeyForCampaign(campaign,campaign.merchantShopType??merchantForItem(campaign,itemId)??'general',itemId)]:remainingMerchantStock(campaign,itemId)-quantity},merchantStockRestockedAt:{...campaign.merchantStockRestockedAt,[merchantStockKeyForCampaign(campaign,campaign.merchantShopType??merchantForItem(campaign,itemId)??'general',itemId)]:(()=>{const key=merchantStockKeyForCampaign(campaign,campaign.merchantShopType??merchantForItem(campaign,itemId)??'general',itemId);const legacy=merchantStockKey(settlementTier(campaign),campaign.merchantShopType??merchantForItem(campaign,itemId)??'general',itemId);const interval=merchantRestockIntervalMinutes(settlementTier(campaign),itemId);const last=campaign.merchantStockRestockedAt?.[key]??campaign.merchantStockRestockedAt?.[legacy]??0;const elapsed=Math.max(0,campaign.elapsedMinutes??0);return settlementTier(campaign)==='traveling'||elapsed<last+interval?last:last+Math.floor((elapsed-last)/interval)*interval;})()},merchantDiscount:undefined,inventoryLedger:{currency,gear},updatedAt:now,journal:[...campaign.journal,{id:crypto.randomUUID(),kind:'system',text:`Purchased ${quantity} × ${item.name} at the Frontier Village shop for ${formatFrontierPrice(cost)}.`,createdAt:now}]};
}

/** Conservative local purchase-intent extraction; never infer an item from free-form DM prose. */
export function parseFrontierPurchase(message:string):{itemId:string;quantity:number}|null {
 const request=isMerchantPurchaseRequest(message);
 if(!request)return null;
 const matches=frontierShopStock.filter(item=>{
  if(item.id==='bullets-sling'&&/\b(?:sling bullets?|bullets? for (?:my |a )?sling|bullets?,? sling)\b/i.test(message))return true;
  if(item.id==='bolts'&&/\bcrossbow bolts?\b/i.test(message))return true;
  const name=item.name.replace(/\s*\(20\)$/,'').replace(/[.*+?^\$()|[\]{}]/g,'\\$&');
  return new RegExp('\\b'+name+'s?\\b','i').test(message);
 });
 if(matches.length!==1)return null;
 const match=/\b(\d{1,3})\s*(?:x|×|of)?\s*/i.exec(message);
 const step=merchantPurchaseStep(matches[0].id);
 const packMatch=/\b(\d{1,3})\s+(?:packs?|bundles?)\b/i.exec(message);
 const quantity=packMatch?Number(packMatch[1])*step:match?Number(match[1]):step;
 if(!Number.isSafeInteger(quantity)||quantity<1)return null;
 return {itemId:matches[0].id,quantity};
}

export function prepareMerchantPurchase(campaign:Campaign,itemId:string,quantity:number,id:string):Campaign {
 if(campaign.pendingMerchantPurchase)throw Error('Confirm or cancel the existing purchase first.');
 if(!Number.isSafeInteger(quantity)||quantity<1)throw Error('Invalid purchase quantity.');
 if(settlementTier(campaign)==='city'&&fourCityFor(campaign.location)&&!cityMerchantTradeAvailable(campaign))throw Error('Visit the appropriate shop first.');
 const item=merchantStock(campaign).find(i=>i.id===itemId);
 if(!item)throw Error('The merchant does not stock that item.');
 if(campaign.adventureSession?.site!=='frontier'||campaign.adventureSession.status!=='exploring')throw Error('You are not at the general store.');
 requirePurchasePack(itemId,quantity);
 if(quantity>remainingMerchantStock(campaign,itemId))throw Error('The merchant does not have enough stock.');
 const unitCost=merchantUnitCost(campaign,item);
 if(walletCopper(campaign.inventoryLedger?.currency)<unitCost*quantity)throw Error('Insufficient gold.');
 requireCarryingCapacity(campaign,[{itemId,quantity}],unitCost*quantity);
 return {...campaign,pendingMerchantPurchase:{id,itemId,quantity,unitCostCp:unitCost}};
}
export type MerchantCartLine={itemId:string;quantity:number;unitCostCp:number};
export function prepareMerchantCart(campaign:Campaign,items:{itemId:string;quantity:number}[],id:string):Campaign {
 if(campaign.pendingMerchantPurchase)throw Error('Finish the existing purchase first.');
 if(!items.length||items.length>merchantStock(campaign).length||new Set(items.map(x=>x.itemId)).size!==items.length)throw Error('Invalid cart.');
 const lines:MerchantCartLine[]=[];
 for(const {itemId,quantity} of items){
  const prepared=prepareMerchantPurchase(campaign,itemId,quantity,id);
  const pending=prepared.pendingMerchantPurchase!;
  lines.push({itemId,quantity,unitCostCp:pending.unitCostCp});
 }
 if(lines.some(line=>!Number.isSafeInteger(line.unitCostCp*line.quantity))||!Number.isSafeInteger(lines.reduce((sum,line)=>sum+line.unitCostCp*line.quantity,0)))throw Error('Invalid purchase total.');
 if(lines.reduce((sum,line)=>sum+line.unitCostCp*line.quantity,0)>walletCopper(campaign.inventoryLedger?.currency))throw Error('Insufficient money.');
 requireCarryingCapacity(campaign,lines.map(({itemId,quantity})=>({itemId,quantity})),lines.reduce((sum,line)=>sum+line.unitCostCp*line.quantity,0));
 return {...campaign,pendingMerchantPurchase:{id,itemId:lines[0].itemId,quantity:lines[0].quantity,unitCostCp:lines[0].unitCostCp,lines}};
}
/** Four Keeps house-rule negotiation: DCs are authoritative and never narrated. */
export function merchantDiscountDC(percent:number,adjustment=0):number {
 if(!Number.isFinite(percent)||percent<=0||percent>20||!Number.isInteger(adjustment)||Math.abs(adjustment)>5)throw Error('Discount outside negotiable limits.');
 return (percent<=5?10:percent<=10?15:percent<=15?20:25)+adjustment;
}
export function beginCartNegotiation(campaign:Campaign,percent:number,token:string,adjustment=0):Campaign {
 const pending=campaign.pendingMerchantPurchase;
 if(!pending||!token||campaign.merchantCartNegotiation?.attempted)throw Error('This order cannot be renegotiated.');
 const dc=merchantDiscountDC(percent,adjustment);
 return {...campaign,merchantCartNegotiation:{purchaseId:pending.id,percent,dc,attempted:true,checkToken:token}};
}
export function resolveCartNegotiation(campaign:Campaign,token:string,total:number):Campaign {
 const offer=campaign.merchantCartNegotiation,pending=campaign.pendingMerchantPurchase;
 if(!offer||!pending||offer.purchaseId!==pending.id||offer.checkToken!==token||offer.resolved||!Number.isFinite(total))throw Error('No matching unresolved merchant negotiation.');
 const success=total>=offer.dc;
 if(!success)return {...campaign,merchantCartNegotiation:{...offer,resolved:true,success:false}};
 const original=pending.lines??[{itemId:pending.itemId,quantity:pending.quantity,unitCostCp:pending.unitCostCp}];
 const lines=original.map(line=>{
  const item=merchantStock(campaign).find(x=>x.id===line.itemId);
  if(!item)throw Error('Merchant item unavailable.');
  return {...line,unitCostCp:item.costCp-Math.floor(item.costCp*offer.percent/100)};
 });
 return {...campaign,pendingMerchantPurchase:{...pending,itemId:lines[0].itemId,quantity:lines[0].quantity,unitCostCp:lines[0].unitCostCp,lines},merchantCartNegotiation:{...offer,resolved:true,success:true}};
}
export function settleMerchantPurchase(campaign:Campaign,id:string,confirmed:boolean):Campaign {
 const pending=campaign.pendingMerchantPurchase;
 if(!pending||pending.id!==id)throw Error('No matching pending purchase.');
 if((campaign.completedMerchantPurchaseIds??[]).includes(id))throw Error('Purchase already completed.');
 if(campaign.merchantCartNegotiation?.purchaseId===id&&!campaign.merchantCartNegotiation.resolved)throw Error('Complete the negotiation roll before checkout.');
 if(!confirmed)return {...campaign,pendingMerchantPurchase:undefined,merchantCartNegotiation:undefined};
 const item=merchantStock(campaign).find(i=>i.id===pending.itemId);
 const discount=campaign.merchantCartNegotiation?.purchaseId===pending.id&&campaign.merchantCartNegotiation.success?campaign.merchantCartNegotiation.percent:campaign.merchantDiscount?.itemId===pending.itemId?campaign.merchantDiscount.percent:0;
 if(!item||item.costCp-Math.floor(item.costCp*discount/100)!==pending.unitCostCp)throw Error('Merchant price changed; request a new quote.');
 const lines=pending.lines??[{itemId:pending.itemId,quantity:pending.quantity,unitCostCp:pending.unitCostCp}];
 // Validate the complete cart against the same authoritative snapshot before any mutation.
 // A failed line must not partially debit funds, stock, or inventory.
 if(!lines.length||new Set(lines.map(line=>line.itemId)).size!==lines.length)throw Error('Invalid pending cart.');
 let total=0;
 for(const line of lines){
  if(!Number.isSafeInteger(line.quantity)||line.quantity<1)throw Error('Invalid purchase quantity.');
  const listed=merchantStock(campaign).find(item=>item.id===line.itemId);
  const discount=campaign.merchantCartNegotiation?.purchaseId===pending.id&&campaign.merchantCartNegotiation.success?campaign.merchantCartNegotiation.percent:campaign.merchantDiscount?.itemId===line.itemId?campaign.merchantDiscount.percent:0;
  if(!listed||listed.costCp-Math.floor(listed.costCp*discount/100)!==line.unitCostCp)throw Error('Merchant price changed; request a new quote.');
  if(line.quantity>remainingMerchantStock(campaign,line.itemId))throw Error('The merchant does not have enough stock.');
  total+=line.quantity*line.unitCostCp;
  if(!Number.isSafeInteger(total))throw Error('Invalid purchase total.');
 }
 if(total>walletCopper(campaign.inventoryLedger?.currency))throw Error('Insufficient money.');
 requireCarryingCapacity(campaign,lines.map(({itemId,quantity})=>({itemId,quantity})),total);
 let bought=campaign;
 for(const line of lines){
  const item=merchantStock(campaign).find(i=>i.id===line.itemId);
  const discount=campaign.merchantCartNegotiation?.purchaseId===pending.id&&campaign.merchantCartNegotiation.success?campaign.merchantCartNegotiation.percent:bought.merchantDiscount?.itemId===line.itemId?bought.merchantDiscount.percent:0;
  if(!item||item.costCp-Math.floor(item.costCp*discount/100)!==line.unitCostCp)throw Error('Merchant price changed; request a new quote.');
  bought=buyFrontierItem({...bought,merchantDiscount:discount?{itemId:line.itemId,percent:discount,approvalId:pending.id}:undefined},line.itemId,line.quantity);
 }
 return {...bought,pendingMerchantPurchase:undefined,merchantCartNegotiation:undefined,completedMerchantPurchaseIds:[...(campaign.completedMerchantPurchaseIds??[]),id]};
}

export function beginMerchantNegotiation(campaign:Campaign,itemId:string,checkToken:string,skill:string):Campaign {
 if(!['Persuasion','Deception','Intimidation'].includes(skill)||!checkToken||!campaign.pendingCheck||campaign.pendingCheck.token!==checkToken)throw Error('A valid social skill check is required.');
 if(!frontierShopStock.some(item=>item.id===itemId&&remainingMerchantStock(campaign,itemId)>0))throw Error('The merchant has none to negotiate.');
 if(campaign.pendingMerchantPurchase||campaign.pendingMerchantNegotiation)throw Error('Finish the existing merchant action.');
 if(campaign.adventureSession?.site!=='frontier'||campaign.adventureSession.status!=='exploring')throw Error('Merchant not available.');
 return {...campaign,pendingMerchantNegotiation:{itemId,checkToken}};
}
export function resolveMerchantNegotiation(campaign:Campaign,token:string,success:boolean,total:number):Campaign {
 const pending=campaign.pendingMerchantNegotiation;
 if(!pending||pending.checkToken!==token||!Number.isFinite(total))throw Error('No matching negotiation check.');
 const cleared={...campaign,pendingMerchantNegotiation:undefined};
 if(!success||remainingMerchantStock(campaign,pending.itemId)<1)return cleared;
 // Fixed, deterministic terms: successful check earns 10%, exceptional total >=20 earns 20%.
 return approveMerchantDiscount(cleared,pending.itemId,total>=20?20:10,token);
}
export function approveMerchantDiscount(campaign:Campaign,itemId:string,percent:number,approvalId:string):Campaign {
 if(!frontierShopStock.some(item=>item.id===itemId)||!Number.isInteger(percent)||percent<0||percent>20||!approvalId)throw Error('Invalid merchant negotiation approval.');
 if(campaign.pendingMerchantPurchase)throw Error('Finish the pending purchase before negotiating.');
 if(campaign.adventureSession?.site!=='frontier'||campaign.adventureSession.status!=='exploring')throw Error('Merchant not available.');
 return {...campaign,merchantDiscount:{itemId,percent,approvalId}};
}

/** Mundane resale uses the 2024 half-price equipment rule, rounded down to copper. */
export function merchantResaleOffer(campaign:Campaign,itemName:string,quantity:number,merchant:MerchantType=campaign.merchantShopType??'general'):{itemId:string;quantity:number;proceedsCp:number;equipped:boolean}{
 if(!campaign.characterIdentity||campaign.adventureSession?.site!=='frontier'||campaign.adventureSession.status!=='exploring'||!campaign.merchantShopOpen)throw Error('A merchant must be open to sell equipment.');
 if(!availableMerchants(settlementTier(campaign),campaign.location).includes(merchant))throw Error('That merchant is not available here.');
 if(settlementTier(campaign)==='city'&&fourCityFor(campaign.location)&&(!cityMerchantTradeAvailable(campaign)||campaign.merchantShopType!==merchant))
  throw Error('Visit this specialist shop before selling equipment.');
 if(!Number.isSafeInteger(quantity)||quantity<1)throw Error('Invalid sale quantity.');
 const item=OFFICIAL_EQUIPMENT_2024.find(i=>i.name.toLowerCase()===itemName.toLowerCase());
 if(!item||isMagic(item)||item.id==='potion-of-healing'||equipmentPackContents(item.id))throw Error('This item cannot be sold as ordinary equipment. Magic items require a DM-led buyer or quest.');
 if(fourCityFor(campaign.location)?
   !merchantCatalogFor(settlementTier(campaign),merchant,campaign.location).some(x=>x.id===item.id):
   merchant!=='general'&&merchant!=='trader'&&merchantTypeForItem(item)!==merchant)
  throw Error('This merchant does not buy that kind of equipment.');
 const owned=campaign.inventoryLedger?.gear.find(i=>i.name.toLowerCase()===item.name.toLowerCase());
 if(!owned||owned.quantity<quantity)throw Error('Not enough items in inventory to sell.');
 const equipped=Object.values(campaign.encounterLoadout??{}).includes(item.id);
 const proceedsCp=Math.floor(item.costCp*quantity/2);
 if(!Number.isSafeInteger(proceedsCp)||proceedsCp<0)throw Error('Invalid resale value.');
 return {itemId:item.id,quantity,proceedsCp,equipped};
}
/** Pure transaction: all validation precedes changes; caller persists the resulting campaign atomically. */
export function sellMerchantEquipment(campaign:Campaign,itemName:string,quantity:number,merchant:MerchantType=campaign.merchantShopType??'general',confirmEquipped=false):Campaign{
 const offer=merchantResaleOffer(campaign,itemName,quantity,merchant);
 if(offer.equipped&&!confirmEquipped)throw Error('Equipped item: confirm unequipping and selling it first.');
 const ledger=campaign.inventoryLedger!;
 const funds=walletCopper(ledger.currency)+offer.proceedsCp;
 if(!Number.isSafeInteger(funds))throw Error('Wallet would overflow.');
 let remaining=funds;
 const currency={...ledger.currency};
 for(const [denomination,value] of [['PP',1000],['GP',100],['EP',50],['SP',10],['CP',1]] as const){currency[denomination]=Math.floor(remaining/value);remaining%=value;}
 const gear=ledger.gear.map(g=>({...g}));
 const existing=gear.find(g=>g.name.toLowerCase()===itemName.toLowerCase())!;
 existing.quantity-=quantity;
 if(existing.quantity===0)gear.splice(gear.indexOf(existing),1);
 const encounterLoadout={...campaign.encounterLoadout};
 if(offer.equipped){for(const key of ['weaponId','offhandWeaponId','armorId','shieldId'] as const){if(encounterLoadout[key]===offer.itemId){if(key==='armorId')encounterLoadout.armorId='';else delete encounterLoadout[key];}}}
 if(!encounterLoadout.weaponId&&encounterLoadout.offhandWeaponId)encounterLoadout.offhandWeaponId='';
 const combatKey=({dagger:'daggers',arrows:'arrows',caltrops:'caltrops','ball-bearings':'ballBearings'} as const)[offer.itemId as 'dagger'|'arrows'|'caltrops'|'ball-bearings'];
 const equipment=campaign.equipment?{...campaign.equipment}:undefined;
 if(equipment&&combatKey)equipment[combatKey]=Math.max(0,equipment[combatKey]-quantity);
 return {...campaign,inventoryLedger:{...ledger,currency,gear},encounterLoadout,...(equipment?{equipment}:{})};
}

/** A DM/quest grants a single-use, item-specific buyer authorization. No open-market magic resale. */
export function authorizeQuestMagicSale(campaign:Campaign, approval:{buyer:string;questId:string;itemName:string;quantity:number;proceedsCp:number;approvalId:string}):Campaign {
 if(!campaign.characterIdentity || !campaign.inventoryLedger)throw Error('An active character and inventory are required.');
 if(campaign.adventureSession?.site!=='frontier'||campaign.adventureSession.status!=='exploring')throw Error('A live adventure buyer is required.');
 if(campaign.magicSaleAuthorization)throw Error('Resolve the existing magic sale first.');
 if(!approval.buyer.trim()||!approval.questId.trim()||!approval.approvalId.trim())throw Error('A named buyer, quest and DM approval are required.');
 if(!campaign.journal?.some(entry=>entry.kind==='dm'&&entry.id===approval.approvalId&&entry.text.includes(approval.questId)&&entry.text.includes(approval.buyer)&&entry.text.includes(approval.itemName)))throw Error('The DM must establish this quest buyer and exact sale in the adventure journal.');
 if(campaign.completedMagicSales?.includes(approval.approvalId))throw Error('This approval has already been used.');
 if(!Number.isSafeInteger(approval.quantity)||approval.quantity<1||!Number.isSafeInteger(approval.proceedsCp)||approval.proceedsCp<0)throw Error('Invalid magic sale terms.');
 if(!MAGIC_ITEMS.some(item=>item.name.toLowerCase()===approval.itemName.toLowerCase()))throw Error('Not a recognized magic item.');
 const owned=campaign.inventoryLedger.gear.find(item=>item.name.toLowerCase()===approval.itemName.toLowerCase());
 if(!owned||owned.quantity<approval.quantity)throw Error('Not enough magic items in inventory.');
 return {...campaign,magicSaleAuthorization:{...approval}};
}
export function completeQuestMagicSale(campaign:Campaign,approvalId:string):Campaign {
 const approval=campaign.magicSaleAuthorization;
 if(!approval||approval.approvalId!==approvalId||campaign.completedMagicSales?.includes(approvalId))throw Error('No valid unused DM-approved magic sale.');
 const ledger=campaign.inventoryLedger;
 if(!ledger)throw Error('Inventory missing.');
 const owned=ledger.gear.find(item=>item.name.toLowerCase()===approval.itemName.toLowerCase());
 if(!owned||owned.quantity<approval.quantity)throw Error('Not enough magic items in inventory.');
 const funds=walletCopper(ledger.currency)+approval.proceedsCp;
 if(!Number.isSafeInteger(funds))throw Error('Wallet would overflow.');
 let remaining=funds;
 const currency={...ledger.currency};
 for(const [denomination,value] of [['PP',1000],['GP',100],['EP',50],['SP',10],['CP',1]] as const){currency[denomination]=Math.floor(remaining/value);remaining%=value;}
 const gear=ledger.gear.map(item=>({...item}));
 const entry=gear.find(item=>item.name.toLowerCase()===approval.itemName.toLowerCase())!;
 entry.quantity-=approval.quantity;
 if(entry.quantity===0)gear.splice(gear.indexOf(entry),1);
 const magicEquipment=forgetSoldMagicEquipment(campaign,entry.name,entry.quantity);
 return {...campaign,inventoryLedger:{...ledger,currency,gear},...(magicEquipment?{magicEquipment}:{}),magicSaleAuthorization:undefined,completedMagicSales:[...(campaign.completedMagicSales??[]),approvalId]};
}

/** Explicit DM journal offer. No price inference or player-authored messages. */
export function pendingQuestMagicOffer(campaign:Campaign):Campaign['magicSaleAuthorization'] {
 if(campaign.magicSaleAuthorization)return campaign.magicSaleAuthorization;
 for(const entry of [...(campaign.journal??[])].reverse()){
  if(entry.kind!=='dm'||campaign.completedMagicSales?.includes(entry.id))continue;
  const match=entry.text.match(/Magic-item buyer:\s*([^;\n]+);\s*quest:\s*([^;\n]+);\s*item:\s*([^;\n]+);\s*quantity:\s*(\d+);\s*offer:\s*(\d+)\s*CP\b/i);
  if(!match)continue;
  const [,buyer,questId,itemName,quantity,proceedsCp]=match;
  try{return authorizeQuestMagicSale(campaign,{buyer:buyer.trim(),questId:questId.trim(),itemName:itemName.trim(),quantity:Number(quantity),proceedsCp:Number(proceedsCp),approvalId:entry.id}).magicSaleAuthorization;}catch{continue;}
 }
 return undefined;
}
