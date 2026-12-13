import {describe,it,expect} from 'vitest';
import {newCampaign,isCampaign} from './campaign';
import {beginAdventureSession} from './adventureSession';
import {FOUR_CITY_STORES,cityStoreTypes,merchantStoreId,recordMerchantVisit,knownMerchantStore,activeCityMerchant,merchantCityContext} from './cityMerchants';
import {merchantCatalogFor,merchantStock,merchantResaleOffer,sellMerchantEquipment,prepareMerchantCart,settleMerchantPurchase,remainingMerchantStock} from './frontierShop';

function fixture(location='Dasahi'){
 const c=newCampaign('Shop discovery','shop-discovery');
 const started=beginAdventureSession({...c,location,merchantSettlementTier:'city' as const,
  characterIdentity:{name:'Nighthawk',speciesId:'elf',backgroundId:'criminal',classId:'rogue',draftId:'draft',pronouns:'',appearance:'',personality:'',backstory:''},
  inventoryLedger:{currency:{GP:100,SP:0,CP:0,EP:0,PP:0},gear:[{name:'Dagger',quantity:1},{name:'Rope',quantity:1}]}
 });
 return {...started,location};
}
function visit(c:ReturnType<typeof fixture>,type:'general'|'outfitter'|'apothecary'|'arcanist',name:string,keeper:string){
 return recordMerchantVisit(c,{type,storeName:name,keeperName:keeper});
}
describe('four independent city merchant identities',()=>{
 it('establishes the approved specialist distribution in all four cities',()=>{
  expect(Object.keys(FOUR_CITY_STORES)).toEqual(['Dasahi',"Chasha'r",'Miwillia','Ancolo']);
  expect(cityStoreTypes('Dasahi')).toEqual(['general','outfitter','apothecary','arcanist']);
  expect(cityStoreTypes('Chasha’r')).toEqual(['general','outfitter','apothecary','arcanist']);
  expect(cityStoreTypes('Miwillia')).toEqual(['general','outfitter','apothecary']);
  expect(cityStoreTypes('Ancolo')).toEqual(['general','outfitter']);
  expect(cityStoreTypes('Dasahi — Market District')).toEqual(['general','outfitter','apothecary','arcanist']);
  expect(cityStoreTypes('Chasha’r — East Gate')).toEqual(['general','outfitter','apothecary','arcanist']);
  expect(cityStoreTypes('Frontier Village')).toBeNull();
 });
 it('lets the DM establish distinct names once, then preserves them across visits, travel and JSON saves',()=>{
  const initial=fixture();
  expect(activeCityMerchant(initial)).toBe(false);
  const first=visit(initial,'general','The Copperspoon','Neris Wold');
  expect(knownMerchantStore(first)?.storeName).toBe('The Copperspoon');
  expect(activeCityMerchant(first)).toBe(true);
  expect(first.merchantBrowseOffer).toBe(true);
  expect(first.world?.npcs.some(n=>n.name==='Neris Wold'&&n.notes.includes('Works at The Copperspoon'))).toBe(true);
  expect(first.knownNpcNames).toContain('Neris Wold');
  const reentered=recordMerchantVisit(first,{type:'general',storeName:'The Copperspoon',keeperName:'Neris Wold'});
  expect(reentered.merchantStores).toEqual(first.merchantStores);
  expect(()=>recordMerchantVisit(first,{type:'general',storeName:'Changed Again',keeperName:'Neris Wold'})).toThrow('established names');
  expect(()=>recordMerchantVisit(first,{type:'outfitter',storeName:'The Copperspoon',keeperName:'Somebody Else'})).toThrow('conflicts');
  const city=recordMerchantVisit({...first,location:'Chasha’r'}, {type:'outfitter',storeName:'The Golden Anvil',keeperName:'Harl Mesk'});
  expect(city.merchantStores?.[merchantStoreId('Dasahi','general')].keeperName).toBe('Neris Wold');
  expect(city.merchantStores?.[merchantStoreId("Chasha'r",'outfitter')].keeperName).toBe('Harl Mesk');
  expect(merchantCityContext(city)?.currentStore?.storeName).toBe('The Golden Anvil');
  expect(isCampaign(JSON.parse(JSON.stringify(city)))).toBe(true);
  const back={...city,location:'Dasahi',merchantShopType:'general' as const,
   merchantConversation:{location:'Dasahi',site:'frontier',active:true,shopType:'general' as const}};
  expect(knownMerchantStore(back)?.storeName).toBe('The Copperspoon');
 });
 it('does not allow imaginary city shops or player-created inventory by switching merchant type',()=>{
  expect(()=>visit(fixture('Ancolo'),'apothecary','False Apothecary','Fake Owner')).toThrow('does not have');
  const c=visit(fixture(),'general','The Copperspoon','Neris Wold');
  expect(()=>prepareMerchantCart({...c,merchantShopType:'outfitter'},[{itemId:'dagger',quantity:1}],'fake-shop')).toThrow('Visit');
  expect(()=>merchantResaleOffer({...c,merchantShopOpen:true},'Dagger',1)).toThrow('does not buy');
  expect(()=>prepareMerchantCart(c,[{itemId:'dagger',quantity:1}],'wrong-store')).toThrow('does not stock');
 });
});
describe('city-specific catalogs, buying and selling',()=>{
 it('keeps weapons, armor and ammunition only at outfitters, not at city general stores',()=>{
  for(const city of Object.keys(FOUR_CITY_STORES)){
   const general=merchantCatalogFor('city','general',city);
   const outfit=merchantCatalogFor('city','outfitter',city);
   expect(general.some(item=>item.id==='dagger')).toBe(false);
   expect(general.some(item=>item.id==='arrows')).toBe(false);
   expect(outfit.some(item=>item.id==='dagger')).toBe(true);
   expect(outfit.some(item=>item.id==='arrows')).toBe(true);
   expect(general.some(item=>item.id==='rope')).toBe(true);
   expect(outfit.some(item=>item.id==='rope')).toBe(false);
  }
 });
 it('restricts potions to apothecaries, except basic medicine in Ancolo',()=>{
  for(const city of ['Dasahi',"Chasha'r",'Miwillia']){
   expect(merchantCatalogFor('city','apothecary',city).some(i=>i.id==='potion-of-healing')).toBe(true);
   expect(merchantCatalogFor('city','general',city).some(i=>i.id==='potion-of-healing')).toBe(false);
  }
  expect(merchantCatalogFor('city','general','Ancolo').some(i=>i.id==='potion-of-healing')).toBe(true);
  expect(merchantCatalogFor('city','arcanist','Miwillia')).toHaveLength(0);
 });
 it('enforces categories on both sale and purchase without changing other shops stocks',()=>{
  const base=fixture();
  const general=visit(base,'general','The Copperspoon','Neris Wold');
  const stocked=merchantStock(general).map(i=>i.id);
  expect(stocked).toContain('rope');
  expect(stocked).not.toContain('dagger');
  const sold=sellMerchantEquipment({...general,merchantShopOpen:true},'Rope',1);
  expect(sold.inventoryLedger?.gear.some(i=>i.name==='Rope')).toBe(false);
  const outfit=recordMerchantVisit(sold,{type:'outfitter',storeName:'Brass and Briar',keeperName:'Harl Mesk'});
  const offer=prepareMerchantCart(outfit,[{itemId:'dagger',quantity:1}],'outfit-order');
  const bought=settleMerchantPurchase(offer,'outfit-order',true);
  expect(bought.inventoryLedger?.gear.find(i=>i.name==='Dagger')?.quantity).toBe(2);
  expect(remainingMerchantStock(bought,'rope','general')).toBe(remainingMerchantStock(outfit,'rope','general'));
  expect(()=>sellMerchantEquipment({...bought,merchantShopOpen:true},'Rope',1)).toThrow();
  expect(merchantCityContext(bought)?.currentStore?.keeperName).toBe('Harl Mesk');
 });
});
