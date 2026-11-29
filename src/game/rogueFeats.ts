import type {Campaign} from './campaign';
import type {RollMode} from './checks';
import {resolveBackground} from './creationOrigins';

/** Earned background feat only: a planned level-up or prototype name grants nothing. */
export function hasLuckyFeat(campaign:Campaign):boolean {
 const build=campaign.characterBuild;
 return !!campaign.characterIdentity&&!!build&&
  resolveBackground(build.selections,build.rules.allowCompatibleLegacy)?.feat==='Lucky';
}

export function luckPoints(campaign:Campaign):{maximum:number;used:number;remaining:number} {
 if(!hasLuckyFeat(campaign)||!campaign.character)return {maximum:0,used:0,remaining:0};
 const maximum=campaign.character.proficiencyBonus;
 const used=campaign.character.resources?.['Luck Points']?.used??0;
 return {maximum,used,remaining:Math.max(0,maximum-used)};
}

/** 2024 Lucky adds Advantage; it cancels existing Disadvantage rather than stacking. */
export function luckyRollMode(mode:RollMode):RollMode {
 return mode==='disadvantage'?'normal':'advantage';
}

/** Spend at most one Luck Point on an eligible roll; caller commits the roll with this state. */
export function spendLucky(campaign:Campaign,reason:string):Campaign {
 const {maximum,used,remaining}=luckPoints(campaign),character=campaign.character;
 if(!character||remaining<1||!Number.isInteger(used)||used<0||used>=maximum)
  throw Error('An earned Lucky feat with an unspent Luck Point is required');
 const now=new Date().toISOString();
 return {...campaign,character:{...character,resources:{...character.resources,
  'Luck Points':{maximum,used:used+1,recovery:'long'}}},
  journal:[...campaign.journal,{id:crypto.randomUUID(),kind:'system',createdAt:now,
   text:'Lucky: spent 1 Luck Point on '+reason+' ('+(remaining-1)+' remaining).'}],
  updatedAt:now};
}

/** Explicitly earned and approved legacy feat, not merely a future-level plan. */
export function elvenAccuracyEligible(campaign:Campaign,ability:string|undefined):boolean {
 return !!campaign.characterIdentity&&
  campaign.importedEarnedFeats?.some(f=>f.name==='Elven Accuracy'&&f.legacyApproved&&f.level<=(campaign.character?.level??0))===true&&
  ['Dexterity','Intelligence','Wisdom','Charisma'].includes(ability??'');
}
