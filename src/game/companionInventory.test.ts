import {describe,it,expect} from 'vitest';
import {newCampaign,isCampaign} from './campaign';
import {recruitPartyAlly,dismissPartyAlly} from './partyAllies';
import {companionInventory,transferCompanionItem,transferCompanionCoins,equipCompanionItem,companionWeapons,companionArmorClass,useCompanionHealingPotion,materializeCompanionInventories,withCompanionAmmo} from './companionInventory';
import {createBackup,parseBackup} from './backup';
import {walletCopper} from './frontierShop';

function fixture(){
 let c={...newCampaign('Gear'),characterIdentity:{name:'Raven',classId:'rogue',speciesId:'human',backgroundId:'criminal',draftId:'draft',pronouns:'',appearance:'',personality:'',backstory:''},inventoryLedger:{currency:{CP:0,SP:0,EP:0,GP:50,PP:0},gear:[{name:'Rapier',quantity:1},{name:'Studded Leather Armor',quantity:1},{name:'Arrows',quantity:10},{name:'Potion of Healing',quantity:2},{name:'Shield',quantity:1}]}};
 return recruitPartyAlly(c,{id:'ally-rogue',name:'Kell',classId:'rogue'},true);
}
describe('companion equipment and personal inventory',()=>{
 it('materializes fixed kit once, transfers ordinary gear, recalculates defense/attack and conserves coins',()=>{
  let c=fixture();const id='ally-rogue';
  expect(companionInventory(c.partyAllies![0]).gear.map(g=>g.name)).toEqual(['Shortsword','Shortbow','Leather Armor','Arrows']);
  c=transferCompanionItem(c,id,'Rapier',1,true,1);
  c=transferCompanionItem(c,id,'Studded Leather Armor',1,true,1);
  c=equipCompanionItem(c,id,'melee','rapier');c=equipCompanionItem(c,id,'armor','studded-leather-armor');
  expect(companionWeapons(c.partyAllies![0],[])[0]).toMatchObject({name:'Rapier',dice:'1d8',bonus:5});
  expect(companionArmorClass(c.partyAllies![0],14)).toBe(15);
  c=transferCompanionCoins(c,id,250,true);
  expect(walletCopper(c.inventoryLedger!.currency)+walletCopper(c.partyAllies![0].inventory!.currency)).toBe(5000);
  expect(()=>transferCompanionCoins(c,id,251,false)).toThrow();
  expect(()=>transferCompanionItem(c,id,'Rapier',1,true,1)).toThrow();
  c=transferCompanionItem(c,id,'Rapier',1,false,1);
  expect(c.partyAllies![0].inventory!.loadout.melee).toBeUndefined();
  expect(companionWeapons(c.partyAllies![0],[])[0].name).toBe('Unarmed Strike');
  expect(c.inventoryLedger!.gear.find(g=>g.name==='Rapier')?.quantity).toBe(1);
  expect(isCampaign(c)).toBe(true);
 });
 it('preserves ownership, spent ammunition, healing potion and identity on backup departure/rejoin',()=>{
  let c=materializeCompanionInventories(fixture());const id='ally-rogue';
  c=transferCompanionItem(c,id,'Arrows',10,true,10);
  c=transferCompanionItem(c,id,'Potion of Healing',1,true,2);
  c={...c,partyAllies:c.partyAllies!.map(a=>({...withCompanionAmmo(a,27),currentHp:1}))};
  expect(c.partyAllies![0].inventory!.gear.find(g=>g.name==='Arrows')?.quantity).toBe(27);
  expect(()=>useCompanionHealingPotion(c,id,'Potion of Healing',1,2,()=>4)).toThrow();
  c=useCompanionHealingPotion(c,id,'Potion of Healing',1,1,()=>4);
  expect(c.partyAllies![0].currentHp).toBe(c.partyAllies![0].maxHp);
  expect(c.partyAllies![0].inventory!.gear.some(g=>g.name==='Potion of Healing')).toBe(false);
  const previous=c.partyAllies![0];c=dismissPartyAlly(c,id,true);c=parseBackup(JSON.stringify(createBackup(c)));
  c=recruitPartyAlly(c,{id:'ally-newid',name:'Kell',classId:'rogue'},true);
  expect(c.partyAllies![0]).toEqual(previous);
  expect(materializeCompanionInventories(c)).toBe(c);
 });
 it('blocks unsupported equipment, temporary member transactions and invalid backup gear',()=>{
  let c=fixture();const id='ally-rogue';c=transferCompanionItem(c,id,'Shield',1,true,1);
  expect(()=>equipCompanionItem(c,id,'shield','shield')).toThrow();
  expect(()=>equipCompanionItem(c,id,'ranged','longbow')).toThrow();
  c=recruitPartyAlly(c,{id:'ally-guard',name:'Escort',profile:'guard',membership:'escort'},true);
  expect(()=>transferCompanionCoins(c,'ally-guard',10,true)).toThrow();
  const invalid={...c,partyAllies:c.partyAllies!.map(a=>a.id===id?{...a,inventory:{...a.inventory!,loadout:{armor:'plate-armor'}}}:a)};
  expect(isCampaign(invalid)).toBe(false);
 });
});
