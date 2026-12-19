import type {Campaign} from './campaign';
import {NPC_CLASS_IDS,type NpcClassId} from './npcClassKits';
import {recruitPartyAlly} from './partyAllies';

export type NpcInvitation={offerId:string;name:string;classId:NpcClassId;willing:true;offeredAt:string;reason?:string};
export function validNpcInvitation(value:unknown):value is NpcInvitation{
 if(!value||typeof value!=='object'||Array.isArray(value))return false;
 const v=value as NpcInvitation;
 return typeof v.offerId==='string'&&/^npc-offer-[a-z0-9-]{6,90}$/i.test(v.offerId)&&
  typeof v.name==='string'&&v.name.trim()===v.name&&v.name.length>=2&&v.name.length<=40&&
  NPC_CLASS_IDS.includes(v.classId)&&v.willing===true&&
  (v.reason===undefined||(typeof v.reason==='string'&&v.reason.trim()===v.reason&&v.reason.length>=3&&v.reason.length<=220))&&typeof v.offeredAt==='string'&&
  Number.isFinite(Date.parse(v.offeredAt));
}
/** A DM may make a narrative invitation available, but it is NOT recruitment. */
export function offerNpcInvitation(campaign:Campaign,offer:unknown,actionId:string,now=new Date().toISOString()):Campaign{
 if(!offer||typeof offer!=='object'||Array.isArray(offer))throw Error('Invalid NPC invitation offer.');
 const raw=offer as Record<string,unknown>;
 const invitation={offerId:'npc-offer-'+actionId,name:raw.name,classId:raw.classId,willing:raw.willing,offeredAt:now,...(typeof raw.reason==='string'?{reason:raw.reason}:{})};
 if(!validNpcInvitation(invitation)||!campaign.characterIdentity||!campaign.adventureSession||
  campaign.adventureSession.status!=='exploring'||campaign.partyAllies?.some(a=>a.name.toLowerCase()===invitation.name.toLowerCase()))
  throw Error('The DM has not offered a valid, willing NPC in the active adventure.');
 if((campaign.partyAllies?.length??0)>=3)throw Error('The party has no open companion slots.');
 if(campaign.pendingNpcInvitation?.offerId===invitation.offerId)return campaign;
 return {...campaign,pendingNpcInvitation:invitation};
}
export function acceptNpcInvitation(campaign:Campaign,offerId:string,confirmed:boolean,now=new Date().toISOString()):Campaign{
 const offer=campaign.pendingNpcInvitation;
 if(!confirmed||!offer||offer.offerId!==offerId||!validNpcInvitation(offer))
  throw Error('The player must explicitly invite the DM-confirmed character.');
 const id=campaign.departedPartyAllies?.find(a=>a.name.toLowerCase()===offer.name.toLowerCase())?.id??'ally-'+crypto.randomUUID().replaceAll('-','').slice(0,10);
 const joined=recruitPartyAlly(campaign,{id,name:offer.name,classId:offer.classId},true,now);
 return {...joined,pendingNpcInvitation:undefined,journal:[...joined.journal,{
  id:'npc-join-'+id,kind:'dm',createdAt:now,text:offer.name+' agrees to travel with you and joins your party.'+(offer.reason?' '+offer.reason:'')
 }]};
}
export function declineNpcInvitation(campaign:Campaign,offerId:string):Campaign{
 if(campaign.pendingNpcInvitation?.offerId!==offerId)throw Error('No matching NPC invitation.');
 return {...campaign,pendingNpcInvitation:undefined};
}
