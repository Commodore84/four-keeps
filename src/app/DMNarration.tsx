import {useEffect,useMemo,useRef,useState} from 'react';
import type {DialogueSegment} from '../game/dialogueSegments';

export type NarrationSpeed='slow'|'normal'|'fast'|'instant';
export const narrationDelay:Record<NarrationSpeed,number>={slow:1020,normal:624,fast:312,instant:0};
export type NarrationBlock={kind:'narration'|'dialogue';text:string;speaker?:string};

/** A single newline is a soft wrap; blank lines establish paragraph boundaries.
 * Only explicit speaker attributions are presented as named dialogue. */
/** Keep lengthy DM paragraphs readable on narrow phones without changing their wording. */
export function readableNarrationParagraphs(text:string,maxWords=65):string[]{
 const result:string[]=[];
 for(const paragraph of text.replace(/\r\n?/g,'\n').trim().split(/\n\s*\n+/).filter(Boolean)){
  const normalized=paragraph.replace(/\s*\n\s*/g,' ').replace(/[ \t]+/g,' ').trim();
  const sentences=normalized.match(/[^.!?]+(?:[.!?]+[”"']?|$)/g)?.map(s=>s.trim()).filter(Boolean)??[normalized];
  let current='';let count=0;
  for(const sentence of sentences){
   const words=sentence.split(/\s+/).length;
   if(current&&count+words>maxWords){result.push(current);current='';count=0;}
   current+=(current?' ':'')+sentence;count+=words;
  }
  if(current)result.push(current);
 }
 return result;
}

export function narrationBlocks(text:string,knownSpeakers:readonly string[]=[]):NarrationBlock[]{
 const blocks:NarrationBlock[]=[];
 let latestSpeaker:string|undefined;
 const appendNarration=(value:string)=>{
  for(const paragraph of readableNarrationParagraphs(value)){
   if(paragraph.trim())blocks.push({kind:'narration',text:paragraph.trim()});
  }
 };
 // Parse the original paragraphs first: splitting at a word count can break a long
 // quotation in half and prevent the speech fallback from recognizing it.
 for(const raw of text.replace(/\r\n?/g,'\n').trim().split(/\n\s*\n+/).filter(Boolean)){
  const normalized=raw.replace(/\s*\n\s*/g,' ').replace(/[ \t]+/g,' ').trim();
  // Only the player's established names can be used as named speaker captions.
  const knownActor=knownSpeakers.find(name=>normalized.startsWith(name+' ')&&
   /^(?:gives|nods|looks|turns|asks|says|replies|speaks|gestures|raises|steps|points|frowns|smiles|shakes|shrugs|laughs|glances|jerks|offers|watches|answers)\b/iu.test(normalized.slice(name.length).trimStart()));
  if(knownActor)latestSpeaker=knownActor;
  // Historical campaigns can lack a known-name ledger even when the DM
  // explicitly names the character in narration. This name is already visible
  // to the player in the SAME message; don't need to inspect private NPC state.
  // Require a speaking scene later in this message before labeling quotations.
  if(!latestSpeaker && /[“"][^”"]+[”"]/.test(text)){
   const visibleNamedActor=normalized.match(/^([A-Z][\p{L}'’-]+(?:\s+[A-Z][\p{L}'’-]+){1,2})\s+(?:gives|nods|looks|turns|asks|says|replies|speaks|gestures|raises|steps|points|frowns|smiles|shakes|shrugs|laughs|glances|jerks|offers|watches|answers)\b/u);
   if(visibleNamedActor)latestSpeaker=visibleNamedActor[1];
  }
  const named=normalized.match(/^([A-Z][\p{L}'’-]*(?:\s+[A-Z][\p{L}'’-]*){0,3}):\s*([“"][\s\S]+[”"])$/u);
  if(named){latestSpeaker=named[1];blocks.push({kind:'dialogue',speaker:latestSpeaker,text:named[2]});continue;}
  // An explicit role acting as the subject makes later quotes in this same
  // response attributable without exposing an NPC's engine-only name.
  // Allow descriptive modifiers and intervening clothing/location clauses. A
  // dockworker in a stained work coat may turn to speak without a "says" tag.
  // Restrict candidates to identifiable people; animals, signs and notes are
  // not assigned dialogue captions by guessing at quotation marks.
  const roles='merchant|shopkeeper|guard|innkeeper|bartender|foreman|captain|sailor|farmer|stranger|traveler|priest|healer|blacksmith|vendor|clerk|soldier|watchman|stablehand|fisherman|fisherwoman|dockworker|laborer|worker|keeper|apprentice|officer|scout|woman|man';
  const actorPattern=new RegExp('(?:^|[.!?]\\s+)(?:The|A|An)\\s+(?:(?:[\\p{L}’\\x27-]+)\\s+){0,4}('+roles+')\\b','giu');
  const actorMatches=[...normalized.matchAll(actorPattern)];
  // The main subject of the earliest scene-setting sentence is the speaker
  // only when there is an action or dialogue cue. Do not take the last
  // incidental person mentioned ("arguing with two laborers") as speaker.
  if(actorMatches.length && /\b(?:nods|says|asks|replies|speaks|leans|glances|looks|gestures|raises|smiles|frowns|turns|points|shakes|shrugs|laughs|grunts|answers|whispers|calls|murmurs|gives|sets|taps|folds|steps|motions|watches|offers|argues|arguing|approach)\b/iu.test(normalized)){
   const role=actorMatches[0][1];
   latestSpeaker=role[0].toUpperCase()+role.slice(1).toLowerCase();
  }
  const attributed=/\b([A-Z][\p{L}'’-]*(?:\s+[A-Z][\p{L}'’-]*){0,2})\s+(?:says|asks|replies|shouts|whispers|calls|murmurs),?\s*([“"][^”"]+[”"])/gu;
  // Preserve the older explicit-speaker behavior, including paragraphs where
  // the attribution itself precedes the quotation.
  const matches=[...normalized.matchAll(attributed)].filter(m=>!/^(?:Someone|Somebody|Nobody|Everyone|Anybody|Voice|A|The)$/i.test(m[1]));
  if(matches.length){
   let offset=0;
   for(const match of matches){
    const at=match.index??0;
    appendNarration(normalized.slice(offset,at));
    appendNarration(match[0].slice(0,match[0].length-match[2].length));
    latestSpeaker=match[1];
    blocks.push({kind:'dialogue',speaker:latestSpeaker,text:match[2]});
    offset=at+match[0].length;
   }
   const remaining=normalized.slice(offset).trim();
   const trailing=latestSpeaker&&remaining.match(/^(.+?[.!?])\s+([“"][^”"]+[”"])$/u);
   if(trailing){appendNarration(trailing[1]);blocks.push({kind:'dialogue',speaker:latestSpeaker,text:trailing[2]});}
   else appendNarration(remaining);
   continue;
  }
  // Live DM responses may omit narrationSegments and use natural prose:
  // "The merchant nods." then '"Indeed," he says. "Follow the docks."'
  // Keep the speaker across consecutive paragraphs within THIS response only.
  // Do not turn unattributed quotations into speech without an identified actor.
  if(latestSpeaker){
   const quotes=/[“"][^”"]+[”"]/gu;
   let offset=0;
   for(const match of normalized.matchAll(quotes)){
    const at=match.index??0;
    appendNarration(normalized.slice(offset,at));
    blocks.push({kind:'dialogue',speaker:latestSpeaker,text:match[0]});
    offset=at+match[0].length;
   }
   if(offset){appendNarration(normalized.slice(offset));continue;}
  }
  appendNarration(normalized);
 }
 return blocks;
}

/** Soft-wrap lines are measured against the rendered width; source text is never modified. */
export function visualNarrationLines(text:string,maxWidth:number,measure:(value:string)=>number):string[]{
 if(maxWidth<=0)return [text];
 const words=text.match(/\S+(?:\s+|$)/g)??[];
 const lines:string[]=[];let current='';
 for(const word of words){
  const candidate=current+word;
  if(current && measure(candidate.trimEnd())>maxWidth){
   lines.push(current.trimEnd());current=word.trimStart();
  }else current=candidate;
 }
 if(current.trim())lines.push(current.trimEnd());
 return lines;
}
export function narrationLines(text:string):string[]{
 return narrationBlocks(text).flatMap(block=>block.text.match(/\S+(?:\s+|$)/g)??[]);
}

export function DMNarration({id,text,segments,knownSpeakers=[],speed,animate,onComplete}:{id:string;text:string;segments?:DialogueSegment[];knownSpeakers?:readonly string[];speed:NarrationSpeed;animate:boolean;onComplete:()=>void}){
 const blocks=useMemo(()=>{
  if(segments?.some(segment=>segment.kind==='dialogue'))return segments;
  const inferred=narrationBlocks(text,knownSpeakers);
  // Narration-only provider output must not hide safely attributable speech.
  return inferred.some(block=>block.kind==='dialogue')?inferred:(segments??inferred);
 },[text,segments,knownSpeakers]);
 const container=useRef<HTMLDivElement>(null);
 const [layout,setLayout]=useState({width:0,font:'16px sans-serif'});
 const [visible,setVisible]=useState(animate&&speed!=='instant'?1:Number.POSITIVE_INFINITY);
 const end=useRef<HTMLSpanElement>(null);
 useEffect(()=>{
  const element=container.current;if(!element)return;
  const update=()=>{
   const style=getComputedStyle(element);
   setLayout(old=>{
    const next={width:element.clientWidth,font:style.font};
    return old.width===next.width&&old.font===next.font?old:next;
   });
  };
  update();
  const observer=new ResizeObserver(update);observer.observe(element);
  return ()=>observer.disconnect();
 },[]);
 const lines=useMemo(()=>{
  if(!layout.width)return blocks.map(block=>[block.text]);
  const canvas=document.createElement('canvas');
  const ctx=canvas.getContext('2d');
  if(!ctx)return blocks.map(block=>[block.text]);
  ctx.font=layout.font;
  return blocks.map(block=>visualNarrationLines(block.text,layout.width-(block.kind==='dialogue'?18:0),value=>ctx.measureText(value).width));
 },[blocks,layout]);
 const total=lines.reduce((sum,group)=>sum+group.length,0);
 const complete=visible>=total;
 useEffect(()=>{
  if(complete||!layout.width)return;
  if(speed==='instant'||window.matchMedia('(prefers-reduced-motion: reduce)').matches){setVisible(Number.POSITIVE_INFINITY);onComplete();return;}
  const timer=window.setTimeout(()=>{
   setVisible(n=>Math.min(n+1,total));
   if(visible+1>=total)onComplete();
  },narrationDelay[speed]);
  return ()=>window.clearTimeout(timer);
 },[visible,speed,total,complete,onComplete,layout.width]);
 useEffect(()=>{
  if(complete||!end.current)return;
  // Follow progressive narration only while its end is already near the visible reading area.
  // Do not pull a reader away from an earlier paragraph they scrolled back to inspect.
  const rect=end.current.getBoundingClientRect();
  if(rect.top>=0 && rect.top<=window.innerHeight+80){
   end.current.scrollIntoView({behavior:'smooth',block:'nearest'});
  }
 },[visible,complete]);
 let consumed=0;
 return <div ref={container} aria-label="Dungeon Master narration" className="mt-2 space-y-5 leading-7 text-parchment/90" onClick={()=>{if(!complete){setVisible(Number.POSITIVE_INFINITY);onComplete();}}} role={!complete?'button':undefined} tabIndex={!complete?0:undefined} onKeyDown={e=>{if(!complete&&(e.key==='Enter'||e.key===' ')){e.preventDefault();setVisible(Number.POSITIVE_INFINITY);onComplete();}}} title={!complete?'Tap to reveal all narration':undefined}>
  {blocks.map((block,index)=>{
   const start=consumed;consumed+=lines[index].length;
   if(visible<=start)return null;
   const shown=lines[index].slice(0,Math.min(lines[index].length,visible-start));
   const content=shown.map((line,lineIndex)=><span key={lineIndex} className="dm-narration-line block">{line}{' '} </span>);
   return block.kind==='dialogue'
    ?<blockquote key={id+'-'+index} className="border-l-2 border-gold/70 pl-4">
      {block.speaker&&<div className="mb-1 text-sm font-semibold text-gold">{block.speaker}</div>}
      <p className="italic">{content}</p>
     </blockquote>
    :<p key={id+'-'+index}>{content}</p>;
  })}
  <span ref={end}/>
 </div>;
}
