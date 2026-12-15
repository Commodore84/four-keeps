import {newCampaign} from './campaign';
import type {CharacterDraft} from '../app/CharacterCreator';
import {reviewCharacter,reviewErrors} from './creationReview';
import {equipmentRecommendation} from './merchantRecommendations';
import {magicItemRecommendation} from './magicRecommendations';
import {MAGIC_ITEMS} from './magicWishlist';
import {OFFICIAL_EQUIPMENT_2024} from './officialEquipment2024';
import {merchantPurchaseStep} from './frontierShop';
import {totalScores,emptyAbilityDraft} from './creationAbilities';
import {forecastSummary} from './creationForecastSummary';
import {emptyForecast} from './creationForecast';
import type {Campaign} from './campaign';

export function builderRecommendationPreview(draft:CharacterDraft) {
 if(reviewErrors(draft).length)return {equipment:[],magic:[],planned:[]};
 const review=reviewCharacter(draft);
 const campaign=newCampaign('Builder recommendation preview','builder-preview-'+draft.id);
 const scores=totalScores(draft.selections.abilities??emptyAbilityDraft());
 const owned=review.equipment.map(row=>({name:row.name,quantity:row.quantity}));
 const gold=Math.max(0,Math.floor(review.remainingGold*100));
 const identity={name:draft.identity.name,speciesId:draft.selections.speciesId??'',backgroundId:draft.selections.backgroundId??'',classId:draft.selections.classId??'',draftId:draft.id,pronouns:draft.identity.pronouns,appearance:draft.identity.appearance,personality:draft.identity.personality,backstory:draft.identity.backstory};
 const preview:Campaign={...campaign,characterBuild:draft,characterIdentity:identity,character:{...campaign.character!,classId:identity.classId,
   scores:{str:scores.Str,dex:scores.Dex,con:scores.Con,int:scores.Int,wis:scores.Wis,cha:scores.Cha},
   proficientSkills:review.skills as NonNullable<Campaign['character']>['proficientSkills']},inventoryLedger:{currency:{CP:gold,SP:0,EP:0,GP:0,PP:0},gear:owned}};
 const equipment=OFFICIAL_EQUIPMENT_2024.flatMap(item=>{
  const recommendation=equipmentRecommendation(preview,item,999);
  if(!recommendation)return [];
  const costCp=item.costCp*merchantPurchaseStep(item.id);
  return [{id:item.id,name:item.name,stars:recommendation.stars,reason:recommendation.reason,
   availability:costCp<=gold?'Within starting-GP budget if a GP option was selected':'Save for later or change your starting equipment budget'}];
 }).sort((a,b)=>b.stars-a.stars||a.name.localeCompare(b.name)).slice(0,4);
 const magic=MAGIC_ITEMS.flatMap(item=>{
  const recommendation=magicItemRecommendation(preview,item);
  return recommendation?[{id:item.id,name:item.name,stars:recommendation.stars,reason:recommendation.reason,availability:'Future magic-item goal; not starting equipment'}]:[];
 }).sort((a,b)=>b.stars-a.stars||a.name.localeCompare(b.name)).slice(0,4);
 const planned=forecastSummary(identity.classId,scores,draft.forecast??emptyForecast(),{speciesId:draft.selections.speciesId,lineageId:draft.selections.lineageId,allowCompatibleLegacy:draft.rules.allowCompatibleLegacy})
  .filter(entry=>Boolean(entry.choice)).slice(0,4).map(entry=>({level:entry.level,choice:entry.choice??'',changes:entry.changes}));
 return {equipment,magic,planned};
}
