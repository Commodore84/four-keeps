import {CLASSES} from './creationClasses';
import {NPC_CLASS_KITS,type NpcClassId} from './npcClassKits';
export type NpcClassResource='Rage'|'Second Wind'|'Action Surge'|'Bardic Inspiration'|'Spell Slot 1'|'Spell Slot 2'|'Lay on Hands'|'Focus Point'|'Wild Shape'|'Channel Divinity'|'Sorcery Point'|'Pact Slot'|'Favored Enemy'|'Divine Smite Free'|'Innate Sorcery';
export function npcClassResourceCaps(id:NpcClassId,level:number):Partial<Record<NpcClassResource,number>>{
 if(!Number.isInteger(level)||level<1||level>3)throw Error('NPC support currently covers levels 1–3 only.');
 const spellSlots=level===1?2:level===2?3:4;
 switch(id){
 case 'barbarian':return {Rage:level===3?3:2};
 case 'fighter':return {'Second Wind':2,...(level>=2?{'Action Surge':1}:{})};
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
 if(!Number.isInteger(level)||level<1||level>3)throw Error('NPC level must be 1–3.');
 const cls=CLASSES.find(c=>c.id===id)!;
 return NPC_CLASS_KITS[id].hp+(level-1)*(Math.floor(cls.hitDie/2)+1+2);
}
export function validNpcResourceUsage(id:NpcClassId,level:number,used:unknown):used is Partial<Record<NpcClassResource,number>>{
 if(!used||typeof used!=='object'||Array.isArray(used))return false;
 const caps=npcClassResourceCaps(id,level);
 return Object.entries(used).every(([key,val])=>key in caps&&Number.isInteger(val)&&Number(val)>=0&&Number(val)<=caps[key as NpcClassResource]!);
}
