import {describe,expect,it} from 'vitest';
import {createElement} from 'react';
import {renderToString} from 'react-dom/server';
import {MerchantShop} from './MerchantShop';
import {newCampaign} from '../game/campaign';
import {checkoutStartingEquipment,startingEquipmentShopAvailable,sellStartingEquipment,STARTING_EQUIPMENT_CATALOG} from './CharacterStartingShop';
import {emptyEquipment,remainingCp,inventory,carryingWeight,ITEM_BY_ID} from '../game/creationEquipment';

describe('character builder full starting shop',()=>{
 const gold=()=>({...emptyEquipment(),classPackage:1,backgroundPackage:1});
 it('opens only when class or background selects an all-GP option',()=>{
  expect(startingEquipmentShopAvailable(gold(),'rogue','criminal')).toBe(true);
  expect(startingEquipmentShopAvailable({...emptyEquipment(),classPackage:0,backgroundPackage:1},'rogue','criminal')).toBe(true);
  expect(startingEquipmentShopAvailable({...emptyEquipment(),classPackage:0,backgroundPackage:0},'rogue','criminal')).toBe(false);
  expect(startingEquipmentShopAvailable(emptyEquipment(),'rogue','criminal')).toBe(false);
  expect(startingEquipmentShopAvailable({...emptyEquipment(),classPackage:1},'rogue','criminal')).toBe(false);
 });
 it('combines class and background gold and saves actual item quantities',()=>{
  const initial=gold();
  expect(remainingCp(initial,'rogue','criminal')).toBe(15000);
  const next=checkoutStartingEquipment(initial,'rogue','criminal',{'shortsword':1,'arrows':20,'leather-armor':1});
  const spent=ITEM_BY_ID.shortsword.costCp+ITEM_BY_ID.arrows.costCp*20+ITEM_BY_ID['leather-armor'].costCp;
  expect(remainingCp(next,'rogue','criminal')).toBe(15000-spent);
  expect(inventory(next,'rogue','criminal')).toMatchObject({shortsword:1,arrows:20,'leather-armor':1});
  expect(carryingWeight(next,'rogue','criminal')).toBeGreaterThan(0);
  const restored=JSON.parse(JSON.stringify(next));
  expect(inventory(restored,'rogue','criminal').shortsword).toBe(1);
 });
 it('adds purchases atomically, without changing package choices',()=>{
  const first=checkoutStartingEquipment(gold(),'rogue','criminal',{dagger:2});
  const second=checkoutStartingEquipment(first,'rogue','criminal',{dagger:1,rope:1});
  expect(second.classPackage).toBe(1);
  expect(second.backgroundPackage).toBe(1);
  expect(second.purchases.dagger).toBe(3);
  expect(second.purchases.rope).toBe(1);
  expect(first.purchases.dagger).toBe(2);
 });
 it('rejects overspending and malformed carts without changing purchases',()=>{
  const first=gold();
  expect(()=>checkoutStartingEquipment(first,'rogue','criminal',{'plate-armor':1})).toThrow('Not enough');
  expect(()=>checkoutStartingEquipment(first,'rogue','criminal',{'not-an-item':1})).toThrow('Invalid');
  expect(()=>checkoutStartingEquipment(first,'rogue','criminal',{dagger:-1})).toThrow('Invalid');
  expect(()=>checkoutStartingEquipment(first,'rogue','criminal',{dagger:1.5})).toThrow('Invalid');
  expect(()=>checkoutStartingEquipment(first,'rogue','criminal',{})).toThrow('Add equipment');
  expect(first.purchases).toEqual({});
 });
 it('renders the actual in-game MerchantShop interface with the full starting catalog',()=>{
  const campaign=newCampaign('Builder Test','builder-test');
  const html=renderToString(createElement(MerchantShop,{
   campaign,saving:false,onClose:()=>{},onPrepare:async()=>{},onRevise:async()=>{},
   onSettle:async()=>{},onDiscuss:async()=>{},onSupplyChange:()=>{},
   showDmRecommendations:false,
   startingShop:{fundsCp:15000,weight:0,capacity:120,owned:{},catalog:STARTING_EQUIPMENT_CATALOG,onCheckout:()=>{},onSell:()=>{}},
  }));
  expect(html).toContain('Starting Equipment Shop');
  expect(html).toContain('Search merchandise');
  expect(html).toContain('Jump to merchandise sections');
  expect(html).toContain('Merchant inventory');
  expect(html).toContain('Compact purchase summary');
  expect(html).toContain('Review Cart');
  expect(html).toContain('Acid');
  expect(html).not.toContain('Potion of Healing');
  expect(html).not.toContain('Discuss order with DM');
  expect(html).not.toContain('City supplier orders');
 });
 it('uses official equipment IDs and prevents shopping before a GP choice',()=>{
  const packaged={...emptyEquipment(),classPackage:0,backgroundPackage:0};
  expect(()=>checkoutStartingEquipment(packaged,'rogue','criminal',{dagger:1})).toThrow('GP');
  expect(()=>checkoutStartingEquipment(gold(),'rogue','criminal',{'spell-scroll-cantrip':1})).toThrow('Invalid');
  expect(()=>checkoutStartingEquipment(gold(),'rogue','criminal',{'potion-of-healing':1})).toThrow('Invalid');
 });
 it('resells owned leather armor for 5 GP without altering original package grants',()=>{
  const purchased=checkoutStartingEquipment(gold(),'rogue','criminal',{'leather-armor':1,'dagger':2});
  const before=remainingCp(purchased,'rogue','criminal');
  const sold=sellStartingEquipment(purchased,'rogue','criminal','leather-armor',1);
  expect(remainingCp(sold,'rogue','criminal')).toBe(before+500);
  expect(inventory(sold,'rogue','criminal')['leather-armor']).toBeUndefined();
  expect(sold.purchases['leather-armor']).toBe(1);
  expect(sold.sold?.['leather-armor']).toBe(1);
  expect(inventory(JSON.parse(JSON.stringify(sold)),'rogue','criminal').dagger).toBe(2);
  expect(()=>sellStartingEquipment(sold,'rogue','criminal','leather-armor',1)).toThrow('Not enough');
 });
 it('prevents sales of absent or magical items and preserves funds after invalid transactions',()=>{
  const start=gold();
  expect(()=>sellStartingEquipment(start,'rogue','criminal','leather-armor',1)).toThrow('Not enough');
  expect(()=>sellStartingEquipment(start,'rogue','criminal','potion-of-healing',1)).toThrow('does not buy');
  expect(()=>sellStartingEquipment(start,'rogue','criminal','dagger',0)).toThrow('quantity');
  expect(remainingCp(start,'rogue','criminal')).toBe(15000);
  const first=checkoutStartingEquipment(start,'rogue','criminal',{dagger:1});
  const sold=sellStartingEquipment(first,'rogue','criminal','dagger',1);
  const repeat=checkoutStartingEquipment(sold,'rogue','criminal',{dagger:1});
  expect(inventory(repeat,'rogue','criminal').dagger).toBe(1);
  expect(remainingCp(repeat,'rogue','criminal')).toBe(15000-200+100-200);
 });
 it('shows owned component counts from the class Burglar’s Pack and sells individual supplies',()=>{
  const starting={...emptyEquipment(),classPackage:0,backgroundPackage:1};
  const available=inventory(starting,'rogue','criminal');
  expect(available['burglar-s-pack']).toBeUndefined();
  expect(available.rations).toBe(5);
  expect(available.rope).toBe(1);
  expect(()=>sellStartingEquipment(starting,'rogue','criminal','burglar-s-pack',1)).toThrow('Not enough');
  const sold=sellStartingEquipment(starting,'rogue','criminal','rations',2);
  expect(inventory(sold,'rogue','criminal').rations).toBe(3);
  expect(remainingCp(sold,'rogue','criminal')).toBeGreaterThan(remainingCp(starting,'rogue','criminal'));
  const purchased=checkoutStartingEquipment(sold,'rogue','criminal',{rations:4});
  expect(inventory(purchased,'rogue','criminal').rations).toBe(7);
  expect(inventory(JSON.parse(JSON.stringify(purchased)),'rogue','criminal').rations).toBe(7);
 });
 it('allows resale of gear supplied by an original background package',()=>{
  const mixed={...emptyEquipment(),classPackage:1,backgroundPackage:0};
  expect(inventory(mixed,'rogue','criminal').dagger).toBe(2);
  const sold=sellStartingEquipment(mixed,'rogue','criminal','dagger',1);
  expect(sold.purchases).toEqual({});
  expect(sold.sold?.dagger).toBe(1);
  expect(inventory(sold,'rogue','criminal').dagger).toBe(1);
  expect(remainingCp(sold,'rogue','criminal')).toBe(11700);
  const restored=JSON.parse(JSON.stringify(sold));
  expect(inventory(restored,'rogue','criminal').dagger).toBe(1);
 });

});
