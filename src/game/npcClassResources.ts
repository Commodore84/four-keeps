import {CLASSES} from './creationClasses';
import type {TacticalWeapon} from './combatScenario';
import {NPC_CLASS_KITS,type NpcClassId} from './npcClassKits';
export type NpcClassResource='Rage'|'Second Wind'|'Action Surge'|'Bardic Inspiration'|'Spell Slot 1'|'Spell Slot 2'|'Lay on Hands'|'Focus Point'|'Wild Shape'|'Channel Divinity'|'Sorcery Point'|'Pact Slot'|'Favored Enemy'|'Divine Smite Free'|'Innate Sorcery';
/** Bounded NPC kits, not complete PC class sheets. Other classes retain their
 * existing level-three cap; only Champion and Thief have higher-level kits. */
export const npcLevelCap=(id:NpcClassId)=>id==='fighter'||id==='rogue'?11:3;
export const npcProficiency=(level:number)=>Math.ceil(level/4)+1;
export function npcAbilityIncrease(id:NpcClassId,level:number,ability:'str'|'dex'|'con'):number{
 if(id==='fighter')return ability==='str'?Number(level>=4)+Number(level>=6):ability==='con'?Number(level>=8):0;
 if(id==='rogue')return ability==='dex'?Number(level>=4)+Number(level>=8):ability==='con'?Number(level>=10):0;
 return 0;
}
export function npcProgressedWeapon(id:NpcClassId,level:number,weapon:TacticalWeapon):TacticalWeapon{
 const ability=id==='fighter'&&weapon.name==='Longsword'?'str':'dex';
 const increase=npcAbilityIncrease(id,level,ability);
 return {...weapon,bonus:weapon.bonus+npcProficiency(level)-2+increase,modifier:weapon.modifier+increase};
}
export const npcAttackCount=(id:NpcClassId|undefined,level:number)=>id==='fighter'?(level>=11?3:level>=5?2:1):1;
export function npcClassResourceCaps(id:NpcClassId,level:number):Partial<Record<NpcClassResource,number>>{
 if(!Number.isInteger(level)||level<1||level>npcLevelCap(id))throw Error('NPC level exceeds the supported class kit.');
 const spellSlots=level===1?2:level===2?3:4;
 switch(id){
 case 'barbarian':return {Rage:level===3?3:2};
 case 'fighter':return {'Second Wind':level>=10?4:level>=4?3:2,...(level>=2?{'Action Surge':1}:{})};
 case 'bard':return {'Bardic Inspiration':3,'Spell Slot 1':spellSlots,...(level>=3?{'Spell Slot 2':2}:{})};
 case 'cleric':return {'Spell Slot 1':spellSlots,...(level>=2?{'Channel Divinity':2}:{}),...(level>=3?{'Spell Slot 2':2}:{})};
 case 'druid':return {'Spell Slot 1':spellSlots,...(level>=2?{'Wild Shape':2}:{}),...(level>=3?{'Spell Slot 2':2}:{})};
 case 'monk':return level>=2?{'Focus Point':level}:{};
 case 'paladin':return {'Lay on Hands':5*level,'Spell Slot 1':level>=3?3:2,...(level>=2?{'Divine Smite Free':1}: {}),...(level>=3?{'Channel Divinity':2}:{})};
 case 'ranger':return {'Spell Slot 1':level>=3?3:2,'Favored Enemy':2};
 case 'sorcerer':return {'Innate Sorcery':2,'Spell Slot 1':spellSlots,...(level>=2?{'Sorcery Point':level}:{}),...(level>=3?{'Spell Slot 2':2}:{})};
 case 'warlock':return {'Pact Slot':level>=3?2:1};
 case 'wizard':return {'Spell Slot 1':spellSlots,...(level>=3?{'Spell Slot 2':2}:{})};
 case 'rogue':return {};
 }
}
export function npcLevelHp(id:NpcClassId,level:number){
 if(!Number.isInteger(level)||level<1||level>npcLevelCap(id))throw Error('NPC level exceeds the supported class kit.');
 const cls=CLASSES.find(c=>c.id===id)!;
 return NPC_CLASS_KITS[id].hp+(level-1)*(Math.floor(cls.hitDie/2)+1+2)+level*npcAbilityIncrease(id,level,'con');
}
export function validNpcResourceUsage(id:NpcClassId,level:number,used:unknown):used is Partial<Record<NpcClassResource,number>>{
 if(!used||typeof used!=='object'||Array.isArray(used))return false;
 const caps=npcClassResourceCaps(id,level);
 return Object.entries(used).every(([key,val])=>key in caps&&Number.isInteger(val)&&Number(val)>=0&&Number(val)<=caps[key as NpcClassResource]!);
}
