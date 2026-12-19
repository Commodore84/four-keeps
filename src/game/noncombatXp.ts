import {awardExperience,type Campaign} from './campaign';

/** DM nomination is sealed with the existing check. The engine, not the DM,
 * assigns XP only for a first-time, verified, meaningful scene accomplishment. */
export function awardVerifiedSceneXp(before:Campaign,after:Campaign,token:string,nomination:unknown,now=after.updatedAt):Campaign{
 const pending=before.pendingSceneCheck,scene=before.explorationScene,resolved=after.explorationScene;
 if(!pending||pending.token!==token||after.pendingSceneCheck||!scene||!resolved||
  !scene.visible||!resolved.visible||scene.id!==pending.sceneId||resolved.id!==scene.id||
  scene.location!==before.location||resolved.location!==scene.location||after.location!==before.location||
  before.adventureSession?.status!=='exploring'||after.adventureSession?.status!=='exploring'||
  before.companionEncounter?.status==='active'||after.companionEncounter?.status==='active'||
  before.pendingTrapSave||after.pendingTrapSave||!nomination||typeof nomination!=='object')return after;
 const n=nomination as Record<string,unknown>;
 if(n.sceneId!==scene.id||n.featureId!==pending.featureId||n.goal!==pending.goal)return after;
 // A quest reward settled by this very check takes precedence over scene XP.
 const existing=new Set((before.xpAwards??[]).map(a=>a.id));
 if((after.xpAwards??[]).some(a=>!existing.has(a.id)&&(a.source==='quest'||a.id.startsWith('quest-xp-'))))return after;
 let dc:number,label:string,source:string;
 if(pending.goal==='unlock'){
  const object=scene.battlefield.objects.find(o=>o.id===pending.featureId);
  const next=resolved.battlefield.objects.find(o=>o.id===pending.featureId);
  if(!object||!['door','window'].includes(object.kind)||object.locked!==true||next?.locked!==false||next.kind!==object.kind)return after;
  dc=object.lockDC??15;label='Bypassed locked '+object.kind;source='infiltration';
 }else{
  const f=scene.features?.find(f=>f.id===pending.featureId);
  const next=resolved.features?.find(f=>f.id===pending.featureId);
  if(!f||!next||f.kind!==next.kind)return after;
  if(pending.goal==='discover'&&['clue','key','mechanism'].includes(f.kind)&&!f.discovered&&next.discovered){
   label='Discovered '+f.label;source='discovery';
  }else if(pending.goal==='disarm'&&f.kind==='trap'&&f.discovered&&!f.disarmed&&!f.triggered&&next.disarmed&&!next.triggered){
   label='Disarmed '+f.label;source='problem-solving';
  }else return after;
  dc=f.dc;
 }
 const amount=dc===10?10:dc===15?25:dc===20?50:0;
 if(!amount)return after;
 // Deliberately independent of the random seal/check token and model prose.
 const eventId='noncombat-scene:'+encodeURIComponent(scene.location.trim().toLowerCase())+':'+scene.id+':'+pending.goal+':'+pending.featureId;
 return awardExperience(after,amount,label,eventId,source,now);
}

export const NARRATIVE_XP_CATEGORIES=['exploration','discovery','negotiation','infiltration','problem-solving'] as const;
type NarrativeCategory=typeof NARRATIVE_XP_CATEGORIES[number];
const stableSlug=/^[a-z][a-z0-9-]{2,63}$/;

/** A bounded action correlation ID, not the canonical XP identity. Sealed check
 * tokens begin with a random nonce; using its authenticated prefix avoids
 * exceeding the existing quest/thread sourceActionId length limit. */
export const narrativeCheckActionId=(token:string)=>'check-'+token.slice(0,48);

/** One consequential resolution per previously established non-quest thread.
 * The validated thread and its newly committed consequence are the evidence;
 * free-form DM prose or a new thread invented in this turn is insufficient. */
export function awardVerifiedNarrativeXp(before:Campaign,after:Campaign,actionId:string,nomination:unknown,checkSucceeded?:boolean,now=after.updatedAt):Campaign{
 if(!nomination||typeof nomination!=='object'||Array.isArray(nomination))return after;
 const n=nomination as Record<string,unknown>;
 if(Object.keys(n).length!==3||!NARRATIVE_XP_CATEGORIES.includes(n.category as NarrativeCategory)||
  typeof n.threadId!=='string'||!stableSlug.test(n.threadId)||typeof n.consequenceId!=='string'||!stableSlug.test(n.consequenceId))return after;
 const isCheck=!!before.pendingCheck;
 if(isCheck){
  if(checkSucceeded!==true||actionId!==narrativeCheckActionId(before.pendingCheck!.token))return after;
 }else if(checkSucceeded!==undefined||before.pendingAdventureAction?.id!==actionId||
  !after.journal.some(e=>e.id===actionId+'-dm'&&e.kind==='dm'))return after;
 if(before.id!==after.id||before.location!==after.location||before.adventureSession?.status!=='exploring'||
  after.adventureSession?.status!=='exploring'||before.adventureSession.pendingEncounter||after.adventureSession.pendingEncounter||
  before.pendingSceneCheck||after.pendingSceneCheck||before.pendingTrapSave||after.pendingTrapSave||
  before.pendingAftermath||after.pendingAftermath||before.postCombatFollowUp||after.postCombatFollowUp||
  before.pendingMerchantNegotiation||after.pendingMerchantNegotiation||before.pendingMerchantPurchase||after.pendingMerchantPurchase||
  after.pendingAdventureAction||after.pendingCheck||after.pendingClarification||
  before.companionEncounter?.status==='active'||after.companionEncounter?.status==='active'||
  before.combat&&before.combat.status!=='completed'||after.combat&&after.combat.status!=='completed')return after;
 // Reject overlap with any XP settlement or quest mutation on this turn, even
 // if the DM mislabeled the accomplishment. Quest-linked threads never qualify.
 if((before.xp??0)!==(after.xp??0)||JSON.stringify(before.xpAwards??[])!==JSON.stringify(after.xpAwards??[])||
  JSON.stringify(before.quests??[])!==JSON.stringify(after.quests??[])||
  JSON.stringify(before.world?.quests??[])!==JSON.stringify(after.world?.quests??[]))return after;
 if(before.appliedThreadActionIds?.includes(actionId)||!after.appliedThreadActionIds?.includes(actionId))return after;
 const prior=before.campaignThreads?.find(t=>t.id===n.threadId);
 const thread=after.campaignThreads?.find(t=>t.id===n.threadId);
 if(!prior||prior.status!=='open'||prior.questId||!thread||thread.status!=='resolved'||thread.questId)return after;
 const consequence=after.campaignConsequences?.find(c=>c.id===n.consequenceId);
 if(!consequence||consequence.threadId!==thread.id||consequence.sourceActionId!==actionId||
  before.campaignConsequences?.some(c=>c.id===consequence.id)||
  !['npc','place'].includes(consequence.subjectKind))return after;
 // Negotiation must affect an established NPC. Exploration must reveal a place;
 // other accomplishments may concern either a known NPC or a durable place.
 if(n.category==='negotiation'&&consequence.subjectKind!=='npc'||n.category==='exploration'&&consequence.subjectKind!=='place')return after;
 const known=consequence.subjectKind==='npc'
  ?before.world?.npcs.some(x=>x.id===consequence.subjectId)&&after.world?.npcs.some(x=>x.id===consequence.subjectId)
  :after.world?.places.some(x=>x.id===consequence.subjectId);
 if(!known)return after;
 const level=before.character?.level??1;
 const amount=level<=4?50:level<=10?150:level<=16?300:500;
 return awardExperience(after,amount,'Accomplishment: '+prior.title,'noncombat-thread:'+prior.id,n.category as NarrativeCategory,now);
}
