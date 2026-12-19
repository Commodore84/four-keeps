import type {Campaign} from './campaign';
import type {PartyAlly} from './partyAllies';

export const MAX_NPC_COMPANIONS=3;
export const MAX_ADVENTURING_PARTY=1+MAX_NPC_COMPANIONS;

/** One authoritative roster for the adventure, the DM and the original encounter engine. */
export function travelingCompanions(campaign:Pick<Campaign,'partyAllies'>):PartyAlly[]{
 return (campaign.partyAllies??[]).filter(ally=>ally.active);
}
export function combatReadyCompanions(campaign:Pick<Campaign,'partyAllies'>):PartyAlly[]{
 return travelingCompanions(campaign).filter(ally=>ally.currentHp>0);
}
export function partyAdventureContext(campaign:Campaign){
 const members=(campaign.partyAllies??[]).map(a=>({
  id:a.id,name:a.name,classId:a.classId??a.profile,level:a.level??1,
  membership:a.membership??(a.classId?'permanent':'temporary'),partyLevel:a.partyLevel??null,xp:a.xp??0,mechanicsPending:a.mechanicsPending??false,
  subclassId:a.subclassId??null,active:a.active,conscious:a.currentHp>0,
  currentHp:a.currentHp,maxHp:a.maxHp,
  preferredRole:a.preferredRole??null,temperamentMode:a.temperamentMode??'dm',temperament:a.temperamentMode==='custom'?a.temperament??null:null,resourceUsed:a.resourceUsed??{}
 }));
 const traveling=members.filter(a=>a.active);
 return {
  player:{name:campaign.characterIdentity?.name||'Player',role:'player' as const},
  members,travelingCount:1+traveling.length,
  combatReadyCount:1+traveling.filter(a=>a.conscious).length,
  companionSlotsAvailable:Math.max(0,MAX_NPC_COMPANIONS-members.length),
  maxPartySize:MAX_ADVENTURING_PARTY
 };
}
