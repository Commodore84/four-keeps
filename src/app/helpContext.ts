import type {CharacterDraft} from './CharacterCreator';
import type {Campaign} from '../game/campaign';
export interface HelpContext {
 source:'verified-local-app';
 screen:string;
 character?:{id:string;name:string;classId?:string;speciesId?:string;builderStep?:string;abilities?:unknown;features?:unknown;forecast?:unknown;equipment?:unknown};
 campaign?:{id:string;title:string;location?:string;characterName?:string;questSummaries?:unknown;knownNpcNames?:unknown;journalSummary?:unknown;level?:unknown;xp?:unknown;hp?:unknown;maxHp?:unknown;gold?:number;inventory?:unknown;combat?:unknown;activeShop?:boolean;party?:unknown};
 app:{release:string;online:boolean;campaignCount:number;draftCount:number;dmAccessConfigured:boolean;lastSave?:string};
}
declare const __FOUR_KEEPS_RELEASE__:string;
export function helpContextSnapshot(opts:{screen:string;character?:CharacterDraft|null;campaign?:Campaign|null;campaignCount:number;draftCount:number;hasAccess:boolean}):HelpContext{
 const d=opts.character;
 const c=opts.campaign;
 return {
  source:'verified-local-app',screen:opts.screen,
  ...(d?{character:{
   id:d.id,name:d.identity.name||'Unnamed Character',classId:d.selections.classId,speciesId:d.selections.speciesId,
   builderStep:d.step,abilities:d.selections.abilities,
   features:d.selections.classChoices,
   forecast:d.forecast,
   equipment:d.selections.equipment
  }}:{}),
  ...(c?{campaign:{
   id:c.id,title:c.title,location:c.location,
   characterName:c.characterIdentity?.name,
   questSummaries:c.quests?.slice(0,20).map(q=>({id:q.id,title:q.title,status:q.status})),
   knownNpcNames:c.knownNpcNames,
   journalSummary:c.journal?.slice(-12).map(j=>({kind:j.kind,text:j.text.slice(0,320)})),
   level:c.character?.level,xp:c.xp,
   hp:c.character?.currentHitPoints,maxHp:c.character?.maxHitPoints,
   gold:c.inventoryLedger?.currency?.GP,
   inventory:c.inventoryLedger?.gear?.slice(0,30).map(item=>({name:item.name,quantity:item.quantity})),
   combat:c.combat?{active:true,round:c.combat.round}: {active:false},
   activeShop:!!c.merchantShopOpen,
   party:c.partyAllies?.slice(0,8).map(ally=>({name:ally.name})),

  }}:{}),
  app:{release:__FOUR_KEEPS_RELEASE__,online:navigator.onLine,campaignCount:opts.campaignCount,draftCount:opts.draftCount,dmAccessConfigured:opts.hasAccess,lastSave:c?.updatedAt}
 };
}
export function helpContextKey(c:HelpContext):string{return c.character?.id?'character:'+c.character.id:c.campaign?.id?'campaign:'+c.campaign.id:'general';}
