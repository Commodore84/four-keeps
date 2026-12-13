import type {Campaign} from './campaign';
import {applyDmSceneAction} from './explorationScene';
import {proposeAdventureEncounter} from './adventureSession';

/** One transaction establishes a scene and proposes combat against the same
 * physical geometry. Call only after the DM response has been validated and
 * before any campaign save. Neither stage mutates the supplied campaign.
 */
export function proposeCombatInScene(
 campaign:Campaign,combatStart:{enemyName:string;templateId?:string;battlefield?:unknown},
 sceneAction:unknown,actionId:string,playerMessage:string,now=new Date().toISOString()
):Campaign{
 if(campaign.adventureSession?.pendingEncounter)throw Error('Resolve the existing encounter first.');
 const established=applyDmSceneAction(campaign,sceneAction,now,playerMessage);
 if(established.pendingTrapSave)throw Error('Resolve the scene hazard before combat.');
 const proposed=proposeAdventureEncounter(established,combatStart.enemyName,actionId,now,
  combatStart.battlefield,combatStart.templateId);
 if(!proposed.adventureSession?.pendingEncounter)
  throw Error('The DM did not establish a valid encounter. Your adventure was not advanced.');
 return proposed;
}
