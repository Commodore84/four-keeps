import type {Campaign} from './campaign';
import {importedLevelUpIssues,applyImportedLevelUp,type ImportedLevelChoice} from './importedLevelUp';
import {advancementStatus} from './advancementEligibility';
import {syncPermanentParty} from './partyAllies';
/** Apply one next level only after verified XP and the recorded safe long rest. */
export function restedLevelUpIssues(c:Campaign,choice:ImportedLevelChoice):string[]{
 const target=(c.character?.level??1)+1, status=advancementStatus(c);
 const issues:string[]=[];
 if(!status.eligible||status.target<target)issues.push('Earn sufficient XP for level '+target+'.');
 if(!c.advancementRest||c.advancementRest.playerLevel<target||
    c.lastLongRestCompletedAt===undefined||c.lastLongRestCompletedAt!==c.advancementRest.completedAt)
  issues.push('Complete a DM-confirmed safe Long Rest after earning level '+target+' XP. No city is required.');
 if(c.pendingCheck||c.pendingSceneCheck||c.pendingTrapSave||c.companionEncounter?.status==='active'||
  c.combat&&c.combat.status!=='completed'||c.adventureSession?.status==='encounter'||c.adventureSession?.pendingEncounter)
  issues.push('Resolve the current encounter or check before advancing.');
 return [...issues,...importedLevelUpIssues(c,choice)];
}
export function applyRestedLevelUp(c:Campaign,choice:ImportedLevelChoice,now=new Date().toISOString()):Campaign{
 const errors=restedLevelUpIssues(c,choice);if(errors.length)throw Error(errors.join(' '));
 const level=(c.character?.level??1)+1;
 const next=syncPermanentParty(applyImportedLevelUp(c,choice),level);
 return {...next,journal:[...next.journal,{id:crypto.randomUUID(),kind:'dm' as const,createdAt:now,
  text:(c.characterIdentity?.name??'Adventurer')+', your training and preparation are complete. You have advanced to level '+level+'. Your verified choices are saved.'}]};
}
