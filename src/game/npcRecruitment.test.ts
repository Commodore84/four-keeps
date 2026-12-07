import {describe,it,expect} from 'vitest';
import {newCampaign,isCampaign} from './campaign';
import {beginAdventureSession} from './adventureSession';
import {offerNpcInvitation,acceptNpcInvitation,declineNpcInvitation,validNpcInvitation} from './npcRecruitment';
const now='2026-11-29T12:00:00Z';
const party=()=>{
 const c=newCampaign('Party story','party-story',now);
 return beginAdventureSession({...c,characterIdentity:{name:'Nighthawk',classId:'rogue',speciesId:'elf',backgroundId:'wayfarer',draftId:'d',pronouns:'',appearance:'',personality:'',backstory:''}},now);
};
describe('DM narrative recruitment respects player choice',()=>{
 it('a willing NPC offer alone changes no party membership, survives saved reload, and requires explicit acceptance',()=>{
  const c=party(),offer={name:'Mara',classId:'cleric',willing:true,reason:'Mara wants to keep travelers safe on the north road.'};
  const pending=offerNpcInvitation(c,offer,'offer-20261129',now);
  expect(pending.partyAllies).toBeUndefined();
  expect(pending.pendingNpcInvitation?.classId).toBe('cleric');
  expect(pending.pendingNpcInvitation?.reason).toBe(offer.reason);
  expect(isCampaign(JSON.parse(JSON.stringify(pending)))).toBe(true);
  expect(validNpcInvitation(pending.pendingNpcInvitation)).toBe(true);
  expect(()=>acceptNpcInvitation(pending,pending.pendingNpcInvitation!.offerId,false,now)).toThrow();
  const joined=acceptNpcInvitation(pending,pending.pendingNpcInvitation!.offerId,true,now);
  expect(joined.pendingNpcInvitation).toBeUndefined();
  expect(joined.journal.at(-1)).toMatchObject({kind:'dm'});
  expect(joined.journal.at(-1)?.text).toContain(offer.reason);
  expect(joined.partyAllies).toHaveLength(1);
  expect(joined.partyAllies![0]).toMatchObject({name:'Mara',classId:'cleric',level:1,active:true});
  expect(isCampaign(JSON.parse(JSON.stringify(joined)))).toBe(true);
  expect(c.partyAllies).toBeUndefined();
 });
 it('decline, refusal, invalid classes and mismatched action ids never add members',()=>{
  const c=party();
  expect(()=>offerNpcInvitation(c,{name:'Mara',classId:'cleric',willing:false},'offer-20261129',now)).toThrow();
  expect(()=>offerNpcInvitation(c,{name:'Mara',classId:'invented',willing:true},'offer-20261129',now)).toThrow();
  expect(()=>offerNpcInvitation(c,{name:'Mara',classId:'cleric',willing:true,reason:'  untrimmed '},'offer-20261129',now)).toThrow();
  const p=offerNpcInvitation(c,{name:'Mara',classId:'cleric',willing:true},'offer-20261129',now);
  expect(()=>acceptNpcInvitation(p,'npc-offer-other',true,now)).toThrow();
  expect(declineNpcInvitation(p,p.pendingNpcInvitation!.offerId).pendingNpcInvitation).toBeUndefined();
  expect(declineNpcInvitation(p,p.pendingNpcInvitation!.offerId).partyAllies).toBeUndefined();
  expect(()=>declineNpcInvitation(c,p.pendingNpcInvitation!.offerId)).toThrow();
 });
 it('duplicate invitations cannot bypass party capacity',()=>{
  let c=party();
  for(const [i,name] of ['Mara','Tess','Kell'].entries()){
   c=offerNpcInvitation(c,{name,classId:'fighter',willing:true},'offer'+i+'-1234',now);
   c=acceptNpcInvitation(c,c.pendingNpcInvitation!.offerId,true,now);
  }
  expect(()=>offerNpcInvitation(c,{name:'Fourth',classId:'bard',willing:true},'offer3-1234',now)).toThrow();
  expect(()=>offerNpcInvitation(c,{name:'Mara',classId:'bard',willing:true},'offer3-1234',now)).toThrow();
 });
});
