import {recordEncounter} from './encounterJournal';
import type {Campaign} from './campaign';
import {beginAdventureSession} from './adventureSession';
import {mergeWorld} from './world';

export const OPENING_INTENT = 'Open at the saved starting location with vivid sensory details and freedom of movement. This is a new player character arriving in a living world, not a tutorial or a mandatory quest. In a coastal starting city, begin with the character having JUST DISEMBARKED from a boat at the public docks. The player has NOT walked into a shop, met its proprietor, agreed to a job, joined an NPC, or traveled across town. Shops are in distinct districts away from the landing; do not place a named general store or an owner at the end of the gangplank or issue a browse invitation. Portray varied dockside people, noises, weather, activity and competing sights, changing circumstances between new campaigns. There can be merchant streets, a notice board, the city watch, a tavern or travelers deeper inland, but the DM should not force the player toward any of them. Work and trouble exist around the city, but do not deliver a repeated three-item quest menu in the arrival narration. Maintain character agency: do not decide the character walks, buys, works, speaks, accepts a quest or enters a business. End with an open view of the waterfront and multiple possible directions. Keep the opening to 3–5 short mobile-friendly paragraphs. Spoken dialogue, if any, belongs to a plausible dockside character, not an unseen shopkeeper. Respect saved world geography and identity, without making claims about unknown character history.';

/** Stable variety nudges. Never canonical facts or a compulsory plot/quest.
 * The unique seed also encourages different intros for adjacent campaigns.
 */
export function openingPaletteForCampaign(campaign:Campaign){
 const seed=campaign.id||campaign.title;
 let hash=2166136261;
 for(const char of seed){hash=Math.imul(hash^char.charCodeAt(0),16777619)>>>0;}
 const choose=(items:readonly string[],salt:number)=>items[(hash+Math.imul(salt,2654435761)>>>0)%items.length];
 return {sessionKey:seed.slice(0,60),
  dockActivity:choose(['fishing boats returning late','a delayed ferry landing','harbor officials inspecting cargo','an unexpected market-day crowd','storm-damaged moorings','travelers gathering at the pier','an old ship changing crews','dockworkers racing the tide'],1),
  socialUndercurrent:choose(['quiet competition between porters','a missing delivery drawing whispers','a visitor with an unusual claim','a crowded watchhouse','an argument over docking rights','merchants avoiding one particular street','local pride about an upcoming celebration','concern over a neighboring district'],2),
  atmosphere:choose(['sunbreak after rain','cool salt fog','bright brisk wind','humid still air','late-day amber light','a restless overcast sky','quiet drizzle','clear morning bustle'],3)};
}

/** Use the campaign's saved location, not a legacy starter-village assumption. */
export function openingIntentForCampaign(campaign:Campaign):string {
 const location=campaign.location?.trim()||'the campaign starting location';
 const geographicRule=campaign.characterBuild
  ? 'This campaign takes place in Anchamida. Dasahi is the established starting city for new imported characters. Respect the approved Anchamida geography and discovered map sites; do not relocate named cities, rivers, mountains or landmarks. A new map discovery requires an explicit structured mapAction, never narration alone.'
  : 'Preserve the established geography and locations of this legacy campaign.';
 return OPENING_INTENT+' The authoritative current location is '+JSON.stringify(location)+'. Every new campaign should have a distinctive opening situation, cast and set of job leads. Use these campaign-specific INSPIRATION NUDGES (not established facts or required scripted events): '+JSON.stringify(openingPaletteForCampaign(campaign))+'. Adapt or disregard any nudge that conflicts with saved geography or character state. '+(campaign.characterBuild&&location.toLowerCase()==='dasahi'?'Dasahi is a coastal city: arrive on the public waterfront by boat, with merchant districts farther inland and no shop physically entered or adjacent to the gangplank. ':'')+geographicRule;
}

export function prepareAdventureOpening(campaign:Campaign, now=new Date().toISOString()):Campaign {
  if (campaign.adventureSession) return campaign;
  return beginAdventureSession(campaign,now);
}

/** An opening is a DM narration, not a fabricated player action. */
export function commitAdventureOpening(campaign:Campaign,narration:string,now=new Date().toISOString()):Campaign {
  if (!campaign.adventureSession) throw Error('Start an adventure before its opening.');
  if (campaign.journal.some(entry=>entry.id===campaign.id+'-dm-opening')) return campaign;
  if (!narration.trim()) throw Error('The opening must contain narration.');
  return {...campaign,updatedAt:now,journal:[...campaign.journal,{id:campaign.id+'-dm-opening',kind:'dm',text:narration.trim(),createdAt:now}]};
}

export function needsAdventureOpening(campaign:Campaign):boolean {
  return Boolean(campaign.characterIdentity && campaign.adventureSession && !campaign.journal.some(e=>e.id===campaign.id+'-dm-opening') && !campaign.journal.some(e=>e.kind==='dm'));
}

/** Keep a bounded, canonical context for the DM. A rumor is never upgraded to confirmed by repetition. */
export function adventureMemory(campaign:Campaign) {
  const world=campaign.world;
  return {
    location:campaign.location,
    npcs:(world?.npcs??[]).slice(-24),
    places:(world?.places??[]).slice(-24),
    clues:(world?.clues??[]).slice(-30),
    quests:(world?.quests??[]).slice(-15),
    establishedFacts:(campaign.worldFacts??[]).slice(-40),
    scene:campaign.explorationScene?{
      id:campaign.explorationScene.id,title:campaign.explorationScene.title,
      location:campaign.explorationScene.location,visible:campaign.explorationScene.visible,
      templateId:campaign.explorationScene.templateId,
      playerPosition:campaign.explorationScene.playerPosition,
      npcs:(campaign.explorationScene.npcs??[]).map(n=>({...n})),
      features:(campaign.explorationScene.features??[]).map(f=>({
        id:f.id,kind:f.kind,label:f.label,position:f.position,dc:f.dc,
        skill:f.skill,discovered:f.discovered,disarmed:f.disarmed,triggered:f.triggered,trapEffect:f.trapEffect,targetObjectId:f.targetObjectId,linkedObjectId:f.linkedObjectId,requiresFeatureId:f.requiresFeatureId,activated:f.activated,requiresMechanismIds:f.requiresMechanismIds,requiresKeyId:f.requiresKeyId,rotation:f.rotation,collected:f.collected,obstacleMode:f.obstacleMode,weightLb:f.weightLb,completed:f.completed,leveragePoint:f.leveragePoint,rig:f.rig,helper:f.helper,helperNpcId:f.helperNpcId
      })).slice(0,12),
      objects:campaign.explorationScene.battlefield.objects.map(o=>({
        id:o.id,kind:o.kind,x:o.x,y:o.y,width:o.width,height:o.height,open:o.open,locked:o.locked,lockDC:o.lockDC,forceDC:o.forceDC,destroyed:o.destroyed
      })).slice(0,80)
    }:null,
    recentConversation:campaign.journal.filter(e=>e.kind==='player'||e.kind==='dm').slice(-12).map(e=>({role:e.kind==='player'?'user':'assistant',content:e.text}))
  };
}

/** Each action is persisted before the network request, allowing safe retry after reload. */
export function prepareAdventureAction(campaign:Campaign,message:string,actionId:string,now=new Date().toISOString()):Campaign {
  if(!message.trim()||!actionId.trim())throw Error('A player action needs an ID and text.');
  if(campaign.pendingAdventureAction){
    if(campaign.pendingAdventureAction.id===actionId)return campaign;
    throw Error('Resolve the pending adventure action before sending another.');
  }
  if(campaign.journal.some(e=>e.id===actionId+'-player'))return campaign;
  return {...campaign,updatedAt:now,pendingAdventureAction:{id:actionId,message:message.trim(),createdAt:now}};
}

export function commitAdventureAction(campaign:Campaign,actionId:string,narration:string,now=new Date().toISOString(),newFacts:string[]=[],worldUpdates?:unknown):Campaign {
  if(campaign.journal.some(e=>e.id===actionId+'-dm'))return campaign;
  const pending=campaign.pendingAdventureAction;
  if(!pending||pending.id!==actionId)throw Error('The response is stale or belongs to another action.');
  if(!narration.trim())throw Error('The DM response is empty.');
  const {pendingAdventureAction:_pending,...rest}=campaign;
  const facts=[...(campaign.worldFacts??[])];
  for(const item of newFacts.slice(0,8)){
    if(typeof item!=='string')continue;
    const fact=item.trim().slice(0,220);
    if(fact&&!facts.some(x=>x.toLowerCase()===fact.toLowerCase()))facts.push(fact);
  }
  const originalAlreadyVisible=campaign.journal.some(entry=>entry.id===actionId+'-clarify-original');
  return recordEncounter({...rest,worldFacts:facts.slice(-60),world:mergeWorld(campaign.world,worldUpdates),updatedAt:now,journal:[...campaign.journal,
    ...(!originalAlreadyVisible?[{id:actionId+'-player',kind:'player' as const,text:pending.message,createdAt:pending.createdAt}]:[]),
    {id:actionId+'-dm',kind:'dm' as const,text:narration.trim(),createdAt:now}
  ]},actionId,pending.message,narration,now);
}


/** Clarification is not an action: preserve the original action ID and all world state. */
export function pauseAdventureForClarification(campaign:Campaign,actionId:string,question:string):Campaign {
 if(!campaign.pendingAdventureAction||campaign.pendingAdventureAction.id!==actionId)throw Error('Clarification does not match the pending action.');
 if(!question.trim())throw Error('Clarification question is required.');
 if(campaign.pendingClarification?.answer)throw Error('The DM cannot repeat a clarification already answered.');
 const originalId=actionId+'-clarify-original';
 const originalVisible=campaign.journal.some(entry=>entry.id===originalId);
 const count=campaign.journal.filter(entry=>entry.id.startsWith(actionId+'-clarify-question-')).length+1;
 const now=new Date().toISOString();
 return {...campaign,updatedAt:now,journal:[...campaign.journal,
  ...(!originalVisible?[{id:originalId,kind:'player' as const,text:campaign.pendingAdventureAction.message,createdAt:campaign.pendingAdventureAction.createdAt}]:[]),
  {id:actionId+'-clarify-question-'+count,kind:'dm' as const,text:question.trim(),createdAt:now}
 ],pendingClarification:{actionId,question:question.trim()}};
}
export function answerAdventureClarification(campaign:Campaign,answer:string):Campaign {
 if(!campaign.pendingClarification||!campaign.pendingAdventureAction||campaign.pendingClarification.actionId!==campaign.pendingAdventureAction.id)throw Error('No pending clarification.');
 if(!answer.trim())throw Error('Clarification answer is required.');
 if(campaign.pendingClarification.answer)return campaign;
 const count=campaign.journal.filter(entry=>entry.id.startsWith(campaign.pendingClarification!.actionId+'-clarify-question-')).length;
 const now=new Date().toISOString();
 return {...campaign,updatedAt:now,journal:[...campaign.journal,{
  id:campaign.pendingClarification.actionId+'-clarify-answer-'+count,
  kind:'player' as const,text:answer.trim(),createdAt:now
 }],pendingClarification:{...campaign.pendingClarification,answer:answer.trim()}};
}
