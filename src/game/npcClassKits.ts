import {CLASSES} from './creationClasses';
import type {TacticalWeapon} from './combatScenario';

export type NpcClassId='barbarian'|'bard'|'cleric'|'druid'|'fighter'|'monk'|'paladin'|'ranger'|'rogue'|'sorcerer'|'warlock'|'wizard';
export const NPC_CLASS_IDS=CLASSES.map(c=>c.id) as NpcClassId[];
const weapon=(name:string,dice:string,bonus:number,modifier:number,type:TacticalWeapon['type'],normal?:number,reach=5):TacticalWeapon=>
 ({name,dice,bonus,modifier,type,reach:normal?normal*4:reach,...(normal?{normal,ammunition:20}:{})});
export type NpcClassKit={
 label:string;role:string;hp:number;ac:number;speed:number;initiative:number;perception:number;
 str:number;dex:number;con:number;weapons:TacticalWeapon[];support:'guard'|'scout'|'bandit';unimplemented:string[];
};
/** Level-1 baseline NPC equipment kits, never a substitute for complete 2024 class features. */
export const NPC_CLASS_KITS:Record<NpcClassId,NpcClassKit>={
 barbarian:{label:'Barbarian',role:'Frontline',hp:14,ac:13,speed:30,initiative:2,perception:11,str:3,dex:2,con:2,weapons:[weapon('Greataxe','1d12',5,3,'Slashing')],support:'guard',unimplemented:['Rage maintenance/termination','Weapon Mastery']},
 bard:{label:'Bard',role:'Support',hp:10,ac:13,speed:30,initiative:2,perception:11,str:0,dex:2,con:2,weapons:[weapon('Rapier','1d8',4,2,'Piercing')],support:'bandit',unimplemented:['Player-target Bardic Inspiration','Complete spellbook']},
 cleric:{label:'Cleric',role:'Divine support',hp:10,ac:16,speed:30,initiative:1,perception:14,str:2,dex:1,con:2,weapons:[weapon('Mace','1d6',4,2,'Bludgeoning')],support:'guard',unimplemented:['Complete spellbook','Divine Order','Channel Divinity']},
 druid:{label:'Druid',role:'Primal support',hp:10,ac:13,speed:30,initiative:1,perception:14,str:0,dex:1,con:2,weapons:[weapon('Quarterstaff','1d6',2,0,'Bludgeoning')],support:'bandit',unimplemented:['Complete spellbook','Primal Order','Wild Shape']},
 fighter:{label:'Fighter',role:'Frontline',hp:12,ac:16,speed:30,initiative:2,perception:12,str:3,dex:2,con:2,weapons:[weapon('Longsword','1d8',5,3,'Slashing'),weapon('Longbow','1d8',4,2,'Piercing',150)],support:'guard',unimplemented:['Second Wind short-rest recovery','Fighting Style','Weapon Mastery']},
 monk:{label:'Monk',role:'Skirmisher',hp:10,ac:15,speed:30,initiative:3,perception:13,str:0,dex:3,con:2,weapons:[weapon('Unarmed Strike','1d6',5,3,'Bludgeoning')],support:'scout',unimplemented:['Focus techniques','Deflect Attacks']},
 paladin:{label:'Paladin',role:'Divine frontline',hp:12,ac:16,speed:30,initiative:1,perception:11,str:3,dex:1,con:2,weapons:[weapon('Longsword','1d8',5,3,'Slashing')],support:'guard',unimplemented:['Lay on Hands condition removal','Complete spellbook','Weapon Mastery']},
 ranger:{label:'Ranger',role:'Ranged scout',hp:12,ac:14,speed:30,initiative:3,perception:14,str:1,dex:3,con:2,weapons:[weapon('Shortsword','1d6',5,3,'Piercing'),weapon('Longbow','1d8',5,3,'Piercing',150)],support:'scout',unimplemented:['Complete spellbook','Hunter’s Mark concentration checks','Weapon Mastery']},
 rogue:{label:'Rogue',role:'Scout',hp:10,ac:14,speed:30,initiative:3,perception:14,str:0,dex:3,con:2,weapons:[weapon('Shortsword','1d6',5,3,'Piercing'),weapon('Shortbow','1d6',5,3,'Piercing',80)],support:'scout',unimplemented:['Sneak Attack advanced positioning','Expertise','Weapon Mastery']},
 sorcerer:{label:'Sorcerer',role:'Arcane caster',hp:8,ac:12,speed:30,initiative:2,perception:11,str:-1,dex:2,con:2,weapons:[weapon('Dagger','1d4',4,2,'Piercing')],support:'bandit',unimplemented:['Complete spellbook','Innate Sorcery']},
 warlock:{label:'Warlock',role:'Pact caster',hp:10,ac:13,speed:30,initiative:2,perception:11,str:0,dex:2,con:2,weapons:[weapon('Dagger','1d4',4,2,'Piercing')],support:'bandit',unimplemented:['Pact Magic spellcasting','Eldritch Invocations']},
 wizard:{label:'Wizard',role:'Arcane caster',hp:8,ac:12,speed:30,initiative:2,perception:11,str:-1,dex:2,con:2,weapons:[weapon('Quarterstaff','1d6',1,-1,'Bludgeoning')],support:'bandit',unimplemented:['Complete spellbook','Arcane Recovery']}
};
export const NPC_TACTICAL_KITS=Object.fromEntries(NPC_CLASS_IDS.map(id=>['npc-'+id,(({
 hp,ac,speed,initiative,perception,str,dex,con,weapons
})=>({hp,ac,speed,initiative,perception,str,dex,con,weapons}))(NPC_CLASS_KITS[id])])) as Record<`npc-${NpcClassId}`,Omit<NpcClassKit,'label'|'role'|'support'|'unimplemented'>>;
export const npcCombatProfile=(id:NpcClassId):`npc-${NpcClassId}`=>`npc-${id}`;
export const npcSupportProfile=(profile:string):'guard'|'scout'|'bandit'|undefined=>
 profile.startsWith('npc-')?NPC_CLASS_KITS[profile.slice(4) as NpcClassId]?.support:undefined;
