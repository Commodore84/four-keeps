import type {Campaign} from './campaign';
import type {EquipmentRecommendation} from './merchantRecommendations';
import {campaignPlaystyle} from './campaignContext';

/** A preference can improve the explanation of an already rules-compatible pick.
 * It cannot turn an incompatible or unknown item into a recommendation.
 * No narrative boundary is used for merchandising or printed in recommendation text.
 */
export function personalizeRecommendation(campaign:Campaign, itemName:string, base:EquipmentRecommendation|null, kind:'equipment'|'magic'):EquipmentRecommendation|null {
 if(!base)return null;
 const profile=campaignPlaystyle(campaign);
 const interests=profile.playerInterests;
 const ambitions=profile.characterAmbitions.toLowerCase();
 const item=itemName.toLowerCase();
 const cues:Array<{test:boolean;label:string}>=[
  {test:(interests.includes('Exploration')||/explor|travel|climb|scout|wilderness/.test(ambitions))&&/rope|grappl|boots|slippers|quiver|bag of holding|lantern|waterskin|rations|navigation|broom|carpet/.test(item),label:'exploration and travel'},
  {test:(interests.includes('Treasure hunting')||/treasure|artifact|relic|loot|heist|thiev/.test(ambitions))&&/thiev|invisib|holding|lock|rope|cloak of elvenkind|boots of elvenkind|gloves/.test(item),label:'treasure-hunting ambitions'},
  {test:(interests.includes('Tactical combat')||/combat|defend|battle|duel|fighter/.test(ambitions))&&/weapon|sword|bow|arrows|bolts|armor|shield|potion of healing|protection|evasion|speed/.test(item),label:'tactical-combat preference'},
  {test:(interests.includes('Mysteries')||/myster|investigat|scholar|research|knowledge|secret/.test(ambitions))&&/lens|eyes|spectacles|headband|tome|manual|book|lantern|light/.test(item),label:'investigations and discovery'},
  {test:(interests.includes('Crafting')||/craft|alchemy|invent|artific/.test(ambitions))&&/tools|kit|pouch|forge|alchemy|herbal|artisan/.test(item),label:'crafting interests'},
  {test:(interests.includes('Roleplaying')||interests.includes('Political intrigue')||/diplomat|negotiat|court|politic/.test(ambitions))&&/disguise|forgery|charisma|persuasion|sending|invisib/.test(item),label:'social and intrigue goals'}
 ];
 const match=cues.find(c=>c.test)?.label;
 if(!match)return base;
 const stars=Math.min(3,base.stars+1) as 1|2|3;
 return {stars,reason:base.reason+' Especially relevant to your '+match+'.'+(kind==='magic'?' Future acquisition goal; this does not grant the item.':' Availability, price and training still apply.')};
}
