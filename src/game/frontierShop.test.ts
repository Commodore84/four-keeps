import {recordMerchantVisit} from './cityMerchants';
import {carriedWeight, coinWeight, purchaseWeightAfter} from './carryingCapacity';
import {describe,it,expect} from 'vitest';
import {merchantItemDescription,merchantItemFacts} from './merchantItemDetails';
import {newCampaign,addExchange} from './campaign';
import {beginAdventureSession} from './adventureSession';
import {buyFrontierItem,frontierShopStock,frontierMerchantContext,formatFrontierPrice,parseFrontierPurchase,prepareMerchantPurchase,prepareMerchantCart,settleMerchantPurchase,cityShopStock,merchantCatalogFor,availableMerchants,merchantStockKey,merchantStockKeyForCampaign,merchantInitialStock,merchantRestockIntervalMinutes,walletCopper,remainingMerchantStock,merchantCatalog,isMerchantBrowseRequest,isEstablishedMerchantConversation,merchantInvitationIsCurrent,trackMerchantConversation,merchantBrowseInvitationAvailable,merchantStoreLabel,acceptsMerchantBrowseInvitation,approveMerchantDiscount,isMerchantPurchaseRequest,classifyMerchantIntent,merchantNegotiationTarget,beginMerchantNegotiation,resolveMerchantNegotiation,merchantDiscountDC,beginCartNegotiation,resolveCartNegotiation,merchantResaleOffer,sellMerchantEquipment} from './frontierShop';
function fixture(){const c=newCampaign('Shop','shop-test');return beginAdventureSession({...c,merchantSettlementTier:'town',characterIdentity:{name:'Test',speciesId:'elf',backgroundId:'sage',classId:'rogue',draftId:'draft',pronouns:'',appearance:'',personality:'',backstory:''},inventoryLedger:{currency:{GP:10,SP:0,CP:0,EP:0,PP:0},gear:[]}})}
describe('merchant purchases use actual stock rather than an arbitrary 20-unit limit',()=>{
 it('sells ammunition only in complete SRD packs',()=>{
  const c={...fixture(),merchantShopType:'weaponsmith' as const};
  expect(parseFrontierPurchase('I will buy 2 packs of crossbow bolts')).toEqual({itemId:'bolts',quantity:40});
  expect(parseFrontierPurchase('I will buy arrows')).toEqual({itemId:'arrows',quantity:20});
  expect(()=>prepareMerchantPurchase(c,'bolts',3,'broken-pack')).toThrow('sold in packs of 20');
  expect(()=>buyFrontierItem(c,'arrows',19)).toThrow('sold in packs of 20');
  const pending=prepareMerchantPurchase(c,'bolts',20,'bolt-pack');
  const bought=settleMerchantPurchase(pending,'bolt-pack',true);
  expect(bought.inventoryLedger?.gear).toContainEqual({name:'Bolts',quantity:20});
  expect(walletCopper(bought.inventoryLedger?.currency)).toBe(900);
 });
 it('purchases 60 individual arrows as three packs of 20 without losing ammunition accounting',()=>{
  const c={...fixture(),merchantShopType:'weaponsmith' as const};
  const order=prepareMerchantCart(c,[{itemId:'arrows',quantity:60}],'arrows-60');
  const purchased=settleMerchantPurchase(order,'arrows-60',true);
  expect(purchased.inventoryLedger?.gear.find(x=>x.name==='Arrows')?.quantity).toBe(60);
  expect(walletCopper(purchased.inventoryLedger?.currency)).toBe(700);
  expect(remainingMerchantStock(purchased,'arrows','weaponsmith')).toBe(40);
 });
});
describe('deterministic merchant negotiation check lifecycle',()=>{
 const pending=(token='social-1')=>({...fixture(),pendingCheck:{token,skill:'Persuasion' as const,mode:'normal' as const,reason:'Negotiate the dagger price'}});
 it('requires an authoritative matching social check before any discount',()=>{
  const c=pending();
  expect(()=>beginMerchantNegotiation(c,'dagger','wrong','Persuasion')).toThrow();
  expect(()=>beginMerchantNegotiation(c,'dagger','social-1','Athletics')).toThrow();
  const prepared=beginMerchantNegotiation(c,'dagger','social-1','Persuasion');
  expect(prepared.merchantDiscount).toBeUndefined();
  expect(prepared.pendingMerchantNegotiation?.itemId).toBe('dagger');
  const saved=JSON.parse(JSON.stringify(prepared));
  expect(()=>resolveMerchantNegotiation(saved,'other',true,22)).toThrow();
  const approved=resolveMerchantNegotiation(saved,'social-1',true,22);
  expect(approved.merchantDiscount).toMatchObject({itemId:'dagger',percent:20});
  expect(approved.pendingMerchantNegotiation).toBeUndefined();
  expect(()=>resolveMerchantNegotiation(approved,'social-1',true,22)).toThrow();
 });
 it('refuses failed bargains and grants only 10% for ordinary successful checks',()=>{
  const c=beginMerchantNegotiation(pending(),'dagger','social-1','Persuasion');
  expect(resolveMerchantNegotiation(c,'social-1',false,25).merchantDiscount).toBeUndefined();
  expect(resolveMerchantNegotiation(c,'social-1',true,15).merchantDiscount?.percent).toBe(10);
  const approved=resolveMerchantNegotiation(c,'social-1',true,15);
  const purchase=prepareMerchantPurchase(approved,'dagger',1,'negotiated');
  expect(purchase.pendingMerchantPurchase?.unitCostCp).toBe(180);
  expect(settleMerchantPurchase(purchase,'negotiated',true).inventoryLedger?.currency.GP).toBe(8);
 });
});
describe('2024 merchant catalog compatibility and ammunition',()=>{
 it('sells only canonical entries from the explicitly selected merchant stock',()=>{
  expect(frontierShopStock.every(item=>item.official2024)).toBe(true);
  expect(frontierShopStock.some(item=>item.id==='greatsword')).toBe(false);
  expect(frontierShopStock.find(item=>item.id==='bolts')).toMatchObject({costCp:5});
  expect(frontierShopStock.find(item=>item.id==='bullets-sling')).toMatchObject({costCp:4,packQuantity:20});
  expect(merchantCatalog(fixture())).toContain('per pack of 20');
 });
 it('prices sling bullets by a 20-piece pack in integer copper and persists stock and ammunition',()=>{
  const c=fixture();
  const pending=prepareMerchantPurchase(c,'bullets-sling',2,'pack-1');
  expect(pending.pendingMerchantPurchase?.unitCostCp).toBe(4);
  expect(pending.inventoryLedger).toEqual(c.inventoryLedger);
  const bought=settleMerchantPurchase(JSON.parse(JSON.stringify(pending)),'pack-1',true);
  expect(bought.inventoryLedger?.gear).toContainEqual({name:'Bullets, Sling (20)',quantity:40});
  expect(walletCopper(bought.inventoryLedger?.currency)).toBe(992);
  const projected = purchaseWeightAfter(c, [{itemId:'bullets-sling',quantity:2}], 8);
  expect(projected?.weight).toBeCloseTo(carriedWeight(bought).weight);
  expect((carriedWeight(bought).weight - coinWeight(bought)) - (carriedWeight(c).weight - coinWeight(c))).toBeCloseTo(3);
  expect(remainingMerchantStock(bought,'bullets-sling')).toBe(3);
  expect(()=>settleMerchantPurchase(bought,'pack-1',true)).toThrow();
 });
 it('rejects unlisted merchandise and tampered discount without spending money',()=>{
  const c=fixture();
  expect(isMerchantPurchaseRequest('I will buy a greatsword')).toBe(true);
  expect(isMerchantPurchaseRequest('I look for a place to buy some gear')).toBe(false);
  expect(isMerchantPurchaseRequest('Where can I buy supplies?')).toBe(false);
  expect(isMerchantPurchaseRequest('I want to find a merchant who sells weapons')).toBe(false);
  expect(isMerchantPurchaseRequest('I want to buy a dagger')).toBe(true);
  expect(isMerchantPurchaseRequest('Buy 2 torches')).toBe(true);
  expect(merchantNegotiationTarget('Can you discount the dagger?')).toBe('dagger');
  expect(merchantNegotiationTarget('Can you discount everything?')).toBeNull();
  expect(merchantNegotiationTarget('Can you discount the dagger and rope?')).toBeNull();
  expect(parseFrontierPurchase('I will buy a greatsword')).toBeNull();
  expect(parseFrontierPurchase('I will buy 2 packs of sling bullets')).toEqual({itemId:'bullets-sling',quantity:2});
  expect(parseFrontierPurchase('I will buy 3 crossbow bolts')).toEqual({itemId:'bolts',quantity:3});
  expect(()=>prepareMerchantPurchase(c,'greatsword',1,'no-stock')).toThrow();
  const tampered={...c,merchantDiscount:{itemId:'dagger',percent:90,approvalId:'invalid'}};
  expect(()=>prepareMerchantPurchase(tampered,'dagger',1,'bad-discount')).toThrow();
  expect(c.inventoryLedger?.currency.GP).toBe(10);
 });
});
describe('first visit shop',()=>{
 it('shows standard prices in gold, silver and copper',()=>{expect(formatFrontierPrice(200)).toBe('2 GP');expect(formatFrontierPrice(125)).toBe('1 GP 2 SP 5 CP');expect(formatFrontierPrice(5)).toBe('5 CP');expect(formatFrontierPrice(0)).toBe('0 CP')});
 it('uses the canonical item catalog and deducts exact copper pieces',()=>{const item=frontierShopStock.find(i=>i.id==='dagger')!;expect(item.costCp).toBe(200);const c=buyFrontierItem(fixture(),'dagger',2);expect(c.inventoryLedger?.currency.GP).toBe(6);expect(c.inventoryLedger?.gear).toContainEqual({name:'Dagger',quantity:2});expect(JSON.parse(JSON.stringify(c)).inventoryLedger.gear[0].quantity).toBe(2)});
 it('does not mutate a campaign on invalid, unavailable or unaffordable purchases',()=>{const c=fixture();for(const [id,q] of [['dagger',21],['greatsword',1],['dagger',6]] as const)expect(()=>buyFrontierItem(c,id,q)).toThrow();expect(c.inventoryLedger?.currency.GP).toBe(10)});
 it('exposes authoritative shop prices and wallet to merchant conversation without transactions',()=>{const c=fixture();const ctx=frontierMerchantContext(c)!;expect(ctx.items).toContainEqual({id:'potion-of-healing',name:'Potion of Healing',costCp:5000,packQuantity:1,remaining:3});expect(ctx.walletCp).toBe(1000);expect(ctx.purchaseRule).toContain('explicit confirmation');expect(c.inventoryLedger?.gear).toEqual([])});
 it('requires a started imported character in Frontier Village',()=>{const c=fixture();expect(()=>buyFrontierItem({...c,adventureSession:{...c.adventureSession!,site:'crossroads'}},'dagger')).toThrow('not available')});
});

describe('conversational merchant transaction lifecycle',()=>{
 it('recognizes a single listed item and refuses ambiguous or invalid requests',()=>{
  expect(parseFrontierPurchase('I will buy 2 daggers')).toEqual({itemId:'dagger',quantity:2});
  expect(parseFrontierPurchase('What do you sell?')).toBeNull();
  expect(parseFrontierPurchase('Buy 30 daggers')).toEqual({itemId:'dagger',quantity:30});
  expect(parseFrontierPurchase('Buy a greatsword')).toBeNull();
 });
 it('requires confirmation, survives serialization and rejects duplicate settlement',()=>{
  const initial=fixture();
  const pending=prepareMerchantPurchase(initial,'dagger',2,'transaction-1');
  expect(walletCopper(pending.inventoryLedger?.currency)).toBe(1000);
  const reloaded=JSON.parse(JSON.stringify(pending));
  const done=settleMerchantPurchase(reloaded,'transaction-1',true);
  expect(walletCopper(done.inventoryLedger?.currency)).toBe(600);
  expect(done.inventoryLedger?.gear).toContainEqual({name:'Dagger',quantity:2});
  expect(()=>settleMerchantPurchase(done,'transaction-1',true)).toThrow();
  expect(done.completedMerchantPurchaseIds).toContain('transaction-1');
 });
 it('cancels without spending and rejects insufficient funds',()=>{
  const pending=prepareMerchantPurchase(fixture(),'dagger',1,'transaction-2');
  const canceled=settleMerchantPurchase(pending,'transaction-2',false);
  expect(walletCopper(canceled.inventoryLedger?.currency)).toBe(1000);
  expect(canceled.pendingMerchantPurchase).toBeUndefined();
  expect(()=>prepareMerchantPurchase(fixture(),'potion-of-healing',1,'unaffordable')).toThrow();
  expect(()=>prepareMerchantPurchase(pending,'dagger',1,'overlap')).toThrow();
 });
});

describe('finite stock and bounded merchant prices',()=>{
 it('lists actual quantities and rejects purchases beyond stock',()=>{
  const c=fixture();expect(isMerchantBrowseRequest('What do you sell?')).toBe(true);
  expect(merchantCatalog(c)).toContain('Dagger: 2 GP each (8 available)');
  expect(()=>prepareMerchantPurchase(c,'dagger',9,'too-many')).toThrow('stock');
  const bought=buyFrontierItem(c,'dagger',2);
  expect(remainingMerchantStock(bought,'dagger')).toBe(6);
  expect(remainingMerchantStock(JSON.parse(JSON.stringify(bought)),'dagger')).toBe(6);
  expect(()=>buyFrontierItem(bought,'dagger',7)).toThrow('stock');
 });
 it('bounds DM-approved discounts and consumes them on purchase',()=>{
  const c=fixture();
  expect(()=>approveMerchantDiscount(c,'dagger',25,'bad')).toThrow();
  const discounted=approveMerchantDiscount(c,'dagger',20,'dm-approved');
  const pending=prepareMerchantPurchase(discounted,'dagger',2,'txn');
  expect(pending.pendingMerchantPurchase?.unitCostCp).toBe(160);
  const settled=settleMerchantPurchase(pending,'txn',true);
  expect(walletCopper(settled.inventoryLedger?.currency)).toBe(680);
  expect(settled.merchantDiscount).toBeUndefined();
  expect(remainingMerchantStock(settled,'dagger')).toBe(6);
 });
});


describe('natural DM intent does not become a transaction',()=>{
 it.each([
  ['Can I look around for where I could get a leather arm warmer made?', 'find-service'],
  ['I want to find a leatherworker who could make an arm warmer.', 'find-service'],
  ['Where can I buy leather armor?', 'find-service'],
  ['Could I commission a custom leather sleeve?', 'commission'],
  ['Can you repair my boots?', 'commission'],
  ['What is an arm warmer?', 'information'],
  ["Nice to know. I'm gonna look around a bit, see what you have.", 'browse'],
  ["I'm going to look around the shop.", 'browse'],
  ["Let me see what you have.", 'browse'],
  ['I see what they have', 'browse'],
  ['I look at what they have.', 'browse'],
  ['I check out what the shopkeeper has', 'browse'],
  ['I inspect what the merchant has', 'browse'],
  ["I'm looking around town for a leatherworker.", 'find-service'],
  ['I look around the room for hidden doors.', 'find-service'],
  ['Show me your inventory.', 'browse'],
  ['Not sure, what do you have?', 'browse'],
  ['What have you got?', 'browse'],
  ['What is available?', 'browse'],
  ['I buy a dagger.', 'purchase'],
  ['I buy a dagger from the merchant.', 'purchase'],
  ['Buy me two torches.', 'purchase'],
  ['I need some equipment.', 'clarify'],
 ] as const)('classifies %s as %s',(message,intent)=>{
  expect(classifyMerchantIntent(message)).toBe(intent);
  if(intent!=='purchase'){
   expect(isMerchantPurchaseRequest(message)).toBe(false);
   expect(parseFrontierPurchase(message)).toBeNull();
  }
 });
 it('preserves an explicit stocked purchase and deterministic confirmation',()=>{
  expect(parseFrontierPurchase('I buy a dagger.')).toEqual({itemId:'dagger',quantity:1});
  const pending=prepareMerchantPurchase(fixture(),'dagger',1,'safe-intent');
  expect(pending.pendingMerchantPurchase).toBeDefined();
  expect(settleMerchantPurchase(pending,'safe-intent',false).inventoryLedger?.currency.GP).toBe(10);
 });
});

describe('multi-item merchant cart',()=>{
 it('opens browsing directly but does not misclassify finding a craftsperson',()=>{
  const docksideOffer='Merchant: “Off the water and in need of the usual, are you? Come have a look—dry goods, trail bits, and other practical mercies.”';
  expect(acceptsMerchantBrowseInvitation('Sure, I could use a couple of things',docksideOffer)).toBe(true);
  expect(acceptsMerchantBrowseInvitation('Sure, I could use a couple of things','The guard points down the road.')).toBe(false);
  expect(acceptsMerchantBrowseInvitation('No thanks',docksideOffer)).toBe(false);
  expect(classifyMerchantIntent("I'd like to browse")).toBe('browse');
  expect(classifyMerchantIntent('I need to buy some gear')).toBe('browse');
  expect(classifyMerchantIntent('I want to buy some supplies')).toBe('browse');
  expect(classifyMerchantIntent('I need to buy a dagger')).toBe('purchase');
  expect(classifyMerchantIntent('I look for a place to buy some gear')).toBe('find-service');
  expect(classifyMerchantIntent('Can I take a look at your goods?')).toBe('browse');
  expect(classifyMerchantIntent('Let me have a look at the merchandise.')).toBe('browse');
  expect(classifyMerchantIntent('Can I see the merchandise?')).toBe('browse');
  expect(classifyMerchantIntent('Show me the inventory at this store.')).toBe('browse');
  expect(classifyMerchantIntent('What do you stock in your shop?')).toBe('browse');
  expect(classifyMerchantIntent('Where can I find a leatherworker?')).toBe('find-service');
 });
 it('quotes multiple items, persists, confirms once and updates exact inventory and currency',()=>{
  const c=fixture();
  const quoted=prepareMerchantCart(c,[{itemId:'dagger',quantity:1},{itemId:'torch',quantity:3}],'cart-1');
  expect(quoted.inventoryLedger).toEqual(c.inventoryLedger);
  expect(quoted.pendingMerchantPurchase?.lines).toHaveLength(2);
  const restored=JSON.parse(JSON.stringify(quoted));
  const paid=settleMerchantPurchase(restored,'cart-1',true);
  expect(paid.inventoryLedger?.gear.find(item=>item.name==='Dagger')?.quantity).toBe(1);
  expect(paid.inventoryLedger?.gear.find(item=>item.name==='Torch')?.quantity).toBe(3);
  expect(walletCopper(paid.inventoryLedger?.currency)).toBe(walletCopper(c.inventoryLedger?.currency)-203);
  expect(()=>settleMerchantPurchase(paid,'cart-1',true)).toThrow();
 });
 it('rejects duplicate items, insufficient total funds, and cancellation without changing stock',()=>{
  const c=fixture();
  expect(()=>prepareMerchantCart(c,[{itemId:'dagger',quantity:1},{itemId:'dagger',quantity:1}],'dup')).toThrow();
  expect(()=>prepareMerchantCart(c,[{itemId:'dagger',quantity:8},{itemId:'rope',quantity:12}],'expensive')).toThrow();
  const pending=prepareMerchantCart(c,[{itemId:'dagger',quantity:1},{itemId:'torch',quantity:1}],'cancel');
  const canceled=settleMerchantPurchase(pending,'cancel',false);
  expect(canceled.inventoryLedger).toEqual(c.inventoryLedger);
  expect(canceled.merchantStockRemaining).toEqual(c.merchantStockRemaining);
 });
 it('formats copper and silver naturally',()=>{
  expect(formatFrontierPrice(1)).toBe('1 CP');
  expect(formatFrontierPrice(50)).toBe('5 SP');
  expect(formatFrontierPrice(200)).toBe('2 GP');
 });
});

describe('2024 equipment catalog and merchant availability',()=>{
 it('offers a broad SRD-priced village general store and wider city assortment',()=>{
  expect(frontierShopStock.length).toBeGreaterThan(35);
  expect(cityShopStock.length).toBeGreaterThan(frontierShopStock.length+30);
  expect(frontierShopStock.find(item=>item.id==='backpack')?.costCp).toBe(200);
  expect(frontierShopStock.find(item=>item.id==='healer-s-kit')?.costCp).toBe(500);
  expect(frontierShopStock.find(item=>item.id==='waterskin')?.costCp).toBe(20);
  expect(frontierShopStock.some(item=>item.id==='plate-armor')).toBe(false);
  expect(cityShopStock.some(item=>item.id==='plate-armor')).toBe(true);
 });
 it('rejects a specialist item in a village without changing money or inventory',()=>{
  const c=fixture();
  expect(()=>prepareMerchantCart(c,[{itemId:'plate-armor',quantity:1}],'no-plate')).toThrow();
  expect(c.pendingMerchantPurchase).toBeUndefined();
 });
});

describe('settlement marketplace and merchant specialties',()=>{
 it('partitions unnamed city inventory among distinct specialists',()=>{
  const types=availableMerchants('city');
  const ids=types.filter(type=>type!=='general').flatMap(type=>merchantCatalogFor('city',type).map(item=>item.id));
  expect(new Set(ids).size).toBe(ids.length);
  expect(merchantCatalogFor('city','general').length).toBeLessThan(cityShopStock.length);
  expect(merchantCatalogFor('city','weaponsmith').some(item=>item.id==='greatsword')).toBe(true);
  expect(merchantCatalogFor('city','armorer').some(item=>item.id==='plate-armor')).toBe(true);
  expect(merchantCatalogFor('city','general').some(item=>item.id==='plate-armor')).toBe(false);
  expect(merchantCatalogFor('city','general').some(item=>item.id==='spell-scroll-cantrip')).toBe(false);
  expect(merchantCatalogFor('city','arcanist').some(item=>item.id==='spell-scroll-cantrip')).toBe(true);
 });
 it('limits traveling merchants to a small consumable catalog',()=>{
  const items=merchantCatalogFor('traveling','trader');
  expect(items.length).toBeGreaterThan(2);
  expect(items.length).toBeLessThan(12);
  expect(items.some(item=>item.id==='greatsword')).toBe(false);
  expect(items.some(item=>item.id==='rations')).toBe(true);
  expect(availableMerchants('traveling')).toEqual(['trader']);
 });
 it('uses separate persistent merchant stock keys',()=>{
  expect(merchantStockKey('city','weaponsmith','dagger')).not.toBe(merchantStockKey('village','trader','dagger'));
 });
});

describe('merchant-specific persistent purchases',()=>{
 it('sells a city weapon at official price, persists the selected weaponsmith, and does not affect other merchants',()=>{
  const c={...fixture(),merchantSettlementTier:'city' as const,merchantShopType:'weaponsmith' as const};
  const quoted=prepareMerchantCart(c,[{itemId:'dagger',quantity:2}],'city-dagger');
  expect(quoted.pendingMerchantPurchase?.lines?.[0].unitCostCp).toBe(200);
  const restored=JSON.parse(JSON.stringify(quoted));
  const paid=settleMerchantPurchase(restored,'city-dagger',true);
  expect(paid.merchantStockRemaining?.[merchantStockKeyForCampaign(paid,'weaponsmith','dagger')]).toBe(merchantInitialStock('city','dagger','weaponsmith')-2);
  expect(walletCopper(paid.inventoryLedger?.currency)).toBe(600);
  expect(remainingMerchantStock(paid,'dagger','weaponsmith')).toBe(merchantInitialStock('city','dagger','weaponsmith')-2);
  expect(()=>settleMerchantPurchase(paid,'city-dagger',true)).toThrow();
 });
 it('refuses weapon and specialist consumable purchases at a city general store',()=>{
  const c={...fixture(),merchantSettlementTier:'city' as const,merchantShopType:'general' as const};
  for(const id of ['dagger','spell-scroll-cantrip','potion-of-healing','poison-basic'])
   expect(()=>prepareMerchantCart(c,[{itemId:id,quantity:1}],'general-invalid')).toThrow();
 });
});


describe('atomic cart settlement preflight',()=>{
 it('rejects a stale second line without changing the original campaign',()=>{
  const c=fixture();
  const quoted=prepareMerchantCart(c,[{itemId:'dagger',quantity:1},{itemId:'torch',quantity:2}],'atomic-stale');
  const stale={...quoted,merchantStockRemaining:{...quoted.merchantStockRemaining,[merchantStockKey('town','general','torch')]:0}};
  const before=JSON.stringify(stale);
  expect(()=>settleMerchantPurchase(stale,'atomic-stale',true)).toThrow('stock');
  expect(JSON.stringify(stale)).toBe(before);
  expect(stale.completedMerchantPurchaseIds).toBeUndefined();
 });
 it('rejects a changed wallet before any line is purchased',()=>{
  const c=fixture();
  const quoted=prepareMerchantCart(c,[{itemId:'dagger',quantity:1},{itemId:'torch',quantity:1}],'atomic-wallet');
  const stale={...quoted,inventoryLedger:{...quoted.inventoryLedger!,currency:{GP:0,SP:0,CP:0,EP:0,PP:0}}};
  expect(()=>settleMerchantPurchase(stale,'atomic-wallet',true)).toThrow('Insufficient money');
  expect(stale.inventoryLedger.gear).toEqual([]);
 });
});

describe('finite inventory and game-time replenishment',()=>{
 it('provides realistic city stock and restores common goods daily',()=>{
  const c={...fixture(),merchantSettlementTier:'city' as const,merchantShopType:'general' as const};
  const initial=merchantInitialStock('city','torch','general');
  expect(initial).toBeGreaterThan(10);
  expect(initial).toBeLessThan(100);
  const bought=buyFrontierItem(c,'torch',2);
  expect(remainingMerchantStock(bought,'torch')).toBe(initial-2);
  expect(remainingMerchantStock({...bought,elapsedMinutes:1439},'torch')).toBe(initial-2);
  expect(remainingMerchantStock({...bought,elapsedMinutes:1440},'torch')).toBe(initial);
  expect(remainingMerchantStock(JSON.parse(JSON.stringify({...bought,elapsedMinutes:1440})),'torch')).toBe(initial);
 });
 it('keeps villages and traveling merchants on weekly schedules',()=>{
  expect(merchantRestockIntervalMinutes('village','torch')).toBe(10080);
  expect(merchantRestockIntervalMinutes('traveling','torch')).toBe(10080);
  expect(merchantInitialStock('traveling','torch','trader')).toBeLessThanOrEqual(5);
 });
});

describe('settlement-isolated stock persistence',()=>{
 it('does not carry purchases between cities and keeps legacy saves readable',()=>{
  const city=recordMerchantVisit({...fixture(),location:'Dasahi',merchantSettlementTier:'city' as const},
   {type:'outfitter',storeName:'Brass and Briar',keeperName:'Harl Mesk'});
  const purchased=buyFrontierItem(city,'dagger',2);
  const other=recordMerchantVisit({...purchased,location:'Miwillia',merchantConversation:undefined},
   {type:'outfitter',storeName:'Ironmere Arms',keeperName:'Salin Roe'});
  expect(merchantStockKeyForCampaign(city,'outfitter','dagger')).not.toBe(merchantStockKeyForCampaign(other,'outfitter','dagger'));
  expect(remainingMerchantStock(other,'dagger')).toBe(merchantInitialStock('city','dagger','outfitter','Miwillia'));
  expect(remainingMerchantStock(purchased,'dagger')).toBe(merchantInitialStock('city','dagger','outfitter','Dasahi')-2);
  const legacy={...city,merchantStockRemaining:{[merchantStockKey('city','outfitter','dagger')]:3}};
  expect(remainingMerchantStock(legacy,'dagger')).toBe(3);
 });
});

describe('restock checkpoint migration and purchase boundaries',()=>{
 it('does not refill purchased inventory repeatedly after crossing a daily boundary',()=>{
  const base=recordMerchantVisit({...fixture(),merchantSettlementTier:'city' as const,location:'Dasahi',elapsedMinutes:1440},
   {type:'general',storeName:'Market Hearth',keeperName:'Neris Wold'});
  const first=buyFrontierItem(base,'torch',1);
  const second=buyFrontierItem(JSON.parse(JSON.stringify(first)),'torch',1);
  expect(remainingMerchantStock(second,'torch')).toBe(merchantInitialStock('city','torch','general')-2);
  expect(remainingMerchantStock({...second,elapsedMinutes:2879},'torch')).toBe(merchantInitialStock('city','torch','general')-2);
  expect(remainingMerchantStock({...second,elapsedMinutes:2880},'torch')).toBe(merchantInitialStock('city','torch','general'));
 });
 it('respects legacy restock timestamps when migrating a city shop key',()=>{
  const base=recordMerchantVisit({...fixture(),merchantSettlementTier:'city' as const,location:'Dasahi',elapsedMinutes:1500,merchantStockRemaining:{[merchantStockKey('city','general','torch')]:2},merchantStockRestockedAt:{[merchantStockKey('city','general','torch')]:1440}},
   {type:'general',storeName:'Market Hearth',keeperName:'Neris Wold'});
  expect(remainingMerchantStock(base,'torch')).toBe(2);
  const bought=buyFrontierItem(base,'torch',1);
  expect(remainingMerchantStock(JSON.parse(JSON.stringify(bought)),'torch')).toBe(1);
  expect(remainingMerchantStock({...bought,elapsedMinutes:2879},'torch')).toBe(1);
  expect(remainingMerchantStock({...bought,elapsedMinutes:2880},'torch')).toBe(merchantInitialStock('city','torch','general'));
 });
});


describe('authoritative multi-item negotiated cart',()=>{
 const cart=()=>{
  const c=fixture();
  return prepareMerchantCart({...c,merchantShopType:'weaponsmith',inventoryLedger:{currency:{GP:100,SP:0,CP:0,EP:0,PP:0},gear:[]}},[{itemId:'dagger',quantity:1},{itemId:'club',quantity:2}],'negotiated-1');
 };
 it('keeps DC private and validates tier boundaries',()=>{
  expect(merchantDiscountDC(5)).toBe(10);
  expect(merchantDiscountDC(10)).toBe(15);
  expect(merchantDiscountDC(15)).toBe(20);
  expect(merchantDiscountDC(20)).toBe(25);
  expect(merchantDiscountDC(10,-5)).toBe(10);
  expect(()=>merchantDiscountDC(21)).toThrow();
  expect(()=>merchantDiscountDC(10,-6)).toThrow();
 });
 it('requires a roll, refuses retries and preserves listed price on failure',()=>{
  const original=cart();
  const offered=beginCartNegotiation(original,10,'roll-1');
  expect(()=>beginCartNegotiation(offered,5,'roll-2')).toThrow();
  expect(()=>resolveCartNegotiation(offered,'wrong',30)).toThrow();
  const failed=resolveCartNegotiation(JSON.parse(JSON.stringify(offered)),'roll-1',14);
  expect(failed.merchantCartNegotiation?.success).toBe(false);
  expect(failed.pendingMerchantPurchase?.lines).toEqual(original.pendingMerchantPurchase?.lines);
  expect(()=>resolveCartNegotiation(failed,'roll-1',30)).toThrow();
 });
 it('updates every line only on success, persists, debits once and prevents replay',()=>{
  const offered=beginCartNegotiation(cart(),10,'roll-1');
  const won=resolveCartNegotiation(JSON.parse(JSON.stringify(offered)),'roll-1',15);
  expect(won.merchantCartNegotiation?.success).toBe(true);
  expect(won.pendingMerchantPurchase?.lines?.every((line,i)=>line.unitCostCp<=offered.pendingMerchantPurchase!.lines![i].unitCostCp)).toBe(true);
  const reloaded=JSON.parse(JSON.stringify(won));
  const bought=settleMerchantPurchase(reloaded,'negotiated-1',true);
  expect(bought.pendingMerchantPurchase).toBeUndefined();
  expect(bought.completedMerchantPurchaseIds).toContain('negotiated-1');
  expect(()=>settleMerchantPurchase(bought,'negotiated-1',true)).toThrow();
 });
});


describe('merchant negotiation interruption and transaction guards',()=>{
 const quote=()=>prepareMerchantCart({...fixture(),merchantShopType:'weaponsmith'},[{itemId:'dagger',quantity:1},{itemId:'club',quantity:1}],'cart-guard');
 it('blocks purchase and cancellation while a required roll is unresolved',()=>{
  const rolling=beginCartNegotiation(quote(),10,'check-guard');
  expect(()=>settleMerchantPurchase(rolling,'cart-guard',true)).toThrow('roll');
  expect(()=>settleMerchantPurchase(rolling,'cart-guard',false)).toThrow('roll');
  const reloaded=JSON.parse(JSON.stringify(rolling));
  expect(()=>beginCartNegotiation(reloaded,5,'reroll')).toThrow();
  expect(reloaded.pendingMerchantPurchase?.lines).toHaveLength(2);
 });
 it('rejects stock depletion after a successful roll without partial spending',()=>{
  const resolved=resolveCartNegotiation(beginCartNegotiation(quote(),10,'check-guard'),'check-guard',20);
  const stale={...resolved,merchantStockRemaining:{...resolved.merchantStockRemaining,[merchantStockKey('town','weaponsmith','club')]:0}};
  const snapshot=JSON.stringify(stale);
  expect(()=>settleMerchantPurchase(stale,'cart-guard',true)).toThrow('stock');
  expect(JSON.stringify(stale)).toBe(snapshot);
 });
 it('rejects a depleted wallet after discount and preserves the offer',()=>{
  const resolved=resolveCartNegotiation(beginCartNegotiation(quote(),10,'check-guard'),'check-guard',20);
  const stale={...resolved,inventoryLedger:{...resolved.inventoryLedger!,currency:{GP:0,SP:0,CP:0,EP:0,PP:0}}};
  expect(()=>settleMerchantPurchase(stale,'cart-guard',true)).toThrow('money');
  expect(stale.pendingMerchantPurchase).toBeTruthy();
 });
});

describe('shop item details',()=>{
 it('provides a description and facts for each purchasable item',()=>{
  const items=[...cityShopStock,...frontierShopStock];
  expect(items.filter(item=>!merchantItemDescription(item)).map(item=>item.id)).toEqual([]);
  expect(items.every(item=>merchantItemFacts(item).length>0)).toBe(true);
 });
 it('keeps torch rules available alongside weight',()=>{
  const torch=cityShopStock.find(item=>item.id==='torch')!;
  expect(merchantItemDescription(torch)).toContain('Bright Light out to 20 feet');
  expect(merchantItemFacts(torch)).toContain('1 lb.');
 });
});

describe('Dasahi merchant handoff',()=>{
 it('recognizes a merchant discussing weapons and general supplies',()=>{
  const c={...fixture(),journal:[{id:'merchant-scene',kind:'dm',text:'The merchant at the Dasahi general store says: Weapons and common supplies I have got. Armor, no. Not here.',at:new Date().toISOString()}]} as unknown as ReturnType<typeof fixture>;
  expect(isEstablishedMerchantConversation(c)).toBe(true);
  expect(acceptsMerchantBrowseInvitation("sure, let's start here",'Do you want to browse this dockside general store’s wares?')).toBe(true);
  expect(classifyMerchantIntent('Show me the inventory at this store.')).toBe('browse');
 });
 it('does not expose the shop in an unrelated scene',()=>{
  expect(isEstablishedMerchantConversation(fixture())).toBe(false);
  expect(acceptsMerchantBrowseInvitation('yes','The guard asks if you will follow him.')).toBe(false);
  for(const reply of ['yes','yes please','sure','okay','of course',"I'd love to","let's do it",'go ahead']) {
   expect(acceptsMerchantBrowseInvitation(reply,'Would you like to see what I have for sale in my shop?')).toBe(true);
  }
  expect(acceptsMerchantBrowseInvitation('yes','Do you want to shop here?')).toBe(true);
  expect(acceptsMerchantBrowseInvitation('no thanks','Would you like to see my shop?')).toBe(false);
 });
});

describe('store-specific shop invitation labels',()=>{
 it('does not infer a different specialist merely from DM weapon prose',()=>{
  const town={...fixture(),location:'Dasahi',merchantSettlementTier:'city' as const};
  expect(merchantStoreLabel({...town,merchantShopType:'weaponsmith'})).toBe('Dasahi Weaponsmith');
  const introduced=addExchange(town,'I go inside to shop','The merchant invites you to browse weapons first.');
  expect(merchantStoreLabel(introduced)).toBe('Dasahi General Store');
  expect(merchantStoreLabel({...town,merchantShopType:'general'})).toBe('Dasahi General Store');
 });
});
describe('persisted merchant conversation context',()=>{
 it('shows an opt-in browse action for a DM merchant welcome, including on older saved campaigns',()=>{
  const original=fixture();
  const player='I go inside to shop';
  const narration='The merchant gives you a courteous nod as you step inside. Shelves hold a modest stock of weapons and practical goods rather than luxuries. Merchant: “Welcome in. If you want weapons, I can quote you the current prices and what I still have on hand. What are you looking for?” You can ask for a specific item, or ask to browse the weapons in stock.';
  const exchanged=addExchange(original,player,narration);
  expect(merchantBrowseInvitationAvailable(exchanged)).toBe(true);
  const tracked=trackMerchantConversation(exchanged,player,narration);
  expect(tracked.merchantBrowseOffer).toBe(true);
  expect(tracked.merchantShopOpen).not.toBe(true);
  expect(merchantBrowseInvitationAvailable(JSON.parse(JSON.stringify(tracked)))).toBe(true);
  expect(merchantBrowseInvitationAvailable({...tracked,merchantShopOpen:true})).toBe(false);
  const departed=trackMerchantConversation(addExchange(tracked,'I leave the shop','You walk outside.'),'I leave the shop','You walk outside.');
  expect(merchantBrowseInvitationAvailable(departed)).toBe(false);
  expect(merchantBrowseInvitationAvailable(trackMerchantConversation(addExchange(original,'I walk by','A merchant passes on the far side of the road.'),'I walk by','A merchant passes on the far side of the road.'))).toBe(false);
 });

 it('survives many intervening turns and JSON reload without opening a shop on ordinary conversation',()=>{
  const start=fixture();
  const offer=addExchange(start,'Hello','The merchant smiles. Come have a look at my goods.');
  const tracked=trackMerchantConversation(offer,'Hello','The merchant smiles. Come have a look at my goods.');
  expect(isEstablishedMerchantConversation(tracked)).toBe(true);
  expect(merchantInvitationIsCurrent(tracked)).toBe(true);
  let current=tracked;
  for(let i=0;i<8;i++){
   current=addExchange(current,'How is business?','The merchant tells you about the harbor.');
   current=trackMerchantConversation(current,'How is business?','The merchant tells you about the harbor.');
  }
  const reloaded=JSON.parse(JSON.stringify(current)) as typeof current;
  expect(isEstablishedMerchantConversation(reloaded)).toBe(true);
  expect(merchantInvitationIsCurrent(reloaded)).toBe(false);
  expect(classifyMerchantIntent('Not sure, what do you have?')).toBe('browse');
  expect(reloaded.merchantShopOpen).not.toBe(true);
  expect(reloaded.merchantConversation?.shopType).toBeUndefined();
 });
 it('invalidates merchant context on travel or leaving and does not infer it from unrelated dialogue',()=>{
  const base=fixture();
  expect(isEstablishedMerchantConversation(trackMerchantConversation(base,'Hello','A guard waves at the city gate.'))).toBe(false);
  expect(isEstablishedMerchantConversation(trackMerchantConversation(base,'I walk down the quay','A merchant passes on the other side of the street.'))).toBe(false);
  const c=trackMerchantConversation(addExchange(base,'Hello','The shopkeeper shows her wares.'),'Hello','The shopkeeper shows her wares.');
  expect(isEstablishedMerchantConversation(c)).toBe(true);
  expect(isEstablishedMerchantConversation({...c,location:'Another town'})).toBe(false);
  const travelled=trackMerchantConversation({...c,adventureSession:{...c.adventureSession!,site:'crossroads'}},'I travel away','The road stretches on.');
  expect(travelled.merchantConversation?.active).toBe(false);
  expect(isEstablishedMerchantConversation({...travelled,adventureSession:c.adventureSession})).toBe(false);
  const departed=trackMerchantConversation(addExchange(c,'I leave the shop','You walk outside.'),'I leave the shop','You walk outside.');
  expect(isEstablishedMerchantConversation(departed)).toBe(false);
 });
});

describe('equipment packs as independent inventory components',()=>{
 it('unpacks a purchased Explorer pack without creating a pack inventory entry',()=>{
  const base=fixture();
  const campaign={...base,inventoryLedger:{...base.inventoryLedger!,currency:{GP:150,SP:0,CP:0,EP:0,PP:0}}};
  const bought=buyFrontierItem(campaign,'explorer-s-pack');
  const gear=bought.inventoryLedger!.gear;
  expect(gear.find(x=>x.name==='Explorer’s Pack')).toBeUndefined();
  expect(gear.find(x=>x.name==='Backpack')?.quantity).toBe(1);
  expect(gear.find(x=>x.name==='Torch')?.quantity).toBe(10);
  expect(gear.find(x=>x.name==='Rations')?.quantity).toBe(10);
  expect(gear.find(x=>x.name==='Oil')?.quantity).toBe(2);
  expect(walletCopper(bought.inventoryLedger!.currency)).toBe(walletCopper(campaign.inventoryLedger.currency)-1000);
 });
 it('stacks components from multiple bundles without losing individual quantities',()=>{
  const base=fixture();
  const campaign={...base,inventoryLedger:{...base.inventoryLedger!,currency:{GP:150,SP:0,CP:0,EP:0,PP:0}}};
  const bought=buyFrontierItem(campaign,'explorer-s-pack',2);
  expect(bought.inventoryLedger!.gear.find(x=>x.name==='Backpack')?.quantity).toBe(2);
  expect(bought.inventoryLedger!.gear.find(x=>x.name==='Torch')?.quantity).toBe(20);
 });
});

describe('authoritative carrying capacity checkout enforcement',()=>{
 const overloaded=()=>({...fixture(),character:{...fixture().character!,scores:{...fixture().character!.scores,str:1}},inventoryLedger:{currency:{GP:10,SP:0,CP:0,EP:0,PP:0},gear:[{name:'Rope',quantity:2}]}});
 it('rejects an overweight single purchase before modifying inventory',()=>{
  const c=overloaded();expect(()=>prepareMerchantPurchase(c,'rope',1,'overweight')).toThrow(/carrying capacity/i);
  expect(()=>buyFrontierItem(c,'rope',1)).toThrow(/carrying capacity/i);
 });
 it('rejects a combined cart even if each item separately fits',()=>{
  const c={...overloaded(),inventoryLedger:{...overloaded().inventoryLedger,gear:[]}};
  expect(()=>prepareMerchantCart(c,[{itemId:'rope',quantity:2},{itemId:'backpack',quantity:1}],'too-heavy')).toThrow(/carrying capacity/i);
 });
 it('revalidates capacity at confirmation when the load changes after quote',()=>{
  const c=fixture();const quoted=prepareMerchantPurchase(c,'rope',1,'weight-changed');
  const changed={...quoted,character:{...quoted.character!,scores:{...quoted.character!.scores,str:1}},inventoryLedger:{...quoted.inventoryLedger!,gear:[{name:'Rope',quantity:2}]}};
  expect(()=>settleMerchantPurchase(changed,'weight-changed',true)).toThrow(/carrying capacity/i);
 });
});

describe('2024 mundane equipment resale',()=>{
 const seller=()=>({...fixture(),merchantShopOpen:true,merchantShopType:'weaponsmith' as const,inventoryLedger:{currency:{GP:10,SP:0,CP:0,EP:0,PP:0},gear:[{name:'Dagger',quantity:2},{name:'Rope',quantity:1},{name:'Potion of Healing',quantity:1}]}});
 it('sells a partial stack for half listed value, removes only sold gear, and credits wallet',()=>{
  const c=seller();const offer=merchantResaleOffer(c,'Dagger',1);
  expect(offer.proceedsCp).toBe(100);
  const sold=sellMerchantEquipment(c,'Dagger',1);
  expect(sold.inventoryLedger!.gear.find(x=>x.name==='Dagger')?.quantity).toBe(1);
  expect(walletCopper(sold.inventoryLedger?.currency)).toBe(1100);
  expect(c.inventoryLedger.gear.find(x=>x.name==='Dagger')?.quantity).toBe(2);
  expect(carriedWeight(sold).weight).toBeLessThan(carriedWeight(c).weight);
  expect(remainingMerchantStock(sold,'dagger')).toBe(remainingMerchantStock(c,'dagger'));
  const legacy={...c,equipment:{daggers:2,arrows:20,caltrops:0,ballBearings:0}};
  expect(sellMerchantEquipment(legacy,'Dagger',1).equipment?.daggers).toBe(1);
 });
 it('rejects magic resale and missing quantities without changing state',()=>{
  const c=seller();expect(()=>sellMerchantEquipment(c,'Potion of Healing',1)).toThrow(/Magic equipment/i);
  expect(()=>sellMerchantEquipment(c,'Dagger',3)).toThrow(/not enough/i);
 });
 it('requires confirmation before selling equipped items and unequips on confirmation',()=>{
  const c={...seller(),encounterLoadout:{weaponId:'dagger'}};
  expect(()=>sellMerchantEquipment(c,'Dagger',1)).toThrow(/equipped/i);
  expect(sellMerchantEquipment(c,'Dagger',1,'weaponsmith',true).encounterLoadout?.weaponId).toBeUndefined();
 });
 it('limits specialized merchants to appropriate merchandise',()=>{
  const c={...seller(),merchantSettlementTier:'city' as const,merchantShopType:'weaponsmith' as const};
  expect(()=>merchantResaleOffer(c,'Rope',1,'weaponsmith')).toThrow(/does not buy/i);
  expect(merchantResaleOffer(c,'Dagger',1,'weaponsmith').proceedsCp).toBe(100);
 });
 it('a general shop cannot buy a weaponsmith item, even when the player owns it',()=>{
  const c={...seller(),merchantShopType:'general' as const};
  expect(()=>merchantResaleOffer(c,'Dagger',1,'general')).toThrow(/does not buy/);
  expect(merchantResaleOffer(c,'Rope',1,'general').proceedsCp).toBeGreaterThan(0);
 });
 it('merchant buyback catalog equals its actual buy catalog',()=>{
  const c=seller();
  const listed=merchantCatalogFor('town','weaponsmith',c.location);
  expect(listed.some(item=>item.id==='dagger')).toBe(true);
  expect(merchantResaleOffer(c,'Dagger',1,'weaponsmith').proceedsCp).toBe(100);
  expect(()=>merchantResaleOffer(c,'Rope',1,'weaponsmith')).toThrow(/does not buy/);
 });
 it('refuses sale when merchant is not open',()=>{
  expect(()=>merchantResaleOffer({...seller(),merchantShopOpen:false},'Dagger',1)).toThrow(/open/i);
 });
});

describe('city storefront recovery after an unnamed but established merchant encounter',()=>{
 it('offers the opt-in catalog when a seller responds to a shopping request inside a shop',()=>{
  const city={...fixture(),location:'Dasahi',merchantSettlementTier:'city' as const};
  expect(merchantBrowseInvitationAvailable(city)).toBe(false);
  const entered=addExchange(city,'I go into the nearest general store','You enter the rope-and-lantern shop. A shopkeeper welcomes you at the counter.');
  const message="I'd like to buy a few things. What all do you have?";
  const narration='The shopkeeper nods toward the shelves. “General goods, travel gear, food, rope. Have a look and tell me what you need.”';
  const replied=addExchange(entered,message,narration);
  const tracked=trackMerchantConversation(replied,message,narration);
  expect(tracked.merchantShopOpen).not.toBe(true);
  expect(merchantBrowseInvitationAvailable(tracked)).toBe(true);
  expect(merchantBrowseInvitationAvailable(JSON.parse(JSON.stringify(tracked)))).toBe(true);
  expect(merchantBrowseInvitationAvailable({...tracked,merchantConversation:{...tracked.merchantConversation!,active:false}})).toBe(false);
 });
 it('does not offer a city storefront from directions or a passerby',()=>{
  const city={...fixture(),location:'Dasahi',merchantSettlementTier:'city' as const};
  const directions=addExchange(city,'Where is the nearest shop?','A merchant walks past and points to the market lane.');
  expect(merchantBrowseInvitationAvailable(directions)).toBe(false);
  expect(merchantBrowseInvitationAvailable(trackMerchantConversation(directions,'Where is the nearest shop?','A merchant walks past and points to the market lane.'))).toBe(false);
 });
});

describe('reopening a city merchant after closing inventory',()=>{
 it('understands the exact natural request and recovers a legacy closed-shop save',()=>{
  const initial={...fixture(),location:'Dasahi',merchantSettlementTier:'city' as const,merchantShopType:'general' as const};
  const player='Changed my mind, let me look again at the list of things you sell';
  const dm='You remain inside the general shop beneath the brass-lantern sign, with shelves of ordinary goods. The merchant says, "Of course. If you want to browse what I have on hand, we can do that."';
  expect(classifyMerchantIntent(player)).toBe('browse');
  const legacy=addExchange({...initial,merchantConversation:{location:'Dasahi',site:'frontier' as const,active:false,shopType:'general' as const}},player,dm);
  expect(merchantBrowseInvitationAvailable(legacy)).toBe(true);
  expect(merchantBrowseInvitationAvailable(JSON.parse(JSON.stringify(legacy)))).toBe(true);
  expect(merchantBrowseInvitationAvailable({...legacy,merchantShopOpen:true})).toBe(false);
 });
 it('does not infer a storefront from a request for directions or being outside',()=>{
  const city={...fixture(),location:'Dasahi',merchantSettlementTier:'city' as const};
  const message='Where can I find a list of things the shop sells?';
  const outside=addExchange(city,message,'A merchant points toward the market street. You remain outside the shop.');
  expect(merchantBrowseInvitationAvailable(outside)).toBe(false);
 });
});
