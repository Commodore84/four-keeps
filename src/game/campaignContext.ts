import {activeTemporaryEffects,effectDescription,gameSeconds} from './temporaryEffects';
import {armorEffects} from './armorEffects';
import {playerToolTraining} from './playerSheetSummary';
import {ITEM_BY_ID} from './creationEquipment';
import {ownedMagicWearables,magicWandStatus} from './magicEquipment';
import type {Campaign} from './campaign';
import {dmPlaystyleGuidance} from './playstyleAmbitions';
import {advancementStatus} from './advancementEligibility';
/** Existing adventures may predate preferences; resolve the linked character's latest saved choices. */
export function campaignPlaystyle(c:Campaign){
 const saved=c.characterBuild?.playstyle;
 const id=c.characterBuild?.id??c.characterIdentity?.draftId;
 if(!id||typeof localStorage==='undefined')return dmPlaystyleGuidance(saved);
 try {
  const drafts=JSON.parse(localStorage.getItem('four-keeps-character-drafts-v1')??'[]');
  const latest=Array.isArray(drafts)?drafts.find((d:unknown)=>typeof d==='object'&&d!==null&&(d as {id?:string}).id===id):undefined;
  return dmPlaystyleGuidance(latest?.playstyle??saved);
 } catch {return dmPlaystyleGuidance(saved);}
}

/** Compact saved evidence for AI narration; the AI never performs state mutations. */
export function campaignPlayerContext(c:Campaign){
 const b=c.characterBuild?.selections,battle=c.companionEncounter;
 const owned=(c.inventoryLedger?.gear??[]).filter(item=>item.quantity>0);
 const equipped=Object.values(c.encounterLoadout??{}).flatMap(id=>{
  const item=ITEM_BY_ID[id??''];
  return item&&owned.some(row=>row.name===item.name)?[item.name]:[];
 });
 const magic=ownedMagicWearables(c);
 return {advancement:advancementStatus(c),playstyleAndAmbitions:campaignPlaystyle(c),characterIdentity:c.characterIdentity??null,adventureSession:c.adventureSession??null,location:c.location,
 savedScenes:[...(c.explorationSceneArchive??[]),...(c.explorationScene?[c.explorationScene]:[])].filter(scene=>scene.location===c.location).slice(-30).map(({id,title})=>({id,title})),
 playerBuild:b?{classChoices:b.classChoices??{},spellbook:b.magic?.spellbook??[],invocations:b.magic?.invocations??[],originMagic:b.originMagic??null,equipped:b.equipment?.equipped??null}:null,
 equipment:{owned,activeEffects:activeTemporaryEffects(c).map(effect=>effect.targetId+' has '+effectDescription(effect)+' for '+Math.ceil((effect.expiresAt-gameSeconds(c))/60)+' minutes'),
 charges:magic.flatMap(item=>{const wand=magicWandStatus(c,item.id);return wand?[item.name+': '+wand.copies.map(copy=>copy.charges+'/7').join(', ')]:[];}),
 tools:Object.values(ITEM_BY_ID).filter(item=>item.category==='tool'&&owned.some(row=>row.name===item.name)).map(item=>item.name),toolProficiencies:playerToolTraining(c).toolNames,armor:armorEffects(c),equipped:[...equipped,...magic.filter(item=>item.worn).map(item=>item.name)],attuned:magic.filter(item=>item.attuned).map(item=>item.name)},
 recovery:{hitDiceRemaining:c.hitDiceRemaining??1,lastLongRestCompletedAt:c.lastLongRestCompletedAt??null},
 sharedEncounter:battle?{status:battle.status,round:battle.round,activeActor:battle.order[battle.turnIndex],participants:Object.entries(battle.participants).map(([id,p])=>({id,hp:p.hp,maxHp:p.maxHp,conditions:p.conditions,actorKind:p.actorKind,actionUsed:p.actionUsed,bonusActionUsed:p.bonusActionUsed}))}:null};
}
