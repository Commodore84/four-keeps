import {CLASSES} from './creationClasses';
/** Mechanical support only: class descriptions and forecast milestones are not gameplay. */
export type LevelSupport={classId:string;level:number;mechanics:'supported'|'blocked';reason:string};
const VERIFIED_CAPS:Readonly<Record<string,number>>={rogue:20,warlock:4,wizard:4};
export function levelSupport(classId:string,level:number):LevelSupport{
 const valid=CLASSES.some(c=>c.id===classId);
 if(!valid||!Number.isSafeInteger(level)||level<1||level>20)return {classId,level,mechanics:'blocked',reason:'Unknown class or level.'};
 if(level===1)return {classId,level,mechanics:'supported',reason:'Character creation and level-one rules.'};
 if(!Object.hasOwn(VERIFIED_CAPS,classId))
   return {classId,level,mechanics:'blocked',reason:'Advancement is not enabled: class features, resources, and subclass mechanics are not yet implemented together.'};
 const cap=VERIFIED_CAPS[classId];
 if(level>cap)return {classId,level,mechanics:'blocked',reason:classId==='rogue'?'Rogue mechanics above level 20 are unavailable.':'Level '+level+' requires additional verified class features and spellcasting not yet supported.'};
 return {classId,level,mechanics:'supported',reason:classId==='rogue'?'Rogue progression uses the supported rules-engine path.':classId==='wizard'?'Wizard advancement is limited to supported level-one and level-two spell mechanics and Diviner features.':'Warlock advancement is limited to supported invocations, level-one spells and Celestial features.'};
}
export function levelFiveSupport():LevelSupport[]{return CLASSES.map(c=>levelSupport(c.id,5));}
