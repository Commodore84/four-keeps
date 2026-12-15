import {describe,expect,it} from 'vitest';
import {checkoutStartingEquipment,startingEquipmentShopAvailable} from './CharacterStartingShop';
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
 it('uses official equipment IDs and prevents shopping before a GP choice',()=>{
  const packaged={...emptyEquipment(),classPackage:0,backgroundPackage:0};
  expect(()=>checkoutStartingEquipment(packaged,'rogue','criminal',{dagger:1})).toThrow('GP');
  const scroll=checkoutStartingEquipment(gold(),'rogue','criminal',{'spell-scroll-cantrip':1});
  expect(scroll.purchases['spell-scroll-cantrip']).toBe(1);
 });
});
