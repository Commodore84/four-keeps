// Deterministic D&D 2024 ability-check calculations. The DM never rolls or changes these results.
export type Ability = 'str' | 'dex' | 'con' | 'int' | 'wis' | 'cha';
export const abilities: Ability[] = ['str', 'dex', 'con', 'int', 'wis', 'cha'];
export type Skill = 'Acrobatics' | 'Animal Handling' | 'Arcana' | 'Athletics' | 'Deception' | 'History' | 'Insight' | 'Intimidation' | 'Investigation' | 'Medicine' | 'Nature' | 'Perception' | 'Performance' | 'Persuasion' | 'Religion' | 'Sleight of Hand' | 'Stealth' | 'Survival';
export const skillAbility: Record<Skill, Ability> = {
  Acrobatics:'dex', 'Animal Handling':'wis', Arcana:'int', Athletics:'str', Deception:'cha', History:'int', Insight:'wis', Intimidation:'cha', Investigation:'int', Medicine:'wis', Nature:'int', Perception:'wis', Performance:'cha', Persuasion:'cha', Religion:'int', 'Sleight of Hand':'dex', Stealth:'dex', Survival:'wis',
};
export interface CharacterStats { classId?: string; savingThrowProficiencies?: Ability[]; weaponProficiencies?: string[]; resources?: Record<string,{maximum:number;used:number;recovery:'short'|'long';shortRecovery?:number}>; conditions?: string[]; exhaustionLevel?:number; deathSaves?: {successes:number;failures:number;stable:boolean;dead:boolean}; scores: Record<Ability, number>; proficiencyBonus: number; proficientSkills: Skill[]; expertiseSkills?: Skill[]; level?: number; maxHitPoints?: number; currentHitPoints?: number; temporaryHitPoints?: number; armorClass?: number; speed?: number; subclass?: 'Arcane Trickster'; cantrips?: string[]; preparedSpells?: string[]; spellSlots?: { level1: number; usedLevel1: number; level2?:number; usedLevel2?:number; level3?:number; usedLevel3?:number; level4?:number; usedLevel4?:number; level5?:number; usedLevel5?:number; level6?:number; usedLevel6?:number; level7?:number; usedLevel7?:number; level8?:number; usedLevel8?:number; level9?:number; usedLevel9?:number } }
export const prototypeNighthawk: CharacterStats = {
  // Temporary playtest values, not a finalized character build.
  scores: { str: 8, dex: 16, con: 14, int: 14, wis: 12, cha: 10 },
  proficiencyBonus: 2,
  level: 1, maxHitPoints: 10, currentHitPoints: 10, armorClass: 14, speed: 35,
  expertiseSkills: ['Stealth', 'Investigation'],
  proficientSkills: ['Stealth', 'Sleight of Hand', 'Investigation', 'Perception'],
};
export type RollMode = 'normal' | 'advantage' | 'disadvantage';
export interface CheckResult { skill: Skill; ability: Ability; dice: number[]; selected: number; modifier: number; total: number; mode: RollMode }
export const abilityModifier = (score: number) => Math.floor((score - 10) / 2);
export const skillModifier = (stats: CharacterStats, skill: Skill) => abilityModifier(stats.scores[skillAbility[skill]]) + (stats.expertiseSkills?.includes(skill) ? 2 * stats.proficiencyBonus : stats.proficientSkills.includes(skill) ? stats.proficiencyBonus : 0);
export const savingThrowModifier = (stats: CharacterStats, ability: Ability) => abilityModifier(stats.scores[ability]) + ((stats.savingThrowProficiencies ?? (stats.classId ? [] : ['dex','int'])).includes(ability) ? stats.proficiencyBonus : 0);
export const passivePerception = (stats: CharacterStats) => 10 + skillModifier(stats, 'Perception');
export function resolveCheck(stats: CharacterStats, skill: Skill, mode: RollMode, dice: number[]): CheckResult {
  if (dice.length !== (mode === 'normal' ? 1 : 2) || dice.some(d => !Number.isInteger(d) || d < 1 || d > 20)) throw new Error('Invalid d20 results');
  const selected = mode === 'advantage' ? Math.max(...dice) : mode === 'disadvantage' ? Math.min(...dice) : dice[0];
  // 2024 Rogue Reliable Talent: proficient ability checks treat a d20 roll of 9 or less as 10.
  // Apply after advantage/disadvantage selects the die, not to unproficient checks or saving throws.
  const reliable = stats.classId === 'rogue' && (stats.level ?? 1) >= 7 && (stats.proficientSkills.includes(skill)||stats.expertiseSkills?.includes(skill));
  const effective = reliable ? Math.max(10, selected) : selected;
  const modifier = skillModifier(stats, skill) - 2 * Math.max(0,Math.min(6,stats.exhaustionLevel??0));
  return { skill, ability: skillAbility[skill], dice, selected: effective, modifier, total: effective + modifier, mode };
}
export function rollCheck(stats: CharacterStats, skill: Skill, mode: RollMode, random: () => number = Math.random): CheckResult {
  const count = mode === 'normal' ? 1 : 2;
  const dice = Array.from({ length: count }, () => {
    const value = random();
    if (!Number.isFinite(value) || value < 0 || value >= 1) throw new Error('Invalid random value');
    return Math.floor(value * 20) + 1;
  });
  return resolveCheck(stats, skill, mode, dice);
}
export function describeCheck(result: CheckResult, actor = 'Nighthawk'): string {
  const sign = result.modifier >= 0 ? '+' : '';
  const diceText = result.mode === 'normal' ? `${result.dice[0]}` : `${result.dice.join(' / ')} (${result.mode}: ${result.selected})`;
  const natural=result.mode==='advantage'?Math.max(...result.dice):result.mode==='disadvantage'?Math.min(...result.dice):result.dice[0];
  const talent=result.selected!==natural?' (Reliable Talent: '+natural+' → '+result.selected+')':'';
  return `${actor} · ${result.skill}: ${diceText}${talent} ${sign}${result.modifier} = ${result.total}. Outcome awaits DM adjudication.`;
}

/** Rogue Sneak Attack increases by 1d6 at odd Rogue levels. */
export const rogueSneakAttackDice = (level: number): number => Math.max(1, Math.min(10, Math.ceil(level / 2)));
