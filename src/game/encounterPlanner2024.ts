import {battlefieldApproachCount,generateBattlefield,validateBattlefieldAccess,type BattlefieldEnvironment} from './battlefieldGenerator';
import {battlefieldBlocked,battlefieldContains} from './battlefield';
import {validateCombatScenario,type CombatScenario,type Square} from './combatScenario';
import {MONSTER_COMPENDIUM,getMonster,monsterIds,type MonsterId} from './monsterCompendium';
import type {PartyAllyProfile} from './partyAllies';
import {npcSupportProfile} from './npcClassKits';

/** 2024 DMG table: budgets per character, not 2014's adjusted-XP multipliers. */
export const XP_BUDGETS_2024=[
 {low:50,moderate:75,high:100},{low:100,moderate:150,high:200},
 {low:150,moderate:225,high:400},{low:250,moderate:375,high:500},
 {low:500,moderate:750,high:1100},{low:600,moderate:1000,high:1400},
 {low:750,moderate:1300,high:1700},{low:1000,moderate:1700,high:2100},
 {low:1300,moderate:2000,high:2600},{low:1600,moderate:2300,high:3100},
 {low:1900,moderate:2900,high:4100},{low:2200,moderate:3700,high:4700},
 {low:2600,moderate:4200,high:5400},{low:2900,moderate:4900,high:6200},
 {low:3300,moderate:5400,high:7800},{low:3800,moderate:6100,high:9800},
 {low:4500,moderate:7200,high:11700},{low:5000,moderate:8700,high:14200},
 {low:5500,moderate:10700,high:17200},{low:6400,moderate:13200,high:22000}
] as const;
export type Difficulty2024='Low'|'Moderate'|'High'|'Over budget';
export type TargetDifficulty='Low'|'Moderate'|'High';
export interface PartyEncounterAssessment{
 xp:number;difficulty:Difficulty2024;budget:{low:number;moderate:number;high:number};
 partyLevels:number[];enemyCount:number;warnings:string[];
}
export function assessEncounter2024(partyLevels:readonly number[],monsters:readonly MonsterId[]):PartyEncounterAssessment{
 if(!partyLevels.length||partyLevels.length>8||partyLevels.some(n=>!Number.isInteger(n)||n<1||n>20))
  throw Error('A party requires one to eight valid character levels from 1 to 20.');
 if(!monsters.length||monsters.length>8)throw Error('An encounter needs one to eight verified monsters.');
 const budget=partyLevels.reduce((r,level)=>({
  low:r.low+XP_BUDGETS_2024[level-1].low,
  moderate:r.moderate+XP_BUDGETS_2024[level-1].moderate,
  high:r.high+XP_BUDGETS_2024[level-1].high
 }),{low:0,moderate:0,high:0});
 const xp=monsters.reduce((total,id)=>{
  const m=getMonster(id);if(!m)throw Error('Unknown monster profile.');
  return total+m.xp;
 },0);
 const difficulty=xp<=budget.low?'Low':xp<=budget.moderate?'Moderate':xp<=budget.high?'High':'Over budget';
 const warnings:string[]=[];
 if(partyLevels.some(level=>level<=2)&&monsters.length>2*partyLevels.length)
  warnings.push('2024 DMG: more than two enemies per character can be dangerous at levels 1–2.');
 if(partyLevels.length===1&&monsters.length>1)
  warnings.push('Solo action economy: multiple enemy turns can overwhelm a single character.');
 if(difficulty==='Over budget')warnings.push('Encounter exceeds the party’s High XP budget.');
 const manual=monsters.filter(id=>getMonster(id)?.manualFeatures?.length);
 if(manual.length)warnings.push('Some creature features need DM adjudication: '+[...new Set(manual)].map(id=>getMonster(id)!.name).join(', ')+'.');
 return {xp,difficulty,budget,partyLevels:[...partyLevels],enemyCount:monsters.length,warnings};
}
/** Conservative playtest-only NPC combat support allowances.
 * These are NOT 2024 DMG character budgets or levels.
 * A Guard/Bandit is roughly half a level-1 character's contribution; a
 * Scout is about one level-1 character with two attacks. Their stats never
 * scale merely because Nighthawk levels.
 */
export const NPC_SUPPORT_2024={
 guard:{low:25,moderate:38,high:50},
 bandit:{low:25,moderate:38,high:50},
 scout:{low:50,moderate:75,high:100}
} as const;
export function provisionalNpcEncounterAssessment(partyLevels:readonly number[],monsters:readonly MonsterId[],
 allyProfiles:readonly PartyAllyProfile[]):PartyEncounterAssessment{
 if(allyProfiles.length>3||allyProfiles.some(p=>!Object.hasOwn(NPC_SUPPORT_2024,p)))
  throw Error('Only up to three verified NPC combat profiles can contribute.');
 const base=assessEncounter2024(partyLevels,monsters);
 const supports=allyProfiles.map(p=>npcSupportProfile(p)??p) as ('guard'|'scout'|'bandit')[];
 const budget=supports.reduce((sum,id)=>({
  low:sum.low+NPC_SUPPORT_2024[id].low,
  moderate:sum.moderate+NPC_SUPPORT_2024[id].moderate,
  high:sum.high+NPC_SUPPORT_2024[id].high
 }),{...base.budget});
 const difficulty=base.xp<=budget.low?'Low':base.xp<=budget.moderate?'Moderate':
  base.xp<=budget.high?'High':'Over budget';
 return {...base,budget,difficulty,warnings:[
  ...base.warnings.filter(w=>!w.includes('solo action economy')&&!w.includes('exceeds the party')&&!w.includes('more than two enemies')),
  ...(partyLevels.some(level=>level<=2)&&monsters.length>2*(partyLevels.length+allyProfiles.length)?
   ['More than two enemies per active party combatant at levels 1–2 can be dangerous.']:[]),
  ...(base.xp>budget.high?['Encounter exceeds the provisional supported party High XP budget.']:[]),
  'NPC support allowance is a conservative playtest heuristic, not an official 2024 DMG budget.',
  ...(allyProfiles.length?['NPC companions do not gain character levels or stronger statistics automatically.']:[])
 ]};
}
function seeded(seed:string){
 let n=2166136261;
 for(const c of seed)n=Math.imul(n^c.charCodeAt(0),16777619)>>>0;
 return ()=>{n^=n<<13;n^=n>>>17;n^=n<<5;return n>>>0};
}
function sample<T>(items:readonly T[],random:()=>number):T{
 return items[random()%items.length];
}
export interface PlannedEncounter {
 monsterIds:MonsterId[];
 assessment:PartyEncounterAssessment;
 /** Full readied stat blocks have no outstanding special-mechanic warnings. */
 manualFeatureIds:MonsterId[];
}
/** Deterministic candidate search; never exceeds High budget or silently levels an NPC.
 * If allowManualFeatures=false, a profile with pending trait automation is excluded.
 */
export function planEncounter2024(opts:{
 partyLevels:readonly number[];difficulty:TargetDifficulty;seed:string;recentMonsters?:readonly MonsterId[];
 allowManualFeatures?:boolean;
 maxMonsters?:number;
 /** Optional active NPC allies; uses explicitly provisional, non-RAW budget credit. */
 supportProfiles?:readonly PartyAllyProfile[];
}):PlannedEncounter{
 if(!['Low','Moderate','High'].includes(opts.difficulty)||!opts.seed||opts.seed.length>128)
  throw Error('Difficulty and repeatable seed required.');
 // Verify party levels even when no candidates can fit the chosen budget.
 const supportProfiles=opts.supportProfiles??[];
 const budget=(supportProfiles.length?provisionalNpcEncounterAssessment(opts.partyLevels,['giant-rat'],supportProfiles):
  assessEncounter2024(opts.partyLevels,['giant-rat'])).budget;
 const cap=budget[opts.difficulty.toLowerCase() as 'low'|'moderate'|'high'];
 const lowLevel=opts.partyLevels.some(x=>x<=2);
 const max=Math.min(8,opts.maxMonsters??8,lowLevel?2*(opts.partyLevels.length+supportProfiles.length):8);
 if(!Number.isInteger(max)||max<1)throw Error('Invalid maximum monster count.');
 const pool=monsterIds.filter(id=>MONSTER_COMPENDIUM[id].xp<=cap&&
  (opts.allowManualFeatures||!getMonster(id)?.manualFeatures?.length));
 if(!pool.length)throw Error('No verified monsters fit the requested encounter budget.');
 const random=seeded(opts.seed+':'+opts.difficulty+':'+opts.partyLevels.join(','));
 const recent=new Set(opts.recentMonsters??[]);
 let best:MonsterId[]|undefined,score=-Infinity;
 // Include a deterministic single-monster baseline, then explore mixed compositions.
 for(let iteration=0;iteration<640;iteration++){
  const count=iteration<pool.length?1:1+random()%max;
  const ids:MonsterId[]=iteration<pool.length?[pool[iteration]]:[];
  while(ids.length<count){
   const id=sample(pool,random);
   if(ids.length>=2&&new Set([...ids,id]).size>3)continue;
   ids.push(id);
  }
  const rating=supportProfiles.length?provisionalNpcEncounterAssessment(opts.partyLevels,ids,supportProfiles):assessEncounter2024(opts.partyLevels,ids);
  if(rating.xp>cap)continue;
  const distinct=new Set(ids);
  const recently=ids.filter(x=>recent.has(x)).length;
  const manual=ids.filter(x=>getMonster(x)?.manualFeatures?.length).length;
  // A low budget is truly low. Prefer variety at higher budgets without
  // requiring a swarm or repeating exactly what the player just fought.
  const target=cap*(opts.difficulty==='Low'?0.8:0.9);
  const value=-Math.abs(rating.xp-target)/Math.max(1,cap)*120+
   Math.min(3,distinct.size)*7-recently*28-manual*5-
   Math.max(0,ids.length-opts.partyLevels.length-supportProfiles.length)*3;
  if(value>score){score=value;best=ids;}
 }
 if(!best)throw Error('No safe encounter composition fits this party.');
 const assessment=supportProfiles.length?provisionalNpcEncounterAssessment(opts.partyLevels,best,supportProfiles):assessEncounter2024(opts.partyLevels,best);
 return {monsterIds:best,assessment,manualFeatureIds:[...new Set(best.filter(id=>!!getMonster(id)?.manualFeatures?.length))]};
}
/** Place any number of enemies in an existing saved battlefield, never spawn
 * inside props, on the player’s entry, or inside an isolated unreachable region.
 */
export function adaptiveEnemyStarts(environment:BattlefieldEnvironment,seed:string,count:number):Square[]{
 if(!Number.isInteger(count)||count<1||count>8)throw Error('Invalid actor count.');
 const generated=generateBattlefield(environment,seed);
 const {battlefield,starts,enemyStarts,exits}=generated;
 const points:Square[]=enemyStarts.slice(0,Math.min(count,2));
 if(count<=2)return points;
 const rand=seeded('placement:'+environment+':'+seed);
 const blocked=new Set([...starts,...points].map(p=>p.x+','+p.y));
 const valid=(p:Square)=>{
  const k=p.x+','+p.y;
  return !blocked.has(k)&&battlefieldContains(battlefield,p)&&
   !battlefieldBlocked(battlefield,p)&&battlefieldApproachCount(battlefield,p)>=2&&
   starts.every(start=>Math.max(Math.abs(start.x-p.x),Math.abs(start.y-p.y))>=5)&&
   points.every(e=>Math.max(Math.abs(e.x-p.x),Math.abs(e.y-p.y))>=4)&&
   validateBattlefieldAccess(battlefield,[starts[0],p,...exits]);
 };
 const candidates:Square[]=[];
 for(let y=1;y<battlefield.height-1;y++)for(let x=1;x<battlefield.width-1;x++)candidates.push({x,y});
 for(let i=candidates.length-1;i>0;i--){const j=rand()%(i+1);[candidates[i],candidates[j]]=[candidates[j],candidates[i]];}
 for(const candidate of candidates){
  if(points.length>=count)break;
  if(!valid(candidate))continue;
  points.push(candidate);blocked.add(candidate.x+','+candidate.y);
 }
 if(points.length<count)throw Error('Unable to place all enemies without blocking the battlefield.');
 return points;
}
export function buildAdaptiveEncounter(environment:BattlefieldEnvironment,seed:string,monsterIdsToPlace:readonly MonsterId[],locationKey:string):CombatScenario{
 const generated=generateBattlefield(environment,seed);
 const positions=adaptiveEnemyStarts(environment,seed,monsterIdsToPlace.length);
 const actors=monsterIdsToPlace.map((id,index)=>{
  const monster=getMonster(id);if(!monster)throw Error('Unknown monster profile.');
  return {id:id+'-'+(index+1),label:monster.name,profile:id,side:'enemies' as const,square:positions[index]};
 });
 const entryLabels=environment==='warehouse-vermin'?['West doorway','North loading aisle','South storage aisle']:
  environment==='ruins-goblin-scouts'?['West breach','North courtyard','South rubble approach']:undefined;
 const entryOptions=entryLabels?.map((label,i)=>({label,square:generated.starts[i]}));
 return validateCombatScenario({
  size:8,objective:'DM-established encounter objective',starts:generated.starts,
  ...(entryOptions?{entryOptions}:{}),
  obstacles:[],cover:[],difficult:[],exits:generated.exits,
  surprised:false,battlefield:generated.battlefield,actors
 },locationKey);
}

