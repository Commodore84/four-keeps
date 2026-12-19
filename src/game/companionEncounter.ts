import {appendCombatCalculation} from './combatCalculations';
import {hasEarnedFeat} from './featEngine';
import {spendLucky} from './rogueFeats';
import {battlefieldCover} from './battlefield';
import {fitsBattlefield,type TacticalState,type CombatScenario} from './combatScenario';
import {effectiveStrength,gameSeconds,resistsTemporaryDamage} from './temporaryEffects';
import {advanceProvisionsClock} from './provisionsClock';
import {ammunitionNamesForWeapon,weaponAttackProfile} from './weaponAttackProfile';
import {magicProtectionBonus,ownedMagicWearables} from './magicEquipment';
import {armorEffects,effectiveEquipmentSpeed,requireArmorSpellcasting} from './armorEffects';
import {SPELL_BY_ID} from './creationMagic';
import type {Campaign} from './campaign';
import {antitoxinSecondsRemaining} from './consumables';
import {SPELLS,WIZARD_LEVEL2_SPELLS} from './creationMagic';
import {adjudicateSubclassActorCondition,adjudicateSubclassActorDamage} from './campaign';
import type {DamageType} from './subclassCombatRules';
import {abilityModifier} from './checks';
import {classSummary} from './creationClasses';
import {ITEMS} from './creationEquipment';
import {accessibleOrdinaryAttacks,ordinaryAttackProfile,ownedOrdinaryWeapons,planOrdinaryWeaponAttack,hasOrdinaryQuickDraw,
 type OrdinaryAttackMode,type CombatWeaponHands} from './ordinaryWeaponCombat';
import {originBenefits} from './creationOrigins';
import {resolveRogueMagicalAmbushSave} from './rogueMagicalAmbush';

/** Isolated companion skirmish. Never mutates Campaign.combat (the Nighthawk training encounter). */
export interface CompanionEncounter {
 id?:string;
 phaseThree?:TacticalState;
 settlement?:{xp:number;gold:number;items:{name:string;quantity:number}[];completedAt:string};
 status:'active'|'completed';
 mode?:'companions'|'unified';
 /** A verified optional weapon-dice reroll, consumed only on a hit. */
 savageAttackerPending?:{secondDamage:number;turnKey:string};
 /** Record the player turn where Savage Attacker was already spent. */
 savageAttackerUsedTurn?:string;
 /** Successful Tavern Brawler Unarmed Strike push for this round/active turn. */
 tavernBrawlerPushTurn?:string;
 /** One attack's temporary Lucky advantage, never retained after resolution. */
 luckyAttack?:boolean;
 /** Armed for the next incoming DM-controlled attack against the character. */
 luckyDefenseArmed?:boolean;
 /** Combat-time hand occupancy, independent of preferred equipment slots. */
 weaponHands?:CombatWeaponHands;
 /** Normal once-per-turn object interaction (not the Attack interaction). */
 weaponObjectInteractionUsed?:boolean;
 /** Only DM-approved scene objects can be made into improvised weapons. */
 improvisedScene?:Record<string,{name:string;hp:number;damageType:DamageType;x:number;y:number;state:'ground'|'held'}>;
 /** Physical landing squares for wrong-mode thrown catalog weapons. */
 improvisedThrownLocations?:Record<string,{name:string;itemId:string;x:number;y:number;recovered?:boolean}>;

 /** Last character-sheet HP observed at encounter creation or explicit synchronization. */
 nighthawkSheetHpSnapshot?:number;
 round:number;
 turnIndex:number;
 order:string[];
 participants:Record<string,{primaryAttacks?:number;darkvision?:number;ropeBound?:boolean;ropeAddedRestraint?:boolean;caltropsStopped?:boolean;oilExpires?:{round:number;turnIndex:number};x:number;y:number;hp:number;maxHp:number;initiative:number;conditions:('Charmed'|'Poisoned'|'Blinded'|'Deafened'|'Frightened'|'Grappled'|'Incapacitated'|'Invisible'|'Paralyzed'|'Petrified'|'Prone'|'Restrained'|'Stunned'|'Unconscious'|'Exhaustion')[];speedFeet:number;movementSpentFeet:number;actionUsed:boolean;bonusActionUsed:boolean;dashFeet:number;disengaged:boolean;dodging:boolean;reactionUsed?:boolean;rogueSneakUsed?:boolean;roguePoisonDC?:number;roguePoisonRounds?:number;roguePoisonSaveResolved?:boolean;rogueObscureUntilTurn?:number;rogueDazeTurns?:number;rogueDazeChoice?:'movement'|'action';rogueKnockoutDC?:number;rogueKnockoutRounds?:number;rogueKnockoutSaveResolved?:boolean;temporaryHp?:number;conditionImmunities?:string[];damageResistances?:DamageType[];damageImmunities?:DamageType[];damageVulnerabilities?:DamageType[];rogueSteadyAim?:boolean;rogueHidden?:boolean;rogueHideDC?:number;rogueHideConcealment?:boolean;rogueDetectedBy?:string[];rogueMovedThisTurn?:boolean;concentratingOn?:string;consumables?:Record<string,number>;faction?:string;reachFeet?:number;actorKind?:'party'|'enemy';armorClass?:number;attackModifier?:number;constitutionSaveModifier?:number;damageModifier?:number;damageDice?:string;enemyTactic?:'hold'|'nearest'|'lowest-hp';rangedAttackFeet?:number;deathSaves?:{successes:number;failures:number;stable:boolean;dead:boolean}}>;
 objects?:Record<string,{x:number;y:number;hp:number;oilExpires?:{round:number;turnIndex:number}}>;
 basicPoison?:{weaponId:string;expiresRound:number};
 poisonedAmmunition?:{name:string;remaining:number;expiresRound:number};
 web?:{x:number;y:number;dc:number;expiresAt:number;collapseRound?:number;checked:string[];restrained:string[]};
 groundSupplies?:{id:string;name:'Ball Bearings'|'Caltrops'|'Hunting Trap';x:number;y:number;sprung?:true;trappedActor?:string}[];
 /** Oil spilled on a five-foot square; ignition is explicitly DM-verified. */
 groundOil?:{id:string;x:number;y:number;expiresRound:number;ignitedRound?:number;ignitedTurn?:number;damagedActorsThisTurn?:string[]}[];
 groundEntries?:string[];
 burningCreatures?:string[];
 wizardHoldPersonTargets?:string[];
 rogueHoldPersonTargets?:string[];
 obstacles?:{x:number;y:number}[];
 cover?:{x:number;y:number}[];
 pendingOpportunity?:{moverId:string;attackerIds:string[];from:{x:number;y:number};to:{x:number;y:number};destination?:{x:number;y:number}};
 /** Thrown weapons awaiting DM-confirmed post-encounter recovery. */
 thrownWeaponsPendingRecovery?:Record<string,number>;
 /** Ammunition expended from verified inventory, awaiting DM-confirmed recovery. */
 ammunitionPendingRecovery?:Record<string,number>;
 lightAttack?:{primaryId:string;primaryThrown?:true;used?:true;dualWielderUsed?:true};
 weaponVex?:{target:string;round:number};
 weaponSap?:Record<string,{round:number;turnIndex:number}>;
 weaponSlow?:Record<string,number>;
 weaponFollowup?:{kind:'Cleave'|'Push'|'Topple';weaponId:string;targetId:string;reaction?:true};
 cleaveUsed?:true;
 log:string[];
}
/** Remove only Paralysis introduced by this Wizard's Hold Person effect. */
function clearWizardHoldPerson(battle:CompanionEncounter):CompanionEncounter{
 const targets=battle.wizardHoldPersonTargets??[];
 if(!targets.length)return battle;
 const participants={...battle.participants};
 for(const id of targets){const actor=participants[id];if(actor)participants[id]={...actor,conditions:actor.conditions.filter(c=>c!=='Paralyzed')};}
 return {...battle,participants,wizardHoldPersonTargets:[],log:[...battle.log,'Wizard Hold Person ended; tracked paralysis removed']};
}
function clearRogueHoldPerson(battle:CompanionEncounter):CompanionEncounter{
 const ids=battle.rogueHoldPersonTargets??[];
 if(!ids.length)return battle;
 const participants={...battle.participants};
 for(const id of ids){const actor=participants[id];if(actor)participants[id]={...actor,conditions:actor.conditions.filter(c=>c!=='Paralyzed')};}
 return {...battle,participants,rogueHoldPersonTargets:[],log:[...battle.log,'Arcane Trickster Hold Person concentration ended']};
}
function encounter(campaign:Campaign):CompanionEncounter{
 if(!campaign.companionEncounter||campaign.companionEncounter.status!=='active')throw Error('No active companion encounter');
 return campaign.companionEncounter;
}
type WebArea=NonNullable<CompanionEncounter['web']>;
export type WebPlacement={x:number;y:number;anchored:boolean};

function insideWeb(web:WebArea,cell:Cell):boolean{
 return cell.x>=web.x&&cell.x<web.x+4&&cell.y>=web.y&&cell.y<web.y+4;
}
function clearItemWeb(battle:CompanionEncounter):CompanionEncounter{
 const web=battle.web;
 if(!web)return battle;
 const participants=Object.fromEntries(Object.entries(battle.participants).map(([id,actor])=>[id,{
  ...actor,conditions:web.restrained.includes(id)?actor.conditions.filter(c=>c!=='Restrained'):actor.conditions,
  ...(id==='nighthawk'&&actor.concentratingOn==='Web'?{concentratingOn:undefined}:{}),
 }]));
 return {...battle,participants,web:undefined};
}
function itemMagicActor(campaign:Campaign){
 const battle=activeActor(campaign,'nighthawk'),actor=battle.participants.nighthawk;
 if(battle.status!=='active'||battle.mode!=='unified'||!actor||actor.hp<=0||cannotAct(actor)||actor.actionUsed||
  actor.rogueDazeTurns!==undefined&&(actor.movementSpentFeet>0||actor.bonusActionUsed))throw Error('An available Magic action is required.');
 return {battle,actor};
}
export function useItemMagicAction(campaign:Campaign,message:string):Campaign{
 const {battle,actor}=itemMagicActor(campaign);
 return save(campaign,{...battle,participants:{...battle.participants,nighthawk:{...actor,actionUsed:true}},log:[...battle.log,message]});
}
export function castItemMagicMissile(campaign:Campaign,rank:number,targets:string[],dice:number[],shieldedTargets:string[]=[]):Campaign{
 const {battle,actor}=itemMagicActor(campaign);
 if(!Number.isInteger(rank)||rank<1||rank>9||targets.length!==rank+2||targets.length!==dice.length||
  dice.some(roll=>!Number.isInteger(roll)||roll<1||roll>4))throw Error('Provide one verified d4 and target for each Magic Missile dart.');
 for(const id of targets){
  const target=battle.participants[id];
  if(!target||target.deathSaves?.dead||target.hp<=0&&!target.conditions.includes('Unconscious')||actor.conditions.includes('Blinded')||
   target.conditions.includes('Invisible')||target.rogueHidden&&!target.rogueDetectedBy?.includes('nighthawk')||
   Math.max(Math.abs(actor.x-target.x),Math.abs(actor.y-target.y))*5>120||!companionLineOfSight(battle,actor,target))
   throw Error('Choose a visible Magic Missile target within 120 feet.');
 }
 const damage=new Map<string,number>();
 targets.forEach((id,index)=>{if(!shieldedTargets.includes(id))damage.set(id,(damage.get(id)??0)+dice[index]+1);});
 let next=useItemMagicAction(campaign,'Magic Missile rank '+rank+' · '+targets.length+' darts');
 for(const [id,amount] of damage)next=damageCompanion(next,id,amount,'Force');
 return next;
}
export function castItemWeb(campaign:Campaign,placement:WebPlacement,dc:number):Campaign{
 const {battle,actor}=itemMagicActor(campaign);
 const {x,y,anchored}=placement;
 if(!(battle.phaseThree?fitsBattlefield({x,y},battle.phaseThree.scenario)&&fitsBattlefield({x:x+3,y:y+3},battle.phaseThree.scenario):valid({x,y})&&x+4<=20&&y+4<=20)||typeof anchored!=='boolean'||!Number.isInteger(dc)||dc<1||dc>30||
  Math.max(Math.abs(actor.x-x),Math.abs(actor.y-y))*5>60||!companionLineOfSight(battle,actor,{x,y}))
  throw Error('Choose a 20-foot Web cube origin within 60 feet with a clear path.');
 const otherConcentration=actor.concentratingOn;
 let previous=clearItemWeb(battle);
 if(otherConcentration==='Hold Person'){
  previous=clearWizardHoldPerson(previous);
  if(previous.rogueHoldPersonTargets?.length){
   const held=previous.rogueHoldPersonTargets;
   previous={...previous,rogueHoldPersonTargets:[],participants:Object.fromEntries(Object.entries(previous.participants).map(([id,p])=>[id,held.includes(id)?{...p,conditions:p.conditions.filter(condition=>condition!=='Paralyzed')}:p]))};
  }
 }
 return save(campaign,{...previous,web:{x,y,dc,expiresAt:gameSeconds(campaign)+3600,collapseRound:anchored?undefined:battle.round+1,checked:['nighthawk'],restrained:[]},
  participants:{...previous.participants,nighthawk:{...previous.participants.nighthawk,actionUsed:true,concentratingOn:'Web'}},log:[...previous.log,'Web created · Dexterity DC '+dc]});
}
export function pendingWebSave(battle:CompanionEncounter):string|undefined{
 const id=battle.order[battle.turnIndex],actor=battle.participants[id],web=battle.web;
 return web&&actor&&actor.hp>0&&insideWeb(web,actor)&&!web.checked.includes(id)&&battle.status==='active'?id:undefined;
}
function resolveWebSave(campaign:Campaign,id:string,total:number):Campaign{
 const battle=encounter(campaign),web=battle.web,actor=battle.participants[id];
 if(!web||!actor||!insideWeb(web,actor)||web.checked.includes(id)||!Number.isInteger(total)||Math.abs(total)>100)throw Error('Enter a verified Web Dexterity save total.');
 const failed=total<web.dc||actor.conditions.some(c=>['Paralyzed','Petrified','Stunned','Unconscious'].includes(c));
 const restrained=failed&&!actor.conditions.includes('Restrained')&&!actor.conditionImmunities?.includes('Restrained');
 return save(campaign,{...battle,web:{...web,checked:[...web.checked,id],restrained:restrained?[...web.restrained,id]:web.restrained},
  participants:{...battle.participants,[id]:restrained?{...actor,conditions:[...actor.conditions,'Restrained']}:actor},
  log:[...battle.log,id+(failed?' failed':' passed')+' the Web Dexterity save']});
}
export function resolveWebTurnSave(campaign:Campaign,total:number):Campaign{
 const id=pendingWebSave(encounter(campaign));
 if(!id)throw Error('No Web save is pending.');
 return resolveWebSave(campaign,id,total);
}
export function escapeItemWeb(campaign:Campaign,total:number):Campaign{
 const battle=encounter(campaign),web=battle.web,id=battle.order[battle.turnIndex],actor=battle.participants[id];
 if(!web?.restrained.includes(id)||!actor||actor.actionUsed||actor.hp<=0||cannotAct(actor)||!Number.isInteger(total)||Math.abs(total)>100)throw Error('The restrained actor needs a free Action and a verified Athletics check.');
 const success=total>=web.dc;
 return save(campaign,{...battle,web:{...web,restrained:success?web.restrained.filter(target=>target!==id):web.restrained},
  participants:{...battle.participants,[id]:{...actor,actionUsed:true,conditions:success?actor.conditions.filter(c=>c!=='Restrained'):actor.conditions}},
  log:[...battle.log,id+(success?' escaped':' failed to escape')+' the Web']});
}

function activeActor(campaign:Campaign,actorId:string):CompanionEncounter{
 const battle=encounter(campaign);
 if(battle.order[battle.turnIndex]!==actorId)throw Error('Not this actor’s turn');
 if(battle.phaseThree?.pendingHit||battle.phaseThree?.pendingReady||battle.phaseThree?.concentrationCheck)throw Error('Resolve the pending reaction or concentration save first.');
 if(pendingWebSave(battle))throw Error('Resolve the Web Dexterity save first.');
 if(!(actorId==='nighthawk'&&battle.mode==='unified')&&!campaign.subclassActors?.[actorId]&&battle.participants[actorId]?.actorKind!=='enemy'&&!battle.phaseThree?.actors[actorId])throw Error('Actor is not registered');
 return battle;
}
function save(campaign:Campaign,battle:CompanionEncounter):Campaign{
 const web=battle.web;
 if(web&&(battle.status!=='active'||battle.participants.nighthawk?.concentratingOn!=='Web'||battle.participants.nighthawk?.hp===0||battle.participants.nighthawk&&cannotAct(battle.participants.nighthawk)||
  gameSeconds(campaign)>=web.expiresAt||web.collapseRound!==undefined&&battle.round>=web.collapseRound&&battle.order[battle.turnIndex]==='nighthawk'))
  battle=clearItemWeb(battle);
 else if(web){
  const escaped=web.restrained.filter(id=>!battle.participants[id]||!insideWeb(web,battle.participants[id]));
  if(escaped.length)battle={...battle,web:{...web,restrained:web.restrained.filter(id=>!escaped.includes(id))},
   participants:Object.fromEntries(Object.entries(battle.participants).map(([id,actor])=>[id,escaped.includes(id)?{...actor,conditions:actor.conditions.filter(c=>c!=='Restrained')}:actor]))};
 }
 // Centralized cleanup covers all damage paths, including attacks and environmental damage.
 const wizard=battle.participants.nighthawk;
 const interrupted=wizard?.hp===0&&(wizard.concentratingOn||campaign.companionEncounter?.participants.nighthawk?.concentratingOn);
 const cleaned=interrupted&&(wizard.concentratingOn==='Hold Person'||campaign.companionEncounter?.participants.nighthawk?.concentratingOn==='Hold Person')?clearWizardHoldPerson(battle):battle;
 const rogueInterrupted=interrupted&&(cleaned.rogueHoldPersonTargets?.length??0)>0;
 const cleared=rogueInterrupted?{...cleaned,rogueHoldPersonTargets:[],participants:Object.fromEntries(Object.entries(cleaned.participants).map(([id,a])=>[id,cleaned.rogueHoldPersonTargets?.includes(id)?{...a,conditions:a.conditions.filter(c=>c!=='Paralyzed')}:a]))}:cleaned;
 const participants=interrupted?{...cleared.participants,nighthawk:{...cleared.participants.nighthawk,concentratingOn:undefined}}:cleared.participants;
 let phaseThree=cleared.phaseThree;
 if(phaseThree&&cleared.status==='active'){
  const old=campaign.companionEncounter;
  const player=participants.nighthawk,oldPlayer=old?.id===battle.id?old?.participants.nighthawk:undefined;
  const injury=(oldPlayer?.hp??0)-(player?.hp??0);
  if(injury>0&&player?.concentratingOn&&player.hp>0)phaseThree={...phaseThree,concentrationCheck:injury};
  if(!player?.concentratingOn&&phaseThree.concentrationCheck)phaseThree={...phaseThree,concentrationCheck:undefined};
  if(phaseThree.grapples){
   const grapples={...phaseThree.grapples};
   for(const [id,grapple] of Object.entries(grapples)){
    const target=participants[id],source=participants[grapple.by];
    if(!target||!source||source.hp<=0||cannotAct(source)||Math.max(Math.abs(target.x-source.x),Math.abs(target.y-source.y))>1){
     delete grapples[id];
     if(target)participants[id]={...target,conditions:target.conditions.filter(condition=>condition!=='Grappled')};
    }
   }
   phaseThree={...phaseThree,grapples};
  }
 }
 const playerState=cleared.phaseThree&&campaign.character&&participants.nighthawk?
  {character:{...campaign.character,currentHitPoints:participants.nighthawk.hp}}:{};
 return {...campaign,...playerState,companionEncounter:{...cleared,...(phaseThree?{phaseThree}:{}),...(cleared.phaseThree&&participants.nighthawk?{nighthawkSheetHpSnapshot:participants.nighthawk.hp}:{}),participants,...(interrupted?{log:[...cleaned.log,'Wizard concentration ended at zero HP']}: {})},updatedAt:new Date().toISOString()};
}
export function startCompanionEncounter(campaign:Campaign,initiative:Record<string,number>,positions:Record<string,{x:number;y:number}>,hitPoints:Record<string,number>):Campaign{
 if(campaign.companionEncounter?.status==='active')throw Error('Finish the existing companion encounter first');
 if(campaign.adventureSession?.status==='encounter'&&campaign.companionEncounter?.status==='completed')throw Error('Resume exploration before starting another encounter');
 const ids=Object.keys(initiative);
 if(!ids.length||ids.some(id=>!campaign.subclassActors?.[id]))throw Error('All participants must be registered subclass actors');
 const participants:CompanionEncounter['participants']={};
 for(const id of ids){
  const roll=initiative[id],position=positions[id],hp=hitPoints[id];
  if(!Number.isInteger(roll)||roll<1||roll>40||!position||!Number.isInteger(position.x)||!Number.isInteger(position.y)||position.x<0||position.y<0||position.x>19||position.y>19||!Number.isInteger(hp)||hp<1||hp>500)throw Error('Invalid initiative, position or hit points');
  if(Object.values(participants).some(p=>p.x===position.x&&p.y===position.y))throw Error('Actors cannot share a starting square');
  participants[id]={...position,hp,maxHp:hp,initiative:roll,conditions:[],speedFeet:30,movementSpentFeet:0,actionUsed:false,bonusActionUsed:false,dashFeet:0,disengaged:false,dodging:false,reactionUsed:false};
 }
 const order=ids.sort((a,b)=>participants[b].initiative-participants[a].initiative||a.localeCompare(b));
 return save(campaign,{id:crypto.randomUUID(),status:'active',mode:'companions',round:1,turnIndex:0,order,participants,obstacles:[],cover:[],log:['Companion encounter started.']});
}
type Cell={x:number;y:number};
const key=(p:Cell)=>p.x+','+p.y;
const valid=(p:Cell)=>Number.isInteger(p.x)&&Number.isInteger(p.y)&&p.x>=0&&p.y>=0&&p.x<20&&p.y<20;
function terrainFeet(battle:CompanionEncounter,from:Cell,to:Cell):number{
 const terrain=battle.phaseThree?.scenario;
 const rise=Math.abs((terrain?.elevation?.[key(to)]??0)-(terrain?.elevation?.[key(from)]??0));
 const rough=battle.web&&insideWeb(battle.web,to)||terrain?.difficult.some(tile=>key(tile)===key(to));
 return (rough?5:0)+rise*2;
}
export function companionCanSee(battle:CompanionEncounter,from:Cell,to:Cell):boolean{
 const darkness=battle.phaseThree?.scenario.darkness?.some(tile=>key(tile)===key(to));
 const distance=Math.max(Math.abs(from.x-to.x),Math.abs(from.y-to.y))*5;
 return companionLineOfSight(battle,from,to)&&(!darkness||distance<=((from as Cell&{darkvision?:number}).darkvision??0));
}
function pathRoute(battle:CompanionEncounter,from:Cell,to:Cell,actorId:string):Cell[]{
 const blocked=new Set((battle.obstacles??[]).map(key));
 for(const [id,p] of Object.entries(battle.participants))if(id!==actorId&&p.hp>0)blocked.add(key(p));
 const queue:Cell[]=[from],costs=new Map([[key(from),0]]),previous=new Map<string,Cell>();
 while(queue.length){
  if(battle.phaseThree)queue.sort((a,b)=>costs.get(key(a))!-costs.get(key(b))!);
  const current=queue.shift()!;
  if(current.x===to.x&&current.y===to.y){const route=[current];let step=current;while(previous.has(key(step))){step=previous.get(key(step))!;route.unshift(step)}return route;}
  for(let dx=-1;dx<=1;dx++)for(let dy=-1;dy<=1;dy++){
   if(!dx&&!dy)continue;
   const next={x:current.x+dx,y:current.y+dy},id=key(next);
   if(!(battle.phaseThree?fitsBattlefield(next,battle.phaseThree.scenario):valid(next))||blocked.has(id))continue;
   if(dx&&dy&&blocked.has(key({x:current.x+dx,y:current.y}))&&blocked.has(key({x:current.x,y:current.y+dy})))continue;
   const cost=costs.get(key(current))!+(battle.phaseThree?(battle.participants[actorId]?.conditions.includes('Prone')?10:5)+terrainFeet(battle,current,next):5);
   if((costs.get(id)??Infinity)<=cost)continue;
   costs.set(id,cost);previous.set(id,current);queue.push(next);
  }
 }
 throw Error('No unobstructed path to destination');
}
/** Read-only tactical preview; uses the same BFS route and threat rules as
 * movement. Invalid squares report a reason rather than changing campaign state.
 */
export function previewCompanionMovement(campaign:Campaign,actorId:string,x:number,y:number):{
 path:Cell[];costFeet:number;remainingFeet:number;availableFeet:number;
 opportunityAttackerIds:string[];firstThreatEdge?:{from:Cell;to:Cell};error?:string
}{
 const battle=campaign.companionEncounter,actor=battle?.participants[actorId];
 const empty={path:[] as Cell[],costFeet:0,remainingFeet:0,availableFeet:0,opportunityAttackerIds:[] as string[]};
 if(!battle||battle.status!=='active'||!actor)return {...empty,error:'No active actor'};
 const availableFeet=Math.max(0,actor.speedFeet+actor.dashFeet-actor.movementSpentFeet);
 const initial={...empty,availableFeet,remainingFeet:availableFeet};
 if(battle.order[battle.turnIndex]!==actorId)return {...initial,error:'Not the active turn'};
 if(battle.pendingOpportunity?.moverId===actorId&&battle.pendingOpportunity.attackerIds.length)return {...initial,error:'Resolve pending opportunity reactions'};
 if(actor.hp<=0||actor.caltropsStopped||battle.groundSupplies?.some(supply=>supply.trappedActor===actorId)||actor.conditions.some(c=>IMMOBILE.includes(c)))return {...initial,error:'Actor cannot move'};
 if(actor.rogueSteadyAim)return {...initial,error:'Steady Aim prevents movement this turn'};
 if(!(battle.phaseThree?fitsBattlefield({x,y},battle.phaseThree.scenario):valid({x,y})))return {...initial,error:'Destination outside encounter grid'};
 try{
  const path=pathRoute(battle,actor,{x,y},actorId).map(p=>({x:p.x,y:p.y}));
  const costFeet=path.slice(1).reduce((sum,cell,index)=>sum+(actor.conditions.includes('Prone')?10:5)+terrainFeet(battle,path[index],cell),0);
  const edges=path.slice(1).map((to,i)=>({from:path[i],to,attackers:companionOpportunityCandidates(battle,actorId,path[i],to)}));
  const first=edges.find(e=>e.attackers.length>0);
  const opportunityAttackerIds=[...new Set(edges.flatMap(e=>e.attackers))];
  return {path,costFeet,availableFeet,remainingFeet:Math.max(0,availableFeet-costFeet),opportunityAttackerIds,...(first?{firstThreatEdge:{from:first.from,to:first.to}}:{}),...(costFeet>availableFeet?{error:'Insufficient movement'}:{})};
 }catch(error){return {...initial,error:error instanceof Error?error.message:String(error)}}
}
export function setCompanionObstacles(campaign:Campaign,obstacles:Cell[]):Campaign{
 const battle=encounter(campaign);
 if(obstacles.length>120||obstacles.some(p=>!valid(p))||new Set(obstacles.map(key)).size!==obstacles.length)throw Error('Invalid obstacle coordinates');
 if(obstacles.some(p=>Object.values(battle.participants).some(actor=>actor.x===p.x&&actor.y===p.y)))throw Error('Obstacle overlaps an actor');
 if(obstacles.some(p=>(battle.cover??[]).some(c=>c.x===p.x&&c.y===p.y)))throw Error('Obstacle overlaps cover annotation');
 return save(campaign,revealRogueOnVisibilityChange({...battle,obstacles:obstacles.map(p=>({...p})),log:[...battle.log,'Map obstacles updated: '+obstacles.length]}));
}
/** Solid occupied squares block sight. Other terrain and partial cover require DM judgment. */
export function companionLineOfSight(battle:CompanionEncounter,from:Cell,to:Cell):boolean{
 if(battle.phaseThree?.scenario.battlefield)return battlefieldCover(battle.phaseThree.scenario.battlefield,from,to)!=='total';
 const blocked=new Set((battle.obstacles??[]).map(key));
 const steps=Math.max(Math.abs(to.x-from.x),Math.abs(to.y-from.y))*4;
 if(!steps)return true;
 for(let i=1;i<steps;i++){
  const x=from.x+(to.x-from.x)*i/steps,y=from.y+(to.y-from.y)*i/steps;
  // Conservative: only block when the ray passes through a square's interior,
  // not when it merely grazes a grid corner.
  if(blocked.has(key({x:Math.round(x),y:Math.round(y)}))&&Math.abs(x-Math.round(x))<0.49&&Math.abs(y-Math.round(y))<0.49)return false;
 }
 return true;
}
/** Re-evaluate a hidden Rogue after enemy movement or changes to opaque terrain.
 * DM-verified obscurity remains until an enemy reaches adjacency or a Search succeeds. */
function revealRogueOnVisibilityChange(battle:CompanionEncounter):CompanionEncounter{
 const rogue=battle.participants.nighthawk;
 if(battle.mode!=='unified'||!rogue?.rogueHidden)return battle;
 const visible=Object.values(battle.participants).some(enemy=>enemy.actorKind==='enemy'&&enemy.hp>0&&companionLineOfSight(battle,enemy,rogue));
 const adjacent=Object.values(battle.participants).some(enemy=>enemy.actorKind==='enemy'&&enemy.hp>0&&Math.max(Math.abs(enemy.x-rogue.x),Math.abs(enemy.y-rogue.y))<=1);
 if(!(adjacent||(visible&&!rogue.rogueHideConcealment)))return battle;
 return {...battle,participants:{...battle.participants,nighthawk:{...rogue,rogueHidden:false}},log:[...battle.log,'Rogue revealed by enemy proximity or newly clear line of sight']};
}
/** Partial cover is a DM-supplied map annotation, not an automatic AC bonus. */
export function setCompanionCover(campaign:Campaign,cells:{x:number;y:number}[]):Campaign{
 const battle=encounter(campaign);
 if(cells.length>120||cells.some(p=>!valid(p))||new Set(cells.map(key)).size!==cells.length)throw Error('Invalid cover coordinates');
 if(cells.some(p=>(battle.obstacles??[]).some(o=>o.x===p.x&&o.y===p.y)))throw Error('Cover cannot overlap solid obstacles');
 return save(campaign,revealRogueOnVisibilityChange({...battle,cover:cells.map(p=>({...p})),log:[...battle.log,'Cover annotations updated: '+cells.length]}));
}
export function companionCoverStatus(campaign:Campaign,targetId:string):'annotated'|'none'{
 const battle=encounter(campaign),target=battle.participants[targetId];
 if(!target)throw Error('Unknown cover target');
 return (battle.cover??[]).some(p=>p.x===target.x&&p.y===target.y)?'annotated':'none';
}
/** Read-only bridge for planning a unified party encounter. Never writes to Nighthawk combat. */
export function companionPartySnapshot(campaign:Campaign){
 const battle=campaign.companionEncounter;
 return {nighthawk:{id:'nighthawk',prototypeCombatStatus:campaign.combat?.status??'not-started',includedInCompanionEncounter:false},
  companions:battle?battle.order.map(id=>({id,hp:battle.participants[id].hp,initiative:battle.participants[id].initiative,active:battle.status==='active'&&battle.order[battle.turnIndex]===id})):[],
  readyForUnifiedCombat:false};
}
export function companionOpportunityAttackEligible(campaign:Campaign,actorId:string):boolean{
 const battle=encounter(campaign),actor=battle.participants[actorId];
 if(!actor)throw Error('Unknown actor');
 return !actor.disengaged;
}
/** Opt-in unified skirmish. Nighthawk's existing Campaign.combat remains untouched. */
export function startUnifiedEncounter(campaign:Campaign,initiative:Record<string,number>,positions:Record<string,{x:number;y:number}>,hitPoints:Record<string,number>,scenario?:CombatScenario):Campaign{
 if(!campaign.character)throw Error('Nighthawk character statistics unavailable');
 if(!Object.hasOwn(initiative,'nighthawk'))throw Error('Unified encounter requires Nighthawk');
 const companionIds=Object.keys(initiative).filter(id=>id!=='nighthawk');
 if(companionIds.some(id=>!Object.hasOwn(campaign.subclassActors??{},id)))throw Error('Unregistered companion');
 const base=companionIds.length?startCompanionEncounter(campaign,Object.fromEntries(companionIds.map(id=>[id,initiative[id]])),Object.fromEntries(companionIds.map(id=>[id,positions[id]])),Object.fromEntries(companionIds.map(id=>[id,hitPoints[id]]))):startSoloPlayerEncounterBase(campaign);
 const battle=base.companionEncounter!;
 const position=positions.nighthawk,roll=initiative.nighthawk;
 const character=campaign.character;
 const hp=character.currentHitPoints??character.maxHitPoints;
 const maxHp=character.maxHitPoints,speed=effectiveEquipmentSpeed(campaign);
 if(!position||!(scenario?fitsBattlefield(position,scenario):valid(position))||Object.values(battle.participants).some(p=>p.x===position.x&&p.y===position.y))throw Error('Invalid Nighthawk position');
 if(!Number.isInteger(roll)||roll<1||roll>40||!Number.isInteger(hp)||!Number.isInteger(maxHp)||hp!<1||maxHp!<1||hp!>maxHp!||!Number.isInteger(speed)||speed!<0||speed!>120||speed!%5!==0)throw Error('Invalid Nighthawk character statistics');
 const participants:CompanionEncounter['participants']={...battle.participants,nighthawk:{...position,hp:hp!,maxHp:maxHp!,initiative:roll,conditions:(character.conditions??[]) as CompanionCondition[],deathSaves:character.deathSaves,armorClass:character.armorClass,actorKind:'party',faction:'party',speedFeet:speed!,movementSpentFeet:0,actionUsed:false,bonusActionUsed:false,dashFeet:0,disengaged:false,dodging:false,reactionUsed:false}};
 const order=Object.keys(participants).sort((a,b)=>participants[b].initiative-participants[a].initiative||a.localeCompare(b));
 return save(campaign,{...battle,mode:'unified',weaponHands:{
  main:campaign.encounterLoadout?.weaponId||undefined,
  off:campaign.encounterLoadout?.offhandWeaponId||undefined
 },weaponObjectInteractionUsed:false,nighthawkSheetHpSnapshot:hp!,participants,order,log:['Unified encounter started; Nighthawk prototype combat preserved.']});
}
/** Potential reach exits only: the DM confirms hostility, actual reach and trigger. */
export function companionOpportunityCandidates(battle:CompanionEncounter,moverId:string,from:Cell,to:Cell):string[]{
 const mover=battle.participants[moverId];
 if(!mover||mover.disengaged)return [];
 const within=(a:Cell,b:Cell,feet:number)=>Math.max(Math.abs(a.x-b.x),Math.abs(a.y-b.y))*5<=feet;
 const threatReach=(id:string,actor:CompanionEncounter['participants'][string])=>{
  if(id!=='nighthawk'||battle.mode!=='unified'||!battle.phaseThree)return [actor.reachFeet??5];
  const hands=battle.weaponHands??{};
  return [5,...[hands.main,hands.off].flatMap(held=>{
   const item=ITEMS.find(w=>w.id===held&&w.category==='weapon');
   if(!item||weaponAttackProfile(item).rangedWeapon)return [];
   // A two-handed weapon cannot threaten while both hands are occupied.
   if(item.properties?.includes('Two-Handed')&&hands.main&&hands.off)return [];
   return [weaponAttackProfile(item).reach];
  })];
 };
 return Object.entries(battle.participants).filter(([id,actor])=>id!==moverId&&actor.hp>0&&!actor.reactionUsed&&(!mover.faction||!actor.faction||mover.faction!==actor.faction)&&(!battle.phaseThree||companionCanSee(battle,actor,{...mover,...from}))&&threatReach(id,actor).some(reach=>within(actor,from,reach)&&!within(actor,to,reach))).map(([id])=>id);
}
/** Explicit faction and melee reach configuration. Unset factions remain unknown. */
/** Explicit DM-defined enemy. Statistics are required; no monster stat block is invented. */
export function addCompanionEnemy(campaign:Campaign,id:string,initiative:number,position:Cell,hp:number,armorClass:number,attackModifier:number,speedFeet=30,reachFeet=5,damageModifier=0,damageDice?:string,scenario?:CombatScenario):Campaign{
 const battle=encounter(campaign),name=id.trim();
 if(!/^[a-zA-Z][a-zA-Z0-9_-]{1,39}$/.test(name)||battle.participants[name]||Object.hasOwn(battle.objects??{},name)||campaign.subclassActors?.[name]||name==='nighthawk')throw Error('Invalid or duplicate enemy ID');
 if(!(scenario?fitsBattlefield(position,scenario):valid(position))||Object.values(battle.participants).some(p=>p.hp>0&&p.x===position.x&&p.y===position.y))throw Error('Invalid or occupied enemy position');
 if(![initiative,hp,armorClass,attackModifier,speedFeet,reachFeet,damageModifier].every(Number.isInteger)||initiative<1||initiative>40||hp<1||hp>500||armorClass<1||armorClass>40||attackModifier< -20||attackModifier>30||damageModifier< -20||damageModifier>30||!!damageDice&&!/^\d{1,2}d\d{1,3}(?:\s+[a-z]+)?$/i.test(damageDice)||speedFeet<0||speedFeet>120||speedFeet%5!==0||reachFeet<5||reachFeet>30||reachFeet%5!==0)throw Error('Invalid enemy statistics');
 const participants={...battle.participants,[name]:{...position,hp,maxHp:hp,initiative,armorClass,attackModifier,damageModifier,damageDice,speedFeet,reachFeet,actorKind:'enemy' as const,faction:'enemies',conditions:[] as CompanionCondition[],movementSpentFeet:0,actionUsed:false,bonusActionUsed:false,dashFeet:0,disengaged:false,dodging:false,reactionUsed:false}};
 const currentId=battle.order[battle.turnIndex];
 const order=Object.keys(participants).sort((a,b)=>participants[b].initiative-participants[a].initiative||a.localeCompare(b));
 return save(campaign,{...battle,participants,order,turnIndex:order.indexOf(currentId),log:[...battle.log,'Enemy '+name+' joined initiative with DM-supplied statistics']});
}
/** DM-approved enemy behavior: select a hostile target deterministically without
 * generating dice or taking actions. Ties break by actor ID.
 */
export function configureEnemyTactic(campaign:Campaign,enemyId:string,tactic:'hold'|'nearest'|'lowest-hp'):Campaign{
 const battle=encounter(campaign),actor=battle.participants[enemyId];
 if(actor?.actorKind!=='enemy')throw Error('Enemy actor required');
 return save(campaign,{...battle,participants:{...battle.participants,[enemyId]:{...actor,enemyTactic:tactic}},log:[...battle.log,enemyId+' tactic set to '+tactic]});
}
/** Optional DM-verified ranged attack profile; the game never invents
 * a monster weapon, range or dice.
 */
export function configureEnemyRangedAttack(campaign:Campaign,enemyId:string,rangeFeet:number):Campaign{
 const battle=encounter(campaign),actor=battle.participants[enemyId];
 if(actor?.actorKind!=='enemy'||!Number.isInteger(rangeFeet)||rangeFeet<5||rangeFeet>600||rangeFeet%5!==0)throw Error('Invalid enemy ranged profile');
 return save(campaign,{...battle,participants:{...battle.participants,[enemyId]:{...actor,rangedAttackFeet:rangeFeet}},log:[...battle.log,enemyId+' DM-verified ranged reach '+rangeFeet+' ft']});
}
/** Explicit target ranged attack: range and statistics must be configured,
 * and the DM supplies both the attack and damage dice.
 */
export function executeEnemyRangedAttackTurn(campaign:Campaign,enemyId:string,targetId:string,roll:number,damageRoll:number,damageType:DamageType,secondD20?:number):Campaign{
 const battle=activeActor(campaign,enemyId),actor=battle.participants[enemyId],target=battle.participants[targetId];
 if(actor?.actorKind!=='enemy'||!actor.rangedAttackFeet||!target||actor.faction===target.faction)throw Error('Verified hostile ranged target and profile required');
 if(battle.pendingOpportunity?.moverId===enemyId)throw Error('Pending opportunity reactions or interrupted movement');
 const attacked=attackCompanionWithVerifiedStats(campaign,enemyId,targetId,roll,damageRoll,damageType,actor.rangedAttackFeet,secondD20);
 return endCompanionTurn(attacked,enemyId);
}
export function previewEnemyTurn(campaign:Campaign,enemyId:string):{tactic:'hold'|'nearest'|'lowest-hp';targetId:string|null;distanceFeet:number|null;inReach:boolean}{
 const battle=activeActor(campaign,enemyId),actor=battle.participants[enemyId];
 if(actor.actorKind!=='enemy')throw Error('Enemy actor required');
 const tactic=actor.enemyTactic??'hold';
 if(tactic==='hold'||actor.hp===0||cannotAct(actor))return {tactic,targetId:null,distanceFeet:null,inReach:false};
 const hostile=Object.entries(battle.participants).filter(([id,p])=>id!==enemyId&&p.hp>0&&p.faction!==actor.faction);
 const distance=(p:typeof actor)=>Math.max(Math.abs(actor.x-p.x),Math.abs(actor.y-p.y))*5;
 hostile.sort(([idA,a],[idB,b])=>tactic==='lowest-hp'?(a.hp-b.hp||distance(a)-distance(b)||idA.localeCompare(idB)):(distance(a)-distance(b)||a.hp-b.hp||idA.localeCompare(idB)));
 const chosen=hostile[0];
 return {tactic,targetId:chosen?.[0]??null,distanceFeet:chosen?distance(chosen[1]):null,inReach:!!chosen&&distance(chosen[1])<=(actor.reachFeet??5)};
}
/** DM-authorized enemy turn: reuse validated grid movement, stop within reach,
 * and end the turn. No attack rolls, damage or reactions are invented.
 */
function executeEnemyMovement(campaign:Campaign,enemyId:string,finishTurn:boolean):Campaign{
 const battle=activeActor(campaign,enemyId),actor=battle.participants[enemyId];
 if(actor.actorKind!=='enemy')throw Error('Enemy actor required');
 if(actor.rogueDazeTurns!==undefined&&(actor.rogueDazeChoice==='action'||actor.actionUsed||actor.bonusActionUsed))return finishTurn?endCompanionTurn(campaign,enemyId):campaign;
 const preview=previewEnemyTurn(campaign,enemyId);
 if(preview.targetId===null||preview.inReach)return finishTurn?endCompanionTurn(campaign,enemyId):campaign;
 const target=battle.participants[preview.targetId];
 const candidates: {x:number;y:number;distance:number;steps:number}[]=[];
 const maxSteps=Math.floor((actor.speedFeet+actor.dashFeet-actor.movementSpentFeet)/(actor.conditions.includes('Prone')?10:5));
 if(actor.hp<=0||actor.conditions.some(c=>IMMOBILE.includes(c))||maxSteps<=0)return finishTurn?endCompanionTurn(campaign,enemyId):campaign;
 for(let x=0;x<20;x++)for(let y=0;y<20;y++){
  if(Object.entries(battle.participants).some(([id,p])=>id!==enemyId&&p.hp>0&&p.x===x&&p.y===y))continue;
  try{
   const steps=pathRoute(battle,actor,{x,y},enemyId).length-1;
   if(steps>maxSteps)continue;
   const distance=Math.max(Math.abs(x-target.x),Math.abs(y-target.y))*5;
   candidates.push({x,y,distance,steps});
  }catch{/* blocked destination */}
 }
 candidates.sort((a,b)=>a.distance-b.distance||a.steps-b.steps||a.y-b.y||a.x-b.x);
 const best=candidates[0];
 if(!best||best.steps===0)return finishTurn?endCompanionTurn(campaign,enemyId):campaign;
 const moved=moveCompanion(campaign,enemyId,best.x,best.y);
 // Preserve the mover's turn while leaving-reach reactions await DM resolution.
 if(moved.companionEncounter?.pendingOpportunity)return moved;
 return finishTurn?endCompanionTurn(moved,enemyId):moved;
}
export function executeEnemyMovementTurn(campaign:Campaign,enemyId:string):Campaign{
 return executeEnemyMovement(campaign,enemyId,true);
}
/** DM explicitly declines all outstanding opportunity reactions and continues
 * the enemy's turn. No attack is silently forfeited by automated movement.
 */
export function dismissEnemyOpportunityReactions(campaign:Campaign,enemyId:string):Campaign{
 const battle=activeActor(campaign,enemyId);
 if(battle.participants[enemyId]?.actorKind!=='enemy'||battle.pendingOpportunity?.moverId!==enemyId)throw Error('No pending enemy movement reactions');
 return save(campaign,{...battle,pendingOpportunity:battle.pendingOpportunity.destination?{...battle.pendingOpportunity,attackerIds:[]}:undefined,log:[...battle.log,'DM declined pending reactions against '+enemyId]});
}
/** Resolves the DM-supplied enemy attack from its current square, then ends
 * the turn. Movement and reactions must already be adjudicated.
 */
/** Continue an interrupted enemy move only after all DM reactions are
 * resolved or declined. A killed or immobilized mover cannot resume.
 */
export function resumeEnemyInterruptedMovement(campaign:Campaign,enemyId:string):Campaign{
 const battle=activeActor(campaign,enemyId),pending=battle.pendingOpportunity;
 if(!battle.phaseThree&&battle.participants[enemyId]?.actorKind!=='enemy'||pending?.moverId!==enemyId||!pending.destination)throw Error('No interrupted enemy movement');
 if(pending.attackerIds.length)throw Error('Pending opportunity reactions require DM adjudication');
 const actor=battle.participants[enemyId];
 const cleared=save(campaign,{...battle,pendingOpportunity:undefined});
 if(actor.hp<=0||actor.conditions.some(c=>IMMOBILE.includes(c)))return save(cleared,{...cleared.companionEncounter!,log:[...battle.log,enemyId+' could not resume interrupted movement']});
 // The DM already adjudicated this exact reach-exit edge. Cross it once
 // without re-triggering the same opportunity; subsequent edges remain checked.
 const step=pending.to;
 const cost=(actor.conditions.includes('Prone')?10:5)+terrainFeet(battle,actor,step);
 if(!(battle.phaseThree?fitsBattlefield(step,battle.phaseThree.scenario):valid(step))||Math.max(Math.abs(actor.x-step.x),Math.abs(actor.y-step.y))!==1||actor.movementSpentFeet+cost>actor.speedFeet+actor.dashFeet||Object.entries(battle.participants).some(([id,p])=>id!==enemyId&&p.hp>0&&p.x===step.x&&p.y===step.y)||(battle.obstacles??[]).some(p=>p.x===step.x&&p.y===step.y))throw Error('Interrupted reach-exit square no longer traversable');
 const crossed=save(cleared,{...cleared.companionEncounter!,participants:{...battle.participants,[enemyId]:{...actor,x:step.x,y:step.y,movementSpentFeet:actor.movementSpentFeet+cost}},log:[...battle.log,enemyId+' crossed DM-adjudicated reach-exit edge to '+step.x+','+step.y]});
 if(step.x===pending.destination.x&&step.y===pending.destination.y)return crossed;
 return moveCompanion(crossed,enemyId,pending.destination.x,pending.destination.y);
}
export function executeEnemyAttackTurn(campaign:Campaign,enemyId:string,roll:number,damageRoll:number,damageType:DamageType,secondD20?:number):Campaign{
 const battle=activeActor(campaign,enemyId),enemy=battle.participants[enemyId];
 if(enemy.actorKind!=='enemy')throw Error('Enemy actor required');
 if(battle.pendingOpportunity?.moverId===enemyId)throw Error('Pending opportunity reactions or interrupted movement: resolve and resume before attacking');
 const plan=previewEnemyTurn(campaign,enemyId);
 if(!plan.targetId||!plan.inReach)throw Error('No hostile target within enemy reach');
 const attacked=attackCompanionWithVerifiedStats(campaign,enemyId,plan.targetId,roll,damageRoll,damageType,enemy.reachFeet??5,secondD20);
 return endCompanionTurn(attacked,enemyId);
}
/** Moves toward the selected hostile and attacks if in reach.
 * Pending opportunity reactions suspend the turn before any attack is made.
 */
export function executeEnemyMoveAndAttackTurn(campaign:Campaign,enemyId:string,roll:number,damageRoll:number,damageType:DamageType,secondD20?:number):Campaign{
 const moved=executeEnemyMovement(campaign,enemyId,false);
 if(moved.companionEncounter?.pendingOpportunity?.moverId===enemyId)return moved;
 const plan=previewEnemyTurn(moved,enemyId);
 if(!plan.targetId||!plan.inReach)return endCompanionTurn(moved,enemyId);
 return executeEnemyAttackTurn(moved,enemyId,roll,damageRoll,damageType,secondD20);
}
/** One explicit DM command for an enemy already within melee reach.
 * Movement is a separate step when distance or reaction decisions matter.
 */
export function executeEnemyMeleeTurn(campaign:Campaign,enemyId:string,roll:number,damageRoll:number,damageType:DamageType,secondD20?:number):Campaign{
 return executeEnemyAttackTurn(campaign,enemyId,roll,damageRoll,damageType,secondD20);
}
export function setCompanionTactics(campaign:Campaign,actorId:string,faction:string,reachFeet:number):Campaign{
 const battle=encounter(campaign),actor=battle.participants[actorId];
 if(!actor||!faction.trim()||faction.length>40||!Number.isInteger(reachFeet)||reachFeet<5||reachFeet>30||reachFeet%5!==0)throw Error('Invalid actor faction or reach');
 return save(campaign,{...battle,participants:{...battle.participants,[actorId]:{...actor,faction:faction.trim(),reachFeet}},log:[...battle.log,actorId+' faction/reach configured']});
}
const INCAPACITATING:CompanionCondition[]=['Incapacitated','Paralyzed','Stunned','Unconscious'];
const IMMOBILE:CompanionCondition[]=['Grappled','Restrained','Paralyzed','Petrified','Stunned','Unconscious'];
function cannotAct(actor:CompanionEncounter['participants'][string]):boolean{return actor.conditions.some(c=>INCAPACITATING.includes(c))}
function requireDazeChoice(actor:CompanionEncounter['participants'][string],choice:'movement'|'action'):void{
 if(actor.rogueDazeTurns===undefined)return;
 if(choice==='movement'?(actor.rogueDazeChoice==='action'||actor.actionUsed||actor.bonusActionUsed):(actor.rogueDazeChoice==='movement'||actor.movementSpentFeet>0||actor.actionUsed||actor.bonusActionUsed))throw Error('Dazed: choose movement or one action or bonus action');
}

/** Deterministic condition effects supported without inventing rolls or monster features. */
/** Explicit saving throw outcome; the caller provides roll totals and any modifiers.
 * Restrained imposes disadvantage on Dexterity saves; incapacitating conditions
 * can automatically fail Strength and Dexterity saves.
 */
export type EncounterSavePurpose = 'avoid-poisoned' | 'end-poisoned' | 'other';

export function resolveCompanionSavingThrow(campaign:Campaign,actorId:string,ability:'Strength'|'Dexterity'|'Constitution'|'Intelligence'|'Wisdom'|'Charisma',rollTotal:number,dc:number,secondTotal?:number,context?:{purpose?:EncounterSavePurpose}):{campaign:Campaign;success:boolean;effectiveTotal:number|null}{
 const battle=encounter(campaign),actor=battle.participants[actorId];
 if(!actor||![rollTotal,dc].every(Number.isInteger)||rollTotal<0||rollTotal>100||dc<1||dc>40||secondTotal!==undefined&&(!Number.isInteger(secondTotal)||secondTotal<0||secondTotal>100))throw Error('Invalid saving throw');
 const poisonSave=context?.purpose==='avoid-poisoned'||context?.purpose==='end-poisoned';
 if(context?.purpose==='end-poisoned'&&!actor.conditions.includes('Poisoned'))throw Error('Target is not Poisoned');
 if(context?.purpose==='end-poisoned'&&actor.roguePoisonDC!==undefined)throw Error('Use the tracked Rogue Poison save');
 if(context?.purpose==='avoid-poisoned'&&actor.conditionImmunities?.includes('Poisoned')){
  return {campaign:save(campaign,{...battle,log:[...battle.log,actorId+' is immune to Poisoned']}),success:true,effectiveTotal:null};
 }
 const autoFail=(ability==='Strength'||ability==='Dexterity')&&actor.conditions.some(c=>['Paralyzed','Petrified','Stunned','Unconscious'].includes(c));
 const disadvantage=ability==='Dexterity'&&actor.conditions.includes('Restrained')||actorId==='nighthawk'&&(ability==='Strength'||ability==='Dexterity')&&armorEffects(campaign).untrainedArmor;
 const antitoxin=actorId==='nighthawk'&&poisonSave&&antitoxinSecondsRemaining(campaign)>0;
 const advantage=antitoxin||(actorId==='nighthawk'&&battle.mode==='unified'&&poisonSave&&campaign.characterIdentity?.speciesId==='dwarf');
 const needsSecond=!autoFail&&advantage!==disadvantage;
 if(needsSecond&&secondTotal===undefined)throw Error('Advantage or disadvantage save requires second total');
 const total=autoFail?null:!needsSecond?rollTotal:advantage?Math.max(rollTotal,secondTotal!):Math.min(rollTotal,secondTotal!);
 const success=total!==null&&total>=dc;
 const resolved=save(campaign,{...battle,log:[...battle.log,actorId+' '+ability+(context?.purpose?' '+context.purpose:'')+' save vs DC '+dc+': '+(autoFail?'automatic failure':(success?'success':'failure')+' ('+total+')')]});
 const next=context?.purpose==='avoid-poisoned'&&!success?conditionCompanion(resolved,actorId,'Poisoned'):
  context?.purpose==='end-poisoned'&&success?removeCompanionCondition(resolved,actorId,'Poisoned'):resolved;
 return {campaign:next,success,effectiveTotal:total};
}

export function companionConditionEffects(campaign:Campaign,actorId:string){
 const actor=encounter(campaign).participants[actorId];
 if(!actor)throw Error('Unknown actor');
 return {canAct:actor.hp>0&&!cannotAct(actor),canMove:actor.hp>0&&!actor.conditions.some(c=>IMMOBILE.includes(c)),attackDisadvantage:actor.conditions.includes('Poisoned')||actor.conditions.includes('Blinded')||actor.conditions.includes('Restrained'),attacksAgainstAdvantage:actor.conditions.some(c=>['Paralyzed','Stunned','Unconscious','Restrained','Blinded'].includes(c)),strengthDexSaveDisadvantage:actor.conditions.includes('Restrained'),automaticStrengthDexSaveFailure:actor.conditions.some(c=>['Paralyzed','Stunned','Unconscious'].includes(c))};
}
/** Standing from Prone costs half speed (rounded down to 5-foot grid units).
 * It is unavailable at speed zero or while another condition prevents movement.
 */
export function standCompanionFromProne(campaign:Campaign,actorId:string):Campaign{
 const battle=activeActor(campaign,actorId),actor=battle.participants[actorId];
 if(!actor.conditions.includes('Prone'))throw Error('Actor is not prone');
 if(actor.hp<=0||actor.caltropsStopped||actor.conditions.some(c=>IMMOBILE.includes(c))||actor.speedFeet===0)throw Error('Condition prevents standing');
 const cost=Math.floor(actor.speedFeet/10)*5;
 if(actor.speedFeet+actor.dashFeet-actor.movementSpentFeet<cost)throw Error('Insufficient movement to stand');
 return save(campaign,{...battle,participants:{...battle.participants,[actorId]:{...actor,conditions:actor.conditions.filter(c=>c!=='Prone'),movementSpentFeet:actor.movementSpentFeet+cost}},log:[...battle.log,actorId+' stood from Prone using '+cost+' ft of movement']});
}
/** Apply at most one oil hazard hit per actor per active turn, even across multiple slicks. */
export function resolveGroundOilHazard(campaign:Campaign,actorId:string):Campaign{
 const battle=encounter(campaign),actor=battle.participants[actorId];
 if(battle.status!=='active'||battle.mode!=='unified'||!actor||actor.hp<=0)return campaign;
 if(battle.groundOil?.some(o=>o.damagedActorsThisTurn?.includes(actorId)))return campaign;
 const slicks=(battle.groundOil??[]).filter(o=>o.ignitedRound!==undefined&&
   (battle.round<o.ignitedRound!+2||battle.round===o.ignitedRound!+2&&battle.turnIndex<=o.ignitedTurn!)&&
   actor.x===o.x&&actor.y===o.y&&!o.damagedActorsThisTurn?.includes(actorId));
 if(!slicks.length)return campaign;
 const updated=save(campaign,{...battle,groundOil:battle.groundOil!.map(o=>slicks.includes(o)?{...o,damagedActorsThisTurn:[...(o.damagedActorsThisTurn??[]),actorId]}:o)});
 return damageCompanion(updated,actorId,5,'Fire');
}

export function moveCompanion(campaign:Campaign,actorId:string,x:number,y:number,groundSave?:number,groundDamage?:number):Campaign{
 const battle=activeActor(campaign,actorId),actor=battle.participants[actorId];
 if(actor.hp<=0||actor.caltropsStopped||battle.groundSupplies?.some(supply=>supply.trappedActor===actorId))throw Error('Actor cannot move at zero HP or speed');
 if(actor.rogueDazeTurns!==undefined&&(actor.rogueDazeChoice==='action'||actor.actionUsed||actor.bonusActionUsed))throw Error('Dazed: cannot move after taking an action or bonus action');
 if(actor.conditions.some(c=>IMMOBILE.includes(c)))throw Error('Condition prevents movement');
 if(actor.rogueSteadyAim)throw Error('Steady Aim prevents movement this turn');
 if(!(battle.phaseThree?fitsBattlefield({x,y},battle.phaseThree.scenario):valid({x,y})))throw Error(battle.phaseThree?'Destination outside encounter arena':'Destination outside 20×20 arena');
 if(Object.entries(battle.participants).some(([id,p])=>id!==actorId&&p.hp>0&&p.x===x&&p.y===y))throw Error('Square occupied');
 if(battle.pendingOpportunity?.moverId===actorId&&battle.pendingOpportunity.attackerIds.length)throw Error('Resolve pending opportunity reactions before moving');
 const route=pathRoute(battle,actor,{x,y},actorId);
 const steps=route.length-1;
 const firstTrigger=route.slice(1).map((step,i)=>({from:route[i],to:step,candidates:companionOpportunityCandidates(battle,actorId,route[i],step)})).find(entry=>entry.candidates.length>0);
 const interrupt=(actor.actorKind==='enemy'||!!battle.phaseThree)&&firstTrigger;
 const destination=interrupt?firstTrigger.from:{x,y};
 const traversedSteps=interrupt?route.findIndex(p=>p.x===destination.x&&p.y===destination.y):steps;
 const candidates=interrupt?firstTrigger.candidates:[...new Set(route.slice(1).flatMap((step,i)=>companionOpportunityCandidates(battle,actorId,route[i],step)))];
 const web=battle.web;
 const enteredWeb=!!web&&!web.checked.includes(actorId)&&!insideWeb(web,actor)&&route.slice(1,traversedSteps+1).some(cell=>insideWeb(web,cell));
 if(enteredWeb&&(traversedSteps>1||!Number.isInteger(groundSave)||Math.abs(groundSave!)>100))throw Error('Enter Web one square at a time with a verified Dexterity save.');
 const movementCost=route.slice(1,traversedSteps+1).reduce((sum,cell,index)=>sum+(actor.conditions.includes('Prone')?10:5)+terrainFeet(battle,route[index],cell),0);
 if(movementCost>actor.speedFeet+actor.dashFeet-actor.movementSpentFeet)throw Error('Move exceeds remaining movement');
 if(Object.entries(battle.participants).some(([id,p])=>id!==actorId&&p.hp>0&&p.x===destination.x&&p.y===destination.y))throw Error('Square occupied');
 if(traversedSteps>1&&route.slice(1,traversedSteps+1).some(cell=>battle.groundOil?.some(o=>o.ignitedRound!==undefined&&o.x===cell.x&&o.y===cell.y)))throw Error('Enter burning Oil one 5-foot step at a time');
 const supply=groundEntry(battle,actorId,route.slice(0,traversedSteps+1),groundSave);
 const moved=save(campaign,revealRogueOnVisibilityChange({...battle,participants:{...battle.participants,[actorId]:{...actor,x:destination.x,y:destination.y,movementSpentFeet:actor.movementSpentFeet+movementCost,...(actor.rogueDazeTurns!==undefined&&movementCost>0?{rogueDazeChoice:'movement' as const}:{}),rogueMovedThisTurn:actor.rogueMovedThisTurn||movementCost>0,rogueHidden:actorId==='nighthawk'&&movementCost>0&&Object.values(battle.participants).some(enemy=>enemy.actorKind==='enemy'&&enemy.hp>0&&companionLineOfSight(battle,enemy,destination))?false:actor.rogueHidden}},pendingOpportunity:candidates.length?{moverId:actorId,attackerIds:candidates,from:interrupt?{x:firstTrigger.from.x,y:firstTrigger.from.y}:{x:actor.x,y:actor.y},to:interrupt?{x:firstTrigger.to.x,y:firstTrigger.to.y}:{x,y},...(interrupt?{destination:{x,y}}:{})}:undefined,log:[...battle.log,actorId+' moved to '+destination.x+','+destination.y+(interrupt?' · interrupted before leaving reach toward '+firstTrigger.to.x+','+firstTrigger.to.y:candidates.length?' · potential opportunity attackers: '+candidates.join(', '):'')]}));
 if(enteredWeb&&supply)throw Error('Resolve overlapping Web and gear hazards with the DM before moving.');
 const resolved=resolveGroundEntry(moved,actorId,supply,groundSave,groundDamage);
 return resolveGroundOilHazard(enteredWeb?resolveWebSave(resolved,actorId,groundSave!):resolved,actorId);
}

type GroundSupply=NonNullable<CompanionEncounter['groundSupplies']>[number];
const groundEntryKey=(actorId:string,supplyId:string)=>JSON.stringify([actorId,supplyId]);

function groundEntry(battle:CompanionEncounter,actorId:string,route:Cell[],verifiedSave?:number){
 const entered=(battle.groundSupplies??[]).filter(supply=>{
  if(battle.groundEntries?.includes(groundEntryKey(actorId,supply.id))||
     (battle.order[battle.turnIndex]===actorId&&battle.groundEntries?.includes(supply.id)))return false;
  if(supply.sprung)return false;
  const size=supply.name==='Ball Bearings'?2:1;
  const inside=(cell:Cell)=>cell.x>=supply.x&&cell.x<supply.x+size&&cell.y>=supply.y&&cell.y<supply.y+size;
  return route.slice(1).some((cell,index)=>inside(cell)&&!inside(route[index]));
 });
 if(entered.length){
  if(entered.length>1||route.length>2)throw Error('Enter hazard squares one 5-foot step at a time');
  if(!Number.isInteger(verifiedSave)||Math.abs(verifiedSave!)>100)
   throw Error('Enter the verified Dexterity save for '+entered[0].name);
 }
 return entered[0];
}

function resolveGroundEntry(moved:Campaign,actorId:string,supply:GroundSupply|undefined,groundSave?:number,groundDamage?:number):Campaign{
 if(!supply)return moved;
 const current=encounter(moved);
 const failed=current.participants[actorId].conditions.some(condition=>['Paralyzed','Petrified','Stunned','Unconscious'].includes(condition))||
  groundSave!<(supply.name==='Caltrops'?15:supply.name==='Hunting Trap'?13:10);
 if(supply.name==='Hunting Trap'){
  if(!failed)return moved;
  if(!Number.isInteger(groundDamage)||groundDamage!<1||groundDamage!>4)throw Error('Enter the verified Hunting Trap d4 damage.');
  const damaged=damageCompanion(moved,actorId,groundDamage!,'Piercing');
  const state=encounter(damaged);
  return save(damaged,{...state,groundSupplies:state.groundSupplies?.map(entry=>entry.id===supply.id?{...entry,sprung:true,trappedActor:actorId}:entry),log:[...state.log,actorId+' caught by a Hunting Trap']});
 }
 const resolved=save(moved,{...current,groundEntries:[...(current.groundEntries??[]),groundEntryKey(actorId,supply.id)],
  log:[...current.log,actorId+' '+(failed?'failed':'passed')+' the '+supply.name+' save']});
 if(!failed)return resolved;
 if(supply.name==='Ball Bearings')return applyCompanionCondition(resolved,actorId,'Prone');
 const damaged=damageCompanion(resolved,actorId,1,'Piercing');
 const battleAfter=encounter(damaged);
 return save(damaged,{...battleAfter,participants:{...battleAfter.participants,
  [actorId]:{...battleAfter.participants[actorId],caltropsStopped:true}}});

}

export function freeHuntingTrapTarget(campaign:Campaign,targetId:string,total:number):Campaign{
 const battle=encounter(campaign),actorId=battle.order[battle.turnIndex],actor=battle.participants[actorId],target=battle.participants[targetId];
 const trap=battle.groundSupplies?.find(entry=>entry.trappedActor===targetId);
 if(battle.status!=='active'||!trap||!target||!actor||actor.hp<=0||actor.actionUsed||cannotAct(actor)||!Number.isInteger(total)||Math.abs(total)>100||
  Math.max(Math.abs(actor.x-target.x),Math.abs(actor.y-target.y))>1)throw Error('A free Action, reachable trapped creature and verified Athletics check are required.');
 const success=total>=13;
 const next=save(campaign,{...battle,participants:{...battle.participants,[actorId]:{...actor,actionUsed:true}},
  groundSupplies:battle.groundSupplies?.map(entry=>entry.id===trap.id&&success?{...entry,trappedActor:undefined}:entry),
  log:[...battle.log,actorId+(success?' freed ':' failed to free ')+targetId+' from the Hunting Trap']});
 return success?next:damageCompanion(next,targetId,1,'Piercing');
}

export function moveCompanionForced(campaign:Campaign,actorId:string,x:number,y:number,groundSave?:number,groundDamage?:number):Campaign{
 const battle=encounter(campaign),actor=battle.participants[actorId],destination={x,y};
 if(battle.mode!=='unified'||!actor||actor.deathSaves?.dead||!valid(destination)||
    Math.max(Math.abs(x-actor.x),Math.abs(y-actor.y))!==1||
    battle.obstacles?.some(cell=>cell.x===x&&cell.y===y)||
    Object.entries(battle.participants).some(([id,other])=>id!==actorId&&other.hp>0&&other.x===x&&other.y===y))
  throw Error('Choose an adjacent unoccupied square for verified forced movement');
 if(battle.pendingOpportunity?.attackerIds.length)throw Error('Resolve pending opportunity reactions first');
 const web=battle.web;
 const enteredWeb=!!web&&!web.checked.includes(actorId)&&!insideWeb(web,actor)&&insideWeb(web,destination);
 if(enteredWeb&&(!Number.isInteger(groundSave)||Math.abs(groundSave!)>100))throw Error('Enter the verified Web Dexterity save.');
 const supply=groundEntry(battle,actorId,[actor,destination],groundSave);
 const moved=save(campaign,revealRogueOnVisibilityChange({...battle,
  participants:{...battle.participants,[actorId]:{...actor,...destination}},
  log:[...battle.log,actorId+' was forcibly moved to '+x+','+y+' (DM verified)']}));
 if(enteredWeb&&supply)throw Error('Resolve overlapping Web and gear hazards with the DM before moving.');
 const resolved=resolveGroundEntry(moved,actorId,supply,groundSave,groundDamage);
 return resolveGroundOilHazard(enteredWeb?resolveWebSave(resolved,actorId,groundSave!):resolved,actorId);
}

export function bindCompanionWithRope(campaign:Campaign,targetId:string):Campaign{
 const battle=activeActor(campaign,'nighthawk'),actor=battle.participants.nighthawk,target=battle.participants[targetId];
 if(battle.mode!=='unified'||actor.hp<=0||actor.conditions.includes('Petrified')||!target||target.deathSaves?.dead||targetId==='nighthawk'||
    Math.max(Math.abs(target.x-actor.x),Math.abs(target.y-actor.y))>1||
    !target.conditions.some(c=>['Grappled','Incapacitated','Restrained','Paralyzed','Petrified','Stunned','Unconscious'].includes(c))||
    Object.values(battle.participants).some(p=>p.ropeBound)||
    campaign.inventoryLedger?.gear.find(g=>g.name==='Rope')?.quantity!==1)
  throw Error('Binding requires one available rope and an eligible adjacent creature');
 const used=useCompanionAction(campaign,'nighthawk','Utilize'),current=encounter(used);
 return save(used,{...current,participants:{...current.participants,[targetId]:{
  ...target,ropeBound:true,ropeAddedRestraint:!target.conditions.includes('Restrained'),
  conditions:[...new Set([...target.conditions,'Restrained' as const])],
 }},log:[...current.log,targetId+' was restrained by Rope']});
}

export function escapeCompanionRope(campaign:Campaign,actorId:string,total:number,method:'escape'|'break'):Campaign{
 const battle=activeActor(campaign,actorId),actor=battle.participants[actorId];
 if(!actor.ropeBound||actor.hp<=0||actor.conditions.includes('Petrified')||
    !Number.isInteger(total)||Math.abs(total)>100)throw Error('A bound actor and a verified check are required');
 const used=useCompanionAction(campaign,actorId,'Utilize'),current=encounter(used);
 if(total<(method==='break'?20:15))return save(used,{...current,log:[...current.log,actorId+' failed the Rope check']});
 const inventoryLedger=used.inventoryLedger;
 return save({...used,...(method==='break'&&inventoryLedger?{ropeKnotted:false,inventoryLedger:{...inventoryLedger,
  gear:inventoryLedger.gear.map(g=>g.name==='Rope'?{...g,quantity:Math.max(0,g.quantity-1)}:g)}}:{})},
  {...current,participants:{...current.participants,[actorId]:{...current.participants[actorId],
    ropeBound:undefined,ropeAddedRestraint:undefined,conditions:actor.ropeAddedRestraint?
     actor.conditions.filter(c=>c!=='Restrained'):actor.conditions}},
   log:[...current.log,actorId+(method==='break'?' broke the Rope':' escaped the Rope')]});
}
/** Knock Out ends on a verified Constitution save, damage, or after ten target turns. */
export function resolveRogueKnockoutSave(campaign:Campaign,targetId:string,saveTotal:number):Campaign{
 const battle=encounter(campaign),target=battle.participants[targetId];
 if(!target||battle.order[battle.turnIndex]!==targetId||(target.rogueKnockoutDC===undefined||target.rogueKnockoutSaveResolved)||!Number.isInteger(saveTotal)||saveTotal<0||saveTotal>100)throw Error('Verified Knock Out end-of-turn Constitution save required');
 const recovered=saveTotal>=target.rogueKnockoutDC||target.rogueKnockoutRounds===1;
 return save(campaign,{...battle,participants:{...battle.participants,[targetId]:{...target,rogueKnockoutDC:recovered?undefined:target.rogueKnockoutDC,rogueKnockoutRounds:recovered?undefined:(target.rogueKnockoutRounds??10)-1,rogueKnockoutSaveResolved:!recovered,conditions:recovered?target.conditions.filter(c=>c!=='Unconscious'):target.conditions}},log:[...battle.log,`Rogue Knock Out Constitution save ${saveTotal}: ${recovered?'ended':'continues'}`]});
}
/** Verified end-of-turn Constitution save for Cunning Strike Poison. No automatic or guessed rolls. */
export function resolveRoguePoisonSave(campaign:Campaign,targetId:string,saveTotal:number):Campaign{
 const battle=encounter(campaign),target=battle.participants[targetId];
 if(!target||battle.order[battle.turnIndex]!==targetId||(target.roguePoisonDC===undefined||target.roguePoisonSaveResolved)||!Number.isInteger(saveTotal)||saveTotal<0||saveTotal>100)throw Error('Verified end-of-turn Rogue Poison save required');
 const recovered=saveTotal>=target.roguePoisonDC||target.roguePoisonRounds===1;
 const updated={...target,roguePoisonDC:recovered?undefined:target.roguePoisonDC,roguePoisonRounds:recovered?undefined:(target.roguePoisonRounds??10)-1,roguePoisonSaveResolved:!recovered,conditions:recovered?target.conditions.filter(condition=>condition!=='Poisoned'):target.conditions};
 return save(campaign,{...battle,participants:{...battle.participants,[targetId]:updated},log:[...battle.log,`Rogue Poison end-of-turn Constitution save ${saveTotal} vs DC ${target.roguePoisonDC}: ${recovered?'condition ended':'condition persists'}`]});
}
export function endCompanionTurn(campaign:Campaign,actorId:string,rollBurning=()=>Math.floor(Math.random()*4)+1):Campaign{
 const battle=activeActor(campaign,actorId);
 if(pendingWebSave(battle))throw Error('Resolve the Web Dexterity save first.');
 if(battle.mode==='unified'&&(battle.wizardHoldPersonTargets?.includes(actorId)||battle.rogueHoldPersonTargets?.includes(actorId))&&battle.participants[actorId]?.conditions.includes('Paralyzed'))throw Error('Resolve Hold Person end-of-turn Wisdom save before ending turn');
 if(battle.participants[actorId]?.actorKind==='enemy'&&battle.pendingOpportunity?.moverId===actorId&&battle.pendingOpportunity.attackerIds.length)throw Error('Pending opportunity reactions require DM adjudication');
 if(battle.participants[actorId]?.roguePoisonDC!==undefined&&!battle.participants[actorId]?.roguePoisonSaveResolved)throw Error('Resolve Rogue Poison end-of-turn Constitution save before ending turn');
 if(battle.participants[actorId]?.rogueKnockoutDC!==undefined&&!battle.participants[actorId]?.rogueKnockoutSaveResolved)throw Error('Resolve Rogue Knock Out end-of-turn Constitution save before ending turn');
 const oilResolved=resolveGroundOilHazard(campaign,actorId);
 const afterOil=encounter(oilResolved);
 const next=(battle.turnIndex+1)%battle.order.length;
 const timed = next === 0 && battle.mode === 'unified' && antitoxinSecondsRemaining(oilResolved) > 0
  ? { ...oilResolved, antitoxinCombatSeconds: (oilResolved.antitoxinCombatSeconds ?? 0) + 6 }
  : oilResolved;
 const clocked=next===0&&battle.mode==='unified'
  ? {...timed,equipmentCombatSeconds:(timed.equipmentCombatSeconds??0)+6}:timed;
 const nextId=battle.order[next];const outgoing=afterOil.participants[actorId];const participants={...afterOil.participants,[actorId]:{...outgoing,disengaged:false,roguePoisonSaveResolved:false,rogueKnockoutSaveResolved:false,...(outgoing.rogueDazeTurns!==undefined?(outgoing.rogueDazeTurns<=1?{rogueDazeTurns:undefined,rogueDazeChoice:undefined}:{rogueDazeTurns:outgoing.rogueDazeTurns-1,rogueDazeChoice:undefined}):{}),...(outgoing.rogueObscureUntilTurn!==undefined?(outgoing.rogueObscureUntilTurn<=1?{rogueObscureUntilTurn:undefined,conditions:outgoing.conditions.filter(c=>c!=='Blinded')}:{rogueObscureUntilTurn:outgoing.rogueObscureUntilTurn-1}):{})}};participants[nextId]={...participants[nextId],primaryAttacks:undefined,caltropsStopped:undefined,movementSpentFeet:0,actionUsed:false,bonusActionUsed:false,dashFeet:0,disengaged:false,dodging:false,reactionUsed:false,rogueSneakUsed:false,rogueSteadyAim:false,rogueMovedThisTurn:false};const nextRound=battle.round+(next===0?1:0);
 for(const [id,participant] of Object.entries(participants)){
  const expiry=participant.oilExpires;
  if(expiry&&(expiry.round<nextRound||expiry.round===nextRound&&(battle.order.indexOf('nighthawk')===-1?expiry.turnIndex:battle.order.indexOf('nighthawk'))<=next))
   participants[id]={...participant,oilExpires:undefined};
 }
 if(participants.nighthawk&&effectiveStrength(oilResolved)!==effectiveStrength(clocked)){
  const speedFeet=effectiveEquipmentSpeed(clocked);
  if(speedFeet!==undefined)participants.nighthawk={...participants.nighthawk,speedFeet};
 }
 if(nextId==='nighthawk')for(const [id,speedFeet] of Object.entries(afterOil.weaponSlow??{})){
  if(participants[id])participants[id]={...participants[id],speedFeet};
 }
 const objects=battle.objects&&Object.fromEntries(Object.entries(battle.objects).map(([id,object])=>{
  const expiry=object.oilExpires;
  return [id,expiry&&(expiry.round<nextRound||expiry.round===nextRound&&(battle.order.indexOf('nighthawk')===-1?expiry.turnIndex:battle.order.indexOf('nighthawk'))<=next)
   ?{...object,oilExpires:undefined}:object];
 }));
 const basicPoison=battle.basicPoison;
 const ammunitionPoisonExpired=!!battle.poisonedAmmunition&&nextId==='nighthawk'&&nextRound>=battle.poisonedAmmunition.expiresRound;
 const poisonExpired=basicPoison&&nextId==='nighthawk'&&nextRound>=basicPoison.expiresRound;
 const advanced=save(clocked,{...afterOil,...(afterOil.phaseThree?{phaseThree:{...afterOil.phaseThree,
  ...(nextId==='nighthawk'?{shield:undefined,readied:undefined,readiedWeaponId:undefined}:{}),
  ...(afterOil.phaseThree.help?.by===nextId?{help:undefined}:{})}}:{}),web:afterOil.web?{...afterOil.web,checked:[]}:undefined,...{weaponFollowup:undefined},...(nextId==='nighthawk'?{lightAttack:undefined,cleaveUsed:undefined,weaponSlow:undefined,weaponObjectInteractionUsed:false}:{}),groundOil:afterOil.groundOil?.filter(o=>o.ignitedRound===undefined?nextRound<o.expiresRound:nextRound<o.ignitedRound+2||nextRound===o.ignitedRound+2&&next<=o.ignitedTurn!).map(o=>({...o,damagedActorsThisTurn:[]})),...(poisonExpired?{basicPoison:undefined}:{}),...(ammunitionPoisonExpired?{poisonedAmmunition:undefined}:{}),...(objects?{objects}:{}),participants,groundEntries:undefined,turnIndex:next,round:battle.round+(next===0?1:0),log:[...battle.log,actorId+' ended turn']});
 if(!battle.burningCreatures?.includes(nextId)||participants[nextId].deathSaves?.dead||
    (participants[nextId].actorKind==='enemy'&&participants[nextId].hp===0))return advanced;
 const damage=rollBurning();
 if(!Number.isInteger(damage)||damage<1||damage>4)throw Error('Invalid Burning damage roll');
 return damageCompanion(advanced,nextId,damage,'Fire');

}
/** Dousing, submersion and suffocation are environmental events verified by the DM. */
export function extinguishCompanionFire(campaign:Campaign,actorId:string,method:'Roll on ground'|'DM verified'):Campaign{
 const battle=encounter(campaign);
 if(!battle.burningCreatures?.includes(actorId))throw Error('Creature is not Burning');
 let resolved=campaign;
 if(method==='Roll on ground'){
  if(battle.participants[actorId].hp<=0||battle.participants[actorId].conditions.includes('Petrified'))throw Error('Creature cannot roll on the ground');
  resolved=applyCompanionCondition(useCompanionAction(campaign,actorId,'Utilize'),actorId,'Prone');
 }else if(method!=='DM verified')throw Error('Invalid extinguishing method');
 const current=encounter(resolved);
 return save(resolved,{...current,burningCreatures:battle.burningCreatures.filter(id=>id!==actorId),
  log:[...current.log,actorId+' is no longer Burning']});
}

/** 2024 death saves are tracked independently of campaign.character and legacy combat.
 * Natural 20 restores 1 HP; natural 1 causes two failures; other rolls use DC 10.
 */
/** Zero-HP damage follows 2024 death-save failures and massive-damage rules.
 * Damage totals are DM-rolled; a critical hit at zero HP causes two failed saves.
 */
function damagedActor(actor:CompanionEncounter['participants'][string],taken:number,critical=false):CompanionEncounter['participants'][string]{
 const hp=Math.max(0,actor.hp-taken);
 if(hp>0||actor.actorKind==='enemy')return {...actor,hp,concentratingOn:hp===0?undefined:actor.concentratingOn,...(taken>0&&actor.rogueKnockoutDC!==undefined?{rogueKnockoutDC:undefined,rogueKnockoutRounds:undefined,rogueKnockoutSaveResolved:false,conditions:actor.conditions.filter(c=>c!=='Unconscious')}:{})};
 const previous=actor.deathSaves;
 const excess=Math.max(0,taken-actor.hp);
 const instantDeath=taken>0&&excess>=actor.maxHp;
 const failures=Math.min(3,(previous?.failures??0)+(actor.hp===0&&taken>0?(critical?2:1):0));
 const dead=previous?.dead===true||instantDeath||failures>=3;
 return {...actor,hp,rogueKnockoutDC:undefined,rogueKnockoutRounds:undefined,concentratingOn:undefined,conditions:[...new Set([...actor.conditions,'Unconscious' as const])],deathSaves:{successes:previous?.successes??0,failures,stable:!dead&&taken===0&&(previous?.stable??false),dead}};
}
export function resolveCompanionDeathSave(campaign:Campaign,actorId:string,roll:number):Campaign{
 const battle=activeActor(campaign,actorId),actor=battle.participants[actorId];
 if(!Number.isInteger(roll)||roll<1||roll>20||actor.hp!==0||actor.actorKind==='enemy')throw Error('Death saving throw unavailable');
 const current=actor.deathSaves??{successes:0,failures:0,stable:false,dead:false};
 if(current.stable||current.dead)throw Error('Death saves already resolved');
 let successes=current.successes,failures=current.failures,hp=0,stable=false,dead=false;
 if(roll===20){hp=1;successes=0;failures=0;}
 else {if(roll===1)failures+=2;else if(roll>=10)successes++;else failures++;stable=successes>=3;dead=failures>=3;}
 const deathSaves={successes:Math.min(3,successes),failures:Math.min(3,failures),stable,dead};
 return save(campaign,{...battle,participants:{...battle.participants,[actorId]:{...actor,hp,deathSaves:hp>0?undefined:deathSaves,conditions:hp>0?actor.conditions.filter(c=>c!=='Unconscious'):actor.conditions}},log:[...battle.log,actorId+' death save '+roll+': '+(hp>0?'regained 1 HP':dead?'dead':stable?'stable':deathSaves.successes+' successes, '+deathSaves.failures+' failures')]});
}
/** DM-recorded healing resets death saves on regaining HP, never writes to legacy combat. */
/** 2024 stabilize: a creature at zero HP becomes stable without healing.
 * Damage breaks stability; healing restores consciousness as normal.
 */
export function stabilizeCompanion(campaign:Campaign,actorId:string):Campaign{
 const battle=encounter(campaign),actor=battle.participants[actorId];
 if(!actor||actor.actorKind==='enemy'||actor.hp!==0||actor.deathSaves?.dead)throw Error('Cannot stabilize this actor');
 if(actor.deathSaves?.stable)throw Error('Actor is already stable');
 return save(campaign,{...battle,participants:{...battle.participants,[actorId]:{...actor,deathSaves:{successes:0,failures:0,stable:true,dead:false},conditions:[...new Set([...actor.conditions,'Unconscious' as const])]}},log:[...battle.log,actorId+' stabilized at 0 HP']});
}
/** A stable creature can regain 1 HP after 1d4 hours; the DM supplies the
 * elapsed hours and actual 1d4 result rather than an invented roll.
 */
export function recoverStableCompanion(campaign:Campaign,actorId:string,elapsedHours:number,recoveryD4:number):Campaign{
 const battle=encounter(campaign),actor=battle.participants[actorId];
 if(!actor||actor.hp!==0||!actor.deathSaves?.stable||actor.deathSaves.dead||!Number.isInteger(recoveryD4)||recoveryD4<1||recoveryD4>4||!Number.isFinite(elapsedHours)||elapsedHours<recoveryD4)throw Error('Stable recovery requirements not met');
 return healCompanion(campaign,actorId,1);
}
export function healCompanion(campaign:Campaign,actorId:string,amount:number):Campaign{
 const battle=encounter(campaign),actor=battle.participants[actorId];
 if(!actor||!Number.isInteger(amount)||amount<1||amount>1000||actor.deathSaves?.dead)throw Error('Invalid healing');
 const hp=Math.min(actor.maxHp,actor.hp+amount);
 return save(campaign,{...battle,participants:{...battle.participants,[actorId]:{...actor,hp,deathSaves:hp>0?undefined:actor.deathSaves,conditions:hp>0?actor.conditions.filter(c=>c!=='Unconscious'):actor.conditions}},log:[...battle.log,actorId+' healed '+(hp-actor.hp)+' HP']});
}
function resolveTypedCompanionDamage(campaign:Campaign,targetId:string,actor:CompanionEncounter['participants'][string],
 amount:number,type:DamageType,critical=false){
 const battle=encounter(campaign);
 const adjust=(value:number)=>(targetId==='nighthawk'&&battle.mode==='unified')||actor.actorKind==='enemy'||!!battle.phaseThree&&!campaign.subclassActors?.[targetId]
  ?value:adjudicateSubclassActorDamage(campaign,targetId,value,type);
 const resistant=actor.damageResistances?.includes(type)||resistsTemporaryDamage(campaign,targetId,type);
 const vulnerable=actor.damageVulnerabilities?.includes(type);
 const resolveAmount=(value:number)=>{
  const adjusted=adjust(value);
  if(actor.damageImmunities?.includes(type))return 0;
  if(resistant&&vulnerable)return adjusted;
  if(resistant)return Math.floor(adjusted/2);
  if(vulnerable)return adjusted*2;
  return adjusted;
 };
 const base=resolveAmount(amount);
 const ignited=type==='Fire'&&base>0&&!!actor.oilExpires;
 const taken=ignited?resolveAmount(amount+5):base;
 const absorbed=Math.min(actor.temporaryHp??0,taken);
 const zeroed=damagedActor({...actor,temporaryHp:(actor.temporaryHp??0)-absorbed,
  ...(ignited?{oilExpires:undefined}:{})},taken-absorbed,critical);
 const zombie=battle.phaseThree?.scenario.actors.some(a=>a.id===targetId&&a.profile==='zombie');
 // 2024 SRD Undead Fortitude: triggered by DAMAGE taking a living zombie to zero.
 // The die is recorded in the encounter log; never invent a result in DM prose.
 // Additional damage to a zero-HP zombie cannot trigger it again.
 if(zombie&&actor.hp>0&&zeroed.hp===0&&taken>0&&type!=='Radiant'&&!critical){
  const dc=5+taken,die=Math.floor(Math.random()*20)+1;
  const total=die+3;
  const success=total>=dc;
  return {taken,ignited,updated:success?{...zeroed,hp:1,deathSaves:undefined,
   conditions:zeroed.conditions.filter(c=>c!=='Unconscious')}:zeroed,
   undeadFortitude:{die,dc,total,success}};
 }
 return {taken,ignited,updated:zeroed};
}

function applyFiendBlessing(campaign:Campaign,participants:CompanionEncounter['participants'],
 victimId:string,defeated:boolean,killerId?:string):CompanionEncounter['participants']{
 if(!defeated)return participants;
 const victim=participants[victimId];
 if(!victim)return participants;
 let next=participants;
 for(const ally of campaign.partyAllies??[]){
  if(ally.subclassId!=='fiend'||(ally.level??0)<3)continue;
  const warlock=next[ally.id];
  if(!warlock||warlock.hp<=0||warlock.faction===victim.faction)continue;
  if(killerId!==ally.id&&Math.max(Math.abs(warlock.x-victim.x),Math.abs(warlock.y-victim.y))>2)continue;
  const granted=Math.max(warlock.temporaryHp??0,(ally.level??3)+3);
  next={...next,[ally.id]:{...warlock,temporaryHp:granted}};
 }
 return next;
}
export function damageCompanion(campaign:Campaign,targetId:string,amount:number,type:DamageType):Campaign{
 const battle=encounter(campaign),actor=battle.participants[targetId];
 if(!actor||!Number.isInteger(amount)||amount<0||amount>1000)throw Error('Invalid damage target or amount');
 const {taken,ignited,updated,undeadFortitude}=resolveTypedCompanionDamage(campaign,targetId,actor,amount,type);
 const hp=updated.hp;
 const concentrationNote=actor.concentratingOn&&taken>0?' Concentration save required (DC '+companionConcentrationSaveDC(taken)+')'+(hp===0?'; concentration ends at 0 HP':''):'';
 return save(campaign,{...battle,participants:applyFiendBlessing(campaign,{...battle.participants,[targetId]:updated},targetId,actor.hp>0&&updated.hp===0),log:[...battle.log,targetId+' took '+taken+' '+type+' damage'+(ignited?' (oil ignited)':taken===0&&amount>0?' (immune)':taken>amount?' (vulnerable)':taken<amount?' (resisted)':'')+concentrationNote+(undeadFortitude?' Undead Fortitude d20 '+undeadFortitude.die+' +3 vs DC '+undeadFortitude.dc+(undeadFortitude.success?' succeeded; 1 HP remains':' failed'): '')]});
}
export function conditionCompanion(campaign:Campaign,targetId:string,condition:'Charmed'|'Poisoned',auraSourceId?:string):Campaign{
 const battle=encounter(campaign),actor=battle.participants[targetId];
 if(!actor)throw Error('Unknown target');
 const aura=auraSourceId?battle.participants[auraSourceId]:undefined;
 const source=auraSourceId?campaign.subclassActors?.[auraSourceId]:undefined;
 const auraActive=!!source&&source.subclassId==='paladin-devotion'&&source.level>=7&&!!aura&&aura.hp>0;
 const withinDevotionAura=auraActive&&Math.max(Math.abs(aura!.x-actor.x),Math.abs(aura!.y-actor.y))<=2;
 const ownAura=campaign.subclassActors?.[targetId]?.subclassId==='paladin-devotion'&&campaign.subclassActors[targetId].level>=7&&actor.hp>0;
 const permitted=!actor.conditionImmunities?.includes(condition)&&!(condition==='Charmed'&&(withinDevotionAura||ownAura))&&((targetId==='nighthawk'&&battle.mode==='unified')||actor.actorKind==='enemy'||!!battle.phaseThree&&!campaign.subclassActors?.[targetId]||(actor.actorKind==='party'&&!campaign.subclassActors?.[targetId])?true:adjudicateSubclassActorCondition(campaign,targetId,condition,{auraActive:ownAura,withinDevotionAura:ownAura}));
 if(!permitted)return save(campaign,{...battle,log:[...battle.log,targetId+' is immune to '+condition]});
 return save(campaign,{...battle,participants:{...battle.participants,[targetId]:{...actor,conditions:[...new Set([...actor.conditions,condition])]}},log:[...battle.log,targetId+' gained '+condition]});
}
/** Explicitly reconcile Nighthawk encounter HP to the character sheet.
 * This is opt-in to prevent overwriting changes made by the legacy combat prototype.
 */
/** Explicit refresh of verified character speed and maximum HP.
 * Never overwrites encounter damage, action economy or legacy Nighthawk combat.
 */
export function refreshNighthawkEncounterStatistics(campaign:Campaign):Campaign{
 const battle=encounter(campaign),actor=battle.participants.nighthawk,character=campaign.character;
 if(battle.mode!=='unified'||!actor||!character)throw Error('Unified Nighthawk encounter required');
 const speed=effectiveEquipmentSpeed(campaign),maxHp=character.maxHitPoints;
 if(!Number.isInteger(speed)||speed!<0||speed!>120||speed!%5!==0||!Number.isInteger(maxHp)||maxHp!<1||maxHp!>500)throw Error('Invalid verified character statistics');
 if(actor.hp>maxHp!)throw Error('Encounter HP exceeds updated character maximum; reconcile manually');
 return save(campaign,{...battle,participants:{...battle.participants,nighthawk:{...actor,speedFeet:speed!,maxHp:maxHp!}},log:[...battle.log,'Nighthawk refreshed verified speed and maximum HP from character sheet']});
}
export function synchronizeNighthawkHitPoints(campaign:Campaign):Campaign{
 const battle=encounter(campaign),actor=battle.participants.nighthawk;
 if(battle.mode!=='unified'||!actor||!campaign.character)throw Error('No unified Nighthawk to synchronize');
 if(!Number.isInteger(actor.hp)||actor.hp<0||actor.hp>actor.maxHp)throw Error('Invalid encounter hit points');
 if(battle.nighthawkSheetHpSnapshot!==undefined&&campaign.character.currentHitPoints!==undefined&&campaign.character.currentHitPoints!==battle.nighthawkSheetHpSnapshot)throw Error('Character-sheet HP changed since encounter snapshot; reconcile manually');
 return {...campaign,character:{...campaign.character,currentHitPoints:actor.hp},companionEncounter:{...battle,nighthawkSheetHpSnapshot:actor.hp,log:[...battle.log,'Nighthawk HP synchronized to character sheet']},updatedAt:new Date().toISOString()};
}
/** Manually recorded reactions are actor-scoped; the DM adjudicates triggers and effects. */
export function recordCompanionReaction(campaign:Campaign,actorId:string,description:string):Campaign{
 const battle=encounter(campaign),actor=battle.participants[actorId];
 if(!actor||actor.hp<=0)throw Error('Invalid reaction actor');
 if(actor.reactionUsed)throw Error('Reaction already used');
 if(cannotAct(actor))throw Error('Incapacitated actor cannot react');
 if(!description.trim()||description.length>160)throw Error('Reaction requires a short DM description');
 return save(campaign,{...battle,participants:{...battle.participants,[actorId]:{...actor,reactionUsed:true}},log:[...battle.log,actorId+' reaction: '+description.trim()+' (DM adjudicated)']});
}
export type CompanionCondition=CompanionEncounter['participants'][string]['conditions'][number];
/** DM-confirmed condition assignment; automatic immunity is enforced for existing Charmed/Poisoned rules. */
export function applyCompanionCondition(campaign:Campaign,targetId:string,condition:CompanionCondition):Campaign{
 if(condition==='Charmed'||condition==='Poisoned')return conditionCompanion(campaign,targetId,condition);
 const battle=encounter(campaign),actor=battle.participants[targetId];
 if(!actor)throw Error('Unknown condition target');
 if(actor.conditionImmunities?.includes(condition))
  return save(campaign,{...battle,log:[...battle.log,targetId+' is immune to '+condition]});
 const conditions=[...new Set([...actor.conditions,condition])];
 return save(campaign,{...battle,participants:{...battle.participants,[targetId]:{...actor,conditions,...(condition==='Restrained'&&actor.ropeBound?{ropeAddedRestraint:false}:{}),concentratingOn:condition==='Incapacitated'||condition==='Unconscious'||condition==='Stunned'||condition==='Paralyzed'?undefined:actor.concentratingOn}},log:[...battle.log,targetId+' gained '+condition+' (DM adjudicated)']});
}
export function removeCompanionCondition(campaign:Campaign,targetId:string,condition:CompanionCondition):Campaign{
 const tracked=encounter(campaign).participants[targetId];
 if(tracked&&((condition==='Unconscious'&&tracked.rogueKnockoutDC!==undefined)||(condition==='Blinded'&&tracked.rogueObscureUntilTurn!==undefined)))throw Error('Resolve the tracked Rogue strike condition before removing it');
 const battle=encounter(campaign),actor=battle.participants[targetId];
 if(!actor)throw Error('Unknown condition target');
 if(condition==='Restrained'&&actor.ropeBound){
  if(actor.ropeAddedRestraint)throw Error('Resolve the rope binding first');
  return save(campaign,{...battle,participants:{...battle.participants,[targetId]:{...actor,ropeAddedRestraint:true}},
   log:[...battle.log,targetId+' is still restrained by Rope']});
 }
 return save(campaign,{...battle,participants:{...battle.participants,[targetId]:{...actor,conditions:actor.conditions.filter(c=>c!==condition)}},log:[...battle.log,targetId+' ended '+condition+' (DM adjudicated)']});
}
/** Derive only statistics explicitly present on the character sheet; weapon proficiency remains unverified. */
export function nighthawkEncounterStatistics(campaign:Campaign){
 const c=campaign.character;
 if(!c)throw Error('Nighthawk character unavailable');
 return {armorClass:nighthawkEquippedDefense(campaign)?.armorClass??null,speedFeet:effectiveEquipmentSpeed(campaign)??null,proficiencyBonus:c.proficiencyBonus,dexterityModifier:abilityModifier(c.scores.dex),strengthModifier:abilityModifier(effectiveStrength(campaign)??c.scores.str),spellSlots:c.spellSlots?{...c.spellSlots}:null,weaponAttackModifier:null as number|null};
}
/** Uses an explicitly granted bonus action; never assumes all actors have a bonus-action feature. */
export function useCompanionBonusAction(campaign:Campaign,actorId:string,description:string,eligible:boolean):Campaign{
 const battle=activeActor(campaign,actorId),actor=battle.participants[actorId];
 if(!eligible)throw Error('Bonus action requires verified feature eligibility');
 if(actor.hp<=0||actor.bonusActionUsed||cannotAct(actor))throw Error('Bonus action unavailable');
 if(actor.rogueDazeTurns!==undefined&&(actor.rogueDazeChoice==='movement'||actor.movementSpentFeet>0||actor.actionUsed))throw Error('Dazed: choose movement or one action or bonus action');
 if(!description.trim()||description.length>160)throw Error('Bonus action requires a description');
 return save(campaign,{...battle,participants:{...battle.participants,[actorId]:{...actor,bonusActionUsed:true,...(actor.rogueDazeTurns!==undefined?{rogueDazeChoice:'action' as const}:{})}},log:[...battle.log,actorId+' bonus action: '+description.trim()+' (feature eligibility supplied; effect DM adjudicated)']});
}
/** Concentration is actor-scoped. Damage triggers a manual Constitution save, not an invented roll. */
export function setCompanionConcentration(campaign:Campaign,actorId:string,spell:string|null):Campaign{
 const battle=encounter(campaign),actor=battle.participants[actorId];
 if(!actor)throw Error('Unknown concentration actor');
 if(spell!==null&&(!spell.trim()||spell.length>100||actor.hp<=0))throw Error('Invalid concentration spell');
 const updated=actorId==='nighthawk'&&actor.concentratingOn==='Hold Person'&&spell!=='Hold Person'?clearRogueHoldPerson(clearWizardHoldPerson(battle)):battle;
 return save(campaign,{...updated,participants:{...updated.participants,[actorId]:{...updated.participants[actorId],concentratingOn:spell?.trim()??undefined}},log:[...updated.log,actorId+(spell?' concentrating on '+spell:' ended concentration')]});
}
/** A caller-supplied Constitution saving throw total determines concentration outcome.
 * The DM supplies the actual roll and applicable modifiers; no dice are generated.
 */
export function resolveCompanionConcentrationSave(campaign:Campaign,actorId:string,damage:number,saveTotal:number):Campaign{
 const battle=encounter(campaign),actor=battle.participants[actorId];
 if(!actor||!actor.concentratingOn)throw Error('Actor is not concentrating');
 if(!Number.isInteger(saveTotal)||saveTotal<0||saveTotal>100)throw Error('Invalid Constitution save total');
 const dc=companionConcentrationSaveDC(damage);
 const passed=saveTotal>=dc;
 const updated=!passed&&actorId==='nighthawk'&&actor.concentratingOn==='Hold Person'?clearRogueHoldPerson(clearWizardHoldPerson(battle)):battle;
 return save(campaign,{...updated,participants:{...updated.participants,[actorId]:{...updated.participants[actorId],concentratingOn:passed?actor.concentratingOn:undefined}},log:[...updated.log,actorId+' concentration save '+saveTotal+' vs DC '+dc+(passed?' succeeded':' failed; concentration ended')]});
}
export function companionConcentrationSaveDC(damage:number):number{
 if(!Number.isInteger(damage)||damage<0||damage>1000)throw Error('Invalid concentration damage');
 return Math.max(10,Math.floor(damage/2));
}
/** Explicitly recorded inventory quantities, never inferred from class or level. */
export function setCompanionConsumable(campaign:Campaign,actorId:string,item:string,quantity:number):Campaign{
 const battle=encounter(campaign),actor=battle.participants[actorId];
 if(!actor||!item.trim()||item.length>80||!Number.isInteger(quantity)||quantity<0||quantity>999)throw Error('Invalid consumable inventory');
 return save(campaign,{...battle,participants:{...battle.participants,[actorId]:{...actor,consumables:{...actor.consumables,[item.trim()]:quantity}}},log:[...battle.log,actorId+' inventory: '+item.trim()+' = '+quantity]});
}
export function spendCompanionConsumable(campaign:Campaign,actorId:string,item:string):Campaign{
 const battle=activeActor(campaign,actorId),actor=battle.participants[actorId];
 if(!Object.hasOwn(actor.consumables??{},item)||(actor.consumables?.[item]??0)<1)throw Error('Consumable unavailable');
 return save(campaign,{...battle,participants:{...battle.participants,[actorId]:{...actor,consumables:{...actor.consumables,[item]:(actor.consumables?.[item]??0)-1}}},log:[...battle.log,actorId+' consumed '+item+' (item effect DM adjudicated)']});
}
/** Character-sheet level-one slots are authoritative. Spending is opt-in and does not touch legacy combat. */
/** Read-only inventory bridge. Campaign inventory is never duplicated or consumed implicitly. */
/** Display authoritative catalog weapon and armor references only when recorded in campaign inventory.
 * A carried weapon is not necessarily equipped; no attack proficiency or AC is inferred.
 */
/** Equip only items verified as owned in the campaign and present in the builder catalog.
 * Never assumes a carried weapon is equipped; legacy character AC remains authoritative.
 */
export function setNighthawkEncounterLoadout(campaign:Campaign,slot:EquipmentSlot,itemId:string):Campaign{
 const battle=encounter(campaign);
 if(battle.mode!=='unified'||!battle.participants.nighthawk)throw Error('Unified Nighthawk encounter required');
 const item=ITEMS.find(entry=>entry.id===itemId);
 const category=slot==='weaponId'||slot==='offhandWeaponId'?'weapon':slot==='armorId'?'armor':'shield';
 if(!item||item.category!==category)throw Error('Invalid equipment category');
 const owned=(campaign.inventoryLedger?.gear??[]).some(entry=>entry.name.toLowerCase()===item.name.toLowerCase()&&entry.quantity>0)||(!campaign.characterIdentity&&item.id==='dagger'&&(campaign.equipment?.daggers??0)>0);
 if(!owned)throw Error('Item is not verified in campaign inventory');
 const next={...campaign,encounterLoadout:{...campaign.encounterLoadout,[slot]:itemId}};
 validateEquipmentHands(campaign,next.encounterLoadout);
 const actor=battle.participants.nighthawk;
 return save(next,{...battle,participants:{...battle.participants,nighthawk:{...actor,speedFeet:effectiveEquipmentSpeed(next)??actor.speedFeet}},log:[...battle.log,'Verified equipment equipped: '+item.name]});
}
type EquipmentSlot = 'weaponId' | 'offhandWeaponId' | 'armorId' | 'shieldId';

export function setPlayerLoadout(campaign:Campaign,slot:EquipmentSlot,itemId:string):Campaign {
 if(!campaign.characterIdentity||!campaign.character)throw Error('An imported character is required.');
 if(campaign.companionEncounter?.status==='active'||campaign.combat&&campaign.combat.status!=='completed')throw Error('Change this equipment outside combat.');
 const loadout={...campaign.encounterLoadout,[slot]:itemId};
 if(itemId){
  const reference=nighthawkEquipmentReferences(campaign).items.find(item=>item.id===itemId);
  const category=slot==='weaponId'||slot==='offhandWeaponId'?'weapon':slot==='armorId'?'armor':'shield';
  if(!reference||reference.category!==category)throw Error('The item must be owned and fit this equipment slot.');
 }
 validateEquipmentHands(campaign,loadout);
 return {...campaign,encounterLoadout:loadout};
}

function validateEquipmentHands(campaign:Campaign,loadout:NonNullable<Campaign['encounterLoadout']>):void {
 const weapon=ITEMS.find(item=>item.id===loadout.weaponId);
 if(loadout.shieldId&&(weapon?.properties?.includes('Two-Handed')||weapon?.properties?.includes('Two-Handed unless mounted')))throw Error('Unequip the shield or two-handed weapon first.');
 if(ownedMagicWearables(campaign).some(item=>item.worn&&item.id.startsWith('wand-'))&&
  ((weapon?.properties?.includes('Two-Handed')||weapon?.properties?.includes('Two-Handed unless mounted'))||weapon&&loadout.shieldId))throw Error('Put away the wand first.');
 if(loadout.offhandWeaponId){
  const offhand=ITEMS.find(item=>item.id===loadout.offhandWeaponId);
  if(loadout.shieldId||!weapon?.properties?.includes('Light')||!offhand?.properties?.includes('Light'))throw Error('A second weapon requires two Light weapons and an available hand.');
  if(offhand.id===weapon.id&&(campaign.inventoryLedger?.gear.find(row=>row.name===weapon.name)?.quantity??0)<2)throw Error('Two copies are required to equip this weapon in both hands.');
  if(ownedMagicWearables(campaign).some(item=>item.worn&&item.id.startsWith('wand-')))throw Error('Put away the wand first.');
 }

}

/** Derive equipped attacks from the saved class profile and shared equipment catalog.
 * Dice are supplied by the caller; missing identity retains the legacy Rogue profile.
 */
export function nighthawkEquippedAttack(campaign:Campaign,id=campaign.encounterLoadout?.weaponId){
 const character=campaign.character;
 const item=ITEMS.find(entry=>entry.id===id&&entry.category==='weapon');
 if(!character||!item||!item.damage)return null;
 const owned=(campaign.inventoryLedger?.gear??[]).some(entry=>entry.quantity>0&&entry.name.toLowerCase()===item.name.toLowerCase())||(!campaign.characterIdentity&&item.id==='dagger'&&(campaign.equipment?.daggers??0)>0);
 if(!owned)return null;
 const finesse=item.properties?.includes('Finesse');
 const ranged=weaponAttackProfile(item).rangedWeapon;
 const dex=abilityModifier(character.scores.dex),str=abilityModifier(effectiveStrength(campaign)??character.scores.str);
 const abilityModifierUsed=finesse?Math.max(str,dex):ranged?dex:str;
 // Explicit imported proficiencies take precedence over the legacy fallback.
 const classId=campaign.characterIdentity?.classId??character.classId;
 const proficiencies=character.weaponProficiencies??(classId?classSummary(classId)?.weapons??[]:['Simple','Martial (Finesse or Light)']);
 const trained=proficiencies.includes(item.name)||proficiencies.includes(item.weaponGroup==='simple'?'Simple':'Martial')||(item.weaponGroup==='martial'&&((proficiencies.includes('Martial Light')&&!!item.properties?.includes('Light'))||(proficiencies.includes('Martial (Finesse or Light)')&&!!item.properties?.some(p=>p==='Finesse'||p==='Light'))));
 return {weaponId:item.id,name:item.name,damageDice:item.damage,attackModifier:abilityModifierUsed+(trained?character.proficiencyBonus:0),damageModifier:abilityModifierUsed,proficient:trained,ability:finesse?(dex>=str?'Dexterity':'Strength'):ranged?'Dexterity':'Strength'};
}
/** Armor class is computed from explicitly equipped, owned and catalogued gear.
 * If no verified armor is equipped, preserve the character sheet AC as the source.
 */
export function nighthawkEquippedDefense(campaign:Campaign){
 const character=campaign.character;
 if(!character)return null;
 const armor=ITEMS.find(item=>item.id===campaign.encounterLoadout?.armorId&&item.category==='armor');
 const shield=ITEMS.find(item=>item.id===campaign.encounterLoadout?.shieldId&&item.category==='shield');
 const owned=(name:string)=>(campaign.inventoryLedger?.gear??[]).some(g=>g.quantity>0&&g.name.toLowerCase()===name.toLowerCase());
 const validArmor=armor&&owned(armor.name)?armor:null;
 const validShield=shield&&owned(shield.name)?shield:null;
 const protection=magicProtectionBonus(campaign);
 if(!validArmor&&campaign.encounterLoadout?.armorId!==''&&!validShield)return {armorClass:character.armorClass===undefined?null:character.armorClass+protection,source:'character-sheet' as const};
 const dex=abilityModifier(character.scores.dex);
 const classId=campaign.characterIdentity?.classId??character.classId;
 const trainedShield=validShield&&(!classId||classSummary(classId)?.armor.includes('Shields'));
 const unarmoredBonus=classId==='barbarian'?abilityModifier(character.scores.con):classId==='monk'&&!validShield?abilityModifier(character.scores.wis):0;
 const armorClass=(validArmor?
  validArmor.baseAC!+(validArmor.armorGroup==='Heavy'?0:Math.min(dex,validArmor.dexCap??99)):
  10+dex+unarmoredBonus)+(trainedShield?2:0)+protection;
 return {armorClass,source:'verified-loadout' as const};
}
export function nighthawkEquipmentReferences(campaign:Campaign){
 const names=new Set((campaign.inventoryLedger?.gear??[]).filter(g=>g.quantity>0).map(g=>g.name.toLowerCase()));
 if(!campaign.characterIdentity&&(campaign.equipment?.daggers??0)>0)names.add('dagger');
 return {armorClass:campaign.character?.armorClass??null,items:ITEMS.filter(item=>(item.category==='weapon'||item.category==='armor'||item.category==='shield')&&names.has(item.name.toLowerCase())).map(item=>({id:item.id,name:item.name,category:item.category,damage:item.damage??null,properties:item.properties??[],baseAC:item.baseAC??null})),equippedWeapon:campaign.encounterLoadout?.weaponId??null,equippedArmor:campaign.encounterLoadout?.armorId??null,equippedShield:campaign.encounterLoadout?.shieldId??null};
}
export function nighthawkEncounterInventory(campaign:Campaign){
 const gear=(campaign.inventoryLedger?.gear??[]).filter(item=>Number.isInteger(item.quantity)&&item.quantity>=0).map(item=>({name:item.name,quantity:item.quantity}));
 const quantity=(name:string,fallback:number|undefined)=>campaign.characterIdentity?gear.find(i=>i.name===name)?.quantity??0:fallback??null;
 return {gear,ammunition:{arrows:quantity('Arrows',campaign.equipment?.arrows)},weapons:{daggers:quantity('Dagger',campaign.equipment?.daggers)},supplies:{caltrops:quantity('Caltrops',campaign.equipment?.caltrops),ballBearings:quantity('Ball Bearings',campaign.equipment?.ballBearings)},authoritativeSource:'campaign' as const};
}
/** Explicit campaign-authoritative inventory expenditure. Never touches prototype combat.
 * This records consumption only; any attack or item action must be adjudicated separately.
 */
export function spendUnifiedNighthawkInventory(campaign:Campaign,item:string,quantity=1):Campaign{
 const battle=encounter(campaign);
 if(battle.mode!=='unified'||!battle.participants.nighthawk)throw Error('Unified Nighthawk encounter required');
 if(!Number.isInteger(quantity)||quantity<1||quantity>100||!item.trim())throw Error('Invalid inventory expenditure');
 const aliases:Record<string,string>={arrows:'Arrows',daggers:'Dagger',caltrops:'Caltrops',ballBearings:'Ball Bearings'};
 const name=campaign.characterIdentity?(aliases[item.trim()]??item.trim()):item.trim();
 const equipmentKey=({arrows:'arrows',daggers:'daggers',caltrops:'caltrops',ballBearings:'ballBearings'} as Record<string,'arrows'|'daggers'|'caltrops'|'ballBearings'>)[name];
 if(equipmentKey){
  const available=campaign.equipment?.[equipmentKey];
  if(available===undefined||available<quantity)throw Error('Insufficient campaign equipment');
  return {...save(campaign,{...battle,log:[...battle.log,'Nighthawk spent '+quantity+' '+name+' from campaign equipment']}),equipment:{...campaign.equipment!,[equipmentKey]:available-quantity}};
 }
 const gear=campaign.inventoryLedger?.gear;
 const index=gear?.findIndex(entry=>entry.name===name);
 if(index===undefined||index<0||!gear||gear[index].quantity<quantity)throw Error('Insufficient campaign inventory');
 return {...save(campaign,{...battle,log:[...battle.log,'Nighthawk spent '+quantity+' '+name+' from campaign inventory']}),inventoryLedger:{...campaign.inventoryLedger!,gear:gear.map((entry,i)=>i===index?{...entry,quantity:entry.quantity-quantity}:entry)}};
}
export function spendUnifiedNighthawkSpellSlot(campaign:Campaign,spell:string,slotLevel:1|2=1):Campaign{
 requireArmorSpellcasting(campaign);
 const battle=activeActor(campaign,'nighthawk'),actor=battle.participants.nighthawk;
 const character=campaign.character,slots=character?.spellSlots;
 if(battle.mode!=='unified'||!character||!slots)throw Error('Nighthawk has no verified level-one spell slots');
 if(!spell.trim()||spell.length>100||!character.preparedSpells?.includes(spell.trim()))throw Error('Spell is not prepared');
 if(actor.hp<=0||actor.actionUsed||cannotAct(actor))throw Error('Spell action unavailable');
 const isWizard=campaign.characterIdentity?.classId==='wizard';const knownLevel=(WIZARD_LEVEL2_SPELLS as readonly string[]).includes(spell)?2:SPELLS.find(sp=>sp.name===spell)?.level??1;
 if(slotLevel===2&&(!isWizard||knownLevel>2))throw Error('Second-level slots require an eligible Wizard spell');
 if(slotLevel<knownLevel)throw Error('Spell requires a higher-level slot');
 const max=slotLevel===2?slots.level2??0:slots.level1,used=slotLevel===2?slots.usedLevel2??0:slots.usedLevel1;
 if(!Number.isInteger(max)||!Number.isInteger(used)||used>=max||used<0)throw Error('No spell slots of the selected level remaining');
 return {...save(campaign,{...battle,participants:{...battle.participants,nighthawk:{...actor,actionUsed:true}},log:[...battle.log,(campaign.characterIdentity?.classId==='warlock'?'Warlock expended rank '+(campaign.importedWarlockPactSlotLevel??1)+' Pact Magic slot for ':(isWizard?'Wizard expended level-'+slotLevel+' slot for ':'Nighthawk expended level-one slot for '))+spell.trim()+' (spell effect DM adjudicated)']}),character:{...character,spellSlots:{...slots,...(slotLevel===2?{usedLevel2:(slots.usedLevel2??0)+1}:{usedLevel1:slots.usedLevel1+1})}}};
}
/** Deterministic opportunity attack from an explicitly verified leaving-reach event.
 * Melee range, target AC and damage are supplied by the DM. No dice are generated.
 */
export function resolveCompanionOpportunityAttack(campaign:Campaign,attackerId:string,targetId:string,roll:number,modifier:number,targetAC:number,damage:number,damageModifier:number,damageType:DamageType,readied=false,verifiedWeaponId?:string):Campaign{
 const battle=encounter(campaign),attacker=battle.participants[attackerId],target=battle.participants[targetId];
 if(!attacker||!target||attackerId===targetId||attacker.hp<=0||target.hp<=0||attacker.reactionUsed||cannotAct(attacker))throw Error('Opportunity reaction unavailable');
 if(!Number.isInteger(roll)||roll<1||roll>20||![modifier,targetAC,damage,damageModifier].every(Number.isInteger)||targetAC<1||damage<0)throw Error('Invalid opportunity attack adjudication');
 if(readied&&battle.phaseThree?.pendingReady?.target!==targetId)throw Error('Readied attack trigger is unavailable.');
 if(!readied&&target.disengaged)throw Error('Disengage prevents opportunity attack');
 if(battle.pendingOpportunity&&(!battle.pendingOpportunity.attackerIds.includes(attackerId)||battle.pendingOpportunity.moverId!==targetId))throw Error('Attacker not in pending opportunity candidates');
 if(!companionLineOfSight(battle,attacker,target)&&!battle.pendingOpportunity)throw Error('Opportunity target not visible');
 const hit=roll===20||(roll!==1&&roll+modifier>=targetAC);
 const raw=hit?Math.max(0,damage+damageModifier):0;
 const {taken,updated}=resolveTypedCompanionDamage(campaign,targetId,target,raw,damageType,roll===20);
 // A weapon's mastery is available when a creature attacks with the weapon,
 // including a Reaction. Apply the same tracked results as an Attack action;
 // don't grant an extra Attack-action weapon draw or spend an extra Action.
 const item=attackerId==='nighthawk'&&battle.mode==='unified'&&campaign.characterIdentity&&verifiedWeaponId?
  ITEMS.find(entry=>entry.id===verifiedWeaponId&&entry.category==='weapon'):undefined;
 const mastery=item?trainedWeaponMastery(campaign,item):undefined;
 let finalTarget=updated,finalDamage=taken;
 if(mastery==='Graze'&&!hit){
  const ability=nighthawkEquippedAttack(campaign,item!.id)?.damageModifier??0;
  const grazed=resolveTypedCompanionDamage(campaign,targetId,target,Math.max(0,ability),damageType);
  finalTarget=grazed.updated;finalDamage=grazed.taken;
 }
 const slow={...battle.weaponSlow};
 if(mastery==='Slow'&&hit&&taken>0&&!Object.hasOwn(slow,targetId)){
  slow[targetId]=target.speedFeet;
  finalTarget={...finalTarget,speedFeet:Math.max(0,target.speedFeet-10)};
 }
 const sap={...battle.weaponSap};
 if(sap[attackerId])delete sap[attackerId];
 if(mastery==='Sap'&&hit)sap[targetId]={round:battle.round,turnIndex:battle.turnIndex};
 const vex=mastery==='Vex'&&hit&&taken>0?{target:targetId,round:battle.round}:battle.weaponVex;
 const followup:CompanionEncounter['weaponFollowup']=mastery&&(hit&&item)&&
  (mastery==='Topple'||mastery==='Push'||mastery==='Cleave'&&!battle.cleaveUsed)?
  {kind:mastery,weaponId:item.id,targetId,reaction:true as const}:battle.weaponFollowup;
 return save(campaign,{...battle,weaponSap:sap,weaponVex:vex,weaponSlow:slow,weaponFollowup:followup,...(readied&&battle.phaseThree?{phaseThree:{...battle.phaseThree,pendingReady:undefined,readied:undefined,readiedWeaponId:undefined}}:{}),pendingOpportunity:battle.pendingOpportunity?.destination?{...battle.pendingOpportunity,attackerIds:battle.pendingOpportunity.attackerIds.filter(id=>id!==attackerId)}:battle.pendingOpportunity&&battle.pendingOpportunity.attackerIds.some(id=>id!==attackerId)?{...battle.pendingOpportunity,attackerIds:battle.pendingOpportunity.attackerIds.filter(id=>id!==attackerId)}:undefined,participants:{...battle.participants,[attackerId]:{...attacker,reactionUsed:true},[targetId]:finalTarget},log:[...battle.log,attackerId+(readied?' readied attack':' opportunity attack')+' vs '+targetId+': '+(hit?'hit for '+finalDamage:mastery==='Graze'?'miss, Graze for '+finalDamage:'miss')+(mastery?' ['+mastery+']':'')+' (DM verified reach trigger)']});
}
export function finishCompanionEncounter(campaign:Campaign):Campaign{
 const battle=encounter(campaign);
 const synced=battle.mode==='unified'?synchronizeNighthawkHitPoints(campaign):campaign;
 const player=battle.participants.nighthawk;
 const cleaned=clearWizardHoldPerson(synced.companionEncounter!);
 return save({...synced,character:synced.character&&player?{...synced.character,conditions:[...player.conditions],deathSaves:player.deathSaves}:synced.character},{...cleaned,participants:{...cleaned.participants,nighthawk:cleaned.participants.nighthawk?{...cleaned.participants.nighthawk,concentratingOn:undefined}:cleaned.participants.nighthawk},status:'completed',log:[...cleaned.log,'Companion encounter completed; player state saved']});
}

/** A DM-verified, ability-score-free target. Positions do not define map obstacles. */
export function addCompanionObject(campaign:Campaign,id:string,x:number,y:number,hp:number):Campaign{
 const battle=encounter(campaign);
 const name=id.trim();
 if(battle.mode!=='unified'||!name||name.length>60||Object.hasOwn(battle.participants,name)||
    Object.hasOwn(battle.objects??{},name)||name in Object.prototype||
    !valid({x,y})||!Number.isInteger(hp)||hp<1||hp>1000)throw Error('Invalid encounter object');
 return save(campaign,{...battle,objects:{...battle.objects,[name]:{x,y,hp}},log:[...battle.log,name+' added as an object']});
}

/** The amount is DM-verified after applying any object material traits. */
export function recordCompanionObjectFire(campaign:Campaign,id:string,amount:number):Campaign{
 const battle=encounter(campaign),object=Object.hasOwn(battle.objects??{},id)?battle.objects?.[id]:undefined;
 if(!object||object.hp<=0||!Number.isInteger(amount)||amount<1||amount>1000)throw Error('Invalid verified object fire damage');
 const taken=amount+(object.oilExpires?5:0);
 return save(campaign,{...battle,objects:{...battle.objects,[id]:{...object,hp:Math.max(0,object.hp-taken),oilExpires:undefined}},
  log:[...battle.log,id+' took '+taken+' Fire damage'+(object.oilExpires?' (oil ignited)':'')]});
}

/** Creature targets supported by the current single-attack encounter flow. */
export function thrownConsumableTargets(campaign: Campaign, requiresSight=true,includeObjects=false): string[] {
 const battle = campaign.companionEncounter;
 const actor = battle?.participants.nighthawk;
 const level = campaign.character?.level;
 if (battle?.status !== 'active' || battle.mode !== 'unified' ||
     battle.order[battle.turnIndex] !== 'nighthawk' || !actor || actor.actionUsed ||
     actor.hp <= 0 || cannotAct(actor) || requiresSight && actor.conditions.includes('Blinded') ||
     !level || !campaign.characterIdentity ||
     battle.pendingOpportunity?.attackerIds.length) return [];
 const targetsWithinReach=(target:Cell)=>Math.max(Math.abs(actor.x-target.x),Math.abs(actor.y-target.y))<=4&&companionLineOfSight(battle,actor,target);
 const creatures=Object.entries(battle.participants).filter(([id, target]) =>
  id !== 'nighthawk' && (target.actorKind === 'enemy' || !!campaign.subclassActors?.[id]) &&
  !target.deathSaves?.dead && (target.hp > 0 || target.conditions.includes('Unconscious')) &&
  (!requiresSight || !target.conditions.includes('Invisible') &&
   (!target.rogueHidden || target.rogueDetectedBy?.includes('nighthawk'))) &&
  targetsWithinReach(target)
 ).map(([id]) => id);
 const objects=includeObjects?Object.entries(battle.objects??{}).filter(([,object])=>object.hp>0&&targetsWithinReach(object)).map(([id])=>id):[];
 return [...creatures,...objects];
}

export type HolyWaterTargetType = 'Fiend' | 'Undead' | 'Other';

export function throwConsumable(campaign: Campaign, name: 'Acid' | 'Holy Water' | 'Alchemist’s Fire' | 'Oil', targetId: string,
 saveTotal: number, damage: number, targetType?: HolyWaterTargetType): Campaign {
 if (!thrownConsumableTargets(campaign,name!=='Oil',name==='Acid'||name==='Oil').includes(targetId)) throw Error(name+' requires an eligible target within 20 feet and an available attack');
 if (name === 'Holy Water' && targetType !== 'Fiend' && targetType !== 'Undead' && targetType !== 'Other')
  throw Error('Holy Water requires a DM-verified creature type');
 const dealsDamage = name !== 'Oil' && (name !== 'Holy Water' || targetType !== 'Other');
 const fire = name === 'Alchemist’s Fire';
 if (!Number.isInteger(saveTotal) || saveTotal < -20 || saveTotal > 100 ||
     (dealsDamage && (!Number.isInteger(damage) || damage < (fire ? 1 : 2) || damage > (fire ? 4 : name === 'Acid' ? 12 : 16))))
  throw Error('Invalid verified '+name+' rolls');
 const battle = encounter(campaign);
 const actor = battle.participants.nighthawk;
 const target = battle.participants[targetId];
 const character = campaign.character!;
 const dc = 8 + abilityModifier(character.scores.dex) + character.proficiencyBonus;
 const object=Object.hasOwn(battle.objects??{},targetId)?battle.objects?.[targetId]:undefined;
 const automaticFailure = !!object || target.conditions.some(condition =>
  ['Paralyzed', 'Petrified', 'Stunned', 'Unconscious'].includes(condition));
 const resisted = !automaticFailure && saveTotal >= dc;
 const used = save(campaign, {
  ...battle,
  participants: {...battle.participants, nighthawk: {
   ...actor, actionUsed: true, rogueHidden: false,
   ...(actor.rogueDazeTurns !== undefined ? {rogueDazeChoice: 'action' as const} : {}),
  }},
  log: [...battle.log, `${name}: ${targetId}${targetType ? ' (DM-verified '+targetType+')' : ''} ${resisted ? 'passed' : 'failed'} Dexterity save against DC ${dc}`],
 });
 if(resisted)return used;
 if(object){
  const current=encounter(used);
  const updated=name==='Oil'?{...object,oilExpires:{round:battle.round+10,turnIndex:battle.turnIndex}}
   :{...object,hp:Math.max(0,object.hp-damage)};
  return save(used,{...current,objects:{...current.objects,[targetId]:updated},
   log:[...current.log,name==='Oil'?targetId+' was coated in Oil':targetId+' took '+damage+' Acid damage']});
 }
 if(name==='Oil'){
  const current=encounter(used);
  return save(used,{...current,participants:{...current.participants,[targetId]:{
   ...target,oilExpires:{round:battle.round+10,turnIndex:battle.turnIndex},
  }},log:[...current.log,targetId+' was coated in Oil']});
 }
 if(!dealsDamage)return used;
 const damaged=damageCompanion(used,targetId,damage,fire?'Fire':name==='Acid'?'Acid':'Radiant');
 if(!fire)return damaged;
 const current=encounter(damaged);
 return save(damaged,{...current,burningCreatures:[...new Set([...(current.burningCreatures??[]),targetId])],
  log:[...current.log,targetId+' is Burning']});
}

/** DM-verified ignition of an existing oil slick; no implicit ignition from unrelated damage. */
export function igniteGroundOil(campaign:Campaign,id:string):Campaign{
 const battle=encounter(campaign);
 if(battle.status!=='active'||battle.mode!=='unified')throw Error('Ground Oil requires unified combat');
 const slick=battle.groundOil?.find(o=>o.id===id);
 if(!slick||slick.ignitedRound!==undefined||battle.round>=slick.expiresRound)throw Error('No unignited ground Oil remains');
 return save(campaign,{...battle,groundOil:battle.groundOil!.map(o=>o.id===id?{...o,ignitedRound:battle.round,ignitedTurn:battle.turnIndex}:o),log:[...battle.log,'DM verified ignition of ground Oil '+id]});
}

export function basicPoisonWeapon(campaign:Campaign){
 const equipped=nighthawkEquippedAttack(campaign);
 const item=ITEMS.find(item=>item.id===equipped?.weaponId);
 if(!item?.damage||!/piercing|slashing/i.test(item.damage)||
    item.properties?.some(property=>property.startsWith('Ammunition')))return undefined;
 const quantity=(campaign.inventoryLedger?.gear??[]).filter(gear=>gear.name===item.name).reduce((sum,gear)=>sum+gear.quantity,0);
 return quantity===1?item:undefined;
}

/** Manual d20 and damage dice inputs; no automatic attack modifiers or dice invented. */
export function companionAttackRollMode(campaign:Campaign,attackerId:string,targetId:string,verifiedWeaponId?:string,thrown=false,normalRange?:number){
 const battle=encounter(campaign),attacker=battle.participants[attackerId],target=battle.participants[targetId];
 if(!attacker||!target)throw Error('Unknown attack participant');
 const distanceFeet=Math.max(Math.abs(attacker.x-target.x),Math.abs(attacker.y-target.y))*5;
 const vex=attackerId==='nighthawk'&&battle.weaponVex?.target===targetId&&battle.round<=battle.weaponVex.round+1;
 const help=battle.phaseThree?.help;
 const helped=help?.target===targetId&&help.by!==attackerId&&battle.participants[help.by]?.faction===attacker.faction;
 const guided=battle.phaseThree?.guidedTarget;
 const guidedAttack=guided?.id===targetId&&battle.round<=guided.expiresRound;
 const attackAdvantage=!!battle.phaseThree?.actors[targetId]?.recklessAttack||attackerId==='nighthawk'&&battle.luckyAttack===true||!!battle.phaseThree&&!companionCanSee(battle,target,attacker)||helped||guidedAttack||vex||((attackerId==='nighthawk'||battle.phaseThree)&&(attacker.rogueSteadyAim||(attacker.rogueHidden&&!(attacker.rogueDetectedBy??[]).includes(targetId))))||attacker.conditions.includes('Invisible')||target.conditions.some(c=>['Blinded','Paralyzed','Restrained','Stunned','Unconscious'].includes(c))||(target.conditions.includes('Prone')&&distanceFeet<=5);
 const verifiedWeapon=attackerId==='nighthawk'&&campaign.characterIdentity?ITEMS.find(item=>item.id===verifiedWeaponId):undefined;
 const equipmentDisadvantage=verifiedWeapon?verifiedWeaponDisadvantage(campaign,battle,verifiedWeapon,targetId,thrown):false;
 const untrained=attackerId==='nighthawk'&&!!verifiedWeaponId&&armorEffects(campaign).untrainedArmor;
 const sap=battle.weaponSap?.[attackerId];
 const sapped=!!sap&&(battle.round===sap.round||battle.round===sap.round+1&&battle.turnIndex<sap.turnIndex);
 const grapple=battle.phaseThree?.grapples?.[attackerId];
 const attackDisadvantage=!!battle.phaseThree?.actors[attackerId]?.mocked||targetId==='nighthawk'&&battle.luckyDefenseArmed===true&&attackerId!=='nighthawk'||!!battle.phaseThree&&!companionCanSee(battle,attacker,target)||!!grapple&&grapple.by!==targetId||equipmentDisadvantage||normalRange!==undefined&&(distanceFeet>normalRange||distanceFeet<=5)||untrained||sapped||target.dodging||(target.rogueHidden&&!(target.rogueDetectedBy??[]).includes(attackerId))||target.conditions.includes('Invisible')||attacker.conditions.some(c=>['Poisoned','Blinded','Restrained'].includes(c))||(target.conditions.includes('Prone')&&distanceFeet>5);
 return {distanceFeet,vex,helped,verifiedWeapon,sap,attackAdvantage,attackDisadvantage};
}

export function attackCompanion(campaign:Campaign,attackerId:string,targetId:string,roll:number,attackModifier:number,targetAC:number,damageRoll:number,damageModifier:number,damageType:DamageType,rangeFeet?:number,secondD20?:number,elvenAccuracyReroll?:number,verifiedWeaponId?:string,rollPoison=()=>Math.floor(Math.random()*4)+1,ammunitionPoisonName?:string,attackMode?:'weapon'|'thrown'|'light-bonus'|'light-nick'|'dual-wielder'|'cleave',normalRange?:number,extraThrown=false):Campaign{
 const reactionCleave=attackMode==='cleave'&&attackerId==='nighthawk'&&
  !!campaign.companionEncounter?.weaponFollowup?.reaction;
 let battle=reactionCleave?encounter(campaign):activeActor(campaign,attackerId);
 const attacker=battle.participants[attackerId],target=battle.participants[targetId];
 if(!target||attackerId===targetId||attacker.hp<=0||(target.hp<=0&&(!target.conditions.includes('Unconscious')||target.deathSaves?.dead)))throw Error('Invalid attacker or target');
 const lightExtra=attackMode==='light-bonus'||attackMode==='light-nick'||attackMode==='dual-wielder';
 if(lightExtra)verifyLightAttack(campaign,battle,verifiedWeaponId,attackMode as 'light-bonus'|'light-nick'|'dual-wielder',extraThrown);
 else if(attackMode==='cleave')verifyCleave(campaign,battle,targetId,verifiedWeaponId);
 else if(attacker.actionUsed&&!((attacker.actorKind==='enemy'||attacker.actorKind==='party')&&battle.phaseThree?.actors[attackerId]?.npcExtraAttackAvailable)&&!(battle.phaseThree&&attackerId==='nighthawk'&&verifiedWeaponId&&attacker.primaryAttacks&&attacker.primaryAttacks<primaryAttackLimit(campaign)&&
  !ITEMS.find(item=>item.id===verifiedWeaponId)?.properties?.includes('Loading')))throw Error('Action already used this turn');
 if(attacker.rogueDazeTurns!==undefined&&(attacker.rogueDazeChoice==='movement'||attacker.movementSpentFeet>0||attacker.bonusActionUsed))throw Error('Dazed: choose movement or one action or bonus action');
 if(cannotAct(attacker))throw Error('Condition prevents action');
 const physicalMap=battle.phaseThree?.scenario.battlefield;
 if(physicalMap){const cover=battlefieldCover(physicalMap,attacker,target);if(cover==='total')throw Error('Target has total cover.');targetAC+=cover;}
 else if((battle.cover??[]).some(p=>p.x===target.x&&p.y===target.y)){
  if(!battle.phaseThree)throw Error('Target has annotated cover: DM must supply adjusted AC and clear cover annotation before attack');
  targetAC+=2;
 }
 if(battle.phaseThree?.shield&&targetId==='nighthawk')targetAC+=5;
 if(!companionLineOfSight(battle,attacker,target))throw Error('Line of sight blocked by map obstacle');
 const {distanceFeet,vex,helped,verifiedWeapon,sap,attackAdvantage,attackDisadvantage}=companionAttackRollMode(campaign,attackerId,targetId,attackMode?verifiedWeaponId:undefined,attackMode==='thrown'||extraThrown,normalRange);
 if(attackAdvantage!==attackDisadvantage&&secondD20===undefined)throw Error(target.dodging?'Dodge requires a second d20 for disadvantage':'Advantage or disadvantage requires a second d20');
 if(secondD20!==undefined&&(!Number.isInteger(secondD20)||secondD20<1||secondD20>20))throw Error('Invalid second d20');
 if(rangeFeet!==undefined){if(!Number.isInteger(rangeFeet)||rangeFeet<5||rangeFeet>1000||rangeFeet%5!==0)throw Error('Invalid attack range');const distance=Math.max(Math.abs(attacker.x-target.x),Math.abs(attacker.y-target.y))*5;if(distance>rangeFeet)throw Error('Target outside declared attack range');}
 if(!Number.isInteger(roll)||roll<1||roll>20||!Number.isInteger(attackModifier)||attackModifier< -20||attackModifier>30||!Number.isInteger(targetAC)||targetAC<1||targetAC>40||!Number.isInteger(damageRoll)||damageRoll<0||damageRoll>1000||!Number.isInteger(damageModifier)||damageModifier< -20||damageModifier>30)throw Error('Invalid attack inputs');
 if(battle.phaseThree?.guidedTarget?.id===targetId&&battle.round<=battle.phaseThree.guidedTarget.expiresRound)
  battle={...battle,phaseThree:{...battle.phaseThree,guidedTarget:undefined}};
 const elvenEligible=attackerId==='nighthawk'&&battle.mode==='unified'&&!!campaign.characterIdentity&&campaign.importedEarnedFeats?.some(f=>f.name==='Elven Accuracy'&&f.legacyApproved&&f.level<=(campaign.character?.level??0))===true&&['Dexterity','Intelligence','Wisdom','Charisma'].includes(nighthawkEquippedAttack(campaign)?.ability??'')&&attackAdvantage&&!attackDisadvantage;
 if(elvenAccuracyReroll!==undefined&&(!elvenEligible||secondD20===undefined||!Number.isInteger(elvenAccuracyReroll)||elvenAccuracyReroll<1||elvenAccuracyReroll>20))throw Error('Elven Accuracy reroll requires an earned approved feat, eligible ability and uncancelled advantage');
 // Resolve the protected attack once across normal, opportunity and readied attack paths.
 // A rejected attack never commits the Lucky Point or clears the protection.
 if(targetId==='nighthawk'&&attackerId!=='nighthawk'&&battle.luckyDefenseArmed){
  campaign=spendLucky(campaign,'incoming attack');
  battle={...battle,luckyDefenseArmed:false};
 }
 // The player rerolls the lower of the original two d20s and must use the new result.
 const effectiveRoll=elvenAccuracyReroll!==undefined?Math.max(Math.max(roll,secondD20!),elvenAccuracyReroll):attackAdvantage&&attackDisadvantage?roll:attackDisadvantage?Math.min(roll,secondD20!):attackAdvantage?Math.max(roll,secondD20!):roll;
 const critical=effectiveRoll===20||(effectiveRoll===19&&campaign.partyAllies?.some(a=>a.id===attackerId&&(a.level??0)>=3&&a.subclassId==='champion'));
 const hit=critical||(effectiveRoll!==1&&effectiveRoll+attackModifier>=targetAC);
 const criticalHit=hit&&(critical||(target.conditions.includes('Unconscious')&&distanceFeet<=5));
 if(battle.savageAttackerPending){
  const pending=battle.savageAttackerPending,turnKey=battle.round+':'+battle.turnIndex;
  if(attackerId!=='nighthawk'||!verifiedWeaponId||!hasEarnedFeat(campaign,'savage-attacker')||
    !Number.isInteger(pending.secondDamage)||pending.secondDamage<0||
    pending.turnKey!==turnKey||battle.savageAttackerUsedTurn===turnKey)
   throw Error('Invalid Savage Attacker selection.');
  if(hit)damageRoll=Math.max(damageRoll,pending.secondDamage);
  battle={...battle,savageAttackerPending:undefined,
   ...(hit?{savageAttackerUsedTurn:turnKey}:{})};
 }
 const primary=!!battle.phaseThree&&attackerId==='nighthawk'&&!!verifiedWeaponId&&!lightExtra&&attackMode!=='cleave';
 const used={...attacker,actionUsed:true,rogueHidden:false,...(primary?{primaryAttacks:(attacker.primaryAttacks??0)+1}:{})};
 const reactionEligible=hit&&battle.phaseThree&&targetId==='nighthawk'&&attacker.actorKind==='enemy'&&!target.reactionUsed&&
  !cannotAct(target)&&target.hp>0&&damageRoll+damageModifier>0;
 const uncanny=!!reactionEligible&&campaign.characterIdentity?.classId==='rogue'&&(campaign.character?.level??0)>=5&&
  !target.conditions.includes('Blinded')&&!attacker.conditions.includes('Invisible');
 const slots=campaign.character?.spellSlots;
 const shield=!!reactionEligible&&!!slots&&slots.usedLevel1<slots.level1&&!!campaign.character?.preparedSpells?.includes('Shield')&&!armorEffects(campaign).untrainedArmor;
 if(uncanny||shield)return save(campaign,{...battle,participants:{...battle.participants,[attackerId]:used},
  phaseThree:{...battle.phaseThree!,pendingHit:{attacker:attackerId,amount:damageRoll+damageModifier,type:damageType,critical:criticalHit,
   attackTotal:effectiveRoll+attackModifier,targetAC,uncanny,shield}},
  log:[...battle.log,'An attack hit. A reaction is available.']});
 const participants={...battle.participants,[attackerId]:used};
 let dealt=0;
 let poisonDamage=0;
 let fortitudeNote='';
 let coating=battle.basicPoison;
 let poisonedAmmunition=battle.poisonedAmmunition;
 if(ammunitionPoisonName&&poisonedAmmunition?.name===ammunitionPoisonName){
  poisonedAmmunition=poisonedAmmunition.remaining>1?{...poisonedAmmunition,remaining:poisonedAmmunition.remaining-1}:undefined;
 }
 if(hit){
  // Caller supplies total rolled damage dice, including doubled dice on a critical hit.
  const raw=Math.max(0,damageRoll+damageModifier);
  const result=resolveTypedCompanionDamage(campaign,targetId,target,raw,damageType,criticalHit);
  dealt=result.taken;
  if(result.undeadFortitude)fortitudeNote=' Undead Fortitude d20 '+result.undeadFortitude.die+
   ' +3 vs DC '+result.undeadFortitude.dc+(result.undeadFortitude.success?' succeeded; 1 HP remains':' failed');
  participants[targetId]=result.updated;
  if(attackerId==='nighthawk'&&ammunitionPoisonName&&battle.poisonedAmmunition?.name===ammunitionPoisonName&&(damageType==='Piercing'||damageType==='Slashing')){
   const firstDie=rollPoison(),secondDie=criticalHit?rollPoison():0;
   if(!Number.isInteger(firstDie)||firstDie<1||firstDie>4||criticalHit&&(!Number.isInteger(secondDie)||secondDie<1||secondDie>4))throw Error('Invalid Basic Poison damage roll');
   const bonus=resolveTypedCompanionDamage(campaign,targetId,result.updated,firstDie+secondDie,'Poison');
   poisonDamage=bonus.taken;
   participants[targetId]=damagedActor(target,dealt+poisonDamage,criticalHit);
  }
  const weapon=coating&&attackerId==='nighthawk'&&verifiedWeaponId?basicPoisonWeapon(campaign):undefined;
  if(coating&&dealt>0&&(damageType==='Piercing'||damageType==='Slashing')&&
     weapon?.id===verifiedWeaponId&&coating.weaponId===verifiedWeaponId){
   const die=rollPoison();
   if(!Number.isInteger(die)||die<1||die>4)throw Error('Invalid Basic Poison damage roll');
   const bonus=resolveTypedCompanionDamage(campaign,targetId,result.updated,die,'Poison');
   poisonDamage=bonus.taken;
   // Apply both damage types as one hit for death saves and massive damage.
   participants[targetId]=damagedActor(target,dealt+poisonDamage,criticalHit);
   coating=undefined;
  }
 }
 const mastery=verifiedWeapon?trainedWeaponMastery(campaign,verifiedWeapon):undefined;
 if(mastery==='Graze'&&!hit){
  const ability=nighthawkEquippedAttack(campaign,verifiedWeapon!.id)?.damageModifier??0;
  const grazed=resolveTypedCompanionDamage(campaign,targetId,target,Math.max(0,ability),damageType);
  dealt=grazed.taken;
  participants[targetId]=grazed.updated;
 }
 const weaponSlow={...battle.weaponSlow};
 if(mastery==='Slow'&&hit&&dealt>0&&!Object.hasOwn(weaponSlow,targetId)){
  weaponSlow[targetId]=target.speedFeet;
  participants[targetId]={...participants[targetId],speedFeet:Math.max(0,target.speedFeet-10)};
 }
 const weaponFollowup:CompanionEncounter['weaponFollowup']=hit&&verifiedWeapon&&(mastery==='Topple'||mastery==='Push'||mastery==='Cleave'&&!battle.cleaveUsed&&attackMode!=='cleave')?{kind:mastery,weaponId:verifiedWeapon.id,targetId}:undefined;
 const nextVex=mastery==='Vex'&&hit&&dealt>0?{target:targetId,round:battle.round}:vex?undefined:battle.weaponVex;
 const nextSap={...battle.weaponSap};
 if(sap)delete nextSap[attackerId];
 if(mastery==='Sap'&&hit)nextSap[targetId]={round:battle.round,turnIndex:battle.turnIndex};
 const nextLight=lightExtra&&battle.lightAttack?{
  ...battle.lightAttack,...(attackMode==='dual-wielder'?{dualWielderUsed:true as const}:{used:true as const})
 }:verifiedWeapon?.properties?.includes('Light')&&!battle.lightAttack?
  {primaryId:verifiedWeapon.id,...(attackMode==='thrown'?{primaryThrown:true as const}:{})}:battle.lightAttack;
 if(attackMode==='light-bonus'||attackMode==='dual-wielder')
  participants[attackerId]={...participants[attackerId],bonusActionUsed:true};
 const phaseThree=battle.phaseThree?{...battle.phaseThree,...(helped?{help:undefined}:{}),lastRoll:{actor:attackerId,target:targetId,
  dice:attackAdvantage!==attackDisadvantage?[roll,secondD20!]:[roll],...(attackAdvantage!==attackDisadvantage?{mode:attackAdvantage?'advantage' as const:'disadvantage' as const}:{}),modifier:attackModifier,hit,critical:criticalHit,damage:dealt+poisonDamage}}:undefined;
 const settled=save(campaign,{...battle,...(phaseThree?{phaseThree}:{}),participants:applyFiendBlessing(campaign,participants,targetId,target.hp>0&&participants[targetId].hp===0,attackerId),weaponVex:nextVex,weaponSap:nextSap,weaponSlow,weaponFollowup,cleaveUsed:attackMode==='cleave'?true:battle.cleaveUsed,lightAttack:nextLight,basicPoison:coating,poisonedAmmunition,log:[...battle.log,attackerId+' attack d20 '+effectiveRoll+(elvenAccuracyReroll!==undefined?' (Elven Accuracy reroll '+elvenAccuracyReroll+')':'')+(target.dodging?' (Dodge disadvantage)':'')+(criticalHit?' critical hit':hit?' hit':' miss')+' vs '+targetId+' AC '+targetAC+(hit?'; '+dealt+' '+damageType+' damage'+(poisonDamage?' + '+poisonDamage+' Poison':'')+fortitudeNote:'')]});
 const recordedDice=attackAdvantage!==attackDisadvantage?[roll,secondD20!]:[roll];
 if(elvenAccuracyReroll!==undefined)recordedDice.push(elvenAccuracyReroll);
 return attackerId==='nighthawk'?appendCombatCalculation(settled,{id:crypto.randomUUID(),kind:'attack',label:'Unified weapon attack',dice:recordedDice,selected:effectiveRoll,modifier:attackModifier,total:effectiveRoll+attackModifier,outcome:hit?'hit':'miss',components:[{label:'Verified attack modifier',value:attackModifier}],createdAt:new Date().toISOString()}):settled;
}
function verifyCleave(campaign:Campaign,battle:CompanionEncounter,targetId:string,weaponId?:string):void {
 const followup=battle.weaponFollowup,target=battle.participants[targetId],original=followup?battle.participants[followup.targetId]:undefined;
 const weapon=ITEMS.find(item=>item.id===weaponId);
 if(battle.cleaveUsed||!followup||followup.kind!=='Cleave'||followup.weaponId!==weaponId||!(campaign.encounterLoadout?.weaponId===weaponId||battle.mode==='unified'&&[unifiedHeldWeapons(campaign).main,unifiedHeldWeapons(campaign).off].includes(weaponId))||!weapon||trainedWeaponMastery(campaign,weapon)!=='Cleave'||!target||!original||targetId===followup.targetId||Math.max(Math.abs(target.x-original.x),Math.abs(target.y-original.y))>1)throw Error('Choose a different target within 5 feet of the original target to Cleave.');
}

export function primaryAttackLimit(campaign:Campaign):number{
 const cls=campaign.characterIdentity?.classId??campaign.character?.classId,level=campaign.character?.level??1;
 if(cls==='fighter')return level>=20?4:level>=11?3:level>=5?2:1;
 if(level>=5&&['barbarian','monk','paladin','ranger'].includes(cls??''))return 2;
 const subclass=campaign.importedSubclassId;
 if(level>=6&&(subclass==='bard-valor'||subclass==='bard-swords'))return 2;
 return 1;
}

export function resolveTacticalIncomingHit(campaign:Campaign,useReaction:boolean|'shield'):Campaign{
 const battle=encounter(campaign),state=battle.phaseThree,hit=state?.pendingHit,player=battle.participants.nighthawk;
 if(!state||!hit||!player)throw Error('No interrupted hit.');
 if(useReaction&&(player.reactionUsed||cannotAct(player)))throw Error('Your reaction is unavailable.');
 const shield=useReaction==='shield',slots=campaign.character?.spellSlots;
 if(shield&&(!hit.shield||!slots||slots.usedLevel1>=slots.level1))throw Error('Shield is unavailable.');
 if(useReaction===true&&!hit.uncanny)throw Error('Uncanny Dodge is unavailable.');
 const prevented=shield&&!hit.critical&&hit.attackTotal!==undefined&&hit.targetAC!==undefined&&hit.attackTotal<hit.targetAC+5;
 const raw=prevented?0:useReaction===true?Math.floor(hit.amount/2):hit.amount;
 const resolved=resolveTypedCompanionDamage(campaign,'nighthawk',player,raw,hit.type,hit.critical&&!prevented);
 const cast=shield?{...campaign,character:{...campaign.character!,spellSlots:{...slots!,usedLevel1:slots!.usedLevel1+1}}}:campaign;
 return save(cast,{...battle,phaseThree:{...state,pendingHit:undefined,...(shield?{shield:true as const}:{}),lastRoll:{actor:hit.attacker,target:'nighthawk',dice:[],modifier:0,hit:!prevented,critical:hit.critical,damage:resolved.taken}},
  participants:{...battle.participants,nighthawk:{...resolved.updated,reactionUsed:!!useReaction||player.reactionUsed}},
  log:[...battle.log,(shield?'Shield: ':useReaction?'Uncanny Dodge: ':'')+resolved.taken+' '+hit.type+' damage']});
}

export function declineTacticalOpportunity(campaign:Campaign,id:string):Campaign{
 const battle=encounter(campaign),pending=battle.pendingOpportunity;
 if(!battle.phaseThree||!pending?.attackerIds.includes(id))throw Error('No matching opportunity reaction.');
 return save(campaign,{...battle,pendingOpportunity:{...pending,attackerIds:pending.attackerIds.filter(attacker=>attacker!==id)}});
}
export function resolveWeaponCleave(campaign:Campaign,targetId:string,roll:number,damageRoll:number,secondD20?:number):Campaign {
 const battle=campaign.companionEncounter?.weaponFollowup?.reaction?encounter(campaign):activeActor(campaign,'nighthawk');
 const equipped=nighthawkEquippedAttack(campaign,battle.weaponFollowup?.weaponId);
 const weapon=ITEMS.find(item=>item.id===equipped?.weaponId);
 const target=battle.participants[targetId];
 if(!equipped||!weapon||!target?.armorClass)throw Error('Verified weapon and target AC required.');
 return attackCompanion(campaign,'nighthawk',targetId,roll,equipped.attackModifier,target.armorClass,damageRoll,Math.min(equipped.damageModifier,0),weaponAttackProfile(weapon).damageType??'Slashing',undefined,secondD20,undefined,weapon.id,undefined,undefined,'cleave');
}

export function resolveWeaponTopple(campaign:Campaign,saveTotal:number):Campaign {
 const battle=campaign.companionEncounter?.weaponFollowup?.reaction?encounter(campaign):activeActor(campaign,'nighthawk');
 const followup=battle.weaponFollowup;
 const weapon=followup?nighthawkEquippedAttack(campaign,followup.weaponId):null;
 if(followup?.kind!=='Topple'||!weapon||!Number.isSafeInteger(saveTotal)||Math.abs(saveTotal)>100)throw Error('A verified Constitution save total is required for Topple.');
 const dc=8+(campaign.character?.proficiencyBonus??0)+weapon.damageModifier;
 const resolved=save(campaign,{...battle,weaponFollowup:undefined,log:[...battle.log,'Topple · Constitution save '+saveTotal+' vs DC '+dc]});
 return saveTotal<dc?applyCompanionCondition(resolved,followup.targetId,'Prone'):resolved;
}

export function resolveWeaponPush(campaign:Campaign,distance:5|10,confirmedSize:boolean,groundSaves?:number[]):Campaign {
 const battle=campaign.companionEncounter?.weaponFollowup?.reaction?encounter(campaign):activeActor(campaign,'nighthawk');
 const followup=battle.weaponFollowup;
 const target=followup?battle.participants[followup.targetId]:null;
 if(followup?.kind!=='Push'||!target||!confirmedSize||![5,10].includes(distance))throw Error('Confirm a Large or smaller target and choose a Push distance.');
 const source=battle.participants.nighthawk;
 const dx=target.x-source.x,dy=target.y-source.y;
 const scale=Math.max(Math.abs(dx),Math.abs(dy));
 if(!scale)throw Error('Push requires distinct attacker and target squares.');
 let moved=campaign;
 for(let step=1;step<=distance/5;step++){
  moved=moveCompanionForced(moved,followup.targetId,target.x+Math.round(dx/scale)*step,target.y+Math.round(dy/scale)*step,groundSaves?.[step-1]);
 }
 const current=encounter(moved);
 return save(moved,{...current,weaponFollowup:undefined,log:[...current.log,'Push mastery moved '+followup.targetId+' '+distance+' ft.']});
}

export function setCompanionSpeed(campaign:Campaign,actorId:string,speedFeet:number):Campaign{
 const battle=encounter(campaign),actor=battle.participants[actorId];
 if(!actor||!Number.isInteger(speedFeet)||speedFeet<0||speedFeet>120||speedFeet%5!==0)throw Error('Invalid speed');
 const slowed=Object.hasOwn(battle.weaponSlow??{},actorId);
 const weaponSlow=slowed?{...battle.weaponSlow,[actorId]:speedFeet}:battle.weaponSlow;
 return save(campaign,{...battle,weaponSlow,participants:{...battle.participants,[actorId]:{...actor,speedFeet:slowed?Math.max(0,speedFeet-10):speedFeet}},log:[...battle.log,actorId+' speed set to '+speedFeet+' ft (manual character statistic)']});
}

function trainedWeaponMastery(campaign:Campaign,weapon:typeof ITEMS[number]) {
 const selected=campaign.characterBuild?.selections?.classChoices?.['weapon-mastery']??[];
 return selected.some(choice=>choice===weapon.id||choice===weapon.name)&&nighthawkEquippedAttack(campaign,weapon.id)?.proficient?weapon.mastery:undefined;
}

function verifyLightAttack(campaign:Campaign,battle:CompanionEncounter,weaponId:string|undefined,
 mode:'light-bonus'|'light-nick'|'dual-wielder',extraThrown=false):void {
 const actor=battle.participants.nighthawk,light=battle.lightAttack;
 const weapon=ITEMS.find(item=>item.id===weaponId&&item.category==='weapon');
 if(!actor?.actionUsed||!light||!weapon||!weaponId||
    (weaponId===light.primaryId&&(campaign.inventoryLedger?.gear??[])
      .filter(g=>g.name===weapon.name).reduce((n,g)=>n+g.quantity,0)<(light.primaryThrown?1:2)))
  throw Error('A verified attack with another Light weapon is required first.');
 if(battle.mode==='unified'&&campaign.characterIdentity){
  const hands=unifiedHeldWeapons(campaign);
  if(extraThrown){
   if(!weapon.properties?.some(property=>property.startsWith('Thrown ')))
    throw Error('Only a Thrown weapon can be used for a thrown Light extra attack');
  }else if(![hands.main,hands.off].includes(weaponId)||
     weaponId===light.primaryId&&(hands.main!==weaponId||hands.off!==weaponId))
   throw Error('The different Light extra weapon must actually be held');
  if(mode==='light-nick'){
   if(light.used||trainedWeaponMastery(campaign,weapon)!=='Nick'||!weapon.properties?.includes('Light'))
    throw Error('Nick mastery is required for the unused Light extra attack');
  }else if(mode==='light-bonus'){
   if(light.used||!weapon.properties?.includes('Light'))throw Error('Light extra attack already used or weapon is not Light');
  }else if(!hasDualWielderFeat(campaign)||light.dualWielderUsed||
    weaponAttackProfile(weapon).rangedWeapon||weapon.properties?.includes('Two-Handed'))
   throw Error('Dual Wielder requires a different eligible melee weapon');
 }else{
  const offhand=ITEMS.find(item=>item.id===campaign.encounterLoadout?.offhandWeaponId);
  if(light.used||!offhand?.properties?.includes('Light')||offhand.id!==weaponId)
   throw Error('A verified attack with another Light weapon is required first.');
  if(mode==='light-nick'&&trainedWeaponMastery(campaign,offhand)!=='Nick')
   throw Error('Nick mastery is required for this extra Attack action strike.');
  if(mode==='dual-wielder')throw Error('Dual Wielder requires the imported combat engine');
 }
 if(mode!=='light-nick'&&(actor.bonusActionUsed||actor.rogueDazeTurns!==undefined))
  throw Error('A bonus action is unavailable for this extra attack');
}
function hasTwoWeaponFightingStyle(campaign:Campaign):boolean {
 const classId=campaign.characterIdentity?.classId,level=campaign.character?.level??0;
 const selected=campaign.characterBuild?.selections.classChoices?.['fighting-style']??[];
 return (classId==='fighter'||['paladin','ranger'].includes(classId??'')&&level>=2)&&
   selected.includes('Two-Weapon Fighting')||
   !!campaign.importedEarnedFeats?.some(f=>f.name==='Two-Weapon Fighting'&&f.level<=level&&f.legacyApproved);
}
function hasDualWielderFeat(campaign:Campaign):boolean {
 return !!campaign.importedEarnedFeats?.some(f=>f.name==='Dual Wielder'&&
  f.level<=(campaign.character?.level??0)&&f.legacyApproved);
}

export type UnifiedLightExtraKind='nick'|'light-bonus'|'dual-wielder';
export type UnifiedLightExtraChoice={
 id:string;itemId:string;kind:UnifiedLightExtraKind;mode:'melee'|'thrown';name:string;
 damageDice:string;attackModifier:number;damageModifier:number;damageType:DamageType;
 normalRange:number;maximumRange:number;
 handPlan:ReturnType<typeof planOrdinaryWeaponAttack>;
};

/** Light and Dual Wielder grants are independent. Nick moves the ONE Light
 * extra strike into the Attack action; it does not create a second Light bonus
 * attack. The feat can separately grant a Bonus Action extra strike. */
export function unifiedLightExtraChoices(campaign:Campaign):UnifiedLightExtraChoice[]{
 const battle=campaign.companionEncounter,actor=battle?.participants.nighthawk;
 if(battle?.mode!=='unified'||battle.status!=='active'||!campaign.characterIdentity||
    !actor?.actionUsed||!battle.lightAttack||actor.hp<=0)return [];
 const primaryId=battle.lightAttack.primaryId,hands=unifiedHeldWeapons(campaign);
 const canBonus=!actor.bonusActionUsed&&actor.rogueDazeTurns===undefined;
 const choices:UnifiedLightExtraChoice[]=[];
 for(const item of ownedOrdinaryWeapons(campaign)){
  if(weaponAttackProfile(item).rangedWeapon)continue;
  const owns=(campaign.inventoryLedger?.gear??[])
   .filter(g=>g.name.toLowerCase()===item.name.toLowerCase()).reduce((n,g)=>n+g.quantity,0);
  if(item.id===primaryId&&owns<(battle.lightAttack.primaryThrown?1:2))continue;
  const ordinary=ordinaryAttackProfile(campaign,item.id,'melee');
  const verified=nighthawkEquippedAttack(campaign,item.id);
  if(!ordinary||!verified)continue;
  const isLight=!!item.properties?.includes('Light');
  const eligibleModes:UnifiedLightExtraKind[]=[];
  if(isLight&&!battle.lightAttack.used){
   if(trainedWeaponMastery(campaign,item)==='Nick')eligibleModes.push('nick');
   if(canBonus)eligibleModes.push('light-bonus');
  }
  if(canBonus&&hasDualWielderFeat(campaign)&&!battle.lightAttack.dualWielderUsed&&
     !item.properties?.includes('Two-Handed'))eligibleModes.push('dual-wielder');
  for(const kind of eligibleModes){
   for(const mode of (item.properties?.some(p=>p.startsWith('Thrown '))?
    ['melee','thrown'] as const:['melee'] as const)){
    // A Dual Wielder feat extra attack must use a melee weapon, but its
    // actual attack may be made by throwing that melee weapon.
    const profile=mode==='thrown'?ordinaryAttackProfile(campaign,item.id,'thrown'):ordinary;
    if(!profile)continue;
    const plan=planOrdinaryWeaponAttack(campaign,{
     ...profile,action:kind==='nick'?'action':'bonus'
    },{hands,objectInteractionUsed:battle.weaponObjectInteractionUsed,
     distinctWeaponId:battle.lightAttack.primaryThrown?undefined:primaryId});
    const style=hasTwoWeaponFightingStyle(campaign);
    const attack=weaponAttackProfile(item,mode==='thrown');
    const hasOneForThrown=mode==='thrown'&&owns<1;
    choices.push({
     id:kind+':'+item.id+(mode==='thrown'?':thrown':''),
     itemId:item.id,kind,mode,
     name:item.name+(mode==='thrown'?' (Thrown)':'')+
      (kind==='nick'?' · Nick (Attack action)':
       kind==='dual-wielder'?' · Dual Wielder (Bonus Action)':' · Light (Bonus Action)'),
     damageDice:profile.damageDice,attackModifier:verified.attackModifier,
     damageModifier:style?verified.damageModifier:Math.min(0,verified.damageModifier),
     damageType:attack.damageType??'Bludgeoning',
     normalRange:mode==='thrown'?attack.normalRange:attack.reach,
     maximumRange:mode==='thrown'?attack.maximumRange:attack.reach,
     handPlan:hasOneForThrown?{...plan,eligible:false,reason:'No Thrown weapons remain'}:plan
    });
   }
  }
 }
 return choices;
}

/** One atomic real combat attack. No new damage engine, phantom weapon or
 * permanent preferred-loadout change. Failed interactions mutate nothing. */
export function attackUnifiedLightExtraWeapon(campaign:Campaign,targetId:string,
 choiceId:string,roll:number,damageRoll:number,secondD20?:number,elvenAccuracyReroll?:number):Campaign{
 const battle=activeActor(campaign,'nighthawk');
 if(battle.mode!=='unified'||!campaign.characterIdentity)throw Error('Imported character required');
 const choice=unifiedLightExtraChoices(campaign).find(item=>item.id===choiceId);
 if(!choice)throw Error('No legal Light, Nick or Dual Wielder extra attack selected');
 if(!choice.handPlan.eligible)throw Error(choice.handPlan.reason??'Weapon interactions are unavailable');
 const target=battle.participants[targetId];
 if(!target?.armorClass)throw Error('Verified target AC required');
 const temporary:Campaign={...campaign,
  encounterLoadout:{...campaign.encounterLoadout,weaponId:choice.itemId,
   offhandWeaponId:choice.itemId},
  companionEncounter:{...battle,weaponHands:choice.handPlan.hands}
 };
 const attackMode=choice.kind==='nick'?'light-nick':
   choice.kind==='dual-wielder'?'dual-wielder':'light-bonus';
 const attacked=attackCompanion(temporary,'nighthawk',targetId,roll,choice.attackModifier,
  target.armorClass,damageRoll,choice.damageModifier,choice.damageType,choice.maximumRange,
  secondD20,elvenAccuracyReroll,choice.itemId,undefined,undefined,attackMode,
  choice.mode==='thrown'?choice.normalRange:undefined,choice.mode==='thrown');
 const result=choice.mode==='thrown'?
  spendThrownWeapon(attacked,ITEMS.find(i=>i.id===choice.itemId)!,targetId):attacked;
 const updated=result.companionEncounter!;
 return {...result,encounterLoadout:campaign.encounterLoadout,
  companionEncounter:{...updated,weaponHands:choice.handPlan.hands,
   weaponObjectInteractionUsed:choice.handPlan.objectInteractionUsed,
   log:[...battle.log,...choice.handPlan.interactions.map(i=>'Light extra: '+i),
    ...updated.log.slice(battle.log.length)]}};
}
export function attackWithOffhandWeapon(campaign:Campaign,targetId:string,roll:number,damageRoll:number,
 secondD20?:number,choiceId?:string,elvenAccuracyReroll?:number):Campaign {
 if(campaign.characterIdentity&&campaign.companionEncounter?.mode==='unified'){
  const choices=unifiedLightExtraChoices(campaign);
  const chosen=choiceId?choices.find(choice=>choice.id===choiceId):
   choices.find(choice=>choice.handPlan.eligible&&choice.kind==='nick')??
   choices.find(choice=>choice.handPlan.eligible&&choice.kind==='light-bonus')??
   choices.find(choice=>choice.handPlan.eligible&&choice.kind==='dual-wielder');
  if(!chosen)throw Error('A verified Light or Dual Wielder extra attack is required first');
  return attackUnifiedLightExtraWeapon(campaign,targetId,chosen.id,roll,damageRoll,secondD20,elvenAccuracyReroll);
 }
 const battle=activeActor(campaign,'nighthawk');
 const equipment=campaign.encounterLoadout;
 validateEquipmentHands(campaign,equipment??{});
 const equipped=nighthawkEquippedAttack(campaign,equipment?.offhandWeaponId??'');
 const weapon=ITEMS.find(item=>item.id===equipped?.weaponId);
 const target=battle.participants[targetId];
 if(!equipped||!weapon||!target?.armorClass)throw Error('Verified offhand weapon and target AC required.');
 const mode=trainedWeaponMastery(campaign,weapon)==='Nick'?'light-nick':'light-bonus';
 const profile=weaponAttackProfile(weapon);
 return attackWithCampaignAmmunition(campaign,weapon,(reserved,ammunitionName)=>attackCompanion(reserved,'nighthawk',targetId,roll,equipped.attackModifier,target.armorClass!,damageRoll,Math.min(equipped.damageModifier,0),profile.damageType??'Piercing',undefined,secondD20,undefined,weapon.id,undefined,ammunitionName,mode));
}

function verifiedWeaponDisadvantage(campaign:Campaign,battle:CompanionEncounter,weapon:typeof ITEMS[number],targetId:string,thrown=false):boolean {
 const attacker=battle.participants.nighthawk,target=battle.participants[targetId];
 const profile=weaponAttackProfile(weapon,thrown);
 const distance=(other:Cell)=>Math.max(Math.abs(attacker.x-other.x),Math.abs(attacker.y-other.y))*5;
 if(distance(target)>profile.maximumRange)throw Error('Target outside the equipped weapon range.');
 if(profile.needsFreeHand&&(campaign.encounterLoadout?.shieldId||campaign.encounterLoadout?.offhandWeaponId||ownedMagicWearables(campaign).some(item=>item.worn&&item.id.startsWith('wand-'))))throw Error('This attack requires a free hand. Put away the shield or wand first.');
 const ability=profile.rangedWeapon?'dex':'str';
 const heavyPenalty=profile.heavy&&(ability==='str'?effectiveStrength(campaign)??0:campaign.character?.scores.dex??0)<13;
 const adjacentHostile=profile.ranged&&Object.entries(battle.participants).some(([id,actor])=>
  id!=='nighthawk'&&(id===targetId||actor.faction==='enemies')&&actor.hp>0&&!cannotAct(actor)&&!actor.conditions.includes('Blinded')&&distance(actor)<=5&&companionLineOfSight(battle,actor,attacker));
 return heavyPenalty||adjacentHostile||distance(target)>profile.normalRange;
}

/** Explicit 2024 action choices; only effects we can enforce are automated. */
/** Uses authoritative combat modifiers/AC for verified equipped Nighthawk or DM-stat enemies.
 * Damage dice are still supplied explicitly; attack actions remain subject to the usual rules.
 */
export function attackCompanionWithVerifiedStats(campaign:Campaign,attackerId:string,targetId:string,roll:number,damageRoll:number,damageType:DamageType,rangeFeet?:number,secondD20?:number,elvenAccuracyReroll?:number,rollPoison?:()=>number,thrown=false,versatile=false):Campaign{
 const battle=encounter(campaign),attacker=battle.participants[attackerId],target=battle.participants[targetId];
 if(!attacker||!target)throw Error('Unknown attack participant');
 const equipped=attackerId==='nighthawk'&&battle.mode==='unified'?nighthawkEquippedAttack(campaign):null;
 const attackModifier=equipped?.attackModifier??(attacker.actorKind==='enemy'?attacker.attackModifier:undefined);
 const damageModifier=equipped?.damageModifier??(attacker.actorKind==='enemy'?attacker.damageModifier??0:undefined);
 const targetAC=targetId==='nighthawk'&&battle.mode==='unified'?nighthawkEquippedDefense(campaign)?.armorClass:target.armorClass;
 if(attackModifier===undefined||damageModifier===undefined||targetAC===undefined||targetAC===null)throw Error('Verified attack or defense statistics unavailable');
 const weapon=equipped?ITEMS.find(item=>item.id===equipped.weaponId):undefined;
 const profile=weapon?weaponAttackProfile(weapon,thrown):undefined;
 if(weapon?.id==='dart'&&!thrown)throw Error('Use the thrown weapon action to throw a Dart.');
 if(versatile){
  if(thrown||!profile?.versatileDamage)throw Error('This weapon cannot use Versatile damage.');
  if(campaign.encounterLoadout?.shieldId||campaign.encounterLoadout?.offhandWeaponId||ownedMagicWearables(campaign).some(item=>item.worn&&item.id.startsWith('wand-')))throw Error('Versatile damage requires both hands free for the weapon.');
  const dieSize=Number(profile.versatileDamage.match(/d(\d+)/)?.[1]);
  const criticalPossible=roll===20||secondD20===20||elvenAccuracyReroll===20||target.conditions.includes('Unconscious');
  if(!Number.isSafeInteger(damageRoll)||damageRoll<1||damageRoll>dieSize*(criticalPossible?2:1))throw Error('Enter the verified Versatile damage dice total.');
 }
 return attackWithCampaignAmmunition(campaign,weapon,(reserved,ammunitionName)=>attackCompanion(reserved,attackerId,targetId,roll,attackModifier,targetAC,damageRoll,damageModifier,profile?.damageType??damageType,rangeFeet,secondD20,elvenAccuracyReroll,equipped?.weaponId,rollPoison,ammunitionName,thrown?'thrown':'weapon'));
}

function attackWithCampaignAmmunition(campaign:Campaign,weapon:typeof ITEMS[number]|undefined,attack:(campaign:Campaign,ammunitionName?:string)=>Campaign):Campaign {
 if(!weapon?.properties?.some(value=>value.startsWith('Ammunition')))return attack(campaign);
 const names=ammunitionNamesForWeapon(weapon);
 if(!names.length)throw Error('Equipped ammunition weapon has no verified ammunition mapping');
 const legacyArrows=names.includes('Arrows')&&!campaign.characterIdentity&&(campaign.equipment?.arrows??0)>0;
 const owned=names.filter(name=>campaign.inventoryLedger?.gear.some(entry=>entry.name===name&&entry.quantity>0));
 const coated=campaign.companionEncounter?.poisonedAmmunition?.name;
 const source=legacyArrows?'arrows':owned.find(name=>name===coated)??owned[0];
 if(!source)throw Error('Insufficient campaign ammunition');
 // Reserve on an immutable snapshot so a rejected attack leaves inventory intact.
 const spent=attack(spendUnifiedNighthawkInventory(campaign,source,1),legacyArrows?'Arrows':source);
 const current=spent.companionEncounter!;
 return save(spent,{...current,ammunitionPendingRecovery:{...current.ammunitionPendingRecovery,[source]:(current.ammunitionPendingRecovery?.[source]??0)+1},log:[...current.log,'Spent '+source+' awaiting DM ammunition reconciliation']});
}
/** Reconcile DM-confirmed recoverable ammunition. Never restores more
 * than the quantity expended by verified attacks in this encounter.
 */
export function recoverEncounterAmmunition(campaign:Campaign,item:string,quantity:number):Campaign{
 if(campaign.characterIdentity)throw Error('Use the post-combat ammunition search to reconcile spent ammunition.');
 const battle=campaign.companionEncounter;
 if(!battle)throw Error('No encounter to reconcile');
 if(battle.mode!=='unified'||!Number.isInteger(quantity)||quantity<1||quantity>(battle.ammunitionPendingRecovery?.[item]??0))throw Error('Invalid ammunition recovery');
 const updated=save(campaign,{...battle,ammunitionPendingRecovery:{...battle.ammunitionPendingRecovery,[item]:battle.ammunitionPendingRecovery![item]-quantity},log:[...battle.log,'DM recovered '+quantity+' '+item]});
 if(item==='arrows'){
  if(!updated.equipment)throw Error('Missing arrow inventory');
  return {...updated,equipment:{...updated.equipment,arrows:updated.equipment.arrows+quantity}};
 }
 const ledger=updated.inventoryLedger;
 if(!ledger)throw Error('Missing ammunition inventory ledger');
 const index=ledger.gear.findIndex(g=>g.name===item);
 const gear=[...ledger.gear];
 if(index>=0)gear[index]={...gear[index],quantity:gear[index].quantity+quantity};
 else gear.push({name:item,quantity});
 return {...updated,inventoryLedger:{...ledger,gear}};
}
export function collectSpentAmmunition(campaign:Campaign):Campaign {
 const battle=campaign.companionEncounter;
 const ledger=campaign.inventoryLedger;
 if(!campaign.characterIdentity||!ledger||battle?.mode!=='unified'||battle.status!=='completed')throw Error('Complete the encounter before collecting ammunition.');
 const spent=Object.entries(battle.ammunitionPendingRecovery??{}).filter(([,quantity])=>Number.isSafeInteger(quantity)&&quantity>0);
 if(!spent.length)throw Error('No spent ammunition remains to be collected.');
 const gear=ledger.gear.map(row=>({...row}));
 const recovered:string[]=[];
 // Reconcile once, after a minute of searching. Unrecoverable shots are discarded.
 let remainingHalves=Math.floor(spent.filter(([,quantity])=>quantity%2===1).length/2);
 for(const [name,quantity] of spent){
  const extra=quantity%2===1&&remainingHalves>0;
  if(extra)remainingHalves--;
  const count=Math.floor(quantity/2)+(extra?1:0);
  if(!count)continue;
  const row=gear.find(entry=>entry.name===name);
  if(row)row.quantity+=count;else gear.push({name,quantity:count});
  recovered.push(count+' '+name);
 }
 const next=save({...campaign,inventoryLedger:{...ledger,gear},elapsedMinutes:(campaign.elapsedMinutes??0)+1},{...battle,ammunitionPendingRecovery:{},log:[...battle.log,recovered.length?'Recovered '+recovered.join(', ')+' after searching for one minute.':'No ammunition recovered after searching for one minute.']});
 return advanceProvisionsClock(campaign,next);
}
/** An explicitly declared thrown attack removes the verified weapon from inventory.
 * Ordinary melee attacks do not spend a weapon; recovered weapons must be
 * returned through a separate DM inventory action.
 */
export function attackWithThrownEquippedWeapon(campaign:Campaign,attackerId:string,targetId:string,roll:number,damageRoll:number,damageType:DamageType,rangeFeet:number,secondD20?:number,elvenAccuracyReroll?:number):Campaign{
 const equipped=attackerId==='nighthawk'?nighthawkEquippedAttack(campaign):null;
 const weapon=equipped?ITEMS.find(item=>item.id===equipped.weaponId):undefined;
 if(!weapon?.properties?.some(p=>p.startsWith('Thrown ')))throw Error('Verified equipped thrown weapon required');
 const [normal,maximum]=(weapon.properties.find(p=>p.startsWith('Thrown '))?.replace('Thrown ','').split('/').map(Number)??[]);
 if(!Number.isInteger(rangeFeet)||rangeFeet<5||rangeFeet>maximum||!campaign.characterIdentity&&rangeFeet>normal)throw Error('Thrown weapon range requires DM disadvantage adjudication');
 const available=(weapon.id==='dagger'&&!campaign.characterIdentity?campaign.equipment?.daggers??0:0)+(campaign.inventoryLedger?.gear.find(g=>g.name===weapon.name)?.quantity??0);
 if(available<1)throw Error('Insufficient thrown weapons');
 const resolved=attackCompanionWithVerifiedStats(campaign,attackerId,targetId,roll,damageRoll,damageType,rangeFeet,secondD20,elvenAccuracyReroll,undefined,true);
 return spendThrownWeapon(resolved,weapon,targetId);
}

function spendThrownWeapon(campaign:Campaign,weapon:typeof ITEMS[number],targetId?:string):Campaign {
 const source=weapon.id==='dagger'&&!campaign.characterIdentity&&(campaign.equipment?.daggers??0)>0?'daggers':weapon.name;
 const spent=spendUnifiedNighthawkInventory(campaign,source,1);
 const current=spent.companionEncounter!;
 // The target's square is the default landing point. The DM can adjudicate
 // an alternate landing square; this is never an automatic recovered item.
 const landed=targetId&&current.mode==='unified'&&current.phaseThree?
  current.participants[targetId]:undefined;
 const key='ordinary:'+weapon.id+':'+current.round+':'+current.turnIndex+':'+current.log.length;
 const positions=landed?{...current.improvisedThrownLocations,
  [key]:{name:weapon.name,itemId:weapon.id,x:landed.x,y:landed.y}}:
  current.improvisedThrownLocations;
 return save(spent,{...current,
  ...(current.basicPoison?.weaponId===weapon.id?{basicPoison:undefined}:{}),
  improvisedThrownLocations:positions,
  thrownWeaponsPendingRecovery:{...current.thrownWeaponsPendingRecovery,
   [source]:(current.thrownWeaponsPendingRecovery?.[source]??0)+1},
  log:[...current.log,'Thrown '+source+(landed?' landed near ('+landed.x+', '+landed.y+')':'')+'; awaiting recovery']});
}
/** Return only thrown weapons explicitly recorded as expended in this encounter.
 * The DM confirms how many were actually recovered; unrecovered items remain spent.
 */
export function recoverEncounterThrownWeapons(campaign:Campaign,item:string,quantity:number):Campaign{
 const battle=campaign.companionEncounter;
 if(!battle)throw Error('No encounter to reconcile');
 if(battle.mode!=='unified'||!Number.isInteger(quantity)||quantity<1||quantity>(battle.thrownWeaponsPendingRecovery?.[item]??0))throw Error('Invalid thrown-weapon recovery');
 const remaining=(battle.thrownWeaponsPendingRecovery?.[item]??0)-quantity;
 const updated=save(campaign,{...battle,thrownWeaponsPendingRecovery:{...battle.thrownWeaponsPendingRecovery,[item]:remaining},log:[...battle.log,'DM recovered '+quantity+' thrown '+item]});
 if(item==='daggers'){
  if(!updated.equipment)throw Error('Missing dagger inventory');
  return {...updated,equipment:{...updated.equipment,daggers:updated.equipment.daggers+quantity}};
 }
 const ledger=updated.inventoryLedger;
 if(!ledger)throw Error('Missing recovery inventory ledger');
 const index=ledger.gear.findIndex(g=>g.name===item);
 const gear=[...ledger.gear];
 if(index>=0)gear[index]={...gear[index],quantity:gear[index].quantity+quantity};
 else gear.push({name:item,quantity});
 return {...updated,inventoryLedger:{...ledger,gear}};
}
export function useCompanionAction(campaign:Campaign,actorId:string,choice:'Dash'|'Disengage'|'Dodge'|'Help'|'Search'|'Study'|'Influence'|'Ready'|'Utilize'):Campaign{
 const battle=activeActor(campaign,actorId),actor=battle.participants[actorId];
 if(actor.actionUsed)throw Error('Action already used this turn');
 if(actor.rogueDazeTurns!==undefined&&(actor.rogueDazeChoice==='movement'||actor.movementSpentFeet>0||actor.bonusActionUsed))throw Error('Dazed: choose movement or one action or bonus action');
 if(cannotAct(actor))throw Error('Condition prevents action');
 const updated={...actor,actionUsed:true,...(actor.rogueDazeTurns!==undefined?{rogueDazeChoice:'action' as const}:{}),dashFeet:choice==='Dash'?actor.dashFeet+actor.speedFeet:actor.dashFeet,disengaged:choice==='Disengage'||actor.disengaged,dodging:choice==='Dodge'||actor.dodging};
 const note=['Help','Search','Study','Influence','Ready','Utilize'].includes(choice)?' (requires DM adjudication; no mechanical benefit assumed)':'';
 return save(campaign,{...battle,participants:{...battle.participants,[actorId]:updated},log:[...battle.log,actorId+' used '+choice+note]});
}

/** Public player bridge. The nighthawk key is retained only for saved-encounter compatibility. */
export const playerEquippedAttack=nighthawkEquippedAttack;
export const playerEquippedDefense=nighthawkEquippedDefense;
export function spendPlayerResource(campaign:Campaign,name:string,amount=1):Campaign{
 const battle=activeActor(campaign,'nighthawk'),actor=battle.participants.nighthawk;
 const pool=campaign.character?.resources?.[name];
 if(!pool||!Number.isInteger(amount)||amount<1||pool.used+amount>pool.maximum||cannotAct(actor)||actor.hp<=0)throw Error('Player resource unavailable');
 return {...save(campaign,{...battle,log:[...battle.log,'Player spent '+amount+' '+name+'; effect requires DM adjudication']}),character:{...campaign.character!,resources:{...campaign.character!.resources,[name]:{...pool,used:pool.used+amount}}}};
}

function startSoloPlayerEncounterBase(campaign:Campaign):Campaign{
 if(campaign.companionEncounter?.status==='active')throw Error('Finish the existing encounter first');
 if(campaign.adventureSession?.status==='encounter')throw Error('Resume exploration before starting another encounter');
 return save(campaign,{id:crypto.randomUUID(),status:'active',mode:'unified',round:1,turnIndex:0,order:[],participants:{},obstacles:[],cover:[],log:[]});
}

/** The background's recorded free cast is independent of class spell slots. */
export function spendPlayerOriginSpell(campaign:Campaign):Campaign{
 requireArmorSpellcasting(campaign);
 const battle=activeActor(campaign,'nighthawk'),actor=battle.participants.nighthawk;
 const origin=campaign.characterBuild?.selections.originMagic,spell=origin?.spell?SPELL_BY_ID[origin.spell]:undefined;
 const pool=campaign.character?.resources?.['Magic Initiate'];
 if(battle.mode!=='unified'||!spell||!pool||pool.used>=pool.maximum||actor.hp<=0||actor.actionUsed||cannotAct(actor))throw Error('Origin spell cast unavailable');
 requireDazeChoice(actor,'action');
 const spent=spendPlayerResource(campaign,'Magic Initiate');
 return save(spent,{...battle,participants:{...battle.participants,nighthawk:{...actor,actionUsed:true}},log:[...battle.log,'Player used Magic Initiate for '+spell.name+'; no class slot spent (effect DM adjudicated)']});
}

/** Imported Rogue: mechanical bonus-action Dash/Disengage in the unified encounter.
 * Hide requires a separate contested check and is deliberately not auto-granted. */
export function importedRogueCunningAction(campaign:Campaign,choice:'Dash'|'Disengage'):Campaign{
 const battle=activeActor(campaign,'nighthawk'),actor=battle.participants.nighthawk;
 if(campaign.characterIdentity?.classId!=='rogue'||(campaign.character?.level??1)<2)throw Error('Cunning Action requires an imported Rogue of level 2 or higher');
 if(battle.mode!=='unified'||actor.bonusActionUsed||actor.hp<=0||cannotAct(actor))throw Error('Cunning Action is unavailable on this turn');
 const updated={...actor,bonusActionUsed:true,dashFeet:choice==='Dash'?actor.dashFeet+actor.speedFeet:actor.dashFeet,disengaged:choice==='Disengage'||actor.disengaged};
 return save(campaign,{...battle,participants:{...battle.participants,nighthawk:updated},log:[...battle.log,'Player Cunning Action: '+choice+' (bonus action)']});
}
export function importedRogueSteadyAim(campaign:Campaign):Campaign{
 const battle=activeActor(campaign,'nighthawk'),actor=battle.participants.nighthawk;
 if(battle.mode!=='unified'||campaign.characterIdentity?.classId!=='rogue'||(campaign.character?.level??0)<3)throw Error('Steady Aim requires imported Rogue level 3');
 if(actor.bonusActionUsed||actor.rogueMovedThisTurn||actor.movementSpentFeet>0||actor.hp<=0||cannotAct(actor))throw Error('Steady Aim requires unused bonus action and no movement this turn');
 return save(campaign,{...battle,participants:{...battle.participants,nighthawk:{...actor,bonusActionUsed:true,rogueSteadyAim:true}},log:[...battle.log,'Rogue Steady Aim grants advantage on next attack and prevents movement']});
}
export function importedRogueHide(campaign:Campaign,stealthTotal:number,dmVerifiedConcealment=false,secondTotal?:number):Campaign{
 const battle=activeActor(campaign,'nighthawk'),actor=battle.participants.nighthawk;
 if(battle.mode!=='unified'||campaign.characterIdentity?.classId!=='rogue'||(campaign.character?.level??0)<2)throw Error('Hide requires imported Rogue level 2');
 if(actor.bonusActionUsed||actor.hp<=0||cannotAct(actor))throw Error('Hide requires available bonus action');
 if(!Number.isInteger(stealthTotal)||stealthTotal<0||stealthTotal>100)throw Error('Verified Stealth total required');
 const armor=armorEffects(campaign);
 if(armor.untrainedArmor||armor.stealthDisadvantage){
  if(!Number.isInteger(secondTotal)||secondTotal!<0||secondTotal!>100)throw Error('Armor disadvantage requires a second verified Stealth total.');
  stealthTotal=Math.min(stealthTotal,secondTotal!);
 }
 if(stealthTotal<15)throw Error('Hide requires DC 15 Stealth');
 if(!dmVerifiedConcealment&&Object.values(battle.participants).some(enemy=>enemy.actorKind==='enemy'&&enemy.hp>0&&companionLineOfSight(battle,enemy,actor)))throw Error('Hide requires no enemy line of sight or DM-verified heavy obscurity or three-quarters/total cover');
 return save(campaign,{...battle,participants:{...battle.participants,nighthawk:{...actor,bonusActionUsed:true,rogueHidden:true,rogueHideDC:stealthTotal,rogueHideConcealment:dmVerifiedConcealment,rogueDetectedBy:[]}},log:[...battle.log,'Rogue Hide succeeded with Stealth '+stealthTotal]});
}
/** Verified Search check can reveal a hidden Rogue; never fabricate Perception results. */
export function resolveImportedRogueDetection(campaign:Campaign,observerId:string,perceptionTotal:number):Campaign{
 const battle=encounter(campaign),rogue=battle.participants.nighthawk,observer=battle.participants[observerId];
 if(battle.mode!=='unified'||!rogue?.rogueHidden||!observer||observer.actorKind!=='enemy'||observer.hp<=0)throw Error('No hidden Rogue or valid enemy observer');
 if(!Number.isInteger(perceptionTotal)||perceptionTotal<0||perceptionTotal>100)throw Error('Verified Perception total required');
 if(!companionLineOfSight(battle,observer,rogue))throw Error('Observer has no line of sight');
 const found=perceptionTotal>=(rogue.rogueHideDC??15);
 const detected=found?[...new Set([...(rogue.rogueDetectedBy??[]),observerId])]:rogue.rogueDetectedBy??[];
 const allObservers=Object.entries(battle.participants).filter(([,p])=>p.actorKind==='enemy'&&p.hp>0).map(([id])=>id);
 const globallyFound=allObservers.every(id=>detected.includes(id));
 return save(campaign,{...battle,participants:{...battle.participants,nighthawk:{...rogue,rogueHidden:!globallyFound,rogueDetectedBy:detected}},log:[...battle.log,observerId+' Search '+perceptionTotal+(found?' detected Rogue':' failed to find Rogue')]});
}
/** Rogue Sneak Attack is applied only after validating a hit and its eligibility.
 * The player supplies individual d6 results; no rolls are invented. */
export function attackImportedRogue(campaign:Campaign,targetId:string,roll:number,weaponDamageDice:number,rangeFeet:number,sneakDice:number[],secondD20?:number,cunningStrike?:{effect:'Trip'|'Poison'|'Withdraw'|'Obscure'|'Daze'|'Knock Out';saveTotal?:number;withdrawTo?:{x:number;y:number}}|{effect:'Trip'|'Poison'|'Withdraw'|'Obscure'|'Daze'|'Knock Out';saveTotal?:number;withdrawTo?:{x:number;y:number}}[],elvenAccuracyReroll?:number,useOffhand=false,poisonDie?:()=>number,forceThrown=false,extraChoiceId?:string):Campaign{
 const battle=activeActor(campaign,'nighthawk'),actor=battle.participants.nighthawk,target=battle.participants[targetId];
 const ch=campaign.character;
 if(battle.mode!=='unified'||campaign.characterIdentity?.classId!=='rogue'||!ch)throw Error('Requires imported Rogue in a unified encounter');
 if(!target||target.hp<=0||actor.rogueSneakUsed)throw Error('Invalid target or Sneak Attack already used this turn');
 const choices=useOffhand?unifiedLightExtraChoices(campaign):[];
 const extra=useOffhand?(extraChoiceId?choices.find(choice=>choice.id===extraChoiceId):
  choices.find(choice=>choice.itemId===campaign.encounterLoadout?.offhandWeaponId&&choice.mode==='melee'&&choice.handPlan.eligible)):undefined;
 if(useOffhand&&(!extra||!extra.handPlan.eligible))
  throw Error('Offhand Sneak Attack requires a legal Light extra weapon and interaction');
 const actual:Campaign=extra?{...campaign,encounterLoadout:{...campaign.encounterLoadout,
  weaponId:extra.itemId,offhandWeaponId:extra.itemId},
  companionEncounter:{...battle,weaponHands:extra.handPlan.hands}}:campaign;
 const equipped=nighthawkEquippedAttack(actual,extra?.itemId??
  (useOffhand?(campaign.encounterLoadout?.offhandWeaponId??''):campaign.encounterLoadout?.weaponId??''));
 const item=ITEMS.find(i=>i.id===equipped?.weaponId);
 if(!equipped||!item||!(item.properties?.includes('Finesse')||item.properties?.some(p=>p.startsWith('Ammunition')||p.startsWith('Range '))))
  throw Error('Sneak Attack requires a verified equipped Finesse or Ranged weapon');
 const attackModifier=extra?.attackModifier??equipped.attackModifier,
  damageModifier=extra?.damageModifier??(useOffhand?Math.min(0,equipped.damageModifier):equipped.damageModifier),targetAC=target.armorClass;
 const commitExtra=(next:Campaign):Campaign=>{
  if(!extra)return next;
  const updated=next.companionEncounter!;
  return {...next,encounterLoadout:campaign.encounterLoadout,companionEncounter:{...updated,
   weaponHands:extra.handPlan.hands,weaponObjectInteractionUsed:extra.handPlan.objectInteractionUsed,
   log:[...battle.log,...extra.handPlan.interactions.map(i=>'Rogue Light extra: '+i),
    ...updated.log.slice(battle.log.length)]}};
 };
 if(targetAC===undefined||!Number.isInteger(targetAC))throw Error('Target AC must be verified');
 const distance=Math.max(Math.abs(actor.x-target.x),Math.abs(actor.y-target.y))*5;
 const baseProfile=weaponAttackProfile(item);
 const thrown=extra?.mode==='thrown'||forceThrown||item.id==='dart'||
  !baseProfile.ranged&&distance>baseProfile.reach&&!!item.properties?.some(property=>property.startsWith('Thrown '));
 const weaponProfile=weaponAttackProfile(item,thrown);
 if(useOffhand&&thrown&&extra?.mode!=='thrown')
  throw Error('A thrown Light extra must explicitly select its Thrown mode');
 const mode=extra?(extra.kind==='nick'?'light-nick':extra.kind==='dual-wielder'?'dual-wielder':'light-bonus'):
  useOffhand?(trainedWeaponMastery(campaign,item)==='Nick'?'light-nick':'light-bonus'):thrown?'thrown':'weapon';
 const advantage=battle.luckyAttack===true||battle.weaponVex?.target===targetId&&battle.round<=battle.weaponVex.round+1||!!(actor.rogueSteadyAim||(actor.rogueHidden&&!(actor.rogueDetectedBy??[]).includes(targetId)))||actor.conditions.includes('Invisible')||target.conditions.some(c=>['Blinded','Paralyzed','Restrained','Stunned','Unconscious'].includes(c))||(target.conditions.includes('Prone')&&distance<=5);
 const disadvantage=verifiedWeaponDisadvantage(campaign,battle,item,targetId,thrown)||armorEffects(campaign).untrainedArmor||target.dodging||(target.rogueHidden&&!(target.rogueDetectedBy??[]).includes('nighthawk'))||target.conditions.includes('Invisible')||actor.conditions.some(c=>['Poisoned','Blinded','Restrained'].includes(c))||(target.conditions.includes('Prone')&&distance>5);
 const ally=Object.entries(battle.participants).some(([id,p])=>id!=='nighthawk'&&id!==targetId&&p.hp>0&&p.faction!=='enemies'&&Math.max(Math.abs(p.x-target.x),Math.abs(p.y-target.y))<=1&&!p.conditions.includes('Incapacitated'));
 if(disadvantage&&!advantage||!(advantage&&!disadvantage||ally))throw Error('Sneak Attack requires advantage or an adjacent eligible ally, without disadvantage');
 const elvenEligible=campaign.importedEarnedFeats?.some(f=>f.name==='Elven Accuracy'&&f.legacyApproved&&f.level<=(ch.level??0))&&['Dexterity','Intelligence','Wisdom','Charisma'].includes(equipped.ability);
 if(elvenAccuracyReroll!==undefined&&(!elvenEligible||!advantage||disadvantage||secondD20===undefined||!Number.isInteger(elvenAccuracyReroll)||elvenAccuracyReroll<1||elvenAccuracyReroll>20))throw Error('Elven Accuracy requires eligible uncancelled advantage and a verified reroll');
 const hitRoll=elvenAccuracyReroll!==undefined?Math.max(roll,secondD20!,elvenAccuracyReroll):advantage!==disadvantage?(advantage?Math.max(roll,secondD20!):Math.min(roll,secondD20!)):roll;
 const critical=hitRoll===20;
 const diceCount=Math.ceil((ch.level??1)/2)*(critical?2:1);
 if(sneakDice.length!==diceCount||sneakDice.some(n=>!Number.isInteger(n)||n<1||n>6))throw Error('Provide '+diceCount+' verified Sneak Attack d6 rolls');
 const strikes=cunningStrike?(Array.isArray(cunningStrike)?cunningStrike:[cunningStrike]):[];
 if(strikes.length>1&&(ch.level??1)<11)throw Error('Improved Cunning Strike requires Rogue level 11');
 if(strikes.length>2||new Set(strikes.map(strike=>strike.effect)).size!==strikes.length)throw Error('Select at most two different Cunning Strike effects');
 for(const strike of strikes){
  if((ch.level??1)<5||!['Trip','Poison','Withdraw','Obscure','Daze','Knock Out'].includes(strike.effect))throw Error('Cunning Strike requires Rogue level 5');
  if(strike.effect!=='Withdraw'&&(!Number.isInteger(strike.saveTotal)||strike.saveTotal!<0||strike.saveTotal!>100))throw Error(strike.effect==='Trip'||strike.effect==='Obscure'?'Verified Dexterity saving throw required':'Verified Constitution saving throw required');
  if(strike.effect==='Withdraw'&&!strike.withdrawTo)throw Error('Withdraw requires a verified destination');
 }
 if(strikes.some(strike=>['Obscure','Daze','Knock Out'].includes(strike.effect))&&(ch.level??1)<14)throw Error('Devious Strikes requires Rogue level 14');
 const diceCost=strikes.reduce((total,strike)=>total+(strike.effect==='Knock Out'?6:strike.effect==='Obscure'?3:strike.effect==='Daze'?2:1),0);
 if(diceCost>Math.ceil((ch.level??1)/2))throw Error('Insufficient Sneak Attack dice for Cunning Strike');
 if(advantage!==disadvantage&&secondD20===undefined)throw Error('Advantage or disadvantage requires second d20');
 if(!Number.isInteger(weaponDamageDice)||weaponDamageDice<1||weaponDamageDice>100)throw Error('Invalid weapon damage roll');
 const hit=hitRoll===20||(hitRoll!==1&&hitRoll+attackModifier>=targetAC+(battle.phaseThree&&battle.cover?.some(p=>p.x===target.x&&p.y===target.y)?2:0));
 const resolved=attackWithCampaignAmmunition(actual,item,(reserved,ammunitionName)=>attackCompanion(reserved,'nighthawk',targetId,roll,attackModifier,targetAC,weaponDamageDice+(hit?sneakDice.slice(diceCost*(critical?2:1)).reduce((a,b)=>a+b,0):0),damageModifier,weaponProfile.damageType??'Piercing',rangeFeet,secondD20,elvenAccuracyReroll,equipped.weaponId,poisonDie,ammunitionName,mode,thrown?weaponProfile.normalRange:undefined,!!extra&&thrown));
 const result=thrown?spendThrownWeapon(resolved,item,targetId):resolved;
 if(!hit)return commitExtra(result);
 const combat=result.companionEncounter!;
 const strikeDC=8+ch.proficiencyBonus+abilityModifier(ch.scores.dex);
 const struck=combat.participants[targetId];
 let affected=struck;
 const strikeLog:string[]=[];
 for(const strike of strikes){
  if(strike.effect==='Withdraw'){strikeLog.push('Rogue Cunning Strike Withdraw: one Sneak Attack d6 forgone');continue;}
  const failed=strike.saveTotal!<strikeDC;
  const condition:'Prone'|'Poisoned'|'Blinded'|'Unconscious'|undefined=strike.effect==='Trip'?'Prone':strike.effect==='Obscure'?'Blinded':strike.effect==='Knock Out'?'Unconscious':strike.effect==='Poison'?'Poisoned':undefined;
  if(failed&&affected.hp>0&&!(condition&&affected.conditionImmunities?.includes(condition)))affected={...affected,...(condition?{conditions:[...new Set([...affected.conditions,condition])]}:{}),...(condition==='Poisoned'?{roguePoisonDC:strikeDC,roguePoisonRounds:10,roguePoisonSaveResolved:false}:condition==='Blinded'?{rogueObscureUntilTurn:1}:condition==='Unconscious'?{rogueKnockoutDC:strikeDC,rogueKnockoutRounds:10,rogueKnockoutSaveResolved:false}:strike.effect==='Daze'?{rogueDazeTurns:1}: {})};
  strikeLog.push(`Rogue Cunning Strike ${strike.effect}: ${strike.effect==='Knock Out'?'six Sneak Attack d6 forgone':strike.effect==='Obscure'?'three Sneak Attack d6 forgone':strike.effect==='Daze'?'two Sneak Attack d6 forgone':'one Sneak Attack d6 forgone'}; ${strike.effect==='Trip'||strike.effect==='Obscure'?'Dexterity':'Constitution'} save ${strike.saveTotal} vs DC ${strikeDC}: ${failed?'failed':'saved'}`);
 }
 if(affected.roguePoisonDC!==undefined&&struck.roguePoisonDC===undefined)strikeLog.push('Cunning Strike Poisoned: target repeats Constitution save at end of its turns (DC '+strikeDC+'); resolve explicitly before ending turn.');
 let next=save(result,{...combat,participants:{...combat.participants,[targetId]:affected,nighthawk:{...combat.participants.nighthawk,rogueSneakUsed:true}},log:[...combat.log,...strikeLog,'Rogue Sneak Attack '+diceCount+'d6: '+sneakDice.join('+')+' = '+sneakDice.slice(diceCost*(critical?2:1)).reduce((a,b)=>a+b,0)+' extra piercing damage']});
 const withdraw=strikes.find(strike=>strike.effect==='Withdraw');
 if(withdraw){
  const before=next.companionEncounter!.participants.nighthawk;
  if(before.rogueSteadyAim)throw Error('Withdraw cannot move after Steady Aim');
  const destination=withdraw.withdrawTo!;
  // Withdraw movement is immediate, costs at most half Speed, and provokes no opportunity attacks.
  const temporary={...next.companionEncounter!,participants:{...next.companionEncounter!.participants,nighthawk:{...before,disengaged:true}}};
  const moved=moveCompanion({...next,companionEncounter:temporary},'nighthawk',destination.x,destination.y);
  const after=moved.companionEncounter!.participants.nighthawk;
  if(after.movementSpentFeet-before.movementSpentFeet>Math.floor(before.speedFeet/2/5)*5)throw Error('Withdraw exceeds half Speed');
  next=save(moved,{...moved.companionEncounter!,participants:{...moved.companionEncounter!.participants,nighthawk:{...after,disengaged:before.disengaged}},log:[...moved.companionEncounter!.log,'Rogue Withdraw: moved without provoking opportunity attacks']});
 }
 return commitExtra(next);
}
/** Uncanny Dodge is a reaction to a verified visible attacker hitting the Rogue. */
export function importedRogueUncannyDodge(campaign:Campaign,attackerId:string,verifiedIncomingDamage:number,type:DamageType):Campaign{
 const battle=encounter(campaign),rogue=battle.participants.nighthawk,attacker=battle.participants[attackerId];
 if(battle.mode!=='unified'||campaign.characterIdentity?.classId!=='rogue'||(campaign.character?.level??1)<5)throw Error('Uncanny Dodge requires an imported level-5 Rogue');
 if(!attacker||attacker.actorKind!=='enemy'||attacker.hp<=0||!companionLineOfSight(battle,rogue,attacker)||rogue.hp<=0||rogue.reactionUsed||cannotAct(rogue))throw Error('Uncanny Dodge requires a visible attacker and an available reaction');
 if(!Number.isInteger(verifiedIncomingDamage)||verifiedIncomingDamage<1||verifiedIncomingDamage>1000)throw Error('Verified incoming hit damage required');
 const reduced=Math.floor(verifiedIncomingDamage/2);
 const next=damageCompanion(campaign,'nighthawk',reduced,type),updated=next.companionEncounter!;
 return save(next,{...updated,participants:{...updated.participants,nighthawk:{...updated.participants.nighthawk,reactionUsed:true}},log:[...updated.log,`Rogue Uncanny Dodge: ${verifiedIncomingDamage} incoming damage halved to ${reduced}; reaction spent`]});
}
/** Mage Hand Legerdemain: consume the action and record a declared subtle interaction.
 * Object manipulation is not silently resolved without DM adjudication. */
export function useImportedMageHandLegerdemain(campaign:Campaign,description:string):Campaign{
 const battle=activeActor(campaign,'nighthawk'),actor=battle.participants.nighthawk;
 if(battle.mode!=='unified'||campaign.importedSubclassId!=='rogue-arcane-trickster'||(campaign.character?.level??1)<3)throw Error('Arcane Trickster Mage Hand Legerdemain is not available');
 if(actor.actionUsed||actor.hp<=0||cannotAct(actor))throw Error('Action unavailable');
 requireDazeChoice(actor,'action');
 if(!description.trim()||description.length>160)throw Error('Describe the intended Mage Hand interaction');
 return save(campaign,{...battle,participants:{...battle.participants,nighthawk:{...actor,actionUsed:true}},log:[...battle.log,'Mage Hand Legerdemain: '+description.trim()+' (DM adjudication required; no automatic object effects)']});
}
/** Supported Warlock invocations are resolved with the same encounter action economy. */
export function useImportedWarlockInvocation(campaign:Campaign,invocation:'Armor of Shadows'|'Mask of Many Faces'):Campaign{
 requireArmorSpellcasting(campaign);
 const battle=activeActor(campaign,'nighthawk'),actor=battle.participants.nighthawk;
 if(battle.mode!=='unified'||campaign.characterIdentity?.classId!=='warlock'||!(campaign.importedWarlockInvocations??campaign.characterBuild?.selections.magic?.invocations??[]).includes(invocation))throw Error('Warlock invocation is not known');
 if(actor.hp<=0||actor.actionUsed||cannotAct(actor))throw Error('Invocation action unavailable');
 requireDazeChoice(actor,'action');
 if(invocation==='Armor of Shadows'){
  if(campaign.encounterLoadout?.armorId||campaign.encounterLoadout?.shieldId)throw Error('Armor of Shadows requires no equipped armor or shield');
  const ac=13+abilityModifier(campaign.character!.scores.dex);
  return save(campaign,{...battle,participants:{...battle.participants,nighthawk:{...actor,actionUsed:true,armorClass:ac}},log:[...battle.log,'Armor of Shadows: Mage Armor AC '+ac+' (action; until encounter ends or equipment changes)']});
 }
 return save(campaign,{...battle,participants:{...battle.participants,nighthawk:{...actor,actionUsed:true}},log:[...battle.log,'Mask of Many Faces: Disguise Self cast without spell slot (appearance DM adjudicated)']});
}
/** Eldritch Blast: verified d20 and damage dice, with Agonizing Blast CHA bonus. */
export function attackImportedEldritchBlast(campaign:Campaign,targetId:string,roll:number,damageDice:number,secondD20?:number):Campaign{
 requireArmorSpellcasting(campaign);
 const battle=activeActor(campaign,'nighthawk'),actor=battle.participants.nighthawk,target=battle.participants[targetId],ch=campaign.character;
 if(battle.mode!=='unified'||campaign.characterIdentity?.classId!=='warlock'||!ch?.cantrips?.includes('Eldritch Blast'))throw Error('Eldritch Blast is not known');
 if(!target||target.actorKind!=='enemy'||target.armorClass===undefined||!Number.isInteger(roll)||roll<1||roll>20||!Number.isInteger(damageDice)||damageDice<1||damageDice>(roll===20?20:10))throw Error('Verified target and damage roll required (2d10 total on a natural 20)');
 const range=Math.max(Math.abs(actor.x-target.x),Math.abs(actor.y-target.y))*5;
 if(range>120)throw Error('Eldritch Blast target exceeds 120 feet');
 const cha=abilityModifier(ch.scores.cha),bonus=ch.proficiencyBonus+cha;
 const agonizing=(campaign.importedWarlockInvocations??[]).includes('Agonizing Blast');
 const result=attackCompanion(campaign,'nighthawk',targetId,roll,bonus,target.armorClass,damageDice,agonizing?cha:0,'Force',120,secondD20);
 return {...result,companionEncounter:{...result.companionEncounter!,log:[...result.companionEncounter!.log,`Eldritch Blast: ${agonizing?'Agonizing Blast Charisma damage bonus applied':'base 1d10 force'} (verified roll)`]}};
}
/** Celestial Healing Light: spend verified d6s as a bonus action, including an ally. */
export function useImportedHealingLight(campaign:Campaign,targetId:string,dice:number[]):Campaign{
 const battle=activeActor(campaign,'nighthawk'),actor=battle.participants.nighthawk,target=battle.participants[targetId],ch=campaign.character;
 const pool=ch?.resources?.['Healing Light'];
 if(battle.mode!=='unified'||campaign.characterIdentity?.classId!=='warlock'||campaign.importedSubclassId!=='warlock-celestial'||!pool||!ch)throw Error('Celestial Healing Light unavailable');
 if(!target||target.actorKind==='enemy'||actor.bonusActionUsed||actor.hp<=0||cannotAct(actor))throw Error('Healing Light target or bonus action unavailable');
 requireDazeChoice(actor,'action');
 if(!dice.length||dice.length>Math.max(1,abilityModifier(ch.scores.cha))||pool.used+dice.length>pool.maximum||dice.some(n=>!Number.isInteger(n)||n<1||n>6))throw Error('Provide eligible Healing Light d6 rolls within the remaining pool');
 const range=Math.max(Math.abs(actor.x-target.x),Math.abs(actor.y-target.y))*5;
 if(range>60)throw Error('Healing Light range is 60 feet');
 const healed=Math.min(target.maxHp-target.hp,dice.reduce((a,b)=>a+b,0));
 const next=save(campaign,{...battle,participants:{...battle.participants,nighthawk:{...actor,bonusActionUsed:true},[targetId]:{...target,hp:target.hp+healed,...(targetId==='nighthawk'?{bonusActionUsed:true}:{})}},log:[...battle.log,'Celestial Healing Light '+dice.join('+')+' healed '+healed+' HP to '+targetId]});
 return {...next,character:{...ch,resources:{...ch.resources,'Healing Light':{...pool,used:pool.used+dice.length}},...(targetId==='nighthawk'?{currentHitPoints:Math.min(ch.maxHitPoints??target.maxHp,(ch.currentHitPoints??target.hp)+healed)}:{})}};
}
/** Eldritch Mind: use the higher of two verified Constitution save totals. */
export function resolveWarlockEldritchMindSave(campaign:Campaign,damage:number,firstTotal:number,secondTotal:number):Campaign{
 if(campaign.characterIdentity?.classId!=='warlock'||!(campaign.importedWarlockInvocations??campaign.characterBuild?.selections.magic?.invocations??[]).includes('Eldritch Mind'))throw Error('Eldritch Mind invocation not known');
 if(![firstTotal,secondTotal].every(n=>Number.isInteger(n)&&n>=0&&n<=100))throw Error('Provide two verified Constitution save totals');
 const next=resolveCompanionConcentrationSave(campaign,'nighthawk',damage,Math.max(firstTotal,secondTotal));
 return {...next,companionEncounter:{...next.companionEncounter!,log:[...next.companionEncounter!.log,`Eldritch Mind advantage: higher of ${firstTotal} and ${secondTotal}`]}};
}
/** Diviner Portent replaces the d20 before a verified spell attack is resolved. */
export function useImportedWizardPortentAttack(campaign:Campaign,index:number,targetId:string,damageRoll:number):Campaign{
 const battle=activeActor(campaign,'nighthawk'),actor=battle.participants.nighthawk,target=battle.participants[targetId],ch=campaign.character;
 const portents=campaign.importedWizardPortents??[];
 if(battle.mode!=='unified'||campaign.characterIdentity?.classId!=='wizard'||campaign.importedSubclassId!=='wizard-diviner'||!ch||!ch.cantrips?.includes('Fire Bolt')||!Number.isInteger(index)||index<0||index>=portents.length||!Number.isInteger(portents[index])||portents[index]<1||portents[index]>20)throw Error('No verified Portent die available');
 if(!target||target.actorKind!=='enemy'||actor.actionUsed||actor.hp<=0||cannotAct(actor)||!Number.isInteger(damageRoll)||damageRoll<1||damageRoll>10)throw Error('Portent attack unavailable');
 requireDazeChoice(actor,'action');
 const roll=portents[index],bonus=ch.proficiencyBonus+abilityModifier(ch.scores.int);
 const result=attackCompanion(campaign,'nighthawk',targetId,roll,bonus,target.armorClass??10,damageRoll,0,'Fire',120);
 return {...result,importedWizardPortents:portents.filter((_,i)=>i!==index),companionEncounter:{...result.companionEncounter!,log:[...result.companionEncounter!.log,`Diviner Portent used stored d20 ${roll} for a spell attack (Fire Bolt 1d10 verified; no slot spent)`]}};
}

/** Strict, single-target verified Wizard spell resolution. Area spells are not supported here. */
export type WizardSpellResolution={spell:'Magic Missile'|'Scorching Ray'|'Hold Person';targetId:string;slotLevel:1|2;damageDice?:number[];attackRolls?:number[];saveTotal?:number;saveModifier?:number;portentIndex?:number;humanoidConfirmed?:boolean};
export function resolveImportedWizardSpell(campaign:Campaign,choice:WizardSpellResolution):Campaign{
 requireArmorSpellcasting(campaign);
 const battle=activeActor(campaign,'nighthawk'),caster=battle.participants.nighthawk,target=battle.participants[choice.targetId],ch=campaign.character;
 if(battle.mode!=='unified'||campaign.characterIdentity?.classId!=='wizard'||!ch||!target||target.actorKind!=='enemy'||target.hp<=0||caster.actionUsed||caster.hp<=0||cannotAct(caster))throw Error('Wizard spell requires an eligible turn and enemy target');
 requireDazeChoice(caster,'action');
 if(!['Magic Missile','Scorching Ray','Hold Person'].includes(choice.spell)||!ch.preparedSpells?.includes(choice.spell))throw Error('Unsupported or unprepared Wizard spell');
 if(![1,2].includes(choice.slotLevel)||choice.slotLevel<(choice.spell==='Magic Missile'?1:2))throw Error('Spell requires an eligible slot rank');
 const range=Math.max(Math.abs(caster.x-target.x),Math.abs(caster.y-target.y))*5;
 if(range>(choice.spell==='Hold Person'?60:120)||!companionLineOfSight(battle,caster,target))throw Error('Target out of spell range or line of sight');
 const dice=choice.damageDice??[],rolls=choice.attackRolls??[];
 const portent=choice.portentIndex,stored=campaign.importedWizardPortents??[];
 if(portent!==undefined&&(campaign.importedSubclassId!=='wizard-diviner'||!Number.isInteger(portent)||portent<0||portent>=stored.length||!Number.isInteger(stored[portent])||stored[portent]<1||stored[portent]>20))throw Error('Portent replacement unavailable');
 if(portent!==undefined&&choice.spell==='Magic Missile')throw Error('Magic Missile has no d20 to replace');
 if(choice.spell==='Magic Missile'&&(dice.length!==3+(choice.slotLevel-1)||dice.some(n=>!Number.isInteger(n)||n<1||n>4)))throw Error('Verify one d4 per Magic Missile dart');
 if(choice.spell==='Scorching Ray'&&(dice.length!==3||rolls.length!==3||dice.some((n,i)=>!Number.isInteger(n)||n<2||n>(rolls[i]===20?24:12))||rolls.some(n=>!Number.isInteger(n)||n<1||n>20)))throw Error('Verify three d20 attacks and three 2d6 damage totals (critical hits 4d6)');
 if(choice.spell==='Hold Person'&&!choice.humanoidConfirmed)throw Error('Hold Person requires verified humanoid target');
 if(choice.spell==='Scorching Ray'&&(!Number.isInteger(target.armorClass)||target.armorClass!<1||(battle.cover??[]).some(p=>p.x===target.x&&p.y===target.y)))throw Error('Verify target AC and resolve cover before spell attacks');
 if(choice.spell==='Hold Person'&&(!Number.isInteger(choice.saveTotal)||choice.saveTotal!<0||choice.saveTotal!>100||dice.length||rolls.length||portent!==undefined&&(!Number.isInteger(choice.saveModifier)||choice.saveModifier! < -10||choice.saveModifier!>30)))throw Error('Verified Wisdom save total required');
 const slots=ch.spellSlots,rank=choice.slotLevel,max=rank===1?slots?.level1:slots?.level2,used=rank===1?slots?.usedLevel1:slots?.usedLevel2;
 if(max===undefined||used===undefined||!Number.isInteger(max)||!Number.isInteger(used)||used>=max||used<0)throw Error('No eligible Wizard spell slot remaining');
 const dc=8+ch.proficiencyBonus+abilityModifier(ch.scores.int),bonus=ch.proficiencyBonus+abilityModifier(ch.scores.int);
 let damage=0,success=false;
 if(choice.spell==='Magic Missile')damage=dice.reduce((a,b)=>a+b+1,0);
 if(choice.spell==='Scorching Ray')damage=dice.reduce((sum,die,i)=>{const roll=i===0&&portent!==undefined?stored[portent]:rolls[i];return sum+(roll===20||roll!==1&&roll+bonus>=target.armorClass!?die:0)},0);
 if(choice.spell==='Hold Person')success=(portent!==undefined?stored[portent]+choice.saveModifier!:choice.saveTotal!)>=dc;
 // Portent replaces the d20, not a verified total. For saving throws require a separate verified modifier.
 const nextTarget=choice.spell==='Hold Person'&&!success?{...target,conditions:[...new Set([...target.conditions,'Paralyzed' as const])]}:damage?(choice.spell==='Scorching Ray'?resolveTypedCompanionDamage(campaign,choice.targetId,target,damage,'Fire').updated:damagedActor(target,damage)):target;
 const preparedBattle=caster.concentratingOn==='Hold Person'&&choice.spell==='Hold Person'?clearWizardHoldPerson(battle):battle;
 const nextBattle={...preparedBattle,wizardHoldPersonTargets:choice.spell==='Hold Person'&&!success?[choice.targetId]:preparedBattle.wizardHoldPersonTargets,participants:{...preparedBattle.participants,nighthawk:{...caster,actionUsed:true,...(choice.spell==='Hold Person'?{concentratingOn:'Hold Person'}:{})},[choice.targetId]:choice.spell==='Hold Person'&&!success?{...preparedBattle.participants[choice.targetId],conditions:[...new Set([...preparedBattle.participants[choice.targetId].conditions,'Paralyzed' as const])]}:nextTarget},log:[...preparedBattle.log,`Wizard ${choice.spell} rank ${rank} vs ${choice.targetId}: ${choice.spell==='Hold Person'?(success?'Wisdom save passed':'Wisdom save failed; Paralyzed'):damage+' verified damage'}${portent!==undefined?' (Portent '+stored[portent]+')':''}`]};
 const result=save(campaign,nextBattle);
 return {...result,character:{...ch,spellSlots:{...slots!,...(rank===1?{usedLevel1:used+1}:{usedLevel2:used+1})}},...(portent!==undefined?{importedWizardPortents:stored.filter((_,i)=>i!==portent)}:{})};
}

/** A Diviner may substitute a stored Portent d20 for any verified enemy attack roll. */
export function resolveWizardPortentAttack(campaign:Campaign,index:number,attackerId:string,targetId:string,attackModifier:number,damage:number,damageType:DamageType):Campaign{
 const battle=encounter(campaign),dice=campaign.importedWizardPortents??[],roll=dice[index];
 if(battle.mode!=='unified'||campaign.characterIdentity?.classId!=='wizard'||campaign.importedSubclassId!=='wizard-diviner'||!Number.isInteger(roll)||roll<1||roll>20||!Number.isInteger(attackModifier)||!Number.isInteger(damage)||damage<0||damage>100)throw Error('Portent attack requires verified statistics');
 const target=battle.participants[targetId];if(!target||!Number.isInteger(target.armorClass))throw Error('Target AC unverified');
 const next=attackCompanion(campaign,attackerId,targetId,roll,attackModifier,target.armorClass!,damage,0,damageType);
 return {...next,importedWizardPortents:dice.filter((_,i)=>i!==index)};
}
/** Replace the raw d20, retaining the explicitly verified save modifier. */
export function resolveWizardPortentSave(campaign:Campaign,index:number,actorId:string,ability:'Strength'|'Dexterity'|'Constitution'|'Intelligence'|'Wisdom'|'Charisma',modifier:number,dc:number):{campaign:Campaign;success:boolean}{
 const dice=campaign.importedWizardPortents??[],roll=dice[index];
 if(campaign.companionEncounter?.mode!=='unified'||campaign.characterIdentity?.classId!=='wizard'||campaign.importedSubclassId!=='wizard-diviner'||!Number.isInteger(roll)||roll<1||roll>20||!Number.isInteger(modifier)||modifier< -10||modifier>30)throw Error('Portent save requires a verified modifier and die');
 const result=resolveCompanionSavingThrow(campaign,actorId,ability,roll+modifier,dc);
 return {...result,campaign:{...result.campaign,importedWizardPortents:dice.filter((_,i)=>i!==index)}};
}
/** Hold Person target repeats the Wisdom save at the end of its own turn. */
export function resolveWizardHoldPersonEndSave(campaign:Campaign,targetId:string,total:number,portentIndex?:number,modifier?:number):Campaign{
 const battle=activeActor(campaign,targetId),target=battle.participants[targetId],caster=battle.participants.nighthawk;
 if(battle.mode!=='unified'||campaign.characterIdentity?.classId!=='wizard'||caster?.concentratingOn!=='Hold Person'||!battle.wizardHoldPersonTargets?.includes(targetId)||!target?.conditions.includes('Paralyzed'))throw Error('No active Wizard Hold Person on this target');
 if(!Number.isInteger(total)||total<0||total>100)throw Error('Verified Wisdom save required');
 const dice=campaign.importedWizardPortents??[],portent=portentIndex===undefined?undefined:dice[portentIndex];
 if(portentIndex!==undefined&&(campaign.importedSubclassId!=='wizard-diviner'||!Number.isInteger(portent)||portent!<1||portent!>20||!Number.isInteger(modifier)||modifier!< -10||modifier!>30))throw Error('Verified Portent and Wisdom modifier required');
 const effective=portent===undefined?total:portent+modifier!;
 const dc=8+campaign.character!.proficiencyBonus+abilityModifier(campaign.character!.scores.int),passed=effective>=dc;
 const updated={...battle,wizardHoldPersonTargets:passed?battle.wizardHoldPersonTargets.filter(id=>id!==targetId):battle.wizardHoldPersonTargets,participants:{...battle.participants,[targetId]:passed?{...target,conditions:target.conditions.filter(c=>c!=='Paralyzed')}:target},log:[...battle.log,`Hold Person end-of-turn Wisdom save ${effective} vs ${dc}: ${passed?'freed':'remains paralyzed'}`]};
 const next=save(campaign,updated);
 return portentIndex===undefined?next:{...next,importedWizardPortents:dice.filter((_,i)=>i!==portentIndex)};
}
/** Scorching Ray resolves three independently targeted rays with verified attack and damage dice. */
export function resolveWizardScorchingRayMulti(campaign:Campaign,targets:[string,string,string],rolls:[number,number,number],damage:[number,number,number],portentIndex?:number):Campaign{
 const battle=activeActor(campaign,'nighthawk'),caster=battle.participants.nighthawk,ch=campaign.character;
 if(targets.length!==3||rolls.length!==3||damage.length!==3)throw Error('Exactly three verified rays required');
 if(battle.mode!=='unified'||campaign.characterIdentity?.classId!=='wizard'||!ch?.preparedSpells?.includes('Scorching Ray')||caster.actionUsed||caster.hp<=0||cannotAct(caster)||!ch.spellSlots?.level2||ch.spellSlots.usedLevel2!>=ch.spellSlots.level2)throw Error('Scorching Ray unavailable');
 const dice=campaign.importedWizardPortents??[],portent=portentIndex===undefined?undefined:dice[portentIndex];
 if(portentIndex!==undefined&&(campaign.importedSubclassId!=='wizard-diviner'||!Number.isInteger(portent)||portent!<1||portent!>20))throw Error('Portent unavailable');
 const participants={...battle.participants},bonus=ch.proficiencyBonus+abilityModifier(ch.scores.int);let total=0;
 for(let i=0;i<3;i++){
  const target=participants[targets[i]],roll=i===0&&portent!==undefined?portent:rolls[i];
  if(!target||target.actorKind!=='enemy'||target.hp<=0||!Number.isInteger(target.armorClass)||target.armorClass!<1||!Number.isInteger(rolls[i])||rolls[i]<1||rolls[i]>20||!Number.isInteger(damage[i])||damage[i]<2||damage[i]>(roll===20?24:12))throw Error('Verify each ray target, attack and damage dice');
  if(Math.max(Math.abs(caster.x-target.x),Math.abs(caster.y-target.y))*5>120||!companionLineOfSight(battle,caster,target)||(battle.cover??[]).some(p=>p.x===target.x&&p.y===target.y))throw Error('Ray target out of range, obscured or cover unverified');
  const hit=roll===20||roll!==1&&roll+bonus>=target.armorClass!;if(hit){const result=resolveTypedCompanionDamage(campaign,targets[i],target,damage[i],'Fire');
   participants[targets[i]]=result.updated;total+=result.taken;}
 }
 const next=save(campaign,{...battle,participants:{...participants,nighthawk:{...caster,actionUsed:true}},log:[...battle.log,`Wizard Scorching Ray: three verified rays, ${total} total fire damage`]});
 return {...next,character:{...ch,spellSlots:{...ch.spellSlots,usedLevel2:(ch.spellSlots.usedLevel2??0)+1}},...(portentIndex===undefined?{}:{importedWizardPortents:dice.filter((_,i)=>i!==portentIndex)})};
}

/** Deterministic multi-target Magic Missile: each verified dart has its own d4 and target. */
export function resolveWizardMagicMissileMulti(campaign:Campaign,targets:string[],dice:number[],rank:1|2):Campaign{
 requireArmorSpellcasting(campaign);
 const battle=activeActor(campaign,'nighthawk'),caster=battle.participants.nighthawk,ch=campaign.character;
 if(battle.mode!=='unified'||campaign.characterIdentity?.classId!=='wizard'||!ch?.preparedSpells?.includes('Magic Missile')||caster.actionUsed||caster.hp<=0||cannotAct(caster))throw Error('Magic Missile unavailable');
 if(rank!==1&&rank!==2)throw Error('Invalid Magic Missile slot');
 const count=rank+2;
 if(targets.length!==count||dice.length!==count||dice.some(d=>!Number.isInteger(d)||d<1||d>4))throw Error('Verify each Magic Missile dart and target');
 const slots=ch.spellSlots,used=rank===1?slots?.usedLevel1:slots?.usedLevel2,max=rank===1?slots?.level1:slots?.level2;
 if(!Number.isInteger(used)||!Number.isInteger(max)||used!>=max!)throw Error('Magic Missile slot unavailable');
 const participants={...battle.participants};
 // Validate the entire casting before applying any damage or expending a slot.
 for(const id of targets){const target=battle.participants[id];if(!target||target.actorKind!=='enemy'||target.hp<=0||Math.max(Math.abs(caster.x-target.x),Math.abs(caster.y-target.y))*5>120||!companionLineOfSight(battle,caster,target))throw Error('Invalid Magic Missile target');}
 targets.forEach((id,i)=>{participants[id]=damagedActor(participants[id],dice[i]+1)});
 const next=save(campaign,{...battle,participants:{...participants,nighthawk:{...caster,actionUsed:true}},log:[...battle.log,`Wizard Magic Missile rank ${rank}: ${count} verified darts across ${new Set(targets).size} targets`]});
 return {...next,character:{...ch,spellSlots:{...slots!,...(rank===1?{usedLevel1:used!+1}:{usedLevel2:used!+1})}}};
}

/** Resolve a verified Dexterity save for a level-seven imported Rogue's Evasion.
 * Successful saves take zero damage; failed saves take half (rounded down). */
export function resolveImportedRogueEvasion(campaign:Campaign,saveSucceeded:boolean,verifiedDamage:number,type:DamageType):Campaign{
 const battle=encounter(campaign),rogue=battle.participants.nighthawk;
 if(battle.mode!=='unified'||campaign.characterIdentity?.classId!=='rogue'||(campaign.character?.level??1)<7)throw Error('Evasion requires imported Rogue level 7');
 if(!rogue||rogue.hp<=0||rogue.conditions.some(condition=>['Incapacitated','Paralyzed','Stunned','Unconscious'].includes(condition)))throw Error('Evasion unavailable while incapacitated');
 if(!Number.isInteger(verifiedDamage)||verifiedDamage<0||verifiedDamage>1000)throw Error('Verified Dexterity save damage required');
 const applied=saveSucceeded?0:Math.floor(verifiedDamage/2);
 const next=damageCompanion(campaign,'nighthawk',applied,type);
 return save(next,{...next.companionEncounter!,log:[...next.companionEncounter!.log,`Rogue Evasion: ${saveSucceeded?'successful':'failed'} Dexterity save; ${applied} of ${verifiedDamage} damage applied`]});
}

/** Narrow deterministic Arcane Trickster combat path: Hold Person against one verified humanoid.
 * Hidden status is DM-adjudicated for this target at the instant of casting, never inferred
 * from the Invisible condition. The two d20 rolls are independently verified. */
export function castArcaneTricksterHoldPerson(campaign:Campaign,choice:{targetId:string;slotLevel:2;humanoidConfirmed:boolean;hiddenFromTarget:boolean;saveRolls:[number,number];saveModifier:number}):Campaign{
 requireArmorSpellcasting(campaign);
 const battle=activeActor(campaign,'nighthawk'),caster=battle.participants.nighthawk,target=battle.participants[choice.targetId],ch=campaign.character;
 if(battle.mode!=='unified'||campaign.characterIdentity?.classId!=='rogue'||campaign.importedSubclassId!=='rogue-arcane-trickster'||(ch?.level??0)<7||!ch||!caster||caster.hp<=0||caster.actionUsed||cannotAct(caster))throw Error('Arcane Trickster cannot cast on this turn');
 if(!ch.preparedSpells?.includes('Hold Person')||choice.slotLevel!==2||!choice.humanoidConfirmed)throw Error('Prepared Hold Person and verified humanoid target required');
 if(!target||target.actorKind!=='enemy'||target.hp<=0||Math.max(Math.abs(target.x-caster.x),Math.abs(target.y-caster.y))*5>60||!companionLineOfSight(battle,caster,target))throw Error('Target is not a visible enemy within 60 feet');
 const slots=ch.spellSlots;
 if(!slots||!Number.isInteger(slots.level2)||!Number.isInteger(slots.usedLevel2)||(slots.usedLevel2??-1)<0||(slots.usedLevel2??0)>=(slots.level2??0))throw Error('No available level-two spell slot');
 if(typeof choice.hiddenFromTarget!=='boolean'||typeof choice.humanoidConfirmed!=='boolean')throw Error('DM must adjudicate hidden state and target type');
 const dc=8+ch.proficiencyBonus+abilityModifier(ch.scores.int);
 const result=resolveRogueMagicalAmbushSave(campaign,choice.hiddenFromTarget,choice.saveRolls,choice.saveModifier,dc);
 const participants={...clearRogueHoldPerson(battle).participants};
 participants[choice.targetId]=result.success?participants[choice.targetId]:{...participants[choice.targetId],conditions:[...new Set([...participants[choice.targetId].conditions,'Paralyzed' as const])]};
 participants.nighthawk={...caster,actionUsed:true,concentratingOn:'Hold Person'};
 const updated={...battle,participants,rogueHoldPersonTargets:result.success?[]:[choice.targetId],log:[...battle.log,`Arcane Trickster Hold Person on ${choice.targetId}: Wisdom save ${result.total} vs DC ${dc}; ${result.disadvantage?'Magical Ambush disadvantage':'normal save'}; ${result.success?'saved':'paralyzed'}`]};
 return {...save(campaign,updated),character:{...ch,spellSlots:{...slots,usedLevel2:(slots.usedLevel2??0)+1}}};
}
export function resolveArcaneTricksterHoldPersonEndSave(campaign:Campaign,targetId:string,total:number):Campaign{
 const battle=activeActor(campaign,targetId),target=battle.participants[targetId],caster=battle.participants.nighthawk;
 if(battle.mode!=='unified'||campaign.importedSubclassId!=='rogue-arcane-trickster'||caster?.concentratingOn!=='Hold Person'||!battle.rogueHoldPersonTargets?.includes(targetId)||!target?.conditions.includes('Paralyzed'))throw Error('No active Arcane Trickster Hold Person on this target');
 if(!Number.isInteger(total)||total<0||total>100)throw Error('Verified Wisdom save total required');
 const ch=campaign.character!,dc=8+ch.proficiencyBonus+abilityModifier(ch.scores.int),passed=total>=dc;
 return save(campaign,{...battle,rogueHoldPersonTargets:passed?battle.rogueHoldPersonTargets.filter(id=>id!==targetId):battle.rogueHoldPersonTargets,participants:{...battle.participants,[targetId]:passed?{...target,conditions:target.conditions.filter(c=>c!=='Paralyzed')}:target},log:[...battle.log,`Arcane Trickster Hold Person end save ${total} vs DC ${dc}: ${passed?'passed':'failed'}`]});
}

/** Reuse the 2024 weapon hand planner in the full class-feature engine.
 * Preferred equipment remains unchanged: the selected carried weapon only
 * overrides the effective attack weapon for this one adjudicated strike.
 * The engine itself continues to resolve mastery, conditions, Sneak Attack,
 * ammunition, hit points, and class-specific actions.
 */
export function unifiedCarriedWeaponChoices(campaign:Campaign) {
 const battle=encounter(campaign);
 if(battle.mode!=='unified'||!campaign.characterIdentity) return [];
 const hands=battle.weaponHands??{
  main:campaign.encounterLoadout?.weaponId,off:campaign.encounterLoadout?.offhandWeaponId
 };
 return accessibleOrdinaryAttacks(campaign)
  .filter(profile=>profile.itemId&&profile.mode!=='offhand'&&profile.mode!=='monk-bonus'&&profile.mode!=='unarmed')
  .map(profile=>{
   const handPlan=planOrdinaryWeaponAttack(campaign,profile,{
    hands,objectInteractionUsed:battle.weaponObjectInteractionUsed
   });
   const missing=profile.ammoName&&profile.count<=0?'No '+profile.ammoName+' remaining':
    profile.mode==='thrown'&&profile.count<=0?'No '+profile.name+' remaining':undefined;
   return {...profile,handPlan:missing?{...handPlan,eligible:false,reason:missing,summary:missing}:handPlan};
  });
}
export function unifiedHeldWeapons(campaign:Campaign):CombatWeaponHands{
 const battle=encounter(campaign);
 if(battle.mode!=='unified')throw Error('Unified encounter required');
 return battle.weaponHands?{...battle.weaponHands}:{
  main:campaign.encounterLoadout?.weaponId,off:campaign.encounterLoadout?.offhandWeaponId
 };
}

/** Stow one held weapon using the free object interaction, without spending an
 * Action, Bonus Action, or any of this turn's Extra Attack strikes. */
export function stowUnifiedHeldWeapon(campaign:Campaign,hand:'main'|'off'):Campaign{
 const battle=activeActor(campaign,'nighthawk');
 if(battle.mode!=='unified'||!campaign.characterIdentity)
  throw Error('A character in unified combat is required');
 if(battle.weaponObjectInteractionUsed)throw Error('Object interaction already used this turn');
 if(battle.phaseThree?.pendingHit)throw Error('Resolve the pending reaction first');
 const hands=unifiedHeldWeapons(campaign);
 const weaponId=hands[hand];
 if(!weaponId)throw Error('That hand is already empty');
 const improvisedId=weaponId.startsWith('improvised:')?weaponId.slice('improvised:'.length):undefined;
 const scene=improvisedId?battle.improvisedScene?.[improvisedId]:undefined;
 const player=battle.participants.nighthawk;
 const sceneUpdate=scene&&improvisedId?{
  improvisedScene:{...battle.improvisedScene,[improvisedId]:{...scene,state:'ground' as const,x:player.x,y:player.y}},
  objects:{...battle.objects,[improvisedId]:{x:player.x,y:player.y,hp:scene.hp}}
 }:{};
 const name=scene?.name??ITEMS.find(item=>item.id===weaponId)?.name??weaponId;
 return save(campaign,{...battle,...sceneUpdate,weaponHands:{...hands,[hand]:undefined},
  weaponObjectInteractionUsed:true,log:[...battle.log,'Nighthawk stows '+name+' (free object interaction)']});
}

/** The 2024 Dual Wielder Quick Draw benefit spends the once-per-turn
 * object interaction, not the Attack action. It draws or stows up to two
 * eligible weapons, never an arbitrary mixture of draw and stow. */
export function quickDrawUnifiedWeapons(campaign:Campaign,
 request:{kind:'draw';weapons:[string,string]}|{kind:'stow'}):Campaign{
 const battle=activeActor(campaign,'nighthawk');
 if(battle.mode!=='unified'||!hasOrdinaryQuickDraw(campaign))
  throw Error('Quick Draw requires the earned Dual Wielder feat');
 if(battle.weaponObjectInteractionUsed)throw Error('Object interaction already spent this turn');
 if(battle.phaseThree?.pendingHit||battle.phaseThree?.pendingReady||
    battle.pendingOpportunity?.attackerIds.length)throw Error('Resolve the pending reaction first');
 const hands=unifiedHeldWeapons(campaign);
 const eligible=(id?:string)=>{
  const item=ITEMS.find(w=>w.id===id&&w.category==='weapon');
  return item&&!item.properties?.includes('Two-Handed')&&!item.properties?.includes('Two-Handed unless mounted')?item:undefined;
 };
 let next:CombatWeaponHands;
 let description:string;
 if(request.kind==='stow'){
  const held=[hands.main,hands.off].filter((id):id is string=>!!id);
  if(held.length===0||held.some(id=>!eligible(id)))
   throw Error('Quick Draw can only stow held one-handed weapons');
  next={};
  description='stowed '+held.map(id=>eligible(id)!.name).join(' and ');
 }else{
  if(!Array.isArray(request.weapons)||request.weapons.length!==2||
     request.weapons.some(id=>typeof id!=='string'))
   throw Error('Quick Draw requires exactly two specified weapon copies');
  if(hands.main||hands.off||campaign.encounterLoadout?.shieldId)
   throw Error('Both hands must be free for a paired Quick Draw');
  const selected=request.weapons.map(id=>eligible(id));
  if(selected.some(item=>!item))throw Error('Quick Draw cannot draw two-handed weapons');
  const counts=new Map<string,number>();
  for(const item of selected){
   counts.set(item!.name,(counts.get(item!.name)??0)+1);
  }
  for(const [name,count] of counts){
   const owned=(campaign.inventoryLedger?.gear??[]).filter(g=>g.name.toLowerCase()===name.toLowerCase())
    .reduce((n,g)=>n+g.quantity,0);
   if(owned<count)throw Error('Not enough physical copies of '+name+' to draw');
  }
  next={main:selected[0]!.id,off:selected[1]!.id};
  description='drew '+selected.map(item=>item!.name).join(' and ');
 }
 return save(campaign,{...battle,weaponHands:next,weaponObjectInteractionUsed:true,
  log:[...battle.log,'Quick Draw: '+description+' (object interaction)']});
}

/** All successful weapon interactions are committed atomically with the real
 * attack outcome. A rejected attack cannot change hands or spend inventory.
 * This wrapper never writes a permanent preferred-loadout change. */
export function withUnifiedCarriedWeaponAttack(
 campaign:Campaign,weaponId:string,mode:OrdinaryAttackMode,
 resolve:(usingWeapon:Campaign)=>Campaign,pairedDrawWeaponId?:string
):Campaign{
 const battle=activeActor(campaign,'nighthawk');
 if(battle.mode!=='unified'||!campaign.characterIdentity)
  throw Error('An imported character in unified combat is required');
 const selected=unifiedCarriedWeaponChoices(campaign).find(p=>p.itemId===weaponId&&p.mode===mode);
 if(!selected)throw Error('This ordinary weapon is not carried or the attack mode is unavailable');
 const plan=pairedDrawWeaponId?
  planOrdinaryWeaponAttack(campaign,selected,{
   hands:unifiedHeldWeapons(campaign),objectInteractionUsed:battle.weaponObjectInteractionUsed,
   pairedDrawWeaponId
  }):selected.handPlan;
 if(!plan.eligible)throw Error(plan.reason??'Not enough free weapon interactions');
 const temporary:Campaign={...campaign,encounterLoadout:{
  ...campaign.encounterLoadout,weaponId,
  // Physical hands govern the attack, not the preferred offhand slot.
  offhandWeaponId:plan.hands.off
 }};
 const resolved=resolve(temporary);
 const result=resolved.companionEncounter;
 if(!result||result.status!=='active'&&result.status!=='completed')
  throw Error('The verified unified attack did not resolve');
 if(!result.participants.nighthawk?.actionUsed)
  throw Error('The verified attack did not consume the required action');
 const details=plan.interactions.length?
  ['Nighthawk '+plan.interactions.join('; ')]:[];
 return {...resolved,encounterLoadout:campaign.encounterLoadout,
  companionEncounter:{...result,
   weaponHands:plan.hands,
   weaponObjectInteractionUsed:plan.objectInteractionUsed,
   log:[...battle.log,...details,...result.log.slice(battle.log.length)]}
 };
}

/** Ordinary attacks use the full verified-stat/mastery engine. Thrown attacks
 * use its dedicated immutable inventory and recovery pipeline. */
export function attackUnifiedCarriedWeapon(
 campaign:Campaign,weaponId:string,mode:OrdinaryAttackMode,
 targetId:string,roll:number,damageRoll:number,damageType:DamageType,
 rangeFeet:number,secondD20?:number,elvenAccuracyReroll?:number
):Campaign{
 if(!['melee','ranged','thrown','versatile'].includes(mode))
  throw Error('Select an ordinary main-hand attack');
 return withUnifiedCarriedWeaponAttack(campaign,weaponId,mode,using=>
  mode==='thrown'?
   attackWithThrownEquippedWeapon(using,'nighthawk',targetId,roll,damageRoll,damageType,rangeFeet,secondD20):
   attackCompanionWithVerifiedStats(using,'nighthawk',targetId,roll,damageRoll,damageType,rangeFeet,secondD20,elvenAccuracyReroll,undefined,false,mode==='versatile')
 );
}

export type ImprovisedWeaponSource={kind:'scene'|'catalog';id:string};
export type ImprovisedAttackMode='melee'|'thrown';

/** The DM explicitly approves an existing, physically placed, intact scene
 * object and adjudicates its damage type. There is no fabricated scenery or
 * automatic ordinary-weapon equivalence. */
export function approveImprovisedSceneObject(campaign:Campaign,id:string,damageType:DamageType):Campaign{
 const battle=encounter(campaign);
 const object=Object.hasOwn(battle.objects??{},id)?battle.objects?.[id]:undefined;
 if(battle.mode!=='unified'||battle.status!=='active'||!object||object.hp<=0)
  throw Error('DM must identify an intact encounter object first');
 if(!IMPROVISED_DAMAGE_TYPES.includes(damageType))throw Error('Invalid DM-approved damage type');
 if(battle.improvisedScene?.[id]?.state==='held')throw Error('Object is already being held');
 return save(campaign,{...battle,improvisedScene:{...battle.improvisedScene,
  [id]:{name:id,hp:object.hp,x:object.x,y:object.y,damageType,state:'ground'}},
  log:[...battle.log,'DM approved '+id+' as a 1d4 improvised weapon ('+damageType+')']});
}
const IMPROVISED_DAMAGE_TYPES:DamageType[]=['Acid','Bludgeoning','Cold','Fire','Force','Lightning','Necrotic','Piercing','Poison','Psychic','Radiant','Slashing','Thunder'];
const sceneToken=(id:string)=>'improvised:'+id;
const stepFeet=(a:{x:number;y:number},b:{x:number;y:number})=>Math.max(Math.abs(a.x-b.x),Math.abs(a.y-b.y))*5;

/** Pick up a verified loose object using the character's one free object
 * interaction. This is not a free Attack-action weapon draw. */
export function pickUpImprovisedSceneObject(campaign:Campaign,id:string):Campaign{
 const battle=activeActor(campaign,'nighthawk');
 if(battle.mode!=='unified'||!campaign.characterIdentity)throw Error('Imported character required');
 const scene=Object.hasOwn(battle.improvisedScene??{},id)?battle.improvisedScene?.[id]:undefined;
 const ground=Object.hasOwn(battle.objects??{},id)?battle.objects?.[id]:undefined;
 if(!scene||scene.state!=='ground'||!ground||ground.hp<=0)throw Error('DM-approved object is not on the ground');
 if(battle.weaponObjectInteractionUsed)throw Error('Object interaction already used this turn');
 const player=battle.participants.nighthawk;
 if(stepFeet(player,ground)>5||!companionLineOfSight(battle,player,ground))
  throw Error('Move within 5 feet of the improvised weapon');
 const hands=unifiedHeldWeapons(campaign);
 const hand=!hands.main?'main':!hands.off&&!campaign.encounterLoadout?.shieldId?'off':null;
 if(!hand)throw Error('Free a hand before picking up the object');
 const objects={...battle.objects};delete objects[id];
 return save(campaign,{...battle,objects,improvisedScene:{...battle.improvisedScene,
  [id]:{...scene,hp:ground.hp,state:'held',x:player.x,y:player.y}},
  weaponHands:{...hands,[hand]:sceneToken(id)},weaponObjectInteractionUsed:true,
  log:[...battle.log,'Nighthawk picked up '+scene.name+' (object interaction)']});
}

function trainedWithImprovised(campaign:Campaign):boolean{
 const selected=campaign.characterBuild?.selections;
 const trained=selected?originBenefits(selected,campaign.characterBuild?.rules.allowCompatibleLegacy??false).originFeat==='Tavern Brawler':false;
 return trained||!!campaign.importedEarnedFeats?.some(feat=>feat.name==='Tavern Brawler'&&
  feat.level<=(campaign.character?.level??0)&&feat.legacyApproved);
}
export function improvisedAttackChoices(campaign:Campaign){
 const battle=encounter(campaign),hands=battle.weaponHands??{};
 if(battle.status!=='active'||battle.mode!=='unified'||!campaign.characterIdentity)return [];
 const scene=Object.entries(battle.improvisedScene??{}).filter(([id,o])=>o.state==='held'&&
  (hands.main===sceneToken(id)||hands.off===sceneToken(id))).flatMap(([id,o])=>[
   {key:'scene:'+id+':melee',name:o.name,source:{kind:'scene' as const,id},mode:'melee' as const,damageType:o.damageType},
   {key:'scene:'+id+':thrown',name:o.name,source:{kind:'scene' as const,id},mode:'thrown' as const,damageType:o.damageType}
  ]);
 const catalog=accessibleOrdinaryAttacks(campaign).filter(p=>p.itemId&&p.mode!=='unarmed').flatMap<{key:string;name:string;source:ImprovisedWeaponSource;mode:ImprovisedAttackMode;damageType:DamageType}>(p=>{
  if(p.mode==='ranged')return [{key:'catalog:'+p.itemId+':melee',name:p.name+' (melee)',
   source:{kind:'catalog' as const,id:p.itemId!},mode:'melee' as const,damageType:'Bludgeoning' as DamageType}];
  if(p.mode==='melee'&&!p.ranged&&!ITEMS.find(w=>w.id===p.itemId)?.properties?.some(v=>v.startsWith('Thrown ')))
   return [{key:'catalog:'+p.itemId+':thrown',name:p.name+' (improvised throw)',
    source:{kind:'catalog' as const,id:p.itemId!},mode:'thrown' as const,damageType:'Bludgeoning' as DamageType}];
  return [];
 });
 return [...scene,...catalog.filter((p,index,items)=>items.findIndex(q=>q.key===p.key)===index)];
}

export function improvisedAttackInfo(campaign:Campaign,source:ImprovisedWeaponSource,mode:ImprovisedAttackMode,damageType:DamageType){
 const battle=encounter(campaign),actor=battle.participants.nighthawk,ch=campaign.character;
 if(battle.mode!=='unified'||battle.status!=='active'||!actor||!ch||!campaign.characterIdentity)
  throw Error('Active imported-character encounter required');
 if(!IMPROVISED_DAMAGE_TYPES.includes(damageType))throw Error('Invalid DM-approved damage type');
 let hands=unifiedHeldWeapons(campaign),objectUsed=!!battle.weaponObjectInteractionUsed;
 if(source.kind==='scene'){
  const scene=Object.hasOwn(battle.improvisedScene??{},source.id)?battle.improvisedScene?.[source.id]:undefined;
  if(!scene||scene.state!=='held'||scene.damageType!==damageType||
   ![hands.main,hands.off].includes(sceneToken(source.id)))
   throw Error('Hold a DM-approved object with its approved damage type first');
 }else{
  const item=ITEMS.find(w=>w.id===source.id&&w.category==='weapon');
  if(!item)throw Error('Ordinary weapon not found');
  const wrongUse=mode==='melee'?weaponAttackProfile(item).rangedWeapon:
   !weaponAttackProfile(item).rangedWeapon&&!item.properties?.some(p=>p.startsWith('Thrown '));
  if(!wrongUse)throw Error('Use the ordinary weapon attack for its normal attack mode');
  const profile=accessibleOrdinaryAttacks(campaign).find(p=>p.itemId===item.id&&
   (mode==='melee'?p.mode==='ranged':p.mode==='melee'));
  if(!profile)throw Error('Weapon is not carried');
  // A weapon lacking Thrown is not drawn for free as part of the throw.
  const plan=planOrdinaryWeaponAttack(campaign,{...profile,mode:'melee',ammoName:undefined,action:'action'},{
   hands,objectInteractionUsed:objectUsed});
  if(!plan.eligible)throw Error(plan.reason??'Insufficient weapon interactions');
  hands=plan.hands;objectUsed=plan.objectInteractionUsed;
 }
 const modifier=abilityModifier(ch.scores[mode==='thrown'?'dex':'str']);
 return {hands,objectUsed,attackModifier:modifier+(trainedWithImprovised(campaign)?ch.proficiencyBonus:0),
  damageModifier:modifier,proficient:trainedWithImprovised(campaign),damageDice:'1d4' as const,
  maximumRange:mode==='thrown'?60:5,normalRange:mode==='thrown'?20:5};
}

/** Attack resolution uses the original action/cover/condition/damage/mastery
 * pipeline. Fake improvised IDs count toward Extra Attack without granting a
 * catalog weapon mastery, Finesse, Light, ammo or Sneak Attack. */
export function attackImprovisedWeapon(campaign:Campaign,source:ImprovisedWeaponSource,
 mode:ImprovisedAttackMode,targetId:string,roll:number,damageDice:number,
 damageType:DamageType,secondD20?:number):Campaign{
 const battle=activeActor(campaign,'nighthawk');
 const stats=improvisedAttackInfo(campaign,source,mode,damageType);
 const actor=battle.participants.nighthawk,target=battle.participants[targetId];
 if(!target||target.faction===actor.faction||target.hp<=0)throw Error('Choose a living hostile target');
 const distance=stepFeet(actor,target);
 if(distance>stats.maximumRange)throw Error('Target outside improvised weapon range');
 const modes=companionAttackRollMode(campaign,'nighthawk',targetId,undefined,mode==='thrown',mode==='thrown'?20:undefined);
 const kept=modes.attackAdvantage!==modes.attackDisadvantage&&secondD20!==undefined?
  (modes.attackAdvantage?Math.max(roll,secondD20):Math.min(roll,secondD20)):roll;
 const crit=kept===20||target.conditions.includes('Unconscious')&&distance<=5;
 if(!Number.isInteger(damageDice)||damageDice<1||damageDice>(crit?8:4))
  throw Error('Roll 1d4 (or 2d4 on a verified critical hit)');
 const resolved=attackCompanion(campaign,'nighthawk',targetId,roll,stats.attackModifier,
  target.armorClass??0,damageDice,stats.damageModifier,damageType,stats.maximumRange,
  secondD20,undefined,sceneToken(source.id),undefined,undefined,
  mode==='thrown'?'thrown':'weapon',mode==='thrown'?20:undefined);
 const applied=resolved.companionEncounter!;
 let hands={...stats.hands};
 if(mode==='thrown'){
  if(hands.main===(source.kind==='scene'?sceneToken(source.id):source.id))hands.main=undefined;
  else if(hands.off===(source.kind==='scene'?sceneToken(source.id):source.id))hands.off=undefined;
 }
 const extra:Partial<CompanionEncounter>={weaponHands:hands,weaponObjectInteractionUsed:stats.objectUsed};
 if(source.kind==='scene'&&mode==='thrown'){
  const scene=applied.improvisedScene?.[source.id];
  if(!scene)throw Error('Improvised object disappeared');
  extra.improvisedScene={...applied.improvisedScene,[source.id]:{...scene,state:'ground',x:target.x,y:target.y}};
  extra.objects={...applied.objects,[source.id]:{x:target.x,y:target.y,hp:scene.hp}};
 }
 if(source.kind==='catalog'&&mode==='thrown'){
  const item=ITEMS.find(i=>i.id===source.id)!;
  const key=source.id+':'+battle.round+':'+battle.turnIndex+':'+battle.log.length;
  extra.improvisedThrownLocations={...applied.improvisedThrownLocations,
   [key]:{name:item.name,itemId:item.id,x:target.x,y:target.y}};
 }
 // Inventory expenditure occurs on hit and miss; never duplicate a lost weapon.
 const spent=source.kind==='catalog'&&mode==='thrown'?
  spendThrownWeapon(resolved,ITEMS.find(i=>i.id===source.id)!):resolved;
 const completed=spent.companionEncounter!;
 return save(spent,{...completed,...extra,log:[
  ...battle.log,'Nighthawk used '+source.id+' as an improvised '+mode+' weapon',
  ...completed.log.slice(battle.log.length)]});
}


/** Unlike DM post-encounter reconciliation, an in-combat retrieval requires
 * reaching the actual landing square and spending the normal interaction. */
export function recoverImprovisedThrownAtLocation(campaign:Campaign,key:string):Campaign{
 const battle=activeActor(campaign,'nighthawk');
 if(battle.mode!=='unified'||!campaign.characterIdentity)throw Error('Unified imported character required');
 const drop=Object.hasOwn(battle.improvisedThrownLocations??{},key)?
  battle.improvisedThrownLocations?.[key]:undefined;
 if(!drop||drop.recovered)throw Error('Thrown weapon is not on the battlefield');
 if(battle.weaponObjectInteractionUsed)throw Error('Object interaction already used this turn');
 const player=battle.participants.nighthawk;
 if(stepFeet(player,drop)>5||!companionLineOfSight(battle,player,drop))
  throw Error('Move within 5 feet of the thrown weapon to recover it');
 const hands=unifiedHeldWeapons(campaign);
 if(hands.main&&(hands.off||campaign.encounterLoadout?.shieldId))
  throw Error('Free a hand to recover the thrown weapon');
 if((battle.thrownWeaponsPendingRecovery?.[drop.name]??0)<1)
  throw Error('Thrown weapon was already recovered');
 const returned=recoverEncounterThrownWeapons(campaign,drop.name,1);
 const current=returned.companionEncounter!;
 return save(returned,{...current,weaponObjectInteractionUsed:true,
  improvisedThrownLocations:{...current.improvisedThrownLocations,
   [key]:{...drop,recovered:true}},
  log:[...current.log,'Nighthawk recovered '+drop.name+' at ('+drop.x+', '+drop.y+')']});
}
