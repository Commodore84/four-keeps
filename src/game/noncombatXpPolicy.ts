import type {Campaign} from './campaign';

/** Fixed difficulty rewards: routine scene actions never scale with level. */
export function mappedSceneXp(dc:number):number {
 return dc===10?10:dc===15?25:dc===20?50:0;
}

/** Only verified, consequential narrative resolutions qualify for this tier. */
export function narrativeAccomplishmentXp(level:number):number {
 if(!Number.isInteger(level)||level<1||level>20)return 0;
 return level<=4?50:level<=10?150:level<=16?300:500;
}

export function hasCompetingXp(before:Campaign,after:Campaign):boolean {
 return (before.xp??0)!==(after.xp??0)||
  JSON.stringify(before.xpAwards??[])!==JSON.stringify(after.xpAwards??[]);
}

/** Reserve promised quest XP for its completion, including earlier objectives. */
export function hasPromisedQuestProgress(before:Campaign,after:Campaign):boolean {
 return (after.quests??[]).some(q=>{
  if(!q.rewardXp)return false;
  const prior=before.quests?.find(p=>p.id===q.id);
  return q.status==='completed'&&prior?.status!=='completed'||
   q.objectives.some(o=>o.complete&&!prior?.objectives.some(p=>p.id===o.id&&p.complete));
 });
}
