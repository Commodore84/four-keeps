import type {Campaign} from './campaign';
import {recordMagicDiscovery,type DiscoverableMagicItem} from './magicDiscovery';
import {narrativeCheckActionId} from './noncombatXp';

// Bounded campaign rewards; no DM-supplied quantities, prices or effects.
const POLICY={
 'Rations':{quantity:2,level:1},'Potion of Healing':{quantity:1,level:1},
 'Potion of Healing (greater)':{quantity:1,level:5},
 'Boots of Elvenkind':{quantity:1,level:5,appearance:'A pair of unusually quiet boots'},
 'Wand of Magic Missiles':{quantity:1,level:5,appearance:'A finely etched wand'},
 'Cloak of Protection':{quantity:1,level:5,appearance:'A finely embroidered cloak'},
 'Ring of Protection':{quantity:1,level:8,appearance:'A polished silver ring'},
 'Wand of Web':{quantity:1,level:8,appearance:'A wand wrapped in silvery thread'}
} as const;
type Item=keyof typeof POLICY;
type Source='quest'|'thread'|'scene'|'combat';
export type LootAward={id:string;itemName:Item;quantity:number;source:Source};
const sources=['quest','thread','scene','combat'];
const known=(name:unknown):name is Item=>typeof name==='string'&&Object.hasOwn(POLICY,name);
export function validLootAwards(value:unknown):boolean{
 return value===undefined||Array.isArray(value)&&value.length<=2000&&value.every(a=>{const name:unknown=a?.itemName;return a&&typeof a.id==='string'&&a.id.length>5&&a.id.length<=512&&known(name)&&a.quantity===POLICY[name].quantity&&sources.includes(a.source);})&&new Set(value.map(a=>a.id)).size===value.length;
}
/** Settled quest, verified XP evidence, or genuine persisted victory handoff.
 * Nomination alone cannot mint goods. One item award per canonical event. */
export function awardVerifiedAdventureLoot(before:Campaign,after:Campaign,actionId:string,raw:unknown,checkSucceeded?:boolean):Campaign{
 if(!raw||typeof raw!=='object'||Array.isArray(raw)||before.id!==after.id||
  !after.inventoryLedger||after.adventureSession?.status!=='exploring'||after.adventureSession.pendingEncounter||
  after.pendingAdventureAction||after.pendingCheck||after.pendingClarification||after.pendingTrapSave||
  before.pendingMerchantNegotiation||before.pendingMerchantPurchase||after.pendingMerchantPurchase||
  after.companionEncounter?.status==='active'||after.combat&&after.combat.status!=='completed')return after;
 const n=raw as Record<string,unknown>;
 if(Object.keys(n).length!==3||!known(n.itemName)||typeof n.sourceId!=='string'||!sources.includes(n.source as string))return after;
 const source=n.source as Source,itemName=n.itemName,policy=POLICY[itemName];
 if((before.character?.level??1)<policy.level)return after;
 if((source==='combat'||source==='scene')&&'appearance' in policy)return after;
 let eventId:string;
 if(source==='combat'){
  const pending=before.postCombatFollowUp;
  if(n.sourceId!=='victory'||!pending||pending.id!==actionId||pending.outcome!=='victory'||after.postCombatFollowUp||
   before.journal.some(e=>e.id==='dm-post-combat-'+actionId)||!after.journal.some(e=>e.id==='dm-post-combat-'+actionId&&e.kind==='dm'))return after;
  eventId='combat:'+pending.id;
 }else{
  if(before.postCombatFollowUp||before.location!==after.location)return after;
  if(before.pendingCheck){
   if(checkSucceeded!==true||actionId!==narrativeCheckActionId(before.pendingCheck.token))return after;
  }else if(checkSucceeded!==undefined||before.pendingAdventureAction?.id!==actionId||!after.journal.some(e=>e.id===actionId+'-dm'&&e.kind==='dm'))return after;
  if(source==='quest'){
   const prior=before.quests?.find(q=>q.id===n.sourceId),done=after.quests?.find(q=>q.id===n.sourceId);
   if(prior?.status!=='active'||done?.status!=='completed'||!done.objectives.every(o=>o.complete)||
    !after.appliedQuestActionIds?.includes(actionId)||prior.promisedReward?.trim().toLowerCase()!==itemName.toLowerCase())return after;
   eventId='quest:'+prior.id;
  }else{
   const priorIds=new Set((before.xpAwards??[]).map(a=>a.id));
   const id=(after.xpAwards??[]).find(a=>!priorIds.has(a.id)&&(source==='thread'
    ?a.id==='noncombat-thread:'+n.sourceId
    :before.pendingSceneCheck?.featureId===n.sourceId&&a.id.startsWith('noncombat-scene:')&&a.id.endsWith(':'+n.sourceId)))?.id;
   if(!id)return after;
   eventId=id;
  }
 }
 const id='loot:'+eventId;
 if(before.lootAwards?.some(a=>a.id===id)||after.lootAwards?.some(a=>a.id===id))return after;
 const awards=[...(after.lootAwards??[]),{id,itemName,quantity:policy.quantity,source}];
 if(!validLootAwards(awards))return after;
 let next=after;
 if('appearance' in policy){
  // Magic is limited to durable quest/thread slugs and requires identification.
  if(!/^[a-zA-Z0-9:_%-]{3,200}$/.test(id))return after;
  next=recordMagicDiscovery(after,id,itemName as DiscoverableMagicItem,policy.appearance);
 }else{
  const ledger=after.inventoryLedger,owned=ledger.gear.find(g=>g.name.toLowerCase()===itemName.toLowerCase());
  const quantity=(owned?.quantity??0)+policy.quantity;if(!Number.isSafeInteger(quantity))return after;
  next={...after,inventoryLedger:{...ledger,gear:owned?ledger.gear.map(g=>g===owned?{...g,quantity}:g):[...ledger.gear,{name:itemName,quantity:policy.quantity}]}};
 }
 return {...next,lootAwards:awards,journal:[...next.journal,{id,kind:'system',text:'Recovered '+('appearance' in policy?policy.appearance:policy.quantity+' × '+itemName)+'.',createdAt:after.updatedAt}]};
}
