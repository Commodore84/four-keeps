import {describe,it,expect} from 'vitest';
import {newCampaign,isCampaign} from './campaign';
import {recordMagicDiscovery,identifyDiscoveredMagic} from './magicDiscovery';
import {ownedMagicWearables,wearMagicItem,magicProtectionBonus} from './magicEquipment';
import {completePlayerRest} from './playerRecovery';
import {recruitPartyAlly} from './partyAllies';
import {transferCompanionItem,wearCompanionMagic,attuneCompanionMagic,companionArmorClass,companionProtectionBonus} from './companionInventory';
import {createBackup,parseBackup} from './backup';

function fixture(){
 const c={...newCampaign('Treasure'),characterIdentity:{name:'Raven',classId:'rogue',speciesId:'human',backgroundId:'criminal',draftId:'draft',pronouns:'',appearance:'',personality:'',backstory:''},inventoryLedger:{currency:{CP:0,SP:0,EP:0,GP:0,PP:0},gear:[]}};
 return recruitPartyAlly(c,{id:'ally-fighter',name:'Tess',classId:'fighter'},true);
}
describe('supported magic discovery and companion transfer',()=>{
 it('keeps an unidentified discovery separate, restores it and identifies during a real short rest once',()=>{
  const c=recordMagicDiscovery(fixture(),'loot-thread-1','Cloak of Protection','An embroidered cloak');
  expect(ownedMagicWearables(c)).toEqual([]);
  expect(recordMagicDiscovery(c,'loot-thread-1','Cloak of Protection','A cloak')).toBe(c);
  expect(()=>identifyDiscoveredMagic(c,'loot-thread-1',false)).toThrow();
  const restored=parseBackup(JSON.stringify(createBackup(c)));
  const identified=identifyDiscoveredMagic(restored,'loot-thread-1',true);
  expect(identified.elapsedMinutes).toBe(60);
  expect(ownedMagicWearables(identified)[0].name).toBe('Cloak of Protection');
  expect(()=>identifyDiscoveredMagic(identified,'loot-thread-1',true)).toThrow();
  expect(isCampaign(identified)).toBe(true);
 });
 it('requires removal and unattunement before transfer, then independently attunes companion protection',()=>{
  let c=identifyDiscoveredMagic(recordMagicDiscovery(fixture(),'loot-thread-2','Ring of Protection','A silver ring'),'loot-thread-2',true);
  c=wearMagicItem(c,'ring-of-protection',true);
  c=completePlayerRest(c,'short',{confirmedSafe:true,attunement:{itemId:'ring-of-protection'}});
  expect(magicProtectionBonus(c)).toBe(1);
  expect(()=>transferCompanionItem(c,'ally-fighter','Ring of Protection',1,true,1)).toThrow();
  c=wearMagicItem(c,'ring-of-protection',false);c=completePlayerRest(c,'short',{confirmedSafe:true,attunement:{itemId:'ring-of-protection',end:true}});
  c=transferCompanionItem(c,'ally-fighter','Ring of Protection',1,true,1);
  expect(magicProtectionBonus(c)).toBe(0);
  c=wearCompanionMagic(c,'ally-fighter','Ring of Protection',true);
  expect(companionProtectionBonus(c.partyAllies![0])).toBe(0);
  c=attuneCompanionMagic(c,'ally-fighter','Ring of Protection',false,true);
  expect(companionProtectionBonus(c.partyAllies![0])).toBe(1);
  expect(companionArmorClass(c.partyAllies![0],16)).toBe(17);
  c=parseBackup(JSON.stringify(createBackup(c)));
  expect(companionProtectionBonus(c.partyAllies![0])).toBe(1);
  expect(()=>transferCompanionItem(c,'ally-fighter','Ring of Protection',1,false,1)).toThrow();
  c=wearCompanionMagic(c,'ally-fighter','Ring of Protection',false);
  c=attuneCompanionMagic(c,'ally-fighter','Ring of Protection',true,true);
  c=transferCompanionItem(c,'ally-fighter','Ring of Protection',1,false,1);
  expect(ownedMagicWearables(c)[0]).toMatchObject({name:'Ring of Protection',worn:false,attuned:false});
 });
});
