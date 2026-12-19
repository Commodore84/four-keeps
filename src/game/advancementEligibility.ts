import type {Campaign} from './campaign';
import {xpThresholds} from './campaign';
import {isPermanentCompanion} from './partyAllies';
/** Earned levels never mutate mechanics or apply advancement. */
export function eligibleLevel(xp:number):number{
 if(!Number.isSafeInteger(xp)||xp<0)return 1;
 for(let n=xpThresholds.length;n>=2;n--)if(xp>=xpThresholds[n-1])return n;
 return 1;
}
export function advancementStatus(c:Campaign){
 const level=c.character?.level??1, target=eligibleLevel(c.xp??0);
 return {level,target,eligible:target>level,rested:target>level&&(c.advancementRest?.playerLevel??0)>level,
  allies:(c.partyAllies??[]).filter(a=>a.classId).map(a=>({
   id:a.id,name:a.name,level:isPermanentCompanion(a)?(a.partyLevel??c.character?.level??1):(a.level??1),target:isPermanentCompanion(a)?target:eligibleLevel(a.xp??0),
   rested:isPermanentCompanion(a)?!!c.advancementRest?.playerLevel&&c.advancementRest.playerLevel>level:!!c.advancementRest?.allyIds.includes(a.id)
  }))};
}
export function recordAdvancementRest(c:Campaign,minutes:number):Campaign{
 if(!Number.isSafeInteger(minutes)||minutes<0)throw Error('Invalid rest clock');
 const level=c.character?.level??1,target=eligibleLevel(c.xp??0);
 const next={...c,advancementRest:{completedAt:minutes,playerLevel:target,
  allyIds:(c.partyAllies??[]).filter(a=>a.active&&a.classId&&isPermanentCompanion(a)&&target>level).map(a=>a.id)}};
 if(target<=level||c.advancementRest?.playerLevel===target)return next;
 return {...next,journal:[...next.journal,{id:crypto.randomUUID(),kind:'dm' as const,createdAt:new Date().toISOString(),
  text:'Your safe long rest is complete. You are now eligible to review level '+(level+1)+' advancement. Your abilities will change only after confirmation.'}]};
}
export function validAdvancementRest(v:unknown):boolean{
 if(v===undefined)return true;
 if(!v||typeof v!=='object'||Array.isArray(v))return false;
 const x=v as {completedAt?:unknown;playerLevel?:unknown;allyIds?:unknown};
 return Number.isSafeInteger(x.completedAt)&&Number(x.completedAt)>=0&&Number.isInteger(x.playerLevel)&&
 Number(x.playerLevel)>=1&&Number(x.playerLevel)<=20&&Array.isArray(x.allyIds)&&x.allyIds.length<=3&&
 x.allyIds.every((id:unknown)=>typeof id==='string'&&/^ally-[a-z0-9]{5,16}$/.test(id))&&new Set(x.allyIds).size===x.allyIds.length;
}
