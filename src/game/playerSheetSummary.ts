import {featInitiativeBonus} from './featEngine';
import {effectiveOriginFeatProficiencies} from './featEngine';
import {ALL_SKILLS} from './creationOrigins';
import {effectiveStrength} from './temporaryEffects';
import {effectiveEquipmentSpeed} from './armorEffects';
import type {Campaign} from './campaign';
import {ITEMS} from './creationEquipment';
import {classSummary} from './creationClasses';
import {resolveBackground} from './creationOrigins';
import {abilityModifier} from './checks';
import {playerEquippedAttack,playerEquippedDefense} from './companionEncounter';

export function playerToolTraining(campaign:Campaign){
 const classId=campaign.characterIdentity?.classId;
 const cls=classId?classSummary(classId):undefined;
 const background=campaign.characterBuild?resolveBackground(campaign.characterBuild.selections,campaign.characterBuild.rules.allowCompatibleLegacy):undefined;
 const toolReplacement=campaign.characterBuild?.selections.toolReplacement;
 const classTools=cls?.tools??[];
 const selections=campaign.characterBuild?.selections;
 const chosen=effectiveOriginFeatProficiencies(background?.feat,selections?.featProficiencies,
  [...(selections?.classChoices?.['class-skills']??[]),...(selections?.speciesSkill?[selections.speciesSkill]:[]),...(background?.skills??[])],
  [...classTools,toolReplacement||background?.tool||'']);
 const toolNames=[...new Set([...classTools,...(background?.tool?[toolReplacement||background.tool]:[]),
  ...chosen.filter(x=>!ALL_SKILLS.includes(x))])];
 return {toolNames,background};
}

/** Read-only derived sheet data. Never mutate or infer unconfirmed equipment or proficiencies. */
export function playerSheetSummary(campaign:Campaign){
 const c=campaign.character, identity=campaign.characterIdentity;
 if(!c||!identity)return null;
 const cls=classSummary(identity.classId);
 const {toolNames,background}=playerToolTraining(campaign);
 const owned=(campaign.inventoryLedger?.gear??[]).filter(g=>g.quantity>0);
 const weapons=owned.flatMap(g=>ITEMS.filter(i=>i.category==='weapon'&&i.name.toLowerCase()===g.name.toLowerCase()).map(i=>({item:i,quantity:g.quantity})));
 const equipped=playerEquippedAttack(campaign);
 const proficiencies=c.weaponProficiencies??cls?.weapons??[];
 const attacks=weapons.map(({item,quantity})=>{
  const ranged=item.properties?.some(p=>p.startsWith('Ammunition')||p.startsWith('Range '))||['shortbow','longbow','light-crossbow','heavy-crossbow','hand-crossbow'].includes(item.id);
  const finesse=item.properties?.includes('Finesse');
  const dex=abilityModifier(c.scores.dex),str=abilityModifier(effectiveStrength(campaign)??c.scores.str);
  const modifier=ranged?dex:finesse?Math.max(str,dex):str;
  const proficient=proficiencies.includes(item.name)||proficiencies.includes(item.weaponGroup==='simple'?'Simple':'Martial')||(item.weaponGroup==='martial'&&((proficiencies.includes('Martial Light')&&!!item.properties?.includes('Light'))||(proficiencies.includes('Martial (Finesse or Light)')&&!!item.properties?.some(p=>p==='Finesse'||p==='Light'))));
  const selected=campaign.characterBuild?.selections.classChoices?.['weapon-mastery']??[];
  return {name:item.name,quantity,damage:item.damage??'—',attackModifier:modifier+(proficient?c.proficiencyBonus:0),damageModifier:modifier,proficient,mastery:item.mastery??null,masteryTrained:selected.some(x=>x.toLowerCase()===item.name.toLowerCase()),equipped:equipped?.weaponId===item.id};
 });
 const totalWeight=owned.reduce((sum,g)=>sum+g.quantity*(ITEMS.find(i=>i.name.toLowerCase()===g.name.toLowerCase())?.weight??0),0);
 const unverifiedWeight=owned.filter(g=>!ITEMS.some(i=>i.name.toLowerCase()===g.name.toLowerCase())).map(g=>g.name);
 return {armorClass:playerEquippedDefense(campaign)?.armorClass??null,initiative:abilityModifier(c.scores.dex)+featInitiativeBonus(campaign),speed:effectiveEquipmentSpeed(campaign),proficiencyBonus:c.proficiencyBonus,tools:toolNames,backgroundTool:background?.tool??null,attacks,totalKnownWeight:totalWeight,unverifiedWeight,inventory:owned};
}
