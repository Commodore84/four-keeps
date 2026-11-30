import type {Campaign} from './campaign';
import {beginAdventureSession,proposeAdventureEncounter} from './adventureSession';
import {buildAdaptiveEncounter,planEncounter2024,type TargetDifficulty} from './encounterPlanner2024';
import type {BattlefieldEnvironment} from './battlefieldGenerator';
import type {MonsterId} from './monsterCompendium';
import {npcSupportProfile} from './npcClassKits';
import {combatReadyCompanions} from './partyAdventure';

export interface PartyPracticePreview{
 monsterIds:MonsterId[];enemyCount:number;xp:number;budget:number;difficulty:string;
 partySize:number;warnings:string[];
}
/** Preview a proposed low-level encounter without silently mutating campaign state. */
export function previewPartyPractice(campaign:Campaign,difficulty:TargetDifficulty,environment:BattlefieldEnvironment,
 seed:string):PartyPracticePreview{
 const level=campaign.character?.level;
 if(!Number.isInteger(level)||level===undefined||level<1||level>20)throw Error('A valid saved character is required for party practice.');
 if(!['warehouse-vermin','roadside-bandit','ruins-goblin-scouts'].includes(environment))throw Error('Choose an existing verified battlefield environment.');
 const active=combatReadyCompanions(campaign);
 const recent=Object.values(campaign.monsterKnowledge??{})
  .sort((a,b)=>b.firstSeenAt.localeCompare(a.firstSeenAt)).slice(0,4).map(entry=>entry.monsterId);
 const planned=planEncounter2024({
  partyLevels:[level],supportProfiles:active.map(a=>npcSupportProfile(a.profile)??a.profile).filter((p):p is 'guard'|'scout'|'bandit'=>p==='guard'||p==='scout'||p==='bandit'),
  difficulty,seed,recentMonsters:recent,allowManualFeatures:false,maxMonsters:Math.max(2,2+active.length*2)
 });
 const budget=planned.assessment.budget[difficulty.toLowerCase() as 'low'|'moderate'|'high'];
 return {monsterIds:planned.monsterIds,enemyCount:planned.monsterIds.length,xp:planned.assessment.xp,
  budget,difficulty:planned.assessment.difficulty,partySize:active.length+1,warnings:planned.assessment.warnings};
}
/** Explicit player-authorized test mission that uses the existing Adventure encounter handoff.
 * Old campaigns are disposable; no second combat engine or hidden rewards are created.
 */
export function proposePartyPractice(campaign:Campaign,difficulty:TargetDifficulty,environment:BattlefieldEnvironment,
 seed:string,now=new Date().toISOString()):Campaign{
 if(!campaign.characterIdentity||!campaign.character||campaign.combatLab)
  throw Error('Import a saved character into a regular campaign before party practice.');
 if(campaign.adventureSession&&(campaign.adventureSession.status!=='exploring'||
  campaign.adventureSession.pendingEncounter)||campaign.companionEncounter?.status==='active')
  throw Error('Finish or decline the existing encounter before starting party practice.');
 const assessment=previewPartyPractice(campaign,difficulty,environment,seed);
 const started=campaign.adventureSession?campaign:beginAdventureSession(campaign,now);
 const locationKey=(started.location??'dasahi').trim().toLowerCase();
 const battlefield=buildAdaptiveEncounter(environment,seed,assessment.monsterIds,locationKey);
 const created=proposeAdventureEncounter(started,'Party practice: '+assessment.monsterIds.length+' opponents',
  'party-practice-'+seed,now,battlefield);
 if(!created.adventureSession?.pendingEncounter?.scenario)
  throw Error('Could not preserve the generated party encounter.');
 return {...created,journal:[...created.journal,{id:'party-practice-'+seed,
  kind:'system',createdAt:now,text:'Party practice requested: '+difficulty+
  ', '+assessment.partySize+' active party members, '+assessment.enemyCount+
  ' opponents. Budget '+assessment.xp+'/'+assessment.budget+' XP. '+
  'NPC support is a provisional playtest estimate, not an official 2024 DMG budget.'}]};
}
