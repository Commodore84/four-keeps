import type {NpcClassId} from './npcClassKits';

/**
 * Starter subclass choices for the simplified NPC companion engine.
 * Selection is NOT certification that every 2024 feature is supported.
 * A feature is only "automated" when its effect is wired into a resolver.
 */
export type NpcSubclassId =
 | 'berserker' | 'lore' | 'life' | 'land' | 'champion' | 'open-hand'
 | 'devotion' | 'hunter' | 'thief' | 'draconic' | 'fiend' | 'evoker';
export type NpcSubclassDefinition = {
 id:NpcSubclassId;classId:NpcClassId;label:string;automated:string[];pending:string[];
};
export const NPC_SUBCLASSES:readonly NpcSubclassDefinition[]=[
 {id:'berserker',classId:'barbarian',label:'Path of the Berserker',automated:['Reckless Attack with rage-gated Frenzy 2d6 on the first hit per turn'],pending:['Frenzy uses only simplified NPC Strength weapon profiles']},
 {id:'lore',classId:'bard',label:'College of Lore',automated:['Bonus Perception proficiency (+2) on tactical Search checks'],pending:['Other two selectable additional skill proficiencies','Cutting Words reaction']},
 {id:'life',classId:'cleric',label:'Life Domain',automated:['Disciple of Life +3 to level-one Healing Word and Cure Wounds','Preserve Life single-target Channel Divinity with 50% HP ceiling'],pending:['Preserve Life multi-target allocation']},
 {id:'land',classId:'druid',label:'Circle of the Land',automated:['Land’s Aid: spends Wild Shape to damage one foe and heal one nearby ally'],pending:['Land circle spells','Land’s Aid full area targeting','Natural Recovery at level six']},
 {id:'champion',classId:'fighter',label:'Champion',automated:['Improved Critical (natural 19–20) in the shared companion attack resolver'],pending:['Remarkable Athlete']},
 {id:'open-hand',classId:'monk',label:'Warrior of the Open Hand',automated:['Flurry of Blows (two Focus Point unarmed strikes); Topple on failed target DEX save'],pending:['Open Hand Technique Addle and Push choice']},
 {id:'devotion',classId:'paladin',label:'Oath of Devotion',automated:['Sacred Weapon: Channel Divinity grants +3 weapon attack rolls'],pending:['Sacred Weapon light and duration','Oath spells']},
 {id:'hunter',classId:'ranger',label:'Hunter',automated:['Hunter’s Prey (Colossus Slayer: 1d8 once per turn against injured target)'],pending:['Hunter’s Lore','Horde Breaker choice']},
 {id:'thief',classId:'rogue',label:'Thief',automated:['Fast Hands: Bonus Action Utilize with preserved Action economy'],pending:['Fast Hands object outcomes require DM adjudication','Second-Story Work climbing and jumping']},
 {id:'draconic',classId:'sorcerer',label:'Draconic Sorcery',automated:['Draconic Resilience +3 maximum HP and unarmored AC 15'],pending:['Draconic Spells']},
 {id:'fiend',classId:'warlock',label:'Fiend Patron',automated:['Dark One’s Blessing: temporary HP after the Warlock defeats an enemy or a nearby enemy falls'],pending:['Fiend spells']},
 {id:'evoker',classId:'wizard',label:'Evoker',automated:['Potent Cantrip: Fire Bolt deals half damage on a missed attack'],pending:['Evocation Savant expanded spell choices']}
] as const;
export function npcSubclassForClass(cls:NpcClassId){return NPC_SUBCLASSES.filter(s=>s.classId===cls);}
export function validNpcSubclass(cls:NpcClassId,level:number,id:unknown):id is NpcSubclassId {
 return level===3&&NPC_SUBCLASSES.some(s=>s.id===id&&s.classId===cls);
}
