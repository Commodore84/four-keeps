import type {Campaign} from './campaign';
import {TACTICAL_PROFILES,distanceFeet} from './combatScenario';
import {companionWeapons} from './companionInventory';
import {npcClassResourceCaps,npcAttackCount} from './npcClassResources';
import {combatReadyCompanions,travelingCompanions} from './partyAdventure';

/** Read-only facts that help the DM choose independently, not preset player orders.
 * The combat resolver is still the only authority on legality and outcomes.
 */
export function npcDecisionBrief(campaign:Campaign){
 const battle=campaign.companionEncounter,phase=battle?.phaseThree;
 if(!battle||battle.status!=='active'||!phase)return null;
 const id=battle.order[battle.turnIndex];
 if(!id||id==='nighthawk')return null;
 const actor=battle.participants[id];
 const source=phase.scenario.actors.find(a=>a.id===id);
 if(!actor||!source)return null;
 const companion=campaign.partyAllies?.find(a=>a.id===id&&a.active&&a.currentHp>0);
 const sides=Object.entries(battle.participants);
 const sameSide=sides.filter(([otherId,other])=>
  otherId!==id&&other.hp>0&&other.faction===actor.faction);
 const threats=sides.filter(([,other])=>other.hp>0&&other.faction!==actor.faction);
 const usable=source.profile in TACTICAL_PROFILES?companionWeapons(companion,TACTICAL_PROFILES[source.profile].weapons):[];
 const resource=phase.actors[id];
 const movementLeft=Math.max(0,actor.speedFeet+actor.dashFeet-actor.movementSpentFeet);
 const spells=resource?.spellUses?Object.fromEntries(Object.entries(resource.spellUses)
  .filter(([,count])=>count>0)):undefined;
 const caps=companion?.classId&&companion.level?
  npcClassResourceCaps(companion.classId,companion.level):undefined;
 const classResources=caps?Object.fromEntries(Object.entries(caps).map(([name,maximum])=>
  [name,{remaining:Math.max(0,maximum-Number(resource?.classUsed?.[name]??0)),maximum}])):undefined;
 const attackLimit=source.profile==='scout'||source.profile==='brown-bear'?2:npcAttackCount(companion?.classId,companion?.level??1);
 const attackRemaining=actor.actionUsed&&!resource?.npcExtraAttackAvailable?0:Math.max(0,attackLimit-(resource?.attacksThisTurn??0));
 const coverPosition=(other:typeof actor)=>({x:other.x,y:other.y});
 return {
  actorId:id,actorName:companion?.name??source.label,side:actor.faction??source.side,
  ...(companion?{companion:{
   classId:companion.classId??null,level:companion.level??1,subclassId:companion.subclassId??null,
   role:companion.preferredRole??null,
   temperament:companion.temperamentMode==='custom'?companion.temperament??null:null,
   /** World identity, not a fresh generated personality. */
   identity:(campaign.world?.npcs??[]).find(n=>n.name.toLowerCase()===companion.name.toLowerCase())??null
  }}:{}),
  currentHp:actor.hp,maxHp:actor.maxHp,
  conditions:actor.conditions,
  actionAvailable:!actor.actionUsed,attacksRemaining:attackRemaining,bonusActionAvailable:!actor.bonusActionUsed,
  reactionAvailable:!actor.reactionUsed,movementLeftFeet:movementLeft,
  ammunitionRemaining:resource?.ammunition??null,
  ...(spells?{spellUses:spells}:{}),
  ...(classResources?{classResources}:{}),
  weapons:usable.map(w=>({name:w.name,reachFeet:w.reach,normalFeet:w.normal??null,
   ...(w.ammunition!==undefined?{usesAmmunition:true}:{})})),
  allies:sameSide.map(([otherId,other])=>({
   id:otherId,name:campaign.partyAllies?.find(a=>a.id===otherId)?.name??(otherId==='nighthawk'?campaign.characterIdentity?.name??'Player':otherId),
   hp:other.hp,maxHp:other.maxHp,distanceFeet:distanceFeet(actor,coverPosition(other))
  })),
  unconsciousAllies:sides.filter(([otherId,other])=>otherId!==id&&other.hp===0&&other.faction===actor.faction)
   .map(([otherId])=>otherId),
  threats:threats.map(([targetId,target])=>({
   id:targetId,hp:target.hp,maxHp:target.maxHp,
   distanceFeet:distanceFeet(actor,coverPosition(target)),
   conditions:target.conditions
  })),
  reminder:'The NPC decides independently. Position, line of sight, legal attack range, action costs, spell requirements, and resource limits remain subject to the existing engine.'
 };
}

/** A compact memory cue drawn exclusively from already-saved events. No fictional
 * companion history, simulated dice, or relationship change is generated here.
 */
export function partyInteractionBrief(campaign:Campaign){
 const traveling=travelingCompanions(campaign),ready=new Set(combatReadyCompanions(campaign).map(a=>a.id));
 const members=traveling.map(a=>{
  const record=campaign.world?.npcs.find(n=>n.name.toLowerCase()===a.name.toLowerCase());
  return {id:a.id,name:a.name,classId:a.classId??a.profile,role:a.preferredRole??null,
   conscious:ready.has(a.id),temperament:a.temperamentMode==='custom'?a.temperament??null:null,
   ...(record?{relationship:record.relationship,roleInWorld:record.role,notes:record.notes.slice(0,4)}:{})};
 });
 const names=new Set(traveling.map(a=>a.name.toLowerCase()));
 const relevant=(campaign.journal??[]).filter(e=>
  (e.kind==='system'||e.kind==='dm')&&[...names].some(name=>e.text.toLowerCase().includes(name)));
 return {companions:members,recentCompanionEvents:relevant.slice(-5).map(e=>e.text.slice(0,220)),
  note:'Traveling NPCs may volunteer a brief relevant observation, opinion, or question, but never choose for the player or declare an unrolled skill-check success. Reserve NPCs do not speak as if present.'};
}
