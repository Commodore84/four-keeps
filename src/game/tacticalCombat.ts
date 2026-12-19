import {SPELL_BY_ID} from './creationMagic';
import {hasEarnedFeat} from './featEngine';
import {featInitiativeBonus} from './featEngine';
import {luckPoints,spendLucky} from './rogueFeats';
import {elvenAccuracyEligible} from './rogueFeats';
import {unifiedCarriedWeaponChoices,unifiedLightExtraChoices,attackUnifiedLightExtraWeapon,
 withUnifiedCarriedWeaponAttack} from './companionEncounter';
import {accessibleOrdinaryAttacks,ordinaryAttackProfile,planOrdinaryWeaponAttack,type OrdinaryAttackMode} from './ordinaryWeaponCombat';
import {unifiedHeldWeapons} from './companionEncounter';
import {magicProtectionBonus} from './magicEquipment';
import {getMonster} from './monsterCompendium';
import type {DamageType} from './subclassCombatRules';
import {withPartyAllies,savePartyBattleHealth} from './partyAllies';
import {performNpcClassAction} from './npcClassActions';
import {npcAbilityIncrease,npcAttackCount} from './npcClassResources';
import {materializeCompanionInventories,companionWeapons,companionArmorClass,companionProtectionBonus} from './companionInventory';
import {castNpcVerifiedSpell} from './npcSpellcasting';
import {recordMonsterSighting,recordMonsterAbility} from './monsterKnowledge';
import type {Campaign} from './campaign';
import {abilityModifier,savingThrowModifier,resolveCheck,type Skill} from './checks';
import {ITEM_BY_ID,ITEMS} from './creationEquipment';
import {weaponAttackProfile} from './weaponAttackProfile';
import {requireArmorSpellcasting,equipmentRollMode} from './armorEffects';
import {statsWithTemporaryEffects} from './temporaryEffects';
import {resumeAdventureExploration} from './adventureSession';
import {syncSceneWithTacticalCombat} from './explorationScene';
import {settleEncounterRewards} from './encounterRewards';
import {queueTacticalPostCombatFollowUp} from './postCombatFollowUp';
import {distanceFeet,fitsBattlefield,squareKey,TACTICAL_PROFILES,type ScenarioActor,type EncounterOutcome,type Square} from './combatScenario';
import {
 addCompanionObject,approveImprovisedSceneObject,applyCompanionCondition,attackImprovisedWeapon,improvisedAttackInfo,
 addCompanionEnemy,attackCompanion,moveCompanionForced,attackCompanionWithVerifiedStats,attackImportedRogue,attackWithOffhandWeapon,attackWithThrownEquippedWeapon,
 castItemMagicMissile,castItemWeb,spendPlayerOriginSpell,useCompanionBonusAction,companionAttackRollMode,companionCanSee,companionLineOfSight,damageCompanion,declineTacticalOpportunity,endCompanionTurn,finishCompanionEncounter,healCompanion,
 importedRogueCunningAction,importedRogueSteadyAim,moveCompanion,nighthawkEquippedAttack,nighthawkEquippedDefense,pendingWebSave,primaryAttackLimit,resolveCompanionConcentrationSave,resolveCompanionDeathSave,resolveCompanionOpportunityAttack,
 resolveRogueKnockoutSave,resolveRoguePoisonSave,resolveWeaponCleave,resolveWeaponTopple,resolveTacticalIncomingHit,resolveWebTurnSave,resumeEnemyInterruptedMovement,startUnifiedEncounter,useCompanionAction,
 type CompanionEncounter,
} from './companionEncounter';

export type RollDie=(faces:number)=>number;
export const rollDie:RollDie=faces=>Math.floor(Math.random()*faces)+1;
function die(random:RollDie,faces:number):number{
 const value=random(faces);
 if(!Number.isInteger(value)||value<1||value>faces)throw Error('Invalid dice result.');
 return value;
}
function rollDamage(expression:string,critical:boolean,random:RollDie):number{
 if(expression==='1 piercing')return 1;
 const match=/^(\d+)d(\d+)/i.exec(expression);
 if(!match)throw Error('This damage profile requires DM adjudication.');
 return Array.from({length:Number(match[1])*(critical?2:1)},()=>die(random,Number(match[2]))).reduce((a,b)=>a+b,0);
}
export function startTacticalEncounter(campaign:Campaign,start:Square,random=rollDie):Campaign{
 const session=campaign.adventureSession,pending=session?.pendingEncounter,baseScenario=pending?.scenario;
 if(!session||session.status!=='exploring'||!baseScenario||!pending||campaign.companionEncounter?.status==='active')throw Error('There is no pending battlefield.');
 if(!baseScenario.starts.some(s=>squareKey(s)===squareKey(start)))throw Error('Choose one of the DM’s starting squares.');
 const player=campaign.character;
 if(!player)throw Error('Choose a character before entering combat.');
 campaign=materializeCompanionInventories(campaign);
 const scenario=withPartyAllies(campaign,baseScenario,start);
 const initiative=(actor:string,modifier:number,surprised:boolean)=>{
  const dice=surprised?[die(random,20),die(random,20)]:[die(random,20)];
  return {actor,dice,modifier,total:Math.min(...dice)+modifier};
 };
 const entry=initiative('nighthawk',abilityModifier(player.scores.dex)+featInitiativeBonus(campaign),scenario.surprised);
 const grouped=new Map<string,number[]>();
 const rolls=[entry,...scenario.actors.map(actor=>{
  const profile=TACTICAL_PROFILES[actor.profile];
  const ally=campaign.partyAllies?.find(a=>a.id===actor.id);
  const initiativeModifier=profile.initiative+(ally?.classId?npcAbilityIncrease(ally.classId,ally.level??1,'dex'):0);
  const grouping=actor.side==='enemies'?actor.profile+':'+String(!!actor.surprised):actor.id;
  let dice=grouped.get(grouping);
  if(!dice){dice=initiative(actor.id,initiativeModifier,!!actor.surprised).dice;grouped.set(grouping,dice);}
  return {actor:actor.id,dice,modifier:initiativeModifier,total:Math.min(...dice)+initiativeModifier};
 })];
 // The shared initializer accepts only verified positive legacy totals. The tactical
 // order below uses the actual checks, including totals of zero and below.
 let next=startUnifiedEncounter(campaign,{nighthawk:Math.max(1,entry.total)},{nighthawk:start},{},scenario);
 for(const obj of scenario.improvisedObjects??[]){
  next=addCompanionObject(next,obj.id,obj.square.x,obj.square.y,obj.hp);
  next=approveImprovisedSceneObject(next,obj.id,obj.damageType);
  const encounter=next.companionEncounter!;
  next={...next,companionEncounter:{...encounter,improvisedScene:{
   ...encounter.improvisedScene,[obj.id]:{...encounter.improvisedScene![obj.id],name:obj.name}
  }}};
 }
 for(const actor of scenario.actors){
  const profile=TACTICAL_PROFILES[actor.profile],ally=campaign.partyAllies?.find(a=>a.id===actor.id),weapon=companionWeapons(ally,profile.weapons)[0];
  next=addCompanionEnemy(next,actor.id,1,actor.square,profile.hp,companionArmorClass(ally,profile.ac),weapon.bonus,profile.speed,weapon.reach,weapon.modifier,weapon.dice,scenario);
 }
 const battle=next.companionEncounter!,participants={...battle.participants};
 const species=campaign.characterIdentity?.speciesId;
 const darkvision=['elf','tiefling','dwarf','orc','gnome'].includes(species??'')?species==='dwarf'?120:60:undefined;
 participants.nighthawk={...participants.nighthawk,faction:'allies',initiative:entry.total,darkvision,
  armorClass:nighthawkEquippedDefense(next)?.armorClass??participants.nighthawk.armorClass};
 for(const actor of scenario.actors){
 const monster=getMonster(actor.profile);
 participants[actor.id]={...participants[actor.id],
  ...(monster?{
   damageResistances:monster.resistances as DamageType[],
   damageImmunities:monster.immunities as DamageType[],
   damageVulnerabilities:monster.vulnerabilities as DamageType[],
   conditionImmunities:monster.conditionImmunities
  }:{}),
  faction:actor.side,actorKind:actor.side==='allies'?'party':'enemy',initiative:rolls.find(r=>r.actor===actor.id)!.total,
  ...(campaign.partyAllies?.find(a=>a.id===actor.id)?{
   hp:campaign.partyAllies!.find(a=>a.id===actor.id)!.currentHp,
   maxHp:campaign.partyAllies!.find(a=>a.id===actor.id)!.maxHp,
   // The simplified Sorcerer NPC kit is unarmored (DEX +2, CHA +3).
   ...(campaign.partyAllies!.find(a=>a.id===actor.id)!.subclassId==='draconic'
    ?{armorClass:15}:{} )}: {})};
}
 // The DM's declaration order breaks NPC ties. The player acts first in a
 // player/NPC tie under the app's default DM ruling.
 const order=rolls.map((roll,index)=>({...roll,index})).sort((a,b)=>b.total-a.total||a.index-b.index).map(roll=>roll.actor);
 const actors=Object.fromEntries(scenario.actors.map(actor=>[actor.id,{ammunition:companionWeapons(campaign.partyAllies?.find(a=>a.id===actor.id),TACTICAL_PROFILES[actor.profile].weapons).find(weapon=>weapon.ammunition!==undefined)?.ammunition??0,
  ...(actor.profile==='mage'?{spellUses:{Fireball:2,'Misty Step':3}}:{}),
  ...(campaign.partyAllies?.find(a=>a.id===actor.id)?.classId?
    {classUsed:{...campaign.partyAllies!.find(a=>a.id===actor.id)!.resourceUsed}}:{})
 }]));
 const now=new Date().toISOString();
 next=recordMonsterSighting(next,scenario.actors.filter(actor=>actor.side==='enemies').map(actor=>actor.profile),now);
 return {...next,updatedAt:now,...(scenario.artwork?{tacticalArtwork:{...campaign.tacticalArtwork,[scenario.locationKey]:scenario.artwork}}:{}),merchantShopOpen:false,adventureSession:{...session,status:'encounter',pendingEncounter:undefined,encounterActorId:scenario.actors.find(actor=>actor.side==='enemies')!.id,encounterSceneId:pending.sceneId},
  companionEncounter:{...battle,phaseThree:{scenario,initiative:rolls,actors},participants,order,turnIndex:0,obstacles:scenario.obstacles,cover:scenario.cover},
  journal:[...next.journal,{id:crypto.randomUUID(),kind:'system',createdAt:now,text:'The encounter begins. Initiative has been rolled.'}]};
}
function combat(campaign:Campaign){
 const battle=campaign.companionEncounter,state=battle?.phaseThree;
 if(battle?.status!=='active'||!state)throw Error('No active tactical encounter.');
 return {battle,state,active:battle.order[battle.turnIndex]};
}
function requireTurn(campaign:Campaign,id:string){
 const context=combat(campaign);
 if(context.active!==id||context.state.pendingHit||context.state.pendingReady||context.state.concentrationCheck||context.battle.pendingOpportunity?.attackerIds.length||context.battle.pendingOpportunity?.destination||pendingWebSave(context.battle))throw Error('Resolve the pending turn or interruption first.');
 return context;
}
function sameSide(battle:CompanionEncounter,actor:string,id:string){
 return !!battle.participants[id]&&battle.participants[actor]?.faction===battle.participants[id].faction;
}
function d20Pair(random:RollDie,advantage:boolean,disadvantage:boolean,elvenAccuracy=false){
 const a=die(random,20),b=advantage!==disadvantage?die(random,20):undefined;
 // Elven Accuracy rerolls one die of an eligible advantaged attack, once.
 const reroll=elvenAccuracy&&advantage&&!disadvantage&&b!==undefined?die(random,20):undefined;
 const kept=b===undefined?a:advantage?Math.max(a,b,reroll??0):Math.min(a,b);
 return {a,b,kept,reroll};
}
type TacticalCunningStrike='Trip'|'Poison'|'Withdraw';
type TacticalPlayerWeaponOptions={offhand?:boolean;thrown?:boolean;sneak?:boolean;lucky?:boolean;savageAttacker?:boolean;cunning?:TacticalCunningStrike|TacticalCunningStrike[];withdrawTo?:Square;
 weaponId?:string;attackMode?:OrdinaryAttackMode;lightExtraChoiceId?:string;pairedDrawWeaponId?:string};
/** Rolls the existing tactical dice and delegates all actual damage,
 * cover, action economy and object placement to unified combat. */
export function tacticalImprovisedAttack(campaign:Campaign,targetId:string,
 source:{kind:'scene'|'catalog';id:string},mode:'melee'|'thrown',
 damageType:import('./subclassCombatRules').DamageType,random:RollDie=rollDie):Campaign{
 const {battle}=requireTurn(campaign,'nighthawk');
 const target=battle.participants[targetId];
 if(!target||sameSide(battle,'nighthawk',targetId)||target.hp<=0)throw Error('Choose an active hostile target');
 const stats=improvisedAttackInfo(campaign,source,mode,damageType);
 const rollMode=companionAttackRollMode(campaign,'nighthawk',targetId,undefined,
  mode==='thrown',mode==='thrown'?20:undefined);
 const {a,b,kept}=d20Pair(random,!!rollMode.attackAdvantage,!!rollMode.attackDisadvantage);
 const critical=kept===20||kept!==1&&target.conditions.some(c=>c==='Unconscious'||c==='Paralyzed')&&
  distanceFeet(battle.participants.nighthawk,target)<=5;
 const damage=die(random,4)+(critical?die(random,4):0);
 if(stats.damageDice!=='1d4')throw Error('Improvised damage dice mismatch');
 return attackImprovisedWeapon(campaign,source,mode,targetId,a,damage,damageType,b);
}
function prepareSavageAttacker(campaign:Campaign,damageDice:string,critical:boolean,
 option:boolean|undefined,random:RollDie):Campaign{
 if(!option)return campaign;
 const {battle,active}=combat(campaign);
 const turnKey=battle.round+':'+battle.turnIndex;
 if(active!=='nighthawk'||!hasEarnedFeat(campaign,'savage-attacker')||battle.savageAttackerUsedTurn===turnKey)
  throw Error('Savage Attacker is unavailable for this attack.');
 const secondDamage=rollDamage(damageDice,critical,random);
 return {...campaign,companionEncounter:{...battle,savageAttackerPending:{secondDamage,turnKey}}};
}
/** An actual Unarmed Strike in the original tactical combat engine.
 * Tavern Brawler rerolls each damage die of 1; an optional push consumes its
 * once-per-turn allowance only when a live creature is pushed 5 feet away. */
export function tacticalTavernBrawlerStrike(campaign:Campaign,targetId:string,options:{push?:boolean;confirmedLargeOrSmaller?:boolean}={},random:RollDie=rollDie):Campaign{
 if(!hasEarnedFeat(campaign,'tavern-brawler'))throw Error('Tavern Brawler feat not earned.');
 const {battle}=requireTurn(campaign,'nighthawk');
 const actor=battle.participants.nighthawk,target=battle.participants[targetId];
 if(!target||targetId==='nighthawk'||target.faction===actor.faction||target.hp<=0||distanceFeet(actor,target)>5)
  throw Error('Unarmed Strike requires a living adjacent hostile target.');
 const turnKey=battle.round+':'+battle.turnIndex;
 if(options.push&&(!options.confirmedLargeOrSmaller||battle.tavernBrawlerPushTurn===turnKey))
  throw Error('Tavern Brawler push requires a confirmed eligible target and has a once-per-turn limit.');
 const dx=Math.sign(target.x-actor.x),dy=Math.sign(target.y-actor.y);
 const dest={x:target.x+dx,y:target.y+dy};
 if(options.push&&(!fitsBattlefield(dest,battle.phaseThree!.scenario)||battle.obstacles?.some(p=>p.x===dest.x&&p.y===dest.y)||
   Object.entries(battle.participants).some(([id,p])=>id!==targetId&&p.hp>0&&p.x===dest.x&&p.y===dest.y)))
  throw Error('Tavern Brawler push destination is blocked.');
 const profile=ordinaryAttackProfile(campaign,'unarmed','unarmed');
 if(!profile)throw Error('Unarmed Strike profile unavailable.');
 const mode=companionAttackRollMode(campaign,'nighthawk',targetId);
 const {a,b,kept}=d20Pair(random,!!mode.attackAdvantage,!!mode.attackDisadvantage);
 const crit=kept===20;
 const damage=Array.from({length:crit?2:1},()=>{
  const first=die(random,4);
  return first===1?die(random,4):first;
 }).reduce((sum,n)=>sum+n,0);
 const struck=attackCompanion(campaign,'nighthawk',targetId,a,profile.attackBonus,target.armorClass??10,
  damage,profile.damageModifier,'Bludgeoning',5,b);
 const after=struck.companionEncounter!;
 if(options.push&&after.participants[targetId].hp>0&&after.participants[targetId].hp<target.hp){
  // Preserve damage and action use even if a contextual floor hazard requires a DM save.
  try{
   const moved=moveCompanionForced(struck,targetId,dest.x,dest.y);
   const current=moved.companionEncounter!;
   return {...moved,companionEncounter:{...current,tavernBrawlerPushTurn:turnKey,
    log:[...current.log,'Tavern Brawler: '+targetId+' pushed 5 feet.']}};
  }catch{
   return {...struck,companionEncounter:{...after,log:[...after.log,'Tavern Brawler push requires DM hazard resolution; attack damage stands.']}};
  }
 }
 return struck;
}
export function tacticalPlayerAttack(campaign:Campaign,targetId:string,options:TacticalPlayerWeaponOptions={},random=rollDie):Campaign{
 if(options.lucky){
  const spent=spendLucky(campaign,'weapon attack');
  const battle=spent.companionEncounter;
  if(!battle||battle.status!=='active')throw Error('Lucky attack requires active combat');
  // A local scoped flag lets every existing resolver validate the same attack mode.
  // The flag cannot persist as an advantage on the next attack.
  const rolled=tacticalPlayerAttack({...spent,companionEncounter:{...battle,luckyAttack:true}},
   targetId,{...options,lucky:false},random);
  return {...rolled,companionEncounter:{...rolled.companionEncounter!,luckyAttack:undefined}};
 }
 if(campaign.characterIdentity&&options.offhand){
  const {battle}=requireTurn(campaign,'nighthawk');
  const target=battle.participants[targetId];
  if(!target||sameSide(battle,'nighthawk',targetId)||target.hp<=0)
   throw Error('Choose an active hostile target');
  const choices=unifiedLightExtraChoices(campaign);
  const selected=options.lightExtraChoiceId?
   choices.find(choice=>choice.id===options.lightExtraChoiceId):
   choices.find(choice=>choice.handPlan.eligible&&choice.kind==='nick')??
   choices.find(choice=>choice.handPlan.eligible&&choice.kind==='light-bonus')??
   choices.find(choice=>choice.handPlan.eligible&&choice.kind==='dual-wielder');
  if(!selected)throw Error('Choose a legal Light, Nick or Dual Wielder attack');
  if(!selected.handPlan.eligible)throw Error(selected.handPlan.reason??'Weapon is unavailable');
  const extraThrown=selected.mode==='thrown';
  const rollMode=companionAttackRollMode(campaign,'nighthawk',targetId,selected.itemId,
   extraThrown,extraThrown?selected.normalRange:undefined);
  const {a,b,kept,reroll}=d20Pair(random,!!rollMode.attackAdvantage,!!rollMode.attackDisadvantage,
   elvenAccuracyEligible(campaign,nighthawkEquippedAttack(campaign,selected.itemId)?.ability));
  const critical=kept===20||kept!==1&&target.conditions.some(c=>c==='Unconscious'||c==='Paralyzed')&&
    distanceFeet(battle.participants.nighthawk,target)<=5;
  const damage=rollDamage(selected.damageDice,critical,random);
  campaign=prepareSavageAttacker(campaign,selected.damageDice,critical,options.savageAttacker,random);
  if(options.sneak){
   if(campaign.characterIdentity?.classId!=='rogue')throw Error('Sneak Attack requires a Rogue');
   const count=Math.ceil((campaign.character?.level??1)/2)*(critical?2:1);
   const strike=tacticalCunningStrikes(campaign,targetId,options,random);
   return attackImportedRogue(campaign,targetId,a,damage,selected.maximumRange,
    Array.from({length:count},()=>die(random,6)),b,strike,reroll,
    true,()=>die(random,4),extraThrown,selected.id);
  }
  return attackUnifiedLightExtraWeapon(campaign,targetId,selected.id,a,damage,b,reroll);
 }

 if(campaign.characterIdentity&&!options.offhand){
  const choices=unifiedCarriedWeaponChoices(campaign);
  const chosen=options.weaponId?
   (options.attackMode?
    choices.find(p=>p.itemId===options.weaponId&&p.mode===options.attackMode):
    choices.find(p=>p.itemId===options.weaponId&&
     (options.thrown?p.mode==='thrown':p.mode==='ranged'||p.mode==='melee'))):
   (choices.find(p=>p.itemId===campaign.encounterLoadout?.weaponId&&
    (options.thrown?p.mode==='thrown':p.mode==='ranged'||p.mode==='melee')) ??
    choices.find(p=>p.handPlan.eligible));
  if(!chosen?.itemId)throw Error('Select an owned and accessible ordinary weapon');
  return withUnifiedCarriedWeaponAttack(campaign,chosen.itemId,chosen.mode,using=>
   tacticalPlayerAttackResolved(using,targetId,{...options,weaponId:chosen.itemId,attackMode:chosen.mode},random),
   options.pairedDrawWeaponId);
 }
 return tacticalPlayerAttackResolved(campaign,targetId,options,random);
}
function tacticalPlayerAttackResolved(campaign:Campaign,targetId:string,options:TacticalPlayerWeaponOptions,random:typeof rollDie):Campaign{
 const {battle}=requireTurn(campaign,'nighthawk');
 const target=battle.participants[targetId];
 if(!target||sameSide(battle,'nighthawk',targetId)||target.hp<=0)throw Error('Choose an active hostile target.');
 const equipped=nighthawkEquippedAttack(campaign,options.offhand?(campaign.encounterLoadout?.offhandWeaponId??''):undefined);
 const item=ITEM_BY_ID[equipped?.weaponId??''];
 if(!item||!equipped)throw Error('Equip a weapon to attack.');
 const thrown=options.attackMode==='thrown'||options.thrown||item.id==='dart';
 if(thrown&&!item.properties?.some(property=>property.startsWith('Thrown ')))throw Error('This weapon cannot be thrown.');
 const profile=weaponAttackProfile(item,thrown);
 const mode=companionAttackRollMode(campaign,'nighthawk',targetId,item.id,thrown);
 const {a,b,kept,reroll}=d20Pair(random,!!mode.attackAdvantage,!!mode.attackDisadvantage,
  elvenAccuracyEligible(campaign,equipped.ability));
 const critical=kept===20||kept!==1&&target.conditions.some(c=>c==='Unconscious'||c==='Paralyzed')&&mode.distanceFeet<=5;
 const dice=options.attackMode==='versatile'?profile.versatileDamage??equipped.damageDice:equipped.damageDice;
 const damage=rollDamage(dice,critical,random);
 campaign=prepareSavageAttacker(campaign,dice,critical,options.savageAttacker,random);
 if(options.sneak){
  const count=Math.ceil((campaign.character?.level??1)/2)*(critical?2:1);
  const strike=tacticalCunningStrikes(campaign,targetId,options,random);
  return attackImportedRogue(campaign,targetId,a,damage,profile.maximumRange,Array.from({length:count},()=>die(random,6)),b,strike,reroll,options.offhand,()=>die(random,4),thrown);
 }
 if(options.offhand)return attackWithOffhandWeapon(campaign,targetId,a,damage,b,undefined,reroll);
 if(thrown)return attackWithThrownEquippedWeapon(campaign,'nighthawk',targetId,a,damage,profile.damageType??'Piercing',profile.maximumRange,b,reroll);
 return attackCompanionWithVerifiedStats(campaign,'nighthawk',targetId,a,damage,profile.damageType??'Bludgeoning',profile.maximumRange,b,reroll,()=>die(random,4),false,options.attackMode==='versatile');
}

function tacticalCunningStrikes(campaign:Campaign,targetId:string,options:TacticalPlayerWeaponOptions,random:RollDie){
 const choices=options.cunning?(Array.isArray(options.cunning)?options.cunning:[options.cunning]):[];
 return choices.map(effect=>effect==='Withdraw'?{effect,withdrawTo:options.withdrawTo}:{effect,saveTotal:Math.max(0,die(random,20)+npcSaveAbility(campaign,targetId,effect==='Trip'?'dex':'con'))});
}
function profileActor(campaign:Campaign,id:string):ScenarioActor|undefined{
 return campaign.companionEncounter?.phaseThree?.scenario.actors.find(actor=>actor.id===id);
}
function npcSaveAbility(campaign:Campaign,id:string,ability:'str'|'dex'|'con'):number{
 if(id==='nighthawk'&&campaign.character)return savingThrowModifier(statsWithTemporaryEffects(campaign)??campaign.character,ability)+magicProtectionBonus(campaign)-2*(campaign.character.exhaustionLevel??0);
 return npcAbility(campaign,id,ability)+companionProtectionBonus(campaign.partyAllies?.find(a=>a.id===id));
}
function npcAbility(campaign:Campaign,id:string,ability:'str'|'dex'|'con'):number{
 const profile=profileActor(campaign,id);
 const ally=campaign.partyAllies?.find(a=>a.id===id);
 return profile?TACTICAL_PROFILES[profile.profile][ability]+(ally?.classId?npcAbilityIncrease(ally.classId,ally.level??1,ability):0):abilityModifier(statsWithTemporaryEffects(campaign)?.scores[ability]??10);
}

export function tacticalMove(campaign:Campaign,id:string,destination:Square,random=rollDie):Campaign{
 const {state}=requireTurn(campaign,id);
 if(!fitsBattlefield(destination,state.scenario))throw Error('Destination outside this battlefield.');
 const moved=moveCompanion(campaign,id,destination.x,destination.y,die(random,20)+npcAbility(campaign,id,'dex'),die(random,4));
 return markReadiedTrigger(campaign,moved,id);
}

export type TacticalReactionWeaponChoice={
 id:string;itemId?:string;name:string;reach:number;damageDice:string;
 attackBonus:number;damageModifier:number;damageType:import('./subclassCombatRules').DamageType;
 hands:{main?:string;off?:string};interactions:string[];held:boolean;
};
/** Reaction attacks do not receive the Attack action's weapon interaction;
 * a readied Attack action does, but no free object interaction occurs off-turn.
 * Attack choices are derived from physical hands, not encounterLoadout. */
export function tacticalReactionWeaponChoices(campaign:Campaign,kind:'opportunity'|'ready',
 targetId?:string):TacticalReactionWeaponChoice[]{
 const battle=campaign.companionEncounter;
 if(!battle||battle.mode!=='unified'||!campaign.characterIdentity||battle.status!=='active')return [];
 const hands=unifiedHeldWeapons(campaign),actor=battle.participants.nighthawk;
 if(!actor)return [];
 const target=targetId?battle.participants[targetId]:undefined;
 const candidate=(reach=5)=>{
  if(!target)return true;
  if(kind==='ready')return distanceFeet(actor,target)<=reach;
  const movement=battle.pendingOpportunity;
  return !!movement&&movement.moverId===targetId&&distanceFeet(actor,movement.from)<=reach&&distanceFeet(actor,movement.to)>reach;
 };
 const unarmed=ordinaryAttackProfile(campaign,'unarmed','unarmed');
 const result:TacticalReactionWeaponChoice[]=[];
 if(unarmed&&candidate(5))result.push({
  id:'unarmed',name:'Unarmed Strike',reach:5,damageDice:unarmed.damageDice,
  attackBonus:unarmed.attackBonus,damageModifier:unarmed.damageModifier,
  damageType:'Bludgeoning',hands,interactions:[],held:true
 });
 for(const option of accessibleOrdinaryAttacks(campaign)){
  if(!option.itemId||option.mode!=='melee'&&option.mode!=='versatile')continue;
  const item=ITEM_BY_ID[option.itemId];
  if(!item||weaponAttackProfile(item).rangedWeapon)continue;
  const held=[hands.main,hands.off].includes(item.id);
  if(kind==='opportunity'&&!held)continue;
  const plan=planOrdinaryWeaponAttack(campaign,kind==='opportunity'?{...option,action:'bonus'}:option,{
   hands,objectInteractionUsed:true
  });
  if(!plan.eligible||plan.interactions.some(step=>step.includes('improvised:')))continue;
  if(!candidate(option.reach))continue;
  const verified=nighthawkEquippedAttack(campaign,item.id);
  if(!verified)continue;
  result.push({
   id:option.id,itemId:item.id,name:option.name,reach:option.reach,
   damageDice:option.damageDice,attackBonus:verified.attackModifier,
   damageModifier:verified.damageModifier,
   damageType:weaponAttackProfile(item).damageType??'Bludgeoning',
   hands:plan.hands,interactions:plan.interactions,held
  });
 }
 return result;
}
function markReadiedTrigger(before:Campaign,after:Campaign,id:string):Campaign{
 const battle=after.companionEncounter,state=battle?.phaseThree,old=before.companionEncounter;
 if(!battle||!state?.readied||id==='nighthawk'||state.readied!=='*'&&state.readied!==id||sameSide(battle,'nighthawk',id)||battle.pendingOpportunity)return after;
 const player=battle.participants.nighthawk,target=battle.participants[id],previous=old?.participants[id];
 const readyId=state.readiedWeaponId;
 const readyChoices=tacticalReactionWeaponChoices(before,'ready');
 const selected=readyChoices.find(choice=>choice.id===readyId)??(!readyId?readyChoices.find(choice=>choice.held&&choice.itemId):undefined);
 const reach=selected?.reach??5;
 if(!previous||!target||target.hp<=0||player.hp<=0||player.reactionUsed||
  distanceFeet(player,previous)<=reach||distanceFeet(player,target)>reach||!companionLineOfSight(battle,player,target))return after;
 return {...after,companionEncounter:{...battle,phaseThree:{...state,pendingReady:{target:id}}}};
}

export function resolveTacticalConcentration(campaign:Campaign,random=rollDie):Campaign{
 const {state}=combat(campaign),character=campaign.character;
 if(!state.concentrationCheck||!character)throw Error('No concentration save is pending.');
 const total=Math.max(0,die(random,20)+npcSaveAbility(campaign,'nighthawk','con'));
 const next=resolveCompanionConcentrationSave(campaign,'nighthawk',state.concentrationCheck,total);
 return {...next,companionEncounter:{...next.companionEncounter!,phaseThree:{...next.companionEncounter!.phaseThree!,concentrationCheck:undefined}}};
}


function tacticalSkill(campaign:Campaign,skill:Skill,random:RollDie):number{
 const stats=statsWithTemporaryEffects(campaign)??campaign.character;
 if(!stats)throw Error('Player statistics are unavailable.');
 const mode=equipmentRollMode(campaign,'normal',skill==='Stealth'||skill==='Acrobatics'?'dex':skill==='Athletics'?'str':'wis',skill==='Stealth');
 const poisoned=campaign.companionEncounter?.participants.nighthawk.conditions.includes('Poisoned');
 const effective=poisoned?'disadvantage':mode;
 return resolveCheck(stats,skill,effective,Array.from({length:effective==='normal'?1:2},()=>die(random,20))).total;
}
export function escapeTacticalGrapple(campaign:Campaign,id:string,acrobatics=false,random=rollDie):Campaign{
 const {state}=requireTurn(campaign,id),grapple=state.grapples?.[id];
 if(!grapple)throw Error('This creature is not grappled.');
 const used=useCompanionAction(campaign,id,'Utilize'),battle=used.companionEncounter!;
 const total=id==='nighthawk'?tacticalSkill(campaign,acrobatics?'Acrobatics':'Athletics',random):die(random,20)+npcAbility(campaign,id,acrobatics?'dex':'str');
 const grapples={...state.grapples};
 if(total>=grapple.dc)delete grapples[id];
 const actor=battle.participants[id];
 return {...used,companionEncounter:{...battle,phaseThree:{...state,grapples},
  participants:{...battle.participants,[id]:total>=grapple.dc?{...actor,conditions:actor.conditions.filter(condition=>condition!=='Grappled')}:actor},
  log:[...battle.log,id+(total>=grapple.dc?' escaped the grapple.':' remains grappled.')]}};
}

export type TacticalAction='Dash'|'Disengage'|'Dodge'|'Hide'|'Search'|'Study'|'Help'|'Utilize'|'Ready'|'Grapple'|'Shove'|'Steady Aim';
function useMonsterNimbleEscape(campaign:Campaign,id:string,action:'Hide'|'Disengage'):Campaign{
 const {battle}=requireTurn(campaign,id),actor=battle.participants[id];
 const profile=profileActor(campaign,id);
 if(!profile||!getMonster(profile.profile)?.bonusActions.some(ability=>ability.effect==='nimble-escape')||
    actor.hp<=0||actor.bonusActionUsed||actor.conditions.some(c=>['Incapacitated','Paralyzed','Petrified','Stunned','Unconscious'].includes(c)))
  throw Error('This monster cannot use Nimble Escape now.');
 const next={...campaign,companionEncounter:{...battle,participants:{...battle.participants,
  [id]:{...actor,bonusActionUsed:true,...(action==='Disengage'?{disengaged:true}:{})}},
  log:[...battle.log,id+' uses Nimble Escape ('+action+').']}};
 return recordMonsterAbility(next,profile.profile,'nimble-escape');
}
export function tacticalAction(campaign:Campaign,id:string,action:TacticalAction,options:{bonus?:boolean;target?:string;detail?:string;weaponId?:string}={},random=rollDie):Campaign{
 const {battle,state}=requireTurn(campaign,id);
 const actor=battle.participants[id],target=options.target?battle.participants[options.target]:undefined;
 const player=id==='nighthawk';
 if(action==='Utilize'&&options.bonus){
  const ally=campaign.partyAllies?.find(a=>a.id===id);
  if(player||(ally?.level??0)<3||ally?.subclassId!=='thief'||actor.bonusActionUsed||
     actor.conditions.some(c=>['Incapacitated','Paralyzed','Stunned','Unconscious'].includes(c)))
   throw Error('Fast Hands Bonus Action Utilize is unavailable.');
  const allowed={...campaign,companionEncounter:{...battle,participants:{...battle.participants,
   [id]:{...actor,actionUsed:false}}}};
  const used=useCompanionAction(allowed,id,'Utilize'),now=used.companionEncounter!;
  return {...used,companionEncounter:{...now,participants:{...now.participants,
   [id]:{...now.participants[id],actionUsed:actor.actionUsed,bonusActionUsed:true}},
   phaseThree:{...now.phaseThree!,note:'Fast Hands Bonus Action Utilize: '+(options.detail?.trim().slice(0,100)||'DM must describe the object interaction')},
   log:[...now.log,id+' used Fast Hands for Bonus Action Utilize.']}};
 }
 if(options.bonus&&action==='Utilize')throw Error('Only a level 3 or higher Thief can use Bonus Action Utilize.');
 if(action==='Steady Aim')return importedRogueSteadyAim(campaign);
 if(options.bonus&&!player&&action==='Disengage')return useMonsterNimbleEscape(campaign,id,'Disengage');
 if(options.bonus&&player&&(action==='Dash'||action==='Disengage'))return importedRogueCunningAction(campaign,action);
 if(action==='Dash'||action==='Disengage'||action==='Dodge')return useCompanionAction(campaign,id,action);
 if(action==='Grapple'||action==='Shove'){
  if(!target||!options.target||sameSide(battle,id,options.target)||target.hp<=0||distanceFeet(actor,target)>5)throw Error('Choose a reachable hostile creature.');
  if(player&&(campaign.encounterLoadout?.offhandWeaponId||campaign.encounterLoadout?.shieldId&&campaign.encounterLoadout?.weaponId)&&action==='Grapple')throw Error('Grappling requires a free hand.');
  const dc=8+npcAbility(campaign,id,'str')+(player?campaign.character?.proficiencyBonus??2:2);
  const savingThrow=die(random,20)+Math.max(npcSaveAbility(campaign,options.target,'str'),npcSaveAbility(campaign,options.target,'dex'));
  if(action==='Grapple'&&target.conditions.includes('Grappled'))throw Error('The target is already grappled.');
  if(actor.actionUsed&&(!player||!actor.primaryAttacks||actor.primaryAttacks>=primaryAttackLimit(campaign)))throw Error('No Attack action remains.');
  const used=actor.actionUsed?campaign:useCompanionAction(campaign,id,'Utilize'),next=used.companionEncounter!;
  const condition=action==='Shove'?'Prone':'Grappled';
  const grapples=savingThrow<dc&&action==='Grapple'?{...state.grapples,[options.target]:{by:id,dc}}:state.grapples;
  return {...used,companionEncounter:{...next,phaseThree:{...state,grapples},participants:{...next.participants,[id]:{...next.participants[id],primaryAttacks:(actor.primaryAttacks??0)+1},[options.target]:{
   ...target,conditions:savingThrow<dc?[...new Set([...target.conditions,condition] as typeof target.conditions)]:target.conditions}},
   log:[...next.log,id+' '+action+(savingThrow<dc?' succeeded':' failed')]}};
 }
 if(action==='Hide'){
  if(Object.entries(battle.participants).some(([other,p])=>p.hp>0&&!sameSide(battle,id,other)&&companionLineOfSight(battle,p,actor)))throw Error('Hide requires breaking hostile line of sight.');
  const total=player?tacticalSkill(campaign,'Stealth',random):die(random,20)+npcAbility(campaign,id,'dex');
  const used=options.bonus?(player?useTacticalHideBonus(campaign,battle):useMonsterNimbleEscape(campaign,id,'Hide')):useCompanionAction(campaign,id,'Utilize'),next=used.companionEncounter!;
  return {...used,companionEncounter:{...next,phaseThree:{...state,actors:{...state.actors,[id]:{...state.actors[id],ammunition:state.actors[id]?.ammunition??0,hidden:total>=15?total:undefined}}},
   participants:{...next.participants,[id]:{...next.participants[id],rogueHidden:total>=15,rogueDetectedBy:[]}},log:[...next.log,id+(total>=15?' hid.':' failed to Hide.')]}};
 }
 if(action==='Search'){
  const used=useCompanionAction(campaign,id,'Search'),next=used.companionEncounter!;
  const loreBonus=campaign.partyAllies?.some(a=>a.id===id&&(a.level??0)>=3&&a.subclassId==='lore')?2:0;
  const total=player?tacticalSkill(campaign,'Perception',random):die(random,20)+loreBonus;
  const found=Object.entries(state.actors).filter(([other,data])=>!sameSide(battle,id,other)&&data.hidden!==undefined&&total>=data.hidden).map(([other])=>other);
  return {...used,companionEncounter:{...next,participants:Object.fromEntries(Object.entries(next.participants).map(([other,p])=>[other,found.includes(other)?{...p,rogueDetectedBy:[...new Set([...(p.rogueDetectedBy??[]),id])]}:p])),log:[...next.log,found.length?'Search revealed a hidden combatant.':'Search found no hidden combatant.']}};
 }
 if(action==='Help'&&(!target||sameSide(battle,id,options.target!)||distanceFeet(actor,target)>5))throw Error('Choose a creature within reach for Help.');
 const used=useCompanionAction(campaign,id,action);
 const next=used.companionEncounter!;
 if(action==='Help')return {...used,companionEncounter:{...next,phaseThree:{...state,help:{by:id,target:options.target!},note:'Help is available to the next ally attacking the distracted target.'}}};
 if(action==='Ready'&&player){
  const choices=tacticalReactionWeaponChoices(campaign,'ready');
  const selected=options.weaponId?choices.find(choice=>choice.id===options.weaponId):
   choices.find(choice=>choice.held&&choice.itemId)??choices.find(choice=>choice.id==='unarmed');
  if(!selected)throw Error('Choose an available melee weapon for the readied Attack action');
  return {...used,companionEncounter:{...next,phaseThree:{...state,readied:'*',
   readiedWeaponId:selected.id,note:'Readied melee Attack with '+selected.name+
   ' (reaction uses the selected weapon and any legal Attack draw).'}}};
 }
 // Contextual actions reserve their action here. Any additional effect must
 // be supplied by a supported DM transaction.
 return {...used,companionEncounter:{...next,phaseThree:{...state,note:options.detail?.trim().slice(0,120)||action+' recorded for DM adjudication.'}}};
}
function useTacticalHideBonus(campaign:Campaign,battle:CompanionEncounter):Campaign{
 const actor=battle.participants.nighthawk;
 if(campaign.characterIdentity?.classId!=='rogue'||(campaign.character?.level??1)<2||actor.bonusActionUsed||actor.hp<=0||
  actor.rogueDazeTurns!==undefined&&(actor.actionUsed||actor.movementSpentFeet>0)||actor.conditions.some(c=>['Incapacitated','Paralyzed','Petrified','Stunned','Unconscious'].includes(c)))throw Error('Cunning Action Hide is unavailable.');
 return {...campaign,companionEncounter:{...battle,participants:{...battle.participants,nighthawk:{...actor,bonusActionUsed:true}}}};
}

export function tacticalPlayerSpell(campaign:Campaign,spell:string,targetId:string,random=rollDie,origin?:Square,freeOrigin=false):Campaign{
 const {battle}=requireTurn(campaign,'nighthawk');
 requireArmorSpellcasting(campaign);
 const c=campaign.character,actor=battle.participants.nighthawk,target=battle.participants[targetId];
 if(!c||!target||target.deathSaves?.dead)throw Error('Choose an eligible spell target.');
 const slots=c.spellSlots;
 const originMagic=campaign.characterBuild?.selections.originMagic;
 const originSpell=originMagic?.spell?SPELL_BY_ID[originMagic.spell]?.name:undefined;
 const originClass=['cleric','druid','wizard'].find(id=>hasEarnedFeat(campaign,'magic-initiate-'+id));
 const originFeat=!!originClass;
 const originPool=c.resources?.['Magic Initiate'];
 if(freeOrigin&&(!originClass||spell!==originSpell||
   !originMagic?.spell||!SPELL_BY_ID[originMagic.spell]?.classes.includes(originClass)||
   !originPool||originPool.used>=originPool.maximum))
  throw Error('Selected Magic Initiate free cast is not available.');
 const recordCast=(next:Campaign):Campaign=>{
  if(freeOrigin){
   const stats=next.character!,pool=stats.resources?.['Magic Initiate'];
   if(!pool||pool.used>=pool.maximum)throw Error('Magic Initiate resource unavailable.');
   return {...next,character:{...stats,resources:{...stats.resources,'Magic Initiate':{...pool,used:pool.used+1}}}};
  }
  if(!slots||slots.usedLevel1>=slots.level1)throw Error('A level-one spell slot is required.');
  return {...next,character:{...next.character!,spellSlots:{...slots,usedLevel1:slots.usedLevel1+1}}};
 };
 if(freeOrigin&&!['Magic Missile','Cure Wounds','Healing Word'].includes(spell)){
  // Other origin spells remain DM-adjudicated, but still use the correct free resource.
  return spendPlayerOriginSpell(campaign);
 }
 if(spell==='Web'&&c.preparedSpells?.includes(spell)){
  if(!origin||!slots||!slots.level2||(slots.usedLevel2??0)>=slots.level2)throw Error('Web requires a level-two slot and a selected battlefield origin.');
  const next=castItemWeb(campaign,{...origin,anchored:true},8+c.proficiencyBonus+abilityModifier(c.scores.int));
  return {...next,character:{...next.character!,spellSlots:{...slots,usedLevel2:(slots.usedLevel2??0)+1}}};
 }
 if(spell==='Magic Missile'&&(c.preparedSpells?.includes(spell)||freeOrigin)){
  if(!freeOrigin&&(!slots||slots.usedLevel1>=slots.level1))throw Error('A level-one spell slot is required.');
  const next=castItemMagicMissile(campaign,1,[targetId,targetId,targetId],[die(random,4),die(random,4),die(random,4)]);
  return recordCast(next);
 }
 if(spell==='Cure Wounds'&&(c.preparedSpells?.includes(spell)||freeOrigin)){
  if((!freeOrigin&&(!slots||slots.usedLevel1>=slots.level1))||distanceFeet(actor,target)>5||target.actorKind==='enemy')throw Error('Cure Wounds requires an available cast and a friendly target within touch.');
  const ability=freeOrigin?(originMagic!.ability.toLowerCase() as keyof typeof c.scores):['cleric','druid','ranger'].includes(campaign.characterIdentity?.classId??'')?'wis':
   ['bard','paladin','sorcerer','warlock'].includes(campaign.characterIdentity?.classId??'')?'cha':'int';
  const cast=useCompanionAction(campaign,'nighthawk','Utilize');
  const healDie=()=>{const first=die(random,8);return first===1&&hasEarnedFeat(campaign,'healer')?die(random,8):first};
  const next=healCompanion(cast,targetId,Math.max(1,healDie()+healDie()+abilityModifier(c.scores[ability])));
  return recordCast(next);
 }
 if(spell==='Healing Word'&&(c.preparedSpells?.includes(spell)||freeOrigin)){
  if((!freeOrigin&&(!slots||slots.usedLevel1>=slots.level1))||distanceFeet(actor,target)>60||
    target.actorKind==='enemy'||target.hp>=target.maxHp||!companionLineOfSight(battle,actor,target))
   throw Error('Healing Word requires an available cast and an injured friendly target within 60 feet.');
  const ability=freeOrigin?(originMagic!.ability.toLowerCase() as keyof typeof c.scores):
   ['cleric','druid','ranger'].includes(campaign.characterIdentity?.classId??'')?'wis':
   ['bard','paladin','sorcerer','warlock'].includes(campaign.characterIdentity?.classId??'')?'cha':'int';
  const healingDie=()=>{const first=die(random,4);return first===1&&hasEarnedFeat(campaign,'healer')?die(random,4):first};
  const used=useCompanionBonusAction(campaign,'nighthawk','Healing Word',true);
  return recordCast(healCompanion(used,targetId,Math.max(1,healingDie()+healingDie()+abilityModifier(c.scores[ability]))));
 }
 if(spell==='Fire Bolt'&&(c.cantrips?.includes(spell)||originFeat&&originMagic?.cantrips.some(id=>SPELL_BY_ID[id]?.name===spell&&SPELL_BY_ID[id]?.classes.includes(originClass!)))){
  const ability=originFeat&&originMagic?.cantrips.some(id=>SPELL_BY_ID[id]?.name===spell&&SPELL_BY_ID[id]?.classes.includes(originClass!))?originMagic.ability.toLowerCase() as keyof typeof c.scores:['sorcerer','warlock','bard'].includes(campaign.characterIdentity?.classId??'')?'cha':'int';
  const mode=companionAttackRollMode(campaign,'nighthawk',targetId);
  const {a,b,kept}=d20Pair(random,!!mode.attackAdvantage,!!mode.attackDisadvantage);
  const count=(c.level??1)>=17?4:(c.level??1)>=11?3:(c.level??1)>=5?2:1;
  return attackCompanion(campaign,'nighthawk',targetId,a,c.proficiencyBonus+abilityModifier(c.scores[ability]),target.armorClass??10,
   rollDamage(count+'d10',kept===20,random),0,'Fire',120,b);
 }
 throw Error('This spell requires DM adjudication.');
}

/** A normal tactical roll for a post-hit mastery follow-up, including
 * masteries that arose on a Reaction during the enemy's turn. */
export function tacticalMasteryTopple(campaign:Campaign,random=rollDie):Campaign{
 const followup=campaign.companionEncounter?.weaponFollowup;
 if(followup?.kind!=='Topple')throw Error('No pending Topple mastery');
 return resolveWeaponTopple(campaign,die(random,20)+npcSaveAbility(campaign,followup.targetId,'con'));
}
export function tacticalMasteryCleave(campaign:Campaign,targetId:string,random=rollDie):Campaign{
 const followup=campaign.companionEncounter?.weaponFollowup;
 if(followup?.kind!=='Cleave')throw Error('No pending Cleave mastery');
 const weapon=ITEM_BY_ID[followup.weaponId],attack=nighthawkEquippedAttack(campaign,followup.weaponId);
 if(!weapon||!attack)throw Error('The Cleave weapon must be an owned, verified weapon');
 const mode=companionAttackRollMode(campaign,'nighthawk',targetId,weapon.id);
 const {a,b,kept}=d20Pair(random,!!mode.attackAdvantage,!!mode.attackDisadvantage);
 const damage=rollDamage(attack.damageDice,kept===20,random);
 return resolveWeaponCleave(campaign,targetId,a,damage,b);
}
export function resolveTacticalReaction(campaign:Campaign,accept:boolean|'shield',random=rollDie,weaponChoiceId?:string):Campaign{
 const {battle,state}=combat(campaign);
 if(state.pendingHit)return resolveTacticalIncomingHit(campaign,accept);
 const pending=battle.pendingOpportunity,readied=state.pendingReady;
 const id=readied?.target??pending?.moverId;
 if(!id||!readied&&!pending?.attackerIds.includes('nighthawk'))throw Error('No player reaction attack is available.');
 if(accept===false)return readied?{...campaign,companionEncounter:{...battle,phaseThree:{...state,pendingReady:undefined,readied:undefined,readiedWeaponId:undefined}}}:declineTacticalOpportunity(campaign,'nighthawk');
 if(accept==='shield')throw Error('Shield requires an incoming hit.');
 const target=battle.participants[id];
 if(!target||target.armorClass===undefined)throw Error('No reaction target is available.');
 if(campaign.characterIdentity){
  const kind=readied?'ready':'opportunity';
  const choices=tacticalReactionWeaponChoices(campaign,kind,id);
  const selectedId=readied?state.readiedWeaponId:weaponChoiceId;
  const selected=selectedId?choices.find(choice=>choice.id===selectedId):
   choices.find(choice=>choice.held&&!!choice.itemId)??choices.find(choice=>choice.id==='unarmed');
  if(!selected)throw Error(readied?'Readied weapon is no longer available':'Cannot draw or change weapons during an Opportunity Attack');
  const mode=companionAttackRollMode(campaign,'nighthawk',id,selected.itemId);
  const {kept}=d20Pair(random,!!mode.attackAdvantage,!!mode.attackDisadvantage);
  const damage=selected.damageDice==='1'?1:rollDamage(selected.damageDice,kept===20,random);
  const resolved=resolveCompanionOpportunityAttack(campaign,'nighthawk',id,kept,
   selected.attackBonus,target.armorClass,damage,selected.damageModifier,selected.damageType,!!readied,selected.itemId);
  const current=resolved.companionEncounter!;
  return {...resolved,companionEncounter:{...current,weaponHands:selected.hands,
   // No free object interaction can be consumed outside the player's turn.
   weaponObjectInteractionUsed:battle.weaponObjectInteractionUsed,
   log:[...battle.log,...selected.interactions.map(entry=>'Readied attack: '+entry),
    ...current.log.slice(battle.log.length)]}};
 }
 // Legacy non-imported encounters retain their established handoff.
 const attack=nighthawkEquippedAttack(campaign),item=ITEM_BY_ID[attack?.weaponId??''];
 const melee=attack&&item&&!weaponAttackProfile(item).rangedWeapon;
 const mode=companionAttackRollMode(campaign,'nighthawk',id);
 const {kept}=d20Pair(random,!!mode.attackAdvantage,!!mode.attackDisadvantage);
 const strength=npcAbility(campaign,'nighthawk','str');
 return resolveCompanionOpportunityAttack(campaign,'nighthawk',id,kept,melee?attack.attackModifier:strength+(campaign.character?.proficiencyBonus??2),target.armorClass,
  melee?rollDamage(attack.damageDice,kept===20,random):1,melee?attack.damageModifier:strength,melee?weaponAttackProfile(item).damageType??'Bludgeoning':'Bludgeoning',!!readied);
}


export function tacticalWebSave(campaign:Campaign,random=rollDie):Campaign{
 const {battle}=combat(campaign),id=pendingWebSave(battle);
 if(!id)throw Error('No Web save is pending.');
 const actor=battle.participants[id];
 const autoFail=actor.conditions.some(c=>['Paralyzed','Petrified','Stunned','Unconscious'].includes(c));
 const first=autoFail?0:die(random,20);
 const total=autoFail?0:Math.max(0,(actor.conditions.includes('Restrained')?Math.min(first,die(random,20)):first)+npcSaveAbility(campaign,id,'dex'));
 return resolveWebTurnSave(campaign,total);
}
export function tacticalEndTurn(campaign:Campaign,random=rollDie):Campaign{
 const {battle,state,active}=combat(campaign);
 if(state.pendingHit||state.pendingReady||state.concentrationCheck||battle.pendingOpportunity?.attackerIds.length||battle.pendingOpportunity?.destination)throw Error('Resolve and continue the interrupted action first.');
 let next=campaign;
 const phase=next.companionEncounter!.phaseThree!,actorResource=phase.actors[active];
 if(actorResource){
  next={...next,companionEncounter:{...next.companionEncounter!,phaseThree:{...phase,
   actors:{...phase.actors,[active]:{...actorResource,attacksThisTurn:0,attackNames:[],
    npcExtraAttackAvailable:false,sneakAttackUsed:false,hunterPreyUsed:false,frenzyUsed:false,recklessAttack:false,actionSurge:false,divineSmiteUsed:false,
    spellSlotExpendedThisTurn:false}}}}};
 }
 if(pendingWebSave(battle))next=tacticalWebSave(next,random);
 const actor=next.companionEncounter!.participants[active];
 if(actor.roguePoisonDC!==undefined&&!actor.roguePoisonSaveResolved)next=resolveRoguePoisonSave(next,active,die(random,20)+npcSaveAbility(next,active,'con'));
 if(actor.rogueKnockoutDC!==undefined&&!actor.rogueKnockoutSaveResolved)next=resolveRogueKnockoutSave(next,active,die(random,20)+npcSaveAbility(next,active,'con'));
 return endCompanionTurn(next,active,()=>die(random,4));
}
export function tacticalDeathSave(campaign:Campaign,random=rollDie):Campaign{
 requireTurn(campaign,'nighthawk');
 return resolveCompanionDeathSave(campaign,'nighthawk',die(random,20));
}
export function resumeTacticalMovement(campaign:Campaign):Campaign{
 const {battle,state}=combat(campaign);
 if(state.pendingHit||state.pendingReady||state.concentrationCheck||!battle.pendingOpportunity?.destination||battle.pendingOpportunity.attackerIds.length)throw Error('Resolve all opportunity reactions before moving.');
 return markReadiedTrigger(campaign,resumeEnemyInterruptedMovement(campaign,battle.pendingOpportunity.moverId),battle.pendingOpportunity.moverId);
}

export function finishTacticalEncounter(campaign:Campaign,outcome:EncounterOutcome,note=''):Campaign{
 const {battle,state}=combat(campaign),player=battle.participants.nighthawk;
 if(state.pendingHit||state.pendingReady||state.concentrationCheck||battle.pendingOpportunity?.attackerIds.length||battle.pendingOpportunity?.destination)throw Error('Resolve the interrupted action first.');
 if(outcome==='victory'&&Object.values(battle.participants).some(p=>p.faction==='enemies'&&p.hp>0))throw Error('Hostile combatants are still standing.');
 if(outcome==='defeat'&&player.hp>0)throw Error('The player is still standing.');
 if(outcome==='escape'&&!state.scenario.exits.some(exit=>distanceFeet(exit,player)===0))throw Error('Reach an exit before escaping.');
 const ended=finishCompanionEncounter(campaign);
 const battleResult={...ended.companionEncounter!,phaseThree:{...state,outcome,note}};
 const xp=outcome==='victory'?state.scenario.actors.filter(actor=>actor.side==='enemies')
   .reduce((sum,actor)=>sum+(getMonster(actor.profile)?.xp??0),0):0;
 const settled=settleEncounterRewards({...ended,companionEncounter:battleResult},{xp,gold:0,items:[]});
 const resumed=resumeAdventureExploration(syncSceneWithTacticalCombat(savePartyBattleHealth(settled)));
 const now=new Date().toISOString();
 const recorded={...resumed,journal:[...resumed.journal,{id:crypto.randomUUID(),kind:'system' as const,createdAt:now,text:'Encounter ended by '+outcome+(note.trim()?'. '+note.slice(0,300):'.')}]};
 const opponents=state.scenario.actors.filter(actor=>actor.side==='enemies').map(actor=>actor.label).join(', ');
 const recap='Outcome: '+outcome+'. '+note.slice(0,300)+' '+battle.log.slice(-8).join(' ');
 return queueTacticalPostCombatFollowUp(recorded,outcome,opponents,recap,now);
}

function castTacticalNpcSpell(campaign:Campaign,id:string,name:unknown,destination:Square,random:RollDie):Campaign{
 const {battle,state}=requireTurn(campaign,id),caster=battle.participants[id],resources=state.actors[id];
 if(profileActor(campaign,id)?.profile!=='mage'||name!=='Fireball'&&name!=='Misty Step')throw Error('This actor cannot cast that supported spell.');
 const uses=resources.spellUses?.[name]??0;
 if(!uses)throw Error('No uses of this spell remain.');
 if(!fitsBattlefield(destination,state.scenario)||!companionCanSee(battle,caster,destination))throw Error('Choose a visible destination on the map.');
 let next=campaign;
 let participants=battle.participants;
 if(name==='Misty Step'){
  if(caster.bonusActionUsed||distanceFeet(caster,destination)>30||battle.obstacles?.some(cell=>distanceFeet(cell,destination)===0)||
    Object.values(participants).some(target=>target.hp>0&&distanceFeet(target,destination)===0))throw Error('Misty Step needs a Bonus Action and an unoccupied space within 30 feet.');
  participants={...participants,[id]:{...caster,...destination,bonusActionUsed:true}};
 }else{
  if(caster.actionUsed||distanceFeet(caster,destination)>150)throw Error('Fireball needs an Action and a point within 150 feet.');
  const damage=rollDamage('9d6',false,random);
  for(const [targetId,target] of Object.entries(participants)){
   if(target.hp<=0||Math.hypot(target.x-destination.x,target.y-destination.y)*5>20)continue;
   const player=targetId==='nighthawk'?statsWithTemporaryEffects(next):undefined;
   const victim=next.companionEncounter!.participants[targetId];
   const autoFail=victim.conditions.some(c=>['Paralyzed','Petrified','Stunned','Unconscious'].includes(c));
   const d20=autoFail?0:die(random,20);
   const save=autoFail?-1:(victim.conditions.includes('Restrained')?Math.min(d20,die(random,20)):d20)+npcSaveAbility(next,targetId,'dex');
   const evasion=player?.classId==='rogue'&&(player.level??1)>=7&&!victim.conditions.some(c=>['Incapacitated','Paralyzed','Petrified','Stunned','Unconscious'].includes(c));
   const amount=save>=14?(evasion?0:Math.floor(damage/2)):(evasion?Math.floor(damage/2):damage);
   if(amount)next=damageCompanion(next,targetId,amount,'Fire');
  }
  participants={...next.companionEncounter!.participants,[id]:{...next.companionEncounter!.participants[id],actionUsed:true}};
 }
 const applied=next.companionEncounter!;
 return {...next,companionEncounter:{...applied,participants,phaseThree:{...applied.phaseThree!,actors:{...state.actors,[id]:{...resources,spellUses:{...resources.spellUses,[name]:uses-1}}}},
  log:[...applied.log,id+' casts '+name+'.']}};
}

const outcomes=new Set<EncounterOutcome>(['victory','defeat','retreat','escape','surrender','negotiation','objective','abandoned']);
export function setLuckyDefense(campaign:Campaign,armed:boolean):Campaign{
 const {battle,active}=combat(campaign);
 if(active!=='nighthawk'||!campaign.characterIdentity)throw Error('Arm Lucky defense on your turn');
 if(armed&&luckPoints(campaign).remaining<1)throw Error('No Luck Points remain');
 return {...campaign,companionEncounter:{...battle,luckyDefenseArmed:armed}};
}
export function executeDmTactics(campaign:Campaign,value:unknown,random=rollDie):Campaign{
 if(!Array.isArray(value)||!value.length||value.length>8)throw Error('The DM did not provide a bounded tactical command list.');
 let next=campaign;
 for(const raw of value){
  if(!raw||typeof raw!=='object')throw Error('Malformed DM command.');
  const step=raw as Record<string,unknown>;
  const {battle,state,active}=combat(next);
  if(step.kind==='outcome'){
   if(typeof step.outcome!=='string'||!outcomes.has(step.outcome as EncounterOutcome))throw Error('Unknown encounter outcome.');
   return finishTacticalEncounter(next,step.outcome as EncounterOutcome,typeof step.note==='string'?step.note:'');
  }
  if(state.pendingHit||state.pendingReady||state.concentrationCheck||battle.pendingOpportunity?.attackerIds.includes('nighthawk'))return next;
  if(battle.pendingOpportunity?.attackerIds.length){
   if(step.kind!=='opportunity'||typeof step.actor!=='string'||!battle.pendingOpportunity.attackerIds.includes(step.actor))throw Error('Resolve the interrupted move’s pending opportunity reactions.');
   const source=profileActor(next,step.actor);
   if(!source)throw Error('Unknown reaction actor.');
   if(step.take===false)next=declineTacticalOpportunity(next,step.actor);
   else{
    const targetId=battle.pendingOpportunity.moverId,target=battle.participants[targetId],ally=next.partyAllies?.find(a=>a.id===source.id),weapon=companionWeapons(ally,TACTICAL_PROFILES[source.profile].weapons)[0];
    const roll=die(random,20);
    next=resolveCompanionOpportunityAttack(next,source.id,targetId,roll,weapon.bonus,target.armorClass??10,rollDamage(weapon.dice,roll===20,random),weapon.modifier,weapon.type);
   }
   continue;
  }
  if(step.kind==='resume'){next=resumeTacticalMovement(next);continue;}
  if(active==='nighthawk'||step.actor!==active)throw Error('The DM can issue tactical actions only for the active NPC.');
  const npc=profileActor(next,active);
  if(!npc)throw Error('Unverified DM actor.');
  if(battle.participants[active].hp<=0||step.kind==='end')return tacticalEndTurn(next,random);
  if(pendingWebSave(battle))next=tacticalWebSave(next,random);
  if(step.kind==='escape-grapple')next=escapeTacticalGrapple(next,active,step.acrobatics===true,random);
  else if(step.kind==='move')next=tacticalMove(next,active,{x:step.x as number,y:step.y as number},random);
  else if(step.kind==='class-action'&&typeof step.name==='string')next=performNpcClassAction(next,active,step.name,typeof step.target==='string'?step.target:undefined,random,typeof step.points==='number'?step.points:undefined);
  else if(step.kind==='npc-spell'&&typeof step.name==='string')next=castNpcVerifiedSpell(next,active,step.name,typeof step.target==='string'?step.target:undefined,random,typeof step.x==='number'&&typeof step.y==='number'?{x:step.x,y:step.y}:undefined);
  else if(step.kind==='cast')next=castTacticalNpcSpell(next,active,step.spell,{x:step.x as number,y:step.y as number},random);
  else if(step.kind==='attack'){
   if(typeof step.target!=='string'||sameSide(battle,active,step.target)||!battle.participants[step.target]||battle.participants[step.target].hp<=0)throw Error('Select an active opponent.');
   const profile=TACTICAL_PROFILES[npc.profile],monster=getMonster(npc.profile);
   const ally=next.partyAllies?.find(a=>a.id===active);
   const maxAttacks=(npc.profile==='scout'||npc.profile==='brown-bear')?2:npcAttackCount(ally?.classId,ally?.level??1);
   const resource=state.actors[active],attacks=resource.attacksThisTurn??0;
   if(attacks>=maxAttacks||(battle.participants[active].actionUsed&&attacks===0))
    throw Error('This NPC has no attacks remaining in its current Action.');
   if(step.weaponName!==undefined&&typeof step.weaponName!=='string')
    throw Error('Select a verified NPC attack name.');
   const weapons=companionWeapons(ally,profile.weapons);
   const weapon=step.weaponName===undefined?weapons[step.ranged===true?1:0]:weapons.find(w=>w.name===step.weaponName);
   if(!weapon||weapon.ammunition!==undefined&&resource.ammunition<1)
    throw Error('The NPC lacks the requested weapon or ammunition.');
   if(npc.profile==='brown-bear'&&resource.attackNames?.includes(weapon.name))
    throw Error('Brown Bear Multiattack requires one Bite and one Claw.');
   const mode=companionAttackRollMode(next,active,step.target,undefined,false,weapon.normal);
   const target=battle.participants[step.target];
   const packTactics=Boolean(getMonster(npc.profile)?.traits.some(trait=>trait.effect==='pack-tactics'))&&
     Object.entries(battle.participants).some(([allyId,ally])=>allyId!==active&&ally.hp>0&&
       sameSide(battle,active,allyId)&&!ally.conditions.some(c=>['Incapacitated','Stunned','Unconscious','Paralyzed'].includes(c))&&distanceFeet(ally,target)<=5);
   const hammerGrabbage=npc.profile==='bugbear-warrior'&&weapon.name==='Light Hammer'&&
    state.grapples?.[step.target]?.by===active;
   const bloodiedFury=npc.profile==='boar'&&battle.participants[active].hp*2<=battle.participants[active].maxHp;
   const attackAdvantage=!!mode.attackAdvantage||packTactics||hammerGrabbage||bloodiedFury||!!resource.recklessAttack;
   const attackDisadvantage=!!mode.attackDisadvantage;
   const {a,b,kept}=d20Pair(random,attackAdvantage,attackDisadvantage);
   const ac=step.target==='nighthawk'?nighthawkEquippedDefense(next)?.armorClass:battle.participants[step.target].armorClass;
   if(ac===null||ac===undefined)throw Error('Target armor class unavailable.');
   const advantageBonus=npc.profile==='goblin-warrior'&&attackAdvantage&&!attackDisadvantage?die(random,4):0;
   const source=state.actors[active],classId=ally?.classId;
   const subclassCritical=kept===20||(kept===19&&ally?.subclassId==='champion')||kept!==1&&distanceFeet(battle.participants[active],target)<=5&&target.conditions.some(c=>c==='Unconscious'||c==='Paralyzed');
   const inspired=source?.inspiration?die(random,6):0;
   const eligibleSneak=classId==='rogue'&&!source?.sneakAttackUsed&&
    (!!weapon.normal||ITEMS.find(item=>item.name===weapon.name)?.properties?.includes('Finesse'))&&!attackDisadvantage&&
    (attackAdvantage||Object.entries(battle.participants).some(([aid,member])=>aid!==active&&member.hp>0&&
     member.faction===battle.participants[active].faction&&!member.conditions.some(c=>['Incapacitated','Stunned','Unconscious','Paralyzed'].includes(c))&&distanceFeet(member,target)<=5));
   const sneak=eligibleSneak?rollDamage(Math.ceil((ally!.level??1)/2)+'d6',subclassCritical,random):0;
   const frenzy=ally?.subclassId==='berserker'&&!!source?.rageActive&&!!source.recklessAttack&&!source.frenzyUsed&&weapon.name==='Greataxe';
   const frenzyDamage=frenzy?die(random,6)+die(random,6)+(subclassCritical?die(random,6)+die(random,6):0):0;
   const sacredBonus=ally?.subclassId==='devotion'&&source?.sacredWeapon?3:0;
   const rageDamage=classId==='barbarian'&&battle.participants[active].damageResistances?.includes('Bludgeoning')&&weapon.name==='Greataxe'?2:0;
   const hunterPrey=ally?.subclassId==='hunter'&&!source?.hunterPreyUsed&&target.hp>0&&target.hp<target.maxHp;
   const hunterPreyDamage=hunterPrey?die(random,8)+(subclassCritical?die(random,8):0):0;
   const markDamage=classId==='ranger'&&source?.markedTarget===step.target&&battle.participants[active].concentratingOn==='Hunter’s Mark'?die(random,6)+(kept===20?die(random,6):0):0;
   next=attackCompanion(next,active,step.target,a,weapon.bonus+inspired+sacredBonus,ac,
    rollDamage(npc.profile==='blood-hawk'&&weapon.name==='Beak'&&target.hp*2<=target.maxHp?'1d8':weapon.dice,subclassCritical,random)+advantageBonus+sneak+markDamage+hunterPreyDamage+frenzyDamage,
    weapon.modifier+rageDamage,weapon.type,weapon.reach,b,undefined,undefined,undefined,undefined,undefined,weapon.normal);
   const last=next.companionEncounter?.phaseThree?.lastRoll;
   const playerSize=next.characterIdentity?.speciesId==='gnome'||next.characterIdentity?.speciesId==='halfling'?'Small':'Medium';
   const targetProfile=profileActor(next,step.target);
   const targetSize=targetProfile?getMonster(targetProfile.profile)?.size??'Medium':playerSize;
   const sizeOrder=['Tiny','Small','Medium','Large','Huge','Gargantuan'];
   const withinSize=(limit:'Medium'|'Large')=>sizeOrder.indexOf(targetSize)<=sizeOrder.indexOf(limit);
   if(last?.hit&&last.target===step.target&&
    (npc.profile==='wolf'&&weapon.name==='Bite'&&withinSize('Medium')||
     npc.profile==='brown-bear'&&weapon.name==='Claw'&&withinSize('Large')))
    next=applyCompanionCondition(next,step.target,'Prone');
   if(last?.hit&&last.target===step.target&&npc.profile==='bugbear-warrior'&&weapon.name==='Grab'&&withinSize('Medium')){
    next=applyCompanionCondition(next,step.target,'Grappled');
    const after=next.companionEncounter!;
    next={...next,companionEncounter:{...after,phaseThree:{...after.phaseThree!,
     grapples:{...after.phaseThree?.grapples,[step.target]:{by:active,dc:12}}}}};
   }
   const after=next.companionEncounter!,phase=after.phaseThree!;
   next={...next,companionEncounter:{...after,phaseThree:{...phase,actors:{...phase.actors,
    [active]:{...phase.actors[active],attacksThisTurn:attacks+1,
     attackNames:[...(resource.attackNames??[]),weapon.name],
     npcExtraAttackAvailable:attacks+1<maxAttacks,
     mocked:false,inspiration:0,
     ...(eligibleSneak&&next.companionEncounter?.phaseThree?.lastRoll?.hit?{sneakAttackUsed:true}:{}),
     ...(hunterPrey&&next.companionEncounter?.phaseThree?.lastRoll?.hit?{hunterPreyUsed:true}:{}),
     ...(frenzy&&next.companionEncounter?.phaseThree?.lastRoll?.hit?{frenzyUsed:true}:{})}}}}};
   const observed=monster?.actions.find(action=>action.name===weapon.name);
   if(observed)next=recordMonsterAbility(next,npc.profile,observed.id);
   if(packTactics)next=recordMonsterAbility(next,npc.profile,'pack-tactics');
   if(weapon.ammunition!==undefined){const encounter=next.companionEncounter!,current=encounter.phaseThree!;next={...next,companionEncounter:{...encounter,phaseThree:{...current,actors:{...current.actors,[active]:{...current.actors[active],ammunition:current.actors[active].ammunition-1}}}}};}
  } else if(step.kind==='action'&&typeof step.action==='string'&&['Dash','Disengage','Dodge','Hide','Search','Study','Help','Utilize','Ready','Grapple','Shove'].includes(step.action))
   next=tacticalAction(next,active,step.action as TacticalAction,{target:typeof step.target==='string'?step.target:undefined,detail:typeof step.detail==='string'?step.detail:undefined,bonus:step.bonus===true},random);
  else throw Error('This tactical command requires explicit DM adjudication.');
 }
 return next;
}
