import type {Campaign} from './campaign';
import type {WorldState} from './world';

export type DialogueSegment={kind:'narration'|'dialogue';text:string;speaker?:string;canonical?:true};
type RawSegment={kind:string;text:string;speakerName?:string;speakerRole?:string;speakerId?:string;revealsName?:boolean};
const clean=(v:unknown,max:number):v is string=>typeof v==='string'&&v.length>0&&v.length<=max&&v.trim()===v;
const normalized=(text:string)=>text.replace(/\s+/g,' ').trim();
const safeRole=(role:unknown)=>clean(role,70)&&!/(?:^|\s)(?:fighter|cleric|ranger|elf|dwarf|human|rogue|paladin|wizard|bard|sorcerer|warlock|monk|druid|barbarian)(?:$|\s)/i.test(role)?role:'Speaker';

/** Resolve dialogue labels from player-known NPC records, not from omniscient model names.
 * Each rendered label is saved with its journal entry; learning a name later does
 * not retroactively reveal it in old dialogue. */
export function resolveDialogueSegments(raw:unknown,narration:string,
 known:WorldState|undefined,updates:unknown,knownNames?:string[]):DialogueSegment[]|undefined{
 if(!Array.isArray(raw)||raw.length===0||raw.length>36||!clean(narration,12000))return undefined;
 if(!raw.every((x):x is RawSegment=>x&&typeof x==='object'&&!Array.isArray(x)&&
   (x.kind==='narration'||x.kind==='dialogue')&&clean(x.text,1500)&&
   (x.kind!=='dialogue'||(clean(x.speakerRole,70)&&(x.speakerName===undefined||clean(x.speakerName,80))))))return undefined;
 // Reject incomplete, duplicated, or rearranged model-provided segments.
 if(normalized(raw.map(x=>x.text).join(' '))!==normalized(narration))return undefined;
 const established=new Set((knownNames??(known?.npcs??[]).map(x=>x.name)).map(x=>x.toLocaleLowerCase()));
 const newlyReported=new Set(
  updates&&typeof updates==='object'&&Array.isArray((updates as {npcs?:unknown}).npcs)?
   ((updates as {npcs:{name?:unknown}[]}).npcs).filter(x=>clean(x?.name,80)).map(x=>String(x.name).toLocaleLowerCase()):[]);
 const result:DialogueSegment[]=[];
 for(const x of raw as RawSegment[]){
  if(x.kind==='narration'){result.push({kind:'narration',text:x.text,canonical:true});continue;}
  const role=safeRole(x.speakerRole);
  const storedNpc=x.speakerId?(known?.npcs??[]).find(n=>n.id===x.speakerId):undefined;
  // A persistent identity is resolved against authoritative NPC records.
  // The provider cannot reassign an established ID by supplying a new caption.
  const proposed=storedNpc?.name??(typeof x.speakerName==='string'?x.speakerName:'');
  if(storedNpc&&x.speakerName&&x.speakerName!==storedNpc.name)return undefined;
  const isKnown=proposed&&established.has(proposed.toLocaleLowerCase());
  result.push({kind:'dialogue',text:x.text,speaker:isKnown?proposed:role,canonical:true});
  // A newly named character is identified only if they explicitly tell the
  // player their name in this line and the DM records that NPC in world updates.
  if(proposed&&newlyReported.has(proposed.toLocaleLowerCase())&&x.revealsName===true&&
    x.text.toLocaleLowerCase().includes(proposed.toLocaleLowerCase()))established.add(proposed.toLocaleLowerCase());
 }
 return result;
}
export function attachDialogueSegments(c:Campaign,raw:unknown,narration:string,prior:WorldState|undefined,updates:unknown):Campaign{
 const existing=c.knownNpcNames??(prior?.npcs??[]).map(x=>x.name);
 const segments=resolveDialogueSegments(raw,narration,prior,updates,existing);
 if(!segments)return c;
 const newlyReported=new Set(updates&&typeof updates==='object'&&Array.isArray((updates as {npcs?:unknown}).npcs)?
  ((updates as {npcs:{name?:unknown}[]}).npcs).filter(x=>clean(x?.name,80)).map(x=>String(x.name).toLocaleLowerCase()):[]);
 const discovered=[...existing];
 for(const x of raw as RawSegment[]){
  if(x.kind!=='dialogue'||x.revealsName!==true||!clean(x.speakerName,80))continue;
  if(!newlyReported.has(x.speakerName.toLocaleLowerCase())||!x.text.toLocaleLowerCase().includes(x.speakerName.toLocaleLowerCase()))continue;
  if(!discovered.some(name=>name.toLocaleLowerCase()===x.speakerName!.toLocaleLowerCase()))discovered.push(x.speakerName);
 }
 const journal=[...c.journal];let index=-1;
 for(let i=journal.length-1;i>=0;i--){if(journal[i].kind==='dm'&&journal[i].text===narration){index=i;break;}}
 if(index<0)return c;
 journal[index]={...journal[index],segments};
 return {...c,journal,knownNpcNames:discovered.slice(-60)};
}
export function validStoredDialogueSegments(value:unknown):boolean{
 return value===undefined||(Array.isArray(value)&&value.length>0&&value.length<=36&&value.every(x=>
  x&&typeof x==='object'&&['narration','dialogue'].includes(x.kind)&&clean(x.text,1500)&&
  (x.speaker===undefined||clean(x.speaker,80))));
}
