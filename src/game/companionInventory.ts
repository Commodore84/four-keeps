import type {Campaign} from './campaign';
import type {PartyAlly} from './partyAllies';
import {ITEM_BY_ID} from './creationEquipment';
import {NPC_CLASS_KITS} from './npcClassKits';
import {npcAbilityIncrease,npcProficiency,npcProgressedWeapon} from './npcClassResources';
import type {TacticalWeapon} from './combatScenario';
import {discardInventoryItem} from './inventoryDiscard';
import {ownedMagicWearables} from './magicEquipment';
import {completePlayerRest} from './playerRecovery';
import {restoreTravelingCompanions} from './partyAllies';
import {MAGIC_ITEMS} from './magicWishlist';
import {healingPotionAmount,isHealingPotion,type HealingPotionName} from './healingPotions';

type Ledger=NonNullable<Campaign['inventoryLedger']>;
export type CompanionLoadout={melee?:string;ranged?:string;armor?:string;shield?:string};
export const companionProtectionItems=['Cloak of Protection','Ring of Protection'] as const;
export type CompanionProtectionItem=typeof companionProtectionItems[number];
export type CompanionInventory=Ledger&{loadout:CompanionLoadout;magic?:Partial<Record<CompanionProtectionItem,{worn:boolean;attuned:boolean}>>};
const denominations={CP:1,SP:10,EP:50,GP:100,PP:1000} as const;
const emptyCoins=()=>({CP:0,SP:0,EP:0,GP:0,PP:0});
const coinTotal=(currency:Ledger['currency'])=>Object.entries(denominations).reduce((sum,[key,rate])=>sum+currency[key as keyof typeof denominations]*rate,0);
function coins(total:number):Ledger['currency']{
 if(!Number.isSafeInteger(total)||total<0)throw Error('Insufficient funds or wallet overflow.');
 const result=emptyCoins();for(const key of ['PP','GP','EP','SP','CP'] as const){result[key]=Math.floor(total/denominations[key]);total%=denominations[key];}return result;
}
export const hasCompanionInventory=(ally:PartyAlly)=> (ally.classId==='fighter'||ally.classId==='rogue')&&(ally.membership==='permanent'||ally.membership===undefined);
const quantity=(ledger:Ledger,name:string)=>ledger.gear.find(g=>g.name.toLowerCase()===name.toLowerCase())?.quantity??0;
const meleeIds=['dagger','shortsword','rapier','scimitar','longsword','mace','club','warhammer','battleaxe'];
const rangedIds=['shortbow','longbow'];
export function companionEquipmentChoices(ally:PartyAlly,slot:keyof CompanionLoadout){
 if(!hasCompanionInventory(ally))return [];
 const ledger=companionInventory(ally),fighter=ally.classId==='fighter';
 return Object.values(ITEM_BY_ID).filter(item=>quantity(ledger,item.name)>0&&(
  slot==='melee'?meleeIds.includes(item.id)&&(fighter||item.weaponGroup==='simple'||item.properties?.includes('Finesse')||item.properties?.includes('Light')):
  slot==='ranged'?rangedIds.includes(item.id)&&(fighter||item.id==='shortbow'):
  slot==='armor'?item.category==='armor'&&(fighter||item.armorGroup==='Light')&&(!item.strength||item.strength<=10+2*(NPC_CLASS_KITS[ally.classId!].str+npcAbilityIncrease(ally.classId!,ally.level??1,'str'))):
  fighter&&item.category==='shield'));
}
/** Materialize the already-owned, formerly implicit fixed kit exactly once. */
export function companionInventory(ally:PartyAlly):CompanionInventory{
 if(!hasCompanionInventory(ally))throw Error('Personal inventory is supported for permanent Fighter and Rogue companions.');
 if(ally.inventory)return ally.inventory;
 const fighter=ally.classId==='fighter',loadout={melee:fighter?'longsword':'shortsword',ranged:fighter?'longbow':'shortbow',armor:fighter?'chain-mail':'leather-armor'};
 return {currency:emptyCoins(),gear:[...Object.values(loadout).map(id=>({name:ITEM_BY_ID[id].name,quantity:1})),{name:'Arrows',quantity:20}],loadout};
}
export function validCompanionInventory(ally:PartyAlly):boolean{
 if(ally.inventory===undefined)return true;
 if(!hasCompanionInventory(ally))return false;
 const inv=ally.inventory;
 if(!inv||!inv.currency||!Array.isArray(inv.gear)||!inv.loadout||typeof inv.loadout!=='object'||Array.isArray(inv.loadout))return false;
 if(!Object.keys(denominations).every(key=>Number.isSafeInteger(inv.currency[key as keyof typeof denominations])&&inv.currency[key as keyof typeof denominations]>=0)||!Number.isSafeInteger(coinTotal(inv.currency)))return false;
 if(inv.gear.length>500||!inv.gear.every(g=>g&&typeof g.name==='string'&&g.name.trim()===g.name&&g.name.length>0&&g.name.length<=160&&Number.isSafeInteger(g.quantity)&&g.quantity>0)||new Set(inv.gear.map(g=>g.name.toLowerCase())).size!==inv.gear.length)return false;
 if(inv.magic!==undefined&&(!inv.magic||typeof inv.magic!=='object'||Array.isArray(inv.magic)||Object.entries(inv.magic).some(([name,state])=>!companionProtectionItems.includes(name as CompanionProtectionItem)||!state||typeof state.worn!=='boolean'||typeof state.attuned!=='boolean'||quantity(inv,name)<1)))return false;
 return Object.entries(inv.loadout).every(([slot,id])=>['melee','ranged','armor','shield'].includes(slot)&&typeof id==='string'&&companionEquipmentChoices(ally,slot as keyof CompanionLoadout).some(item=>item.id===id))&&!(inv.loadout.shield&&inv.loadout.ranged);
}
export function materializeCompanionInventories(c:Campaign):Campaign{
 if(!c.partyAllies?.some(a=>hasCompanionInventory(a)&&!a.inventory))return c;
 return {...c,partyAllies:c.partyAllies.map(a=>hasCompanionInventory(a)&&!a.inventory?{...a,inventory:companionInventory(a)}:a)};
}
function editable(c:Campaign,allyId:string){
 if(!c.characterIdentity||!c.inventoryLedger||c.companionEncounter?.status==='active'||c.adventureSession?.status==='encounter'||c.combat&&c.combat.status!=='completed')throw Error('Manage party gear outside combat.');
 const ally=c.partyAllies?.find(a=>a.id===allyId&&a.active);
 if(!ally||!hasCompanionInventory(ally))throw Error('Choose a traveling permanent Fighter or Rogue.');
 return {ally,inv:companionInventory(ally),player:c.inventoryLedger};
}
function save(c:Campaign,ally:PartyAlly,inv:CompanionInventory):Campaign{
 const updated={...ally,inventory:inv};if(!validCompanionInventory(updated))throw Error('Invalid companion inventory.');
 return {...c,partyAllies:c.partyAllies!.map(a=>a.id===ally.id?updated:a)};
}
function adjust(ledger:Ledger,name:string,delta:number):Ledger{
 const prior=quantity(ledger,name),next=prior+delta;
 if(!Number.isSafeInteger(next)||next<0||!Number.isSafeInteger(delta)||delta===0)throw Error('Invalid item quantity.');
 const entry=ledger.gear.find(g=>g.name.toLowerCase()===name.toLowerCase());
 return {...ledger,gear:entry?ledger.gear.flatMap(g=>g===entry?(next?[{...g,quantity:next}]:[]):[g]):[...ledger.gear,{name,quantity:next}]};
}
const isPersistentMagic=(name:string)=>!Object.values(ITEM_BY_ID).some(i=>i.name.toLowerCase()===name.toLowerCase()&&['weapon','armor','shield'].includes(i.category))&&MAGIC_ITEMS.some(i=>i.name.toLowerCase()===name.toLowerCase())&&!isHealingPotion(name);
export function transferCompanionItem(c:Campaign,allyId:string,name:string,amount:number,toCompanion:boolean,expectedQuantity:number):Campaign{
 const {ally,inv,player}=editable(c,allyId);
 if(isPersistentMagic(name)){
  if(!companionProtectionItems.includes(name as CompanionProtectionItem))throw Error('Only supported passive magic wearables and healing potions can be transferred; charged items stay with the player.');
  if(toCompanion?ownedMagicWearables(c).some(item=>item.name===name&&(item.worn||item.attuned)):!!(inv.magic?.[name as CompanionProtectionItem]?.worn||inv.magic?.[name as CompanionProtectionItem]?.attuned))throw Error('Remove and end attunement before transferring this magic item.');
 }
 const source=toCompanion?player:inv,row=source.gear.find(g=>g.name===name);
 if(!row||row.quantity!==expectedQuantity||!Number.isSafeInteger(amount)||amount<1||amount>row.quantity)throw Error('Inventory changed or quantity invalid.');
 if(toCompanion){
  const next=discardInventoryItem(c,name,amount,expectedQuantity,'Transferred to '+ally.name);
  return save(next,ally,{...inv,...adjust(inv,name,amount)});
 }
 const reduced=adjust(inv,name,-amount),loadout={...inv.loadout},magic={...inv.magic};
 if(!quantity(reduced,name)&&companionProtectionItems.includes(name as CompanionProtectionItem))delete magic[name as CompanionProtectionItem];
 if(!quantity(reduced,name))for(const slot of Object.keys(loadout) as (keyof CompanionLoadout)[])if(ITEM_BY_ID[loadout[slot]??'']?.name===name)delete loadout[slot];
 const nextPlayer=adjust(player,name,amount);
 const legacySupply={Dagger:'daggers',Arrows:'arrows',Caltrops:'caltrops','Ball Bearings':'ballBearings'} as const;
 const key=legacySupply[name as keyof typeof legacySupply];
 return save({...c,inventoryLedger:nextPlayer,...(c.equipment&&key?{equipment:{...c.equipment,[key]:quantity(nextPlayer,name)}}:{})},ally,{...inv,...reduced,loadout,magic});
}
export function transferCompanionCoins(c:Campaign,allyId:string,copper:number,toCompanion:boolean):Campaign{
 const {ally,inv,player}=editable(c,allyId);
 if(!Number.isSafeInteger(copper)||copper<=0)throw Error('Enter a positive whole number of copper pieces.');
 const delta=toCompanion?copper:-copper;
 return save({...c,inventoryLedger:{...player,currency:coins(coinTotal(player.currency)-delta)}},ally,{...inv,currency:coins(coinTotal(inv.currency)+delta)});
}
export function equipCompanionItem(c:Campaign,allyId:string,slot:keyof CompanionLoadout,itemId:string):Campaign{
 const {ally,inv}=editable(c,allyId);
 if(!['melee','ranged','armor','shield'].includes(slot))throw Error('Invalid equipment slot.');
 if(itemId&&!companionEquipmentChoices({...ally,inventory:inv},slot).some(item=>item.id===itemId))throw Error('Unsupported or unowned companion equipment.');
 const loadout={...inv.loadout};if(itemId)loadout[slot]=itemId;else delete loadout[slot];
 if(loadout.shield&&loadout.ranged)throw Error('Unequip the bow or shield first.');
 return save(c,ally,{...inv,loadout});
}
export function useCompanionHealingPotion(c:Campaign,allyId:string,name:HealingPotionName,expectedQuantity:number,expectedHp:number,rollDie:()=>number):Campaign{
 const {ally,inv}=editable(c,allyId);
 if(!isHealingPotion(name)||quantity(inv,name)!==expectedQuantity||expectedQuantity<1||ally.currentHp!==expectedHp||expectedHp<1||expectedHp>=ally.maxHp)throw Error('Potion or HP changed; a conscious injured companion is required.');
 const hp=Math.min(ally.maxHp,ally.currentHp+healingPotionAmount(name,rollDie));
 return save(c,{...ally,currentHp:hp},{...inv,...adjust(inv,name,-1)});
}
export function companionProtectionBonus(ally:PartyAlly|undefined):number{
 if(!ally?.inventory)return 0;
 return companionProtectionItems.filter(name=>quantity(ally.inventory!,name)>0&&ally.inventory!.magic?.[name]?.worn&&ally.inventory!.magic?.[name]?.attuned).length;
}
export function wearCompanionMagic(c:Campaign,allyId:string,name:CompanionProtectionItem,worn:boolean):Campaign{
 const {ally,inv}=editable(c,allyId);
 if(!companionProtectionItems.includes(name)||!quantity(inv,name))throw Error('Unsupported or unowned magic wearable.');
 return save(c,ally,{...inv,magic:{...inv.magic,[name]:{worn,attuned:inv.magic?.[name]?.attuned??false}}});
}
export function attuneCompanionMagic(c:Campaign,allyId:string,name:CompanionProtectionItem,end:boolean,confirmedSafe:boolean):Campaign{
 const {inv}=editable(c,allyId);
 if(!confirmedSafe||!companionProtectionItems.includes(name)||!quantity(inv,name)||!!inv.magic?.[name]?.attuned===!end)throw Error('Confirm a safe short rest and a new attunement choice.');
 const rested=restoreTravelingCompanions(completePlayerRest(c,'short',{confirmedSafe}),'short',true);
 const next=editable(rested,allyId);
 return save(rested,next.ally,{...next.inv,magic:{...next.inv.magic,[name]:{worn:next.inv.magic?.[name]?.worn??false,attuned:!end}}});
}
/** For legacy fixed kits keep the verified existing profile; explicit gear never falls back to a removed weapon. */
export function companionWeapons(ally:PartyAlly|undefined,base:readonly TacticalWeapon[]):TacticalWeapon[]{
 if(!ally?.inventory||!hasCompanionInventory(ally))return ally?.classId?base.map(w=>npcProgressedWeapon(ally.classId!,ally.level??1,w)):[...base];
 const inv=ally.inventory,level=ally.level??1,cls=ally.classId!,kit=NPC_CLASS_KITS[cls];
 const str=kit.str+npcAbilityIncrease(cls,level,'str'),dex=kit.dex+npcAbilityIncrease(cls,level,'dex');
 const weapon=(id:string|undefined,ranged:boolean):TacticalWeapon|undefined=>{
  const item=ITEM_BY_ID[id??''];if(!item?.damage)return undefined;
  const [dice,damage]=item.damage.split(' '),modifier=ranged?dex:item.properties?.includes('Finesse')?Math.max(str,dex):str;
  const normal=ranged?(id==='longbow'?150:80):undefined;
  return {name:item.name,dice,modifier,bonus:npcProficiency(level)+modifier,type:(damage[0].toUpperCase()+damage.slice(1)) as TacticalWeapon['type'],reach:normal?normal*4:5,...(normal?{normal,ammunition:quantity(inv,'Arrows')}:{})};
 };
 return [weapon(inv.loadout.melee,false)??{name:'Unarmed Strike',dice:'1d1',modifier:str,bonus:npcProficiency(level)+str,type:'Bludgeoning',reach:5},...(inv.loadout.ranged?[weapon(inv.loadout.ranged,true)!]:[])];
}
export function companionArmorClass(ally:PartyAlly|undefined,base:number):number{
 if(!ally?.inventory||!hasCompanionInventory(ally))return base+(ally?.classId==='rogue'?npcAbilityIncrease('rogue',ally.level??1,'dex'):0);
 const dex=NPC_CLASS_KITS[ally.classId!].dex+npcAbilityIncrease(ally.classId!,ally.level??1,'dex'),armor=ITEM_BY_ID[ally.inventory.loadout.armor??''];
 return (armor?armor.baseAC!+(armor.armorGroup==='Heavy'?0:Math.min(dex,armor.dexCap??99)):10+dex)+(ally.inventory.loadout.shield?2:0)+companionProtectionBonus(ally);
}
export function withCompanionAmmo(ally:PartyAlly,remaining:number|undefined):PartyAlly{
 if(!ally.inventory||!ally.inventory.loadout.ranged||remaining===undefined)return ally;
 const prior=quantity(ally.inventory,'Arrows');
 if(!Number.isSafeInteger(remaining)||remaining<0||remaining>prior)throw Error('Invalid companion ammunition balance.');
 return remaining===prior?ally:{...ally,inventory:{...ally.inventory,...adjust(ally.inventory,'Arrows',remaining-prior)}};
}
