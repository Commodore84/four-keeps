/**
 * GM-only 2024 SRD monster source of truth. Never expose this complete registry
 * to a player journal until that campaign has earned the relevant knowledge.
 *
 * Material from System Reference Document 5.2.1 by Wizards of the Coast LLC,
 * licensed under CC BY 4.0: https://www.dndbeyond.com/srd
 * License: https://creativecommons.org/licenses/by/4.0/
 */
export type MonsterAbility='str'|'dex'|'con'|'int'|'wis'|'cha';
export interface MonsterAction{
 id:string;name:string;economy:'action'|'bonus'|'reaction';
 attack?:{kind:'melee'|'ranged'|'both';bonus:number;reachFeet?:number;normalFeet?:number;longFeet?:number;
  damageDice:string;damageModifier:number;damageType:'Piercing'|'Slashing'|'Bludgeoning';};
 effect?:'pack-tactics'|'nimble-escape';
 description:string;
}
export interface MonsterDefinition{
 id:string;name:string;size:string;type:string;alignment:string;cr:string;xp:number;proficiency:number;
 ac:number;hp:number;hitDice:string;speedFeet:number;climbFeet?:number;initiative:number;
 abilities:Record<MonsterAbility,number>;saves:Partial<Record<MonsterAbility,number>>;
 skills:Record<string,number>;senses:{passivePerception:number;darkvisionFeet?:number};languages:string[];
 vulnerabilities:string[];resistances:string[];immunities:string[];conditionImmunities:string[];
 traits:MonsterAction[];actions:MonsterAction[];bonusActions:MonsterAction[];reactions:MonsterAction[];
 /** If nonempty, only ordinary attack damage is automated; the DM resolves listed mechanics. */
 manualFeatures?:string[];
 source:'SRD 5.2.1';
}
const monster=(data:Omit<MonsterDefinition,'proficiency'|'source'|'vulnerabilities'|'resistances'|'immunities'|'conditionImmunities'>):MonsterDefinition=>({
 ...data,proficiency:2,source:'SRD 5.2.1',vulnerabilities:[],resistances:[],immunities:[],conditionImmunities:[]
});
/**
 * Additional SRD 5.2.1 combat profiles for Nighthawk's early adventures.
 * All values are from the licensed 2024 stat blocks. Mechanical caveats are
 * explicit: a monster with manualFeatures is NOT fully automated.
 */
type NewMonsterSpec={
 name:string;size:string;type:string;alignment:string;cr:string;xp:number;
 ac:number;hp:number;hitDice:string;speedFeet:number;initiative:number;
 scores:[number,number,number,number,number,number];
 saves?:Partial<Record<MonsterAbility,number>>;skills?:Record<string,number>;
 perception:number;darkvision?:number;languages?:string[];
 attacks:{name:string;kind:'melee'|'ranged'|'both';bonus:number;dice:string;modifier:number;
  damageType:'Piercing'|'Slashing'|'Bludgeoning';reach?:number;normal?:number;long?:number}[];
 traits?:{name:string;description:string;effect?:'pack-tactics'|'nimble-escape'}[];
 manualFeatures?:string[];vulnerabilities?:string[];resistances?:string[];
 immunities?:string[];conditionImmunities?:string[];
};
function addLowLevelMonster(id:string,s:NewMonsterSpec):MonsterDefinition{
 const [str,dex,con,int,wis,cha]=s.scores;
 return {...monster({
  id,name:s.name,size:s.size,type:s.type,alignment:s.alignment,cr:s.cr,xp:s.xp,
  ac:s.ac,hp:s.hp,hitDice:s.hitDice,speedFeet:s.speedFeet,initiative:s.initiative,
  abilities:{str,dex,con,int,wis,cha},saves:s.saves??{},skills:s.skills??{},
  senses:{passivePerception:s.perception,...(s.darkvision?{darkvisionFeet:s.darkvision}:{})},
  languages:s.languages??[],
  traits:(s.traits??[]).map((a,i)=>({id:'trait-'+i,name:a.name,description:a.description,economy:'action' as const,...(a.effect?{effect:a.effect}:{})})),
  actions:s.attacks.map((a,i)=>({id:'attack-'+i,name:a.name,economy:'action' as const,
   description:a.name+' from SRD 5.2.1; see manualFeatures for additional effects.',
   attack:{kind:a.kind,bonus:a.bonus,damageDice:a.dice,damageModifier:a.modifier,damageType:a.damageType,
    ...(a.kind==='melee'||a.kind==='both'?{reachFeet:a.reach??5}:{}),
    ...(a.kind==='ranged'||a.kind==='both'?{normalFeet:a.normal,longFeet:a.long}:{})}})),
  bonusActions:[],reactions:[]
 }),...(s.manualFeatures?{manualFeatures:s.manualFeatures}:{}),
 ...(s.vulnerabilities?{vulnerabilities:s.vulnerabilities}:{}),
 ...(s.resistances?{resistances:s.resistances}:{}),
 ...(s.immunities?{immunities:s.immunities}:{}),
 ...(s.conditionImmunities?{conditionImmunities:s.conditionImmunities}:{})};
}
const b=(name:string,bonus:number,dice:string,modifier:number,damageType:'Piercing'|'Slashing'|'Bludgeoning',kind:'melee'|'ranged'|'both'='melee',reach=5,normal=20,long=60)=>({name,bonus,dice,modifier,damageType,kind,reach,normal,long});
const NEW_LOW_LEVEL_MONSTERS={
 'guard':addLowLevelMonster('guard',{name:'Guard',size:'Medium',type:'Humanoid',alignment:'Neutral',cr:'1/8',xp:25,ac:16,hp:11,hitDice:'2d8+2',speedFeet:30,initiative:1,scores:[13,12,12,10,11,10],perception:12,skills:{Perception:2},languages:['Common'],attacks:[b('Spear',3,'1d6',1,'Piercing','both')]}),
 'giant-weasel':addLowLevelMonster('giant-weasel',{name:'Giant Weasel',size:'Medium',type:'Beast',alignment:'Unaligned',cr:'1/8',xp:25,ac:13,hp:9,hitDice:'2d8',speedFeet:40,initiative:3,scores:[11,17,10,4,12,5],skills:{Acrobatics:5,Perception:3,Stealth:5},perception:13,darkvision:60,manualFeatures:['Climb speed 30 ft. requires DM-approved vertical movement.'],attacks:[b('Bite',5,'1d4',3,'Piercing')]}),
 'cultist':addLowLevelMonster('cultist',{name:'Cultist',size:'Medium',type:'Humanoid',alignment:'Neutral',cr:'1/8',xp:25,ac:12,hp:9,hitDice:'2d8',speedFeet:30,initiative:1,scores:[11,12,10,10,11,10],perception:10,saves:{wis:2},skills:{Deception:2,Religion:2},languages:['Common'],attacks:[b('Ritual Sickle',3,'1d4',1,'Slashing')],manualFeatures:['Ritual Sickle adds 1 Necrotic damage on a hit; DM resolves this until multi-type damage is automated.']}),
 'kobold-warrior':addLowLevelMonster('kobold-warrior',{name:'Kobold Warrior',size:'Small',type:'Dragon',alignment:'Neutral',cr:'1/8',xp:25,ac:14,hp:7,hitDice:'3d6-3',speedFeet:30,initiative:2,scores:[7,15,9,8,7,8],perception:8,darkvision:60,languages:['Common','Draconic'],attacks:[b('Dagger',4,'1d4',2,'Piercing','both')],traits:[{name:'Pack Tactics',description:'Advantage on attack rolls if a capable ally is adjacent to the target.',effect:'pack-tactics'}],manualFeatures:['Sunlight Sensitivity applies Disadvantage to checks and attacks in sunlight; DM establishes sunlight.']}),
 'blood-hawk':addLowLevelMonster('blood-hawk',{name:'Blood Hawk',size:'Small',type:'Beast',alignment:'Unaligned',cr:'1/8',xp:25,ac:12,hp:7,hitDice:'2d6',speedFeet:10,initiative:2,scores:[6,14,10,3,14,5],perception:16,skills:{Perception:6},attacks:[b('Beak',4,'1d4',2,'Piercing')],traits:[{name:'Pack Tactics',description:'Advantage if an ally is adjacent to the target.',effect:'pack-tactics'}],manualFeatures:['Fly speed 60 ft. requires DM adjudication.','Against a Bloodied target, Beak deals 1d8+2 instead of 1d4+2.']}),
 'skeleton':addLowLevelMonster('skeleton',{name:'Skeleton',size:'Medium',type:'Undead',alignment:'Lawful Evil',cr:'1/4',xp:50,ac:14,hp:13,hitDice:'2d8+4',speedFeet:30,initiative:3,scores:[10,16,15,6,8,5],perception:9,darkvision:60,languages:['Understands Common'],vulnerabilities:['Bludgeoning'],immunities:['Poison'],conditionImmunities:['Exhaustion','Poisoned'],attacks:[b('Shortsword',5,'1d6',3,'Piercing'),b('Shortbow',5,'1d6',3,'Piercing','ranged',5,80,320)],manualFeatures:['Bludgeoning Vulnerability and Poison Immunity require DM adjudication until NPC damage-type defenses are wired.']}),
 'zombie':addLowLevelMonster('zombie',{name:'Zombie',size:'Medium',type:'Undead',alignment:'Neutral Evil',cr:'1/4',xp:50,ac:8,hp:15,hitDice:'2d8+6',speedFeet:20,initiative:-2,scores:[13,6,16,3,6,5],perception:8,darkvision:60,saves:{wis:0},languages:['Understands Common'],immunities:['Poison'],conditionImmunities:['Exhaustion','Poisoned'],attacks:[b('Slam',3,'1d8',1,'Bludgeoning')],manualFeatures:['Undead Fortitude save: DC 5 plus damage when reduced to 0 HP except Radiant damage or Critical Hits.','Poison defenses require DM adjudication.']}),
 'wolf':addLowLevelMonster('wolf',{name:'Wolf',size:'Medium',type:'Beast',alignment:'Unaligned',cr:'1/4',xp:50,ac:12,hp:11,hitDice:'2d8+2',speedFeet:40,initiative:2,scores:[14,15,12,3,12,6],perception:15,darkvision:60,skills:{Perception:5,Stealth:4},attacks:[b('Bite',4,'1d6',2,'Piercing')],traits:[{name:'Pack Tactics',description:'Advantage if a capable ally is adjacent to the target.',effect:'pack-tactics'}],manualFeatures:['A Medium-or-smaller target hit by Bite becomes Prone; DM applies this until hit effects are automated.']}),
 'giant-bat':addLowLevelMonster('giant-bat',{name:'Giant Bat',size:'Large',type:'Beast',alignment:'Unaligned',cr:'1/4',xp:50,ac:13,hp:22,hitDice:'4d10',speedFeet:10,initiative:3,scores:[15,16,11,2,12,6],perception:11,attacks:[b('Bite',5,'1d6',3,'Piercing')],manualFeatures:['Fly speed 60 ft. and Blindsight 120 ft. require DM positioning/sight adjudication.']}),
 'giant-lizard':addLowLevelMonster('giant-lizard',{name:'Giant Lizard',size:'Large',type:'Beast',alignment:'Unaligned',cr:'1/4',xp:50,ac:12,hp:19,hitDice:'3d10+3',speedFeet:40,initiative:1,scores:[15,12,13,2,10,5],perception:10,darkvision:60,saves:{dex:3},attacks:[b('Bite',4,'1d8',2,'Piercing')],manualFeatures:['Spider Climb and climb speed 40 ft. require DM-adjudicated ceilings.']}),
 'giant-badger':addLowLevelMonster('giant-badger',{name:'Giant Badger',size:'Medium',type:'Beast',alignment:'Unaligned',cr:'1/4',xp:50,ac:13,hp:15,hitDice:'2d8+6',speedFeet:30,initiative:0,scores:[13,10,17,2,12,5],perception:13,darkvision:60,skills:{Perception:3},resistances:['Poison'],attacks:[b('Bite',3,'2d4',1,'Piercing')],manualFeatures:['Burrow 10 ft. and Poison Resistance are DM-adjudicated.']}),
 'boar':addLowLevelMonster('boar',{name:'Boar',size:'Medium',type:'Beast',alignment:'Unaligned',cr:'1/4',xp:50,ac:11,hp:13,hitDice:'2d8+4',speedFeet:40,initiative:0,scores:[13,11,14,2,9,5],perception:9,attacks:[b('Gore',3,'1d6',1,'Piercing')],manualFeatures:['Bloodied Fury grants Advantage when below half HP.','20-ft straight charge deals extra 1d6 and knocks a Medium-or-smaller target Prone.']}),
 'warhorse-skeleton':addLowLevelMonster('warhorse-skeleton',{name:'Warhorse Skeleton',size:'Large',type:'Undead',alignment:'Lawful Evil',cr:'1/2',xp:100,ac:13,hp:22,hitDice:'3d10+6',speedFeet:60,initiative:1,scores:[18,12,15,2,8,5],perception:9,darkvision:60,vulnerabilities:['Bludgeoning'],immunities:['Poison'],conditionImmunities:['Exhaustion','Poisoned'],attacks:[b('Hooves',6,'1d6',4,'Bludgeoning')],manualFeatures:['A straight 20-ft charge knocks Large-or-smaller targets Prone.','Bludgeoning Vulnerability and Poison Immunity require DM adjudication.']}),
 'scout':addLowLevelMonster('scout',{name:'Scout',size:'Medium',type:'Humanoid',alignment:'Neutral',cr:'1/2',xp:100,ac:13,hp:16,hitDice:'3d8+3',speedFeet:30,initiative:2,scores:[11,14,12,11,13,11],perception:15,skills:{Nature:4,Perception:5,Stealth:6,Survival:5},languages:['Common'],attacks:[b('Shortsword',4,'1d6',2,'Piercing'),b('Longbow',4,'1d8',2,'Piercing','ranged',5,150,600)],manualFeatures:['Multiattack: two attacks, using Shortsword and Longbow in any combination. Current NPC turn only resolves one weapon attack.']}),
 'bugbear-warrior':addLowLevelMonster('bugbear-warrior',{name:'Bugbear Warrior',size:'Medium',type:'Fey',alignment:'Chaotic Evil',cr:'1',xp:200,ac:14,hp:33,hitDice:'6d8+6',speedFeet:30,initiative:2,scores:[15,14,13,8,11,9],perception:10,darkvision:60,skills:{Stealth:6,Survival:2},languages:['Common','Goblin'],attacks:[b('Grab',4,'2d6',2,'Bludgeoning','melee',10),b('Light Hammer',4,'3d4',2,'Bludgeoning','both',10)],manualFeatures:['Grab grapples Medium-or-smaller targets (escape DC 12).','Abduct removes extra movement cost while carrying a grappled creature.','Light Hammer gains Advantage against targets grappled by this bugbear.']}),
 'brown-bear':addLowLevelMonster('brown-bear',{name:'Brown Bear',size:'Large',type:'Beast',alignment:'Unaligned',cr:'1',xp:200,ac:11,hp:22,hitDice:'3d10+6',speedFeet:40,initiative:1,scores:[17,12,15,2,13,7],perception:13,darkvision:60,skills:{Perception:3},attacks:[b('Bite',5,'1d8',3,'Piercing'),b('Claw',5,'1d4',3,'Slashing')],manualFeatures:['Multiattack: one Bite and one Claw per Attack action.','Claw hit knocks a Large-or-smaller target Prone.','Climb speed 30 ft. requires DM elevation adjudication.']}),
 'giant-hyena':addLowLevelMonster('giant-hyena',{name:'Giant Hyena',size:'Large',type:'Beast',alignment:'Unaligned',cr:'1',xp:200,ac:12,hp:45,hitDice:'6d10+12',speedFeet:50,initiative:2,scores:[16,14,14,2,12,7],perception:13,darkvision:60,skills:{Perception:3},attacks:[b('Bite',5,'2d6',3,'Piercing')],manualFeatures:['Rampage 1/day: after damaging an already Bloodied creature, move up to half Speed and attack again.']})
} as const;

export const MONSTER_COMPENDIUM={
 'giant-rat':monster({
  id:'giant-rat',name:'Giant Rat',size:'Small',type:'Beast',alignment:'Unaligned',cr:'1/8',xp:25,
  ac:13,hp:7,hitDice:'2d6',speedFeet:30,climbFeet:30,initiative:3,
  abilities:{str:7,dex:16,con:11,int:2,wis:10,cha:4},saves:{dex:5},skills:{Perception:2},
  senses:{passivePerception:12,darkvisionFeet:60},languages:[],
  traits:[{id:'pack-tactics',name:'Pack Tactics',economy:'action',effect:'pack-tactics',
   description:'Advantage on attacks when a non-incapacitated ally is within 5 feet of the target.'}],
  actions:[{id:'bite',name:'Bite',economy:'action',description:'Melee attack.',
   attack:{kind:'melee',bonus:5,reachFeet:5,damageDice:'1d4',damageModifier:3,damageType:'Piercing'}}],
  bonusActions:[],reactions:[]
 }),
 bandit:monster({
  id:'bandit',name:'Bandit',size:'Medium or Small',type:'Humanoid',alignment:'Neutral',cr:'1/8',xp:25,
  ac:12,hp:11,hitDice:'2d8+2',speedFeet:30,initiative:1,
  abilities:{str:11,dex:12,con:12,int:10,wis:10,cha:10},saves:{},skills:{},
  senses:{passivePerception:10},languages:['Common',"Thieves' Cant"],traits:[],
  actions:[
   {id:'scimitar',name:'Scimitar',economy:'action',description:'Melee attack.',
    attack:{kind:'melee',bonus:3,reachFeet:5,damageDice:'1d6',damageModifier:1,damageType:'Slashing'}},
   {id:'light-crossbow',name:'Light Crossbow',economy:'action',description:'Ranged attack.',
    attack:{kind:'ranged',bonus:3,normalFeet:80,longFeet:320,damageDice:'1d8',damageModifier:1,damageType:'Piercing'}}
  ],bonusActions:[],reactions:[]
 }),
 'goblin-warrior':monster({
  id:'goblin-warrior',name:'Goblin Warrior',size:'Small',type:'Fey (Goblinoid)',alignment:'Chaotic Neutral',
  cr:'1/4',xp:50,ac:15,hp:10,hitDice:'3d6',speedFeet:30,initiative:2,
  abilities:{str:8,dex:15,con:10,int:10,wis:8,cha:8},saves:{},skills:{Stealth:6},
  senses:{passivePerception:9,darkvisionFeet:60},languages:['Common','Goblin'],traits:[],
  actions:[
   {id:'scimitar',name:'Scimitar',economy:'action',description:'Melee attack; an attack with Advantage deals an additional 1d4 Slashing damage.',
    attack:{kind:'melee',bonus:4,reachFeet:5,damageDice:'1d6',damageModifier:2,damageType:'Slashing'}},
   {id:'shortbow',name:'Shortbow',economy:'action',description:'Ranged attack; an attack with Advantage deals an additional 1d4 Piercing damage.',
    attack:{kind:'ranged',bonus:4,normalFeet:80,longFeet:320,damageDice:'1d6',damageModifier:2,damageType:'Piercing'}}
  ],
  bonusActions:[{id:'nimble-escape',name:'Nimble Escape',economy:'bonus',effect:'nimble-escape',
   description:'Take the Disengage or Hide action as a Bonus Action.'}],reactions:[]
 }),
 'goblin-minion':monster({
  id:'goblin-minion',name:'Goblin Minion',size:'Small',type:'Fey (Goblinoid)',alignment:'Chaotic Neutral',
  cr:'1/8',xp:25,ac:12,hp:7,hitDice:'2d6',speedFeet:30,initiative:2,
  abilities:{str:8,dex:15,con:10,int:10,wis:8,cha:8},saves:{},skills:{Stealth:6},
  senses:{passivePerception:9,darkvisionFeet:60},languages:['Common','Goblin'],traits:[],
  actions:[{id:'dagger',name:'Dagger',economy:'action',description:'Melee or ranged attack.',
   attack:{kind:'both',bonus:4,reachFeet:5,normalFeet:20,longFeet:60,damageDice:'1d4',damageModifier:2,damageType:'Piercing'}}],
  bonusActions:[{id:'nimble-escape',name:'Nimble Escape',economy:'bonus',effect:'nimble-escape',
   description:'Take the Disengage or Hide action as a Bonus Action.'}],reactions:[]
 }),
 ...NEW_LOW_LEVEL_MONSTERS
} as const satisfies Record<string,MonsterDefinition>;
export type MonsterId=keyof typeof MONSTER_COMPENDIUM;
export const monsterIds=Object.keys(MONSTER_COMPENDIUM) as MonsterId[];
export function getMonster(id:string):MonsterDefinition|undefined{
 return Object.prototype.hasOwnProperty.call(MONSTER_COMPENDIUM,id)?MONSTER_COMPENDIUM[id as MonsterId]:undefined;
}
