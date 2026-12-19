import type {Campaign} from './campaign';
import {completePlayerRest} from './playerRecovery';
import {restoreTravelingCompanions} from './partyAllies';

/** The small runtime-supported reward roster. Already-owned legacy catalog
 * entries remain identified; new discovered items cannot be used before study. */
export const DISCOVERABLE_MAGIC_ITEMS=['Cloak of Protection','Ring of Protection','Boots of Elvenkind','Wand of Magic Missiles','Wand of Web','Potion of Healing','Potion of Healing (greater)'] as const;
export type DiscoverableMagicItem=typeof DISCOVERABLE_MAGIC_ITEMS[number];
export type MagicDiscovery={id:string;name:DiscoverableMagicItem;appearance:string;identified:boolean};
const validId=(id:unknown):id is string=>typeof id==='string'&&/^[a-zA-Z0-9:_%-]{3,200}$/.test(id);
export function validMagicDiscoveries(value:unknown):boolean{
 return value===undefined||Array.isArray(value)&&value.length<=1000&&value.every(d=>d&&validId(d.id)&&DISCOVERABLE_MAGIC_ITEMS.includes(d.name)&&typeof d.appearance==='string'&&d.appearance.trim()===d.appearance&&d.appearance.length>0&&d.appearance.length<=100&&typeof d.identified==='boolean')&&new Set(value.map(d=>d.id)).size===value.length;
}
/** Caller must validate a settled, canonical discovery/quest/encounter reward. */
export function recordMagicDiscovery(c:Campaign,id:string,name:DiscoverableMagicItem,appearance:string):Campaign{
 if(c.magicDiscoveries?.some(d=>d.id===id))return c;
 const discoveries=[...(c.magicDiscoveries??[]),{id,name,appearance:appearance.trim(),identified:false}];
 if(!validMagicDiscoveries(discoveries))throw Error('Invalid magic discovery.');
 return {...c,magicDiscoveries:discoveries};
}
export function identifyDiscoveredMagic(c:Campaign,id:string,confirmedSafe:boolean,now=new Date().toISOString()):Campaign{
 const item=c.magicDiscoveries?.find(d=>d.id===id);
 if(!item||item.identified||!c.inventoryLedger||!confirmedSafe)throw Error('Choose an unidentified possession and confirm a safe short rest.');
 const rested=restoreTravelingCompanions(completePlayerRest(c,'short',{confirmedSafe},now),'short',true);
 const ledger=rested.inventoryLedger!,existing=ledger.gear.find(g=>g.name.toLowerCase()===item.name.toLowerCase());
 const count=(existing?.quantity??0)+1;if(!Number.isSafeInteger(count))throw Error('Inventory exceeds safe range.');
 return {...rested,inventoryLedger:{...ledger,gear:existing?ledger.gear.map(g=>g===existing?{...g,quantity:count}:g):[...ledger.gear,{name:item.name,quantity:1}]},magicDiscoveries:rested.magicDiscoveries!.map(d=>d.id===id?{...d,identified:true}:d),
  journal:[...rested.journal,{id:'identified-'+id,kind:'system',text:'Identified '+item.name+' during a short rest.',createdAt:now}]};
}
