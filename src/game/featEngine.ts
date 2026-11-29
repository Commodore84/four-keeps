import type {Campaign} from './campaign';
import {resolveBackground,ALL_SKILLS,CUSTOM_TOOLS} from './creationOrigins';
import {FUTURE_FEATS,EPIC_BOONS,LEGACY_FEATS} from './creationFutureFeats';

export type FeatCategory='origin'|'general'|'fighting-style'|'epic-boon'|'legacy';
export type FeatGrantSource='background'|'class'|'level'|'legacy';
export type FeatSupport='automated'|'partial'|'dm';
export type FeatDefinition={id:string;name:string;category:FeatCategory;support:FeatSupport;description:string};
export type EarnedFeat={id:string;name:string;source:FeatGrantSource;level:number;legacyApproved:boolean};
const origins=[
 ['alert','Alert','partial','Initiative gains your Proficiency Bonus. Initiative exchange requires a willing ally.'],
 ['crafter','Crafter','partial','Choose three Artisan tool proficiencies; 20% merchant discount for nonmagical stock. Fast crafting remains DM adjudicated.'],
 ['healer','Healer','partial','Battle Medic heals a player or a registered ally using that recipient’s Hit Die and a kit charge; supported healing spells reroll dice of 1. Other healing features remain partial.'],
 ['lucky','Lucky','partial','Luck Points equal to Proficiency Bonus, renewed by Long Rest.'],
 ['magic-initiate-cleric','Magic Initiate (Cleric)','partial','Selected Cleric cantrips and first-level spell; free casting tracked.'],
 ['magic-initiate-druid','Magic Initiate (Druid)','partial','Selected Druid cantrips and first-level spell; free casting tracked.'],
 ['magic-initiate-wizard','Magic Initiate (Wizard)','partial','Selected Wizard cantrips and first-level spell; free casting tracked.'],
 ['musician','Musician','partial','Choose three instruments; a confirmed rest grants selected friends Heroic Inspiration. Adventure skill checks support a post-roll reroll; other dice need integration.'],
 ['savage-attacker','Savage Attacker','partial','Once per turn, optionally roll weapon damage dice twice and use either.'],
 ['skilled','Skilled','automated','Gain three distinct additional skills, tools, or musical instrument proficiencies.'],
 ['tavern-brawler','Tavern Brawler','partial','1d4 non-Monk Unarmed Strike, damage-die rerolls of 1, and optional once-per-turn five-foot push in the tactical Attack action. Improvised proficiency retained.'],
 ['tough','Tough','automated','Maximum HP increases by twice character level.']
] as const;
export const ORIGIN_FEAT_REGISTRY:readonly FeatDefinition[]=origins.map(([id,name,support,description])=>({id,name,category:'origin',support,description}));
export const LEGACY_FEAT_REGISTRY:readonly FeatDefinition[]=[
 {id:'elven-accuracy',name:'Elven Accuracy',category:'legacy',support:'partial',description:'Approved legacy feat; extra qualifying Advantage attack die.'}
];
export const GENERAL_FEAT_REGISTRY:readonly FeatDefinition[]=[
 ...FUTURE_FEATS,{name:'Ability Score Improvement',description:'Increase abilities within the permitted limit.'}
].map(f=>({id:f.name.toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/-$/,''),name:f.name,category:'general' as const,
 support:(['Dual Wielder','Skill Expert','Ability Score Improvement'].includes(f.name)?'partial':'dm') as FeatSupport,description:f.description}));
export const EPIC_BOON_REGISTRY:readonly FeatDefinition[]=EPIC_BOONS.map(f=>({
 id:f.name.toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/-$/,''),name:f.name,category:'epic-boon',support:'dm',
 description:f.description
}));
export const FIGHTING_STYLE_REGISTRY:readonly FeatDefinition[]=[
 'Archery','Blind Fighting','Defense','Dueling','Great Weapon Fighting','Interception','Protection',
 'Thrown Weapon Fighting','Two-Weapon Fighting','Unarmed Fighting'
].map(name=>({id:name.toLowerCase().replace(/[^a-z0-9]+/g,'-'),name,category:'fighting-style',support:name==='Two-Weapon Fighting'?'partial':'dm',
 description:'Fighting Style choice. Mechanical effects are granted only where supported by the attack and class resolvers.'}));
export const COMPATIBLE_LEGACY_FEATS:readonly FeatDefinition[]=LEGACY_FEATS.filter(f=>f.name!=='Elven Accuracy').map(f=>({
 id:f.name.toLowerCase().replace(/[^a-z0-9]+/g,'-'),name:f.name,category:'legacy',support:'dm',description:f.description
}));
export const FEAT_REGISTRY:readonly FeatDefinition[]=[
 ...ORIGIN_FEAT_REGISTRY,...GENERAL_FEAT_REGISTRY,...FIGHTING_STYLE_REGISTRY,...EPIC_BOON_REGISTRY,
 ...LEGACY_FEAT_REGISTRY,...COMPATIBLE_LEGACY_FEATS
];
export const definitionForFeat=(name:string)=>FEAT_REGISTRY.find(f=>f.id===name.toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/-$/,'')||f.name.toLowerCase()===name.toLowerCase());
/** Planned feats on an advancement screen are not grants. No test fixture may enter campaign state. */
export function earnedFeats(campaign:Campaign):EarnedFeat[]{
 const result:EarnedFeat[]=[];
 const build=campaign.characterBuild;
 if(campaign.characterIdentity&&build?.selections){
  const background=resolveBackground(build.selections,build.rules.allowCompatibleLegacy);
  const feat=background?.feat;
  const known=feat&&definitionForFeat(feat);
  if(known)result.push({id:known.id,name:known.name,source:'background',level:1,legacyApproved:false});
 }
 const level=campaign.character?.level??1;
 const identity=campaign.characterIdentity;
 // Class-granted style is active only when the class and level actually grant it.
 if(identity&&build?.selections){
  const minimum=identity.classId==='fighter'?1:['paladin','ranger'].includes(identity.classId)?2:Infinity;
  if(level>=minimum){
   for(const name of build.selections.classChoices?.['fighting-style']??[]){
    const style=FIGHTING_STYLE_REGISTRY.find(f=>f.name===name);
    if(style)result.push({id:style.id,name:style.name,source:'class',level:minimum,legacyApproved:false});
   }
  }
 }
 for(const f of campaign.importedEarnedFeats??[]){
  if(f.level>level||f.level<1)continue;
  const def=definitionForFeat(f.name);
  if(!def||def.category==='origin')continue;
  if(def.category==='legacy'&&!f.legacyApproved)continue;
  result.push({id:def.id,name:def.name,source:def.category==='legacy'?'legacy':'level',level:f.level,legacyApproved:!!f.legacyApproved});
 }
 return result;
}
export function hasEarnedFeat(campaign:Campaign,id:string):boolean{
 return earnedFeats(campaign).some(f=>f.id===id);
}
export function featInitiativeBonus(campaign:Campaign):number{
 return hasEarnedFeat(campaign,'alert')?campaign.character?.proficiencyBonus??0:0;
}
export function featHitPointBonus(campaign:Campaign,level=campaign.character?.level??1):number{
 return hasEarnedFeat(campaign,'tough')?Math.max(1,level)*2:0;
}
/** Pure fixture uses identical passive formulas; never grants to or persists in a live campaign. */
export function evaluateFeatLab(featId:string,level:number,d20:number,secondD20=12,thirdD20=12,pointsUsed=0):{
 feat:FeatDefinition;level:number;proficiencyBonus:number;roll:number;
 dice:number[];bestD20:number;luckRemaining:number;
 initiativeBonus:number;hpBonus:number;totalInitiative:number;note:string
}{
 const feat=FEAT_REGISTRY.find(f=>f.id===featId);
 if(!feat||!Number.isInteger(level)||level<1||level>20||
   [d20,secondD20,thirdD20].some(x=>!Number.isInteger(x)||x<1||x>20)||
   !Number.isInteger(pointsUsed)||pointsUsed<0)throw Error('Invalid Feat Lab test fixture.');
 const proficiencyBonus=Math.ceil(level/4)+1;
 const initiativeBonus=featId==='alert'?proficiencyBonus:0;
 const hpBonus=featId==='tough'?2*level:0;
 const dice=featId==='lucky'&&pointsUsed<proficiencyBonus?[d20,secondD20]:
  featId==='elven-accuracy'?[d20,secondD20,thirdD20]:[d20];
 const luckRemaining=featId==='lucky'?Math.max(0,proficiencyBonus-pointsUsed):0;
 return {feat,level,proficiencyBonus,roll:d20,dice,bestD20:Math.max(...dice),luckRemaining,initiativeBonus,hpBonus,
  totalInitiative:d20+initiativeBonus,note:feat.support==='dm'?'Catalog only: no automated gameplay effect yet.':feat.description};
}

export const ARTISAN_TOOLS=CUSTOM_TOOLS.filter(t=>/Supplies|Carpenter|Cobbler|Cook|Glassblower|Jeweler|Leatherworker|Mason|Potter|Smith|Tinker|Weaver|Woodcarver/.test(t));
export const INSTRUMENTS=['Bagpipes','Drum','Dulcimer','Flute','Horn','Lute','Lyre','Pan Flute','Shawm','Viol'].map(x=>'Musical Instrument: '+x);
export function originFeatChoices(feat:string):readonly string[]{
 if(feat==='Skilled')return [...ALL_SKILLS,...CUSTOM_TOOLS,...INSTRUMENTS];
 if(feat==='Crafter')return ARTISAN_TOOLS;
 if(feat==='Musician')return INSTRUMENTS;
 return [];
}
export function validateOriginFeatChoices(feat:string|undefined,choices:string[]|undefined,preexistingSkills:string[]=[],preexistingTools:string[]=[]):string[]{
 const options=feat?originFeatChoices(feat):[];
 if(!options.length)return [];
 if(!choices||choices.length!==3)return [feat+' grants three distinct proficiency choices.'];
 if(new Set(choices.map(x=>x.toLowerCase())).size!==3||choices.some(x=>!options.includes(x)))
  return [feat+' choices must be three different, permitted proficiencies.'];
 const preexisting=new Set([...preexistingSkills,...preexistingTools].map(x=>x.toLowerCase()));
 if(choices.some(x=>preexisting.has(x.toLowerCase())))return [feat+' choices cannot repeat an existing proficiency.'];
 return [];
}

/** Never honor stale or unvalidated feat choices after a background changes. */
export function effectiveOriginFeatProficiencies(feat:string|undefined,choices:string[]|undefined,skills:string[]=[],tools:string[]=[]):string[]{
 return validateOriginFeatChoices(feat,choices,skills,tools).length===0
   &&feat&&originFeatChoices(feat).length>0? [...choices!]:[];
}

/** Developer-only arithmetic probe. Actual outcomes are resolved by combat/rest/consumable handlers. */
export function previewOriginMechanic(id:string,level:number,hitDie:number):string|null{
 if(!Number.isInteger(level)||level<1||level>20||!Number.isInteger(hitDie)||hitDie<1||hitDie>12)
  throw Error('Invalid Origin feat probe.');
 const pb=Math.ceil(level/4)+1;
 if(id==='healer')return 'Battle Medic: expending one Hit Die rolling '+hitDie+' restores '+(hitDie+pb)+' HP (capped at maximum), uses one kit charge and an action.';
 if(id==='musician')return 'Musician: select up to '+pb+' eligible confirmed listeners after Short or Long Rest; each gains Heroic Inspiration. Player checks offer a post-roll reroll.';
 if(id.startsWith('magic-initiate-'))return 'Magic Initiate: one free casting per Long Rest separate from class slots. Magic Missile, Cure Wounds and Healing Word resolve in tactical combat; other spells require DM adjudication.';
 if(id==='tavern-brawler')return 'Tavern Brawler: Unarmed Strike 1d4 + Strength, reroll a 1, and optionally push a confirmed eligible target 5 feet once per turn on a hit.';
 return null;
}
