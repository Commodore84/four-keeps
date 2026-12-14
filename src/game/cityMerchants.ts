import {mergeWorld} from './world';
import type {Campaign} from './campaign';
import type {MerchantType} from './frontierShop';

export const FOUR_CITY_STORES={
 Dasahi:['general','outfitter','apothecary','arcanist'],
 "Chasha'r":['general','outfitter','apothecary','arcanist'],
 Miwillia:['general','outfitter','apothecary'],
 Ancolo:['general','outfitter']
} as const satisfies Record<string,readonly MerchantType[]>;
export type FourCity=keyof typeof FOUR_CITY_STORES;
export type NamedMerchant={city:FourCity;type:MerchantType;storeName:string;keeperName:string};
const normalize=(s:string)=>s.toLowerCase().replace(/[^a-z0-9]/g,'');
export function fourCityFor(location:string):FourCity|null{
 const normalized=String(location??'').toLowerCase().replace(/[’']/g,'');
 return (Object.keys(FOUR_CITY_STORES) as FourCity[]).find(city=>{
  const name=city.toLowerCase().replace(/[’']/g,'');
  return new RegExp('(?:^|[^a-z])'+name+'(?:$|[^a-z])','i').test(normalized);
 })??null;
}
export function cityStoreTypes(location:string):MerchantType[]|null{
 const city=fourCityFor(location);
 return city?[...FOUR_CITY_STORES[city]]:null;
}
export function merchantStoreId(city:FourCity,type:MerchantType){return normalize(city)+':'+type;}
export function knownMerchantStore(campaign:Campaign,type:MerchantType=campaign.merchantShopType??'general'):NamedMerchant|undefined{
 const city=fourCityFor(campaign.location);
 return city?campaign.merchantStores?.[merchantStoreId(city,type)]:undefined;
}
export function validateMerchantStores(stores:unknown):boolean{
 if(stores===undefined)return true;
 if(!stores||typeof stores!=='object'||Array.isArray(stores)||Object.keys(stores).length>16)return false;
 const unique=new Set<string>();
 return Object.entries(stores).every(([key,value])=>{
  if(!value||typeof value!=='object'||Array.isArray(value))return false;
  const row=value as NamedMerchant;
  if(!row.city||!row.type||!cityStoreTypes(row.city)?.includes(row.type)||
    key!==merchantStoreId(row.city,row.type)||typeof row.storeName!=='string'||typeof row.keeperName!=='string'||
    !/^[\p{L}\p{N}][\p{L}\p{N} ’'.,&-]{2,68}$/u.test(row.storeName)||
    !/^[\p{L}\p{N}][\p{L}\p{N} ’'.-]{1,58}$/u.test(row.keeperName))return false;
  const identity=normalize(row.storeName);
  if(unique.has(identity))return false;
  unique.add(identity);return true;
 });
}
/** Only the DM may establish the storefront and its owner, once per campaign.
 * A later visit to an established shop never renames it.
 */
export function recordMerchantVisit(campaign:Campaign,visit:unknown):Campaign{
 if(visit===null||visit===undefined)return campaign;
 const city=fourCityFor(campaign.location);
 if(!city||!visit||typeof visit!=='object'||Array.isArray(visit))throw Error('Shop visit does not match a supported city.');
 const v=visit as Partial<NamedMerchant>;
 if(typeof v.type!=='string'||!FOUR_CITY_STORES[city].some(t=>t===v.type))
  throw Error('This city does not have that kind of shop.');
 const key=merchantStoreId(city,v.type as MerchantType),known=campaign.merchantStores?.[key];
 if(known){
  if((v.storeName&&v.storeName!==known.storeName)||(v.keeperName&&v.keeperName!==known.keeperName))
   throw Error('This shop and proprietor already have established names.');
 }else if(typeof v.storeName!=='string'||typeof v.keeperName!=='string'){
  throw Error('The DM must name a new shop and its proprietor.');
 }
 const stores=known?campaign.merchantStores??{}:{...campaign.merchantStores,[key]:{
  city,type:v.type as MerchantType,storeName:v.storeName!,keeperName:v.keeperName!}};
 if(!validateMerchantStores(stores))throw Error('Merchant name conflicts with another shop or is invalid.');
 const shop=stores[key];
 // A confirmed visit is a durable journal discovery. Record both the
 // proprietor (People) and the storefront (Places), not just the shop UI state.
 // Re-visiting merges these identities rather than adding duplicates.
 const world=mergeWorld(campaign.world,{
  npcs:[{name:shop.keeperName,role:shop.type==='outfitter'?'Outfitter':shop.type,
    location:city,relationship:'Neutral',notes:['Works at '+shop.storeName,'Proprietor of '+shop.storeName]}],
  places:[{name:shop.storeName,description:shop.type==='general'?'General store':shop.type==='outfitter'?'Outfitter':shop.type==='apothecary'?'Apothecary':'Arcane supplier',
    notes:['Located in '+city,'Proprietor: '+shop.keeperName]}]
 });
 const knownNpcNames=[...new Set([...(campaign.knownNpcNames??[]),shop.keeperName])].slice(-60);
 return {...campaign,merchantStores:stores,world,knownNpcNames,
  merchantShopOpen:false,merchantBrowseOffer:true,
  merchantShopType:v.type as MerchantType,merchantConversation:{location:campaign.location,site:'frontier',
  active:true,shopType:v.type as MerchantType,lastOfferDmId:undefined}};
}
export function activeCityMerchant(campaign:Campaign):boolean{
 if(campaign.merchantSettlementTier==='traveling'||!fourCityFor(campaign.location))return true;
 const active=campaign.merchantConversation;
 return !!(active?.active&&active.location===campaign.location&&active.shopType&&campaign.merchantShopType===active.shopType&&
  knownMerchantStore(campaign,active.shopType));
}
/** The explicit Browse Shop action authorizes the current specialty even when
 * the DM has not supplied persistent shop/keeper names yet. The separate
 * named-merchant rule still controls the world ledger. Never open a shop here.
 */
export function cityMerchantTradeAvailable(campaign:Campaign):boolean{
 if(activeCityMerchant(campaign))return true;
 const city=fourCityFor(campaign.location);
 return !!(city&&campaign.merchantShopOpen===true&&campaign.characterIdentity&&
   campaign.adventureSession?.site==='frontier'&&
   campaign.adventureSession.status==='exploring'&&
   campaign.merchantShopType&&FOUR_CITY_STORES[city].some(type=>type===campaign.merchantShopType));
}
export function merchantCityContext(campaign:Campaign){
 const city=campaign.merchantSettlementTier==='traveling'?null:fourCityFor(campaign.location);
 if(!city)return null;
 return {city,availableTypes:cityStoreTypes(city),knownStores:Object.values(campaign.merchantStores??{})
  .filter(x=>x.city===city).map(x=>({type:x.type,storeName:x.storeName,keeperName:x.keeperName})),
  currentStore:activeCityMerchant(campaign)?knownMerchantStore(campaign,campaign.merchantConversation!.shopType):null};
}
