import type {Campaign} from './campaign';
import {TACTICAL_PROFILES,type CombatScenario,type ScenarioActor,type Square} from './combatScenario';
import {battlefieldBlocked} from './battlefield';
import {validateBattlefieldAccess} from './battlefieldGenerator';
import {NPC_CLASS_IDS,npcCombatProfile,type NpcClassId} from './npcClassKits';
import {npcLevelHp,npcLevelCap,validNpcResourceUsage,type NpcClassResource} from './npcClassResources';
import {validNpcSubclass,type NpcSubclassId} from './npcSubclasses';
import {MAX_NPC_COMPANIONS,combatReadyCompanions} from './partyAdventure';
import {mergeWorld} from './world';
import {validCompanionInventory,withCompanionAmmo,type CompanionInventory} from './companionInventory';

/** Trial NPC allies are not full 2024 PC class sheets and do not inflate XP budgets. */
export type PartyAllyProfile='guard'|'scout'|'bandit'|(`npc-${NpcClassId}`);
export const PARTY_ROLES=['defender','support','damage','controller','specialist'] as const;
export type PartyRole=typeof PARTY_ROLES[number];
export type PartyTemperament={proactive:number;risk:number;independent:number};
export type PartyTemperamentMode='dm'|'custom';
export const validPartyTemperament=(v:unknown):v is PartyTemperament=>{
 if(!v||typeof v!=='object'||Array.isArray(v))return false;
 const p=v as PartyTemperament;
 return ['proactive','risk','independent'].every(k=>Number.isInteger(p[k as keyof PartyTemperament])&&p[k as keyof PartyTemperament]>=0&&p[k as keyof PartyTemperament]<=100);
};
/** Only the three directions of decision-making are tunable, never hit/damage/slots. */
export function setPartyAllyTemperament(campaign:Campaign,id:string,mode:PartyTemperamentMode,temperament?:PartyTemperament):Campaign{
 if(mode!=='dm'&&mode!=='custom')throw Error('Unknown NPC temperament mode.');
 if(mode==='custom'&&!validPartyTemperament(temperament))throw Error('Invalid NPC temperament values.');
 if(!campaign.partyAllies?.some(a=>a.id===id))throw Error('Unknown party member.');
 return {...campaign,partyAllies:campaign.partyAllies.map(a=>a.id===id?
  {...a,temperamentMode:mode,...(mode==='custom'?{temperament}:{temperament:undefined})}:a)};
}
export interface PartyAlly{
 id:string;name:string;profile:PartyAllyProfile;classId?:NpcClassId;level?:number;subclassId?:NpcSubclassId;resourceUsed?:Partial<Record<NpcClassResource,number>>;preferredRole?:PartyRole;temperamentMode?:PartyTemperamentMode;temperament?:PartyTemperament;active:boolean;
 /** Legacy independent XP retained for old saves; permanent members mirror player XP. */ xp?:number;
 membership?:'permanent'|'temporary'|'escort'|'hireling'|'summon';
 /** Narrative party level; verified NPC combat mechanics may lag above supported levels. */ partyLevel?:number;
 mechanicsPending?:boolean;
 inventory?:CompanionInventory;
 currentHp:number;maxHp:number;joinedAt:string;
}
const profiles=['guard','scout','bandit'];
const valid=(a:unknown):a is PartyAlly=>{
 if(!a||typeof a!=='object'||Array.isArray(a))return false;
 const v=a as PartyAlly;
 return typeof v.id==='string'&&/^ally-[a-z0-9]{5,16}$/.test(v.id)&&
  typeof v.name==='string'&&v.name.trim()===v.name&&v.name.length>=2&&v.name.length<=40&&
  (profiles.includes(v.profile)?v.classId===undefined&&v.level===undefined&&v.subclassId===undefined&&v.resourceUsed===undefined:
   v.classId!==undefined&&NPC_CLASS_IDS.includes(v.classId)&&v.profile===npcCombatProfile(v.classId)&&Number.isInteger(v.level)&&v.level!>=1&&v.level!<=npcLevelCap(v.classId)&&(v.level!>=3?validNpcSubclass(v.classId,3,v.subclassId):v.subclassId===undefined)&&
    (v.resourceUsed===undefined||validNpcResourceUsage(v.classId,v.level!,v.resourceUsed)))&&
  (v.preferredRole===undefined||PARTY_ROLES.includes(v.preferredRole))&&
  (v.temperamentMode===undefined||v.temperamentMode==='dm'||v.temperamentMode==='custom')&&
  (v.temperament===undefined||validPartyTemperament(v.temperament))&&
  (v.temperamentMode!=='custom'||validPartyTemperament(v.temperament))&&
  (v.xp===undefined||(Number.isSafeInteger(v.xp)&&v.xp>=0))&&
  (v.membership===undefined||['permanent','temporary','escort','hireling','summon'].includes(v.membership))&&
  (v.partyLevel===undefined||(Number.isInteger(v.partyLevel)&&v.partyLevel>=1&&v.partyLevel<=20))&&
  (v.mechanicsPending===undefined||typeof v.mechanicsPending==='boolean')&&
  typeof v.active==='boolean'&&validCompanionInventory(v)&&
  Number.isInteger(v.maxHp)&&v.maxHp===(v.classId?npcLevelHp(v.classId,v.level!)+(v.subclassId==='draconic'?3:0):(TACTICAL_PROFILES as Record<string,{hp:number}>)[v.profile]?.hp)&&
  Number.isInteger(v.currentHp)&&v.currentHp>=0&&v.currentHp<=v.maxHp&&
  typeof v.joinedAt==='string'&&!Number.isNaN(Date.parse(v.joinedAt));
};
export function validPartyAllies(value:unknown):value is PartyAlly[]{
 return Array.isArray(value)&&value.length<=MAX_NPC_COMPANIONS&&value.every(valid)&&
  new Set(value.map(v=>v.id)).size===value.length&&
  new Set(value.map(v=>v.name.toLowerCase())).size===value.length;
}
/** Former companions are archival records, not current combat party slots. */
export function validDepartedPartyAllies(value:unknown):value is PartyAlly[]{
 return Array.isArray(value)&&value.every(a=>valid(a)&&!a.active)&&
  new Set(value.map(a=>a.id)).size===value.length;
}
/** Legacy classed allies were party companions; ordinary guards/NPCs remain temporary.
 * Higher levels are allowed only for the bounded supported class kits.
 */
export const isPermanentCompanion=(a:PartyAlly)=>a.membership==='permanent'||(a.membership===undefined&&!!a.classId);
export function syncPermanentParty(campaign:Campaign,playerLevel=campaign.character?.level??1):Campaign{
 if(!campaign.partyAllies?.length)return campaign;
 const xp=campaign.xp??0;
 const inCombat=campaign.companionEncounter?.status==='active'||campaign.adventureSession?.status==='encounter'||!!campaign.combat&&campaign.combat.status!=='completed';
 return {...campaign,partyAllies:campaign.partyAllies.map(a=>{
  if(!isPermanentCompanion(a))return a;
  // Never downgrade historical class mechanics or discard already earned resources.
  const supported=a.classId&&a.subclassId?npcLevelCap(a.classId):2;
  const level=a.classId?(inCombat?a.level??1:Math.max(a.level??1,Math.min(playerLevel,supported))):undefined;
  const maxHp=a.classId?npcLevelHp(a.classId,level!)+(a.subclassId==='draconic'?3:0):a.maxHp;
  return {...a,membership:'permanent' as const,xp,partyLevel:playerLevel,
   level,maxHp,
   currentHp:a.currentHp===0?0:Math.min(maxHp,a.currentHp+Math.max(0,maxHp-a.maxHp)),
   mechanicsPending:!a.classId||level!==playerLevel};
 })};
}
export function recruitPartyAlly(campaign:Campaign,ally:{
 id:string;name:string;profile?:PartyAllyProfile;classId?:NpcClassId;membership?:PartyAlly['membership']
},confirmed:boolean,now=new Date().toISOString()):Campaign{
 const party=campaign.partyAllies??[];
 if(!confirmed)throw Error('A named, DM-confirmed NPC must agree to join the party.');
 if(campaign.companionEncounter?.status==='active'||campaign.adventureSession?.status==='encounter')
  throw Error('Recruit or dismiss allies outside active combat.');
 if(ally.classId!==undefined&&!NPC_CLASS_IDS.includes(ally.classId))throw Error('Unknown 2024 NPC class.');
 if(ally.classId&&ally.profile!==undefined&&ally.profile!==npcCombatProfile(ally.classId))
  throw Error('NPC class combat kit must match the chosen class.');
 const membership=ally.membership??(ally.classId?'permanent':'temporary');
 if(membership==='permanent'&&!ally.classId)throw Error('Permanent companions require a supported class.');
 const returning=campaign.departedPartyAllies?.find(a=>a.id===ally.id)??campaign.departedPartyAllies?.find(a=>a.name.toLowerCase()===ally.name.trim().toLowerCase());
 if(returning){
  if(returning.name.toLowerCase()!==ally.name.trim().toLowerCase()||returning.classId!==ally.classId||returning.profile!==(ally.classId?npcCombatProfile(ally.classId):ally.profile)||party.some(a=>a.id===ally.id)||
   (ally.membership!==undefined&&ally.membership!==(returning.membership??(returning.classId?'permanent':'temporary'))))throw Error('Returning companion identity mismatch.');
  const rejoined={...returning,active:returning.currentHp>0};
  if(!validPartyAllies([...party,rejoined]))throw Error('Recruitment requires a unique name, verified NPC profile and an open party slot.');
  return syncPermanentParty({...campaign,partyAllies:[...party,rejoined],departedPartyAllies:campaign.departedPartyAllies!.filter(a=>a.id!==returning.id),updatedAt:now});
 }
 const profile=ally.classId?npcCombatProfile(ally.classId) as PartyAllyProfile:ally.profile;
 if(!profile||!Object.hasOwn(TACTICAL_PROFILES,profile))throw Error('Unknown NPC combat profile.');
 const maxHp=(TACTICAL_PROFILES as Record<string,{hp:number}>)[profile].hp;
 const candidate={id:ally.id,name:ally.name.trim(),profile,membership,
  ...(ally.classId?{classId:ally.classId,level:1,resourceUsed:{}}:{}),
  xp:membership==='permanent'?(campaign.xp??0):0,active:true,currentHp:maxHp,maxHp,joinedAt:now};
 if(!valid(candidate)||!validPartyAllies([...party,candidate]))throw Error('Recruitment requires a unique name, verified NPC profile and an open party slot.');
 // A consented companion is a real, stable world NPC. Preserve an existing
 // character record (including history and relationships); create only if absent.
 const known=campaign.world?.npcs.some(n=>n.name.toLowerCase()===candidate.name.toLowerCase());
 const world=known?campaign.world:mergeWorld(campaign.world,{npcs:[{
  name:candidate.name,role:'Party companion',location:campaign.location,
  relationship:'Agreed to travel with the player',notes:[]
 }]});
 return syncPermanentParty({...campaign,world,partyAllies:[...party,candidate],updatedAt:now});
}
export function setPartyAllyActive(campaign:Campaign,id:string,active:boolean):Campaign{
 if(campaign.companionEncounter?.status==='active'||campaign.adventureSession?.status==='encounter')
  throw Error('Change party composition only outside active combat.');
 if(!campaign.partyAllies?.some(a=>a.id===id))throw Error('Unknown party member.');
 if(active&&campaign.partyAllies.find(a=>a.id===id)!.currentHp===0)
  throw Error('A defeated ally needs recovery before returning to combat.');
 return syncPermanentParty({...campaign,partyAllies:campaign.partyAllies.map(a=>a.id===id?{...a,active}:a)});
}
export function dismissPartyAlly(campaign:Campaign,id:string,confirmed:boolean):Campaign{
 if(!confirmed)throw Error('Confirm dismissal.');
 if(campaign.companionEncounter?.status==='active'||campaign.adventureSession?.status==='encounter')
  throw Error('Cannot dismiss allies in combat.');
 if(!campaign.partyAllies?.some(a=>a.id===id))throw Error('Unknown party member.');
 const departing=campaign.partyAllies.find(a=>a.id===id)!;
 return {...campaign,partyAllies:campaign.partyAllies.filter(a=>a.id!==id),departedPartyAllies:[...(campaign.departedPartyAllies??[]),{...departing,active:false}]};
}
export function updatePartyAllyHp(campaign:Campaign,id:string,hp:number,dmConfirmed:boolean):Campaign{
 if(!dmConfirmed)throw Error('DM confirmation is required for NPC healing or injury.');
 if(!Number.isInteger(hp))throw Error('A verified HP total is required.');
 const party=campaign.partyAllies??[],ally=party.find(a=>a.id===id);
 if(!ally||hp<0||hp>ally.maxHp)throw Error('Invalid companion HP total.');
 if(campaign.companionEncounter?.status==='active'||campaign.adventureSession?.status==='encounter')
  throw Error('Use the shared combat healing rules during an encounter.');
 return {...campaign,partyAllies:party.map(a=>a.id===id?{...a,currentHp:hp}:a)};
}
/** Reuse the original physical battlefield, never spawn an ally on a monster or another entry. */
export function withPartyAllies(campaign:Campaign,scenario:CombatScenario,selectedStart:Square):CombatScenario{
 const active=combatReadyCompanions(campaign);
 if(!active.length)return scenario;
 if(scenario.actors.length+active.length>12)throw Error('Battlefield exceeds twelve total NPC combatants.');
 const occupied=new Set([...scenario.starts,...scenario.exits,...scenario.actors.map(a=>a.square)].map(p=>p.x+','+p.y));
 const candidates:Square[]=[];
 const width=scenario.battlefield?.width??scenario.size,height=scenario.battlefield?.height??scenario.size;
 for(let y=0;y<height;y++)for(let x=0;x<width;x++){
  const p={x,y};
  if(scenario.battlefield?battlefieldBlocked(scenario.battlefield,p):scenario.obstacles.some(o=>o.x===x&&o.y===y))continue;
  if(scenario.battlefield&&!validateBattlefieldAccess(scenario.battlefield,[selectedStart,p]))continue;
  if(occupied.has(x+','+y))continue;
  const d=Math.max(Math.abs(x-selectedStart.x),Math.abs(y-selectedStart.y));
  if(d<=3&&d>0)candidates.push(p);
 }
 candidates.sort((a,b)=>{
  const da=Math.max(Math.abs(a.x-selectedStart.x),Math.abs(a.y-selectedStart.y));
  const db=Math.max(Math.abs(b.x-selectedStart.x),Math.abs(b.y-selectedStart.y));
  return da-db||a.y-b.y||a.x-b.x;
 });
 if(candidates.length<active.length)throw Error('No legal party deployment squares near the player.');
 const additions:ScenarioActor[]=active.map((ally,i)=>({
  id:ally.id,label:ally.name,profile:ally.profile,side:'allies',square:candidates[i]
 }));
 return {...scenario,actors:[...scenario.actors,...additions]};
}
export function savePartyBattleHealth(campaign:Campaign):Campaign{
 const battle=campaign.companionEncounter;
 if(!battle||!campaign.partyAllies?.length)return campaign;
 return {...campaign,partyAllies:campaign.partyAllies.map(a=>{
  const actor=battle.participants[a.id];
  return actor?{...withCompanionAmmo(a,battle.phaseThree?.actors[a.id]?.ammunition),currentHp:Math.min(a.maxHp,Math.max(0,actor.hp)),
   ...(a.classId?{resourceUsed:{...battle.phaseThree?.actors[a.id]?.classUsed}}:{})}:a;
 })};
}


/** During development, DM confirms a companion has earned level 2 or 3. */
export function advancePartyAlly(campaign:Campaign,id:string,confirmed:boolean,subclassId?:NpcSubclassId):Campaign{
 if(!confirmed)throw Error('DM approval required for companion advancement.');
 if(campaign.companionEncounter?.status==='active'||campaign.adventureSession?.status==='encounter')
  throw Error('Advance companions outside combat.');
 const ally=campaign.partyAllies?.find(a=>a.id===id);
 if(ally&&isPermanentCompanion(ally)&&!(ally.level===2&&(campaign.character?.level??1)>=3))
  throw Error('Permanent companion levels follow the player approved level-up.');
 if(!ally?.classId||!ally.level||ally.level>=3)throw Error('NPC class level 1–3 advancement only.');
 if(ally.level===2&&!validNpcSubclass(ally.classId,3,subclassId))throw Error('Choose a level-three subclass matching the NPC class.');
 if(ally.level===1&&subclassId!==undefined)throw Error('Subclasses begin at level three.');
 const maxHp=npcLevelHp(ally.classId,ally.level+1)+(subclassId==='draconic'?3:0),gain=maxHp-ally.maxHp;
 return syncPermanentParty({...campaign,partyAllies:campaign.partyAllies!.map(a=>a.id===id?{...a,level:ally.level!+1,...(subclassId?{subclassId}:{}),maxHp,currentHp:a.currentHp===0?0:Math.min(maxHp,a.currentHp+gain)}:a)});
}
export function restorePartyAllyResources(campaign:Campaign,id:string,confirmed:boolean):Campaign{
 if(!confirmed)throw Error('The DM must confirm a long rest.');
 if(campaign.companionEncounter?.status==='active'||campaign.adventureSession?.status==='encounter')throw Error('Cannot long rest in active combat.');
 if(!campaign.partyAllies?.some(a=>a.id===id))throw Error('Unknown NPC.');
 return {...campaign,partyAllies:campaign.partyAllies.map(a=>a.id===id?{...a,resourceUsed:{}}:a)};
}

/** 2024 short rest replenishment: class-specific, never a blanket slot reset. */
export function restorePartyAllyShortRest(campaign:Campaign,id:string,confirmed:boolean):Campaign{
 if(!confirmed)throw Error('The DM must confirm a completed short rest.');
 if(campaign.companionEncounter?.status==='active'||campaign.adventureSession?.status==='encounter')
  throw Error('Cannot short rest in active combat.');
 const ally=campaign.partyAllies?.find(a=>a.id===id);
 if(!ally?.classId||!ally.level)throw Error('Choose a class-based companion.');
 const used={...ally.resourceUsed};
 const recoverOne=(name:import('./npcClassResources').NpcClassResource)=>{
  if((used[name]??0)>0)used[name]=used[name]!-1;
 };
 if(ally.classId==='warlock')used['Pact Slot']=0;
 if(ally.classId==='monk')used['Focus Point']=0;
 if(ally.classId==='fighter'){recoverOne('Second Wind');if(ally.level>=2)used['Action Surge']=0;}
 if(ally.classId==='cleric'||ally.classId==='paladin'&&ally.level>=3)recoverOne('Channel Divinity');
 if(ally.classId==='druid')recoverOne('Wild Shape');
 return {...campaign,partyAllies:campaign.partyAllies!.map(a=>a.id===id?{...a,resourceUsed:used}:a)};
}

/** Apply a DM-confirmed rest to traveling NPC companions, never silently spending PC resources.
 * Rest features use the existing class-specific recovery rules and ignore reserves.
 */
export function restoreTravelingCompanions(campaign:Campaign,kind:'short'|'long',confirmed:boolean):Campaign{
 if(!confirmed)throw Error('The DM must confirm a completed party rest.');
 if(campaign.companionEncounter?.status==='active'||campaign.adventureSession?.status==='encounter')
  throw Error('Cannot rest during an active encounter.');
 let next=campaign;
 for(const ally of next.partyAllies??[]){
  if(!ally.active||!ally.classId)continue;
  next=kind==='short'?restorePartyAllyShortRest(next,ally.id,true):
   restorePartyAllyResources(next,ally.id,true);
 }
 return next;
}
