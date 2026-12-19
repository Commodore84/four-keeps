import {awardExperience,type Campaign} from './campaign';

/** DM nomination is sealed with the existing check. The engine, not the DM,
 * assigns XP only for a first-time, verified, meaningful scene accomplishment. */
export function awardVerifiedSceneXp(before:Campaign,after:Campaign,token:string,nomination:unknown,now=after.updatedAt):Campaign{
 const pending=before.pendingSceneCheck,scene=before.explorationScene,resolved=after.explorationScene;
 if(!pending||pending.token!==token||after.pendingSceneCheck||!scene||!resolved||
  !scene.visible||!resolved.visible||scene.id!==pending.sceneId||resolved.id!==scene.id||
  scene.location!==before.location||resolved.location!==scene.location||after.location!==before.location||
  before.adventureSession?.status!=='exploring'||after.adventureSession?.status!=='exploring'||
  before.companionEncounter?.status==='active'||after.companionEncounter?.status==='active'||
  before.pendingTrapSave||after.pendingTrapSave||!nomination||typeof nomination!=='object')return after;
 const n=nomination as Record<string,unknown>;
 if(n.sceneId!==scene.id||n.featureId!==pending.featureId||n.goal!==pending.goal)return after;
 // A quest reward settled by this very check takes precedence over scene XP.
 const existing=new Set((before.xpAwards??[]).map(a=>a.id));
 if((after.xpAwards??[]).some(a=>!existing.has(a.id)&&(a.source==='quest'||a.id.startsWith('quest-xp-'))))return after;
 let dc:number,label:string,source:string;
 if(pending.goal==='unlock'){
  const object=scene.battlefield.objects.find(o=>o.id===pending.featureId);
  const next=resolved.battlefield.objects.find(o=>o.id===pending.featureId);
  if(!object||!['door','window'].includes(object.kind)||object.locked!==true||next?.locked!==false||next.kind!==object.kind)return after;
  dc=object.lockDC??15;label='Bypassed locked '+object.kind;source='infiltration';
 }else{
  const f=scene.features?.find(f=>f.id===pending.featureId);
  const next=resolved.features?.find(f=>f.id===pending.featureId);
  if(!f||!next||f.kind!==next.kind)return after;
  if(pending.goal==='discover'&&['clue','key','mechanism'].includes(f.kind)&&!f.discovered&&next.discovered){
   label='Discovered '+f.label;source='discovery';
  }else if(pending.goal==='disarm'&&f.kind==='trap'&&f.discovered&&!f.disarmed&&!f.triggered&&next.disarmed&&!next.triggered){
   label='Disarmed '+f.label;source='problem-solving';
  }else return after;
  dc=f.dc;
 }
 const amount=dc===10?10:dc===15?25:dc===20?50:0;
 if(!amount)return after;
 // Deliberately independent of the random seal/check token and model prose.
 const eventId='noncombat-scene:'+encodeURIComponent(scene.location.trim().toLowerCase())+':'+scene.id+':'+pending.goal+':'+pending.featureId;
 return awardExperience(after,amount,label,eventId,source,now);
}
