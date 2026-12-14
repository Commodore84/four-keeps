/** Accept only a finished, non-refused provider message. */
export function readProviderNarration(response) {
 if(response?.status !== 'completed') {
  throw new Error('The Dungeon Master response was incomplete. Retry your action.');
 }
 const messages = Array.isArray(response.output) ? response.output.filter(item => item?.type === 'message') : [];
 const parts = messages.flatMap(message => Array.isArray(message.content) ? message.content : []);
 if(parts.some(part => part?.type === 'refusal')) {
  throw new Error('The Dungeon Master could not answer this action. Retry your action.');
 }
 return parts.filter(part => part?.type === 'output_text' && typeof part.text === 'string')
  .map(part => part.text).join('\n');
}

/** Fail closed on malformed structured DM output; never turn JSON or metadata into narration. */
export function parseDungeonMasterResponse(text) {
 if(typeof text!=='string'||!text.trim())throw new Error('AI returned no narration.');
 let parsed;
 try { parsed=JSON.parse(text.trim().replace(/^\x60\x60\x60(?:json)?\s*/i,'').replace(/\s*\x60\x60\x60$/,'')); }
 catch { throw new Error('The Dungeon Master returned an invalid response. Retry your action; no world changes were saved.'); }
 if(!parsed||typeof parsed!=='object'||Array.isArray(parsed))throw new Error('The Dungeon Master returned no valid narration. Retry your action.');
 // The ordered segments, not a parallel prose field, are the canonical response.
 // Never let a malformed generation reach adjudication or mutate a campaign.
 const segments=parsed.narrationSegments;
 if(!Array.isArray(segments)||!segments.length||segments.length>36||
   !segments.every(x=>x&&typeof x==='object'&&!Array.isArray(x)&&
     (x.kind==='narration'||x.kind==='dialogue')&&typeof x.text==='string'&&
     x.text.trim()===x.text&&x.text.length>0&&x.text.length<=1500&&
     (x.kind!=='dialogue'||(typeof x.speakerRole==='string'&&
       x.speakerRole.trim()===x.speakerRole&&x.speakerRole.length>0&&x.speakerRole.length<=70))&&
     (x.speakerName===undefined||(typeof x.speakerName==='string'&&x.speakerName.trim()===x.speakerName&&x.speakerName.length>0&&x.speakerName.length<=80))&&
     (x.speakerId===undefined||(typeof x.speakerId==='string'&&/^[a-z][a-z0-9-]{1,63}$/.test(x.speakerId)))&&
     (x.revealsName===undefined||typeof x.revealsName==='boolean')))
   throw new Error('The Dungeon Master returned invalid structured narration. No world changes were saved.');
 const narration=segments.map(x=>x.text).join(' ');
 if(narration.length>12000)throw new Error('The Dungeon Master returned oversized narration. No world changes were saved.');
 // Support an optional legacy mirror during migration, but never trust it as the authority.
 if(parsed.narration!==undefined&&
   (typeof parsed.narration!=='string'||parsed.narration.replace(/\s+/g,' ').trim()!==narration.replace(/\s+/g,' ').trim()))
   throw new Error('The Dungeon Master returned conflicting narration. No world changes were saved.');
 if(parsed.clarificationRequest!=null && (!parsed.clarificationRequest||typeof parsed.clarificationRequest!=='object'||Array.isArray(parsed.clarificationRequest)||typeof parsed.clarificationRequest.question!=='string'||!parsed.clarificationRequest.question.trim()||parsed.clarificationRequest.question.length>300))throw new Error('The Dungeon Master returned an invalid clarification question. Retry without advancing the action.');
 if(parsed.combatStart!=null && (!parsed.combatStart||typeof parsed.combatStart!=='object'||Array.isArray(parsed.combatStart)||typeof parsed.combatStart.enemyName!=='string'||!parsed.combatStart.enemyName.trim()||parsed.combatStart.enemyName.trim().length>60))throw new Error('The Dungeon Master proposed an incomplete encounter. Retry the action; no enemy statistics or dice were invented.');
 return {...parsed,narration,narrationSegments:segments};
}

/** Opening-only compatibility: preserve valid prose when the model supplies
 * a complete JSON narration but omits/mangles its redundant segment array.
 * No actions are manufactured and non-opening turns retain the strict contract.
 */
export function parseOpeningDungeonMasterResponse(text) {
 try { return parseDungeonMasterResponse(text); }
 catch (originalError) {
  let value;
  try {value=JSON.parse(String(text).trim().replace(/^\x60\x60\x60(?:json)?\s*/i,'').replace(/\s*\x60\x60\x60$/,''));}
  catch { throw originalError; }
  if(!value||typeof value!=='object'||Array.isArray(value))throw originalError;
  const raw=value.narration;
  // An otherwise structured response with a duplicate mirror may differ only
  // in paragraph breaks. Prefer the verified ordered segments, not the mirror.
  if(Array.isArray(value.narrationSegments)&&value.narrationSegments.length&&typeof raw==='string'){
   try {const {narration,...rest}=value;return parseDungeonMasterResponse(JSON.stringify(rest));}
   catch { /* fall through to prose-only recovery */ }
  }
  if(typeof raw!=='string'||!raw.trim()||raw.length>9500)throw originalError;
  const paragraphs=raw.trim().split(/\n\s*\n/).map(x=>x.replace(/\s+/g,' ').trim()).filter(Boolean);
  if(!paragraphs.length||paragraphs.length>18)throw originalError;
  const segments=[];
  for(const paragraph of paragraphs){
   // Preserve the entire prose; split longer paragraphs at readable bounds.
   const words=paragraph.split(' '), chunks=[];let chunk='';
   for(const word of words){
    if(word.length>1500)throw originalError;
    if(chunk&&chunk.length+word.length+1>1500){chunks.push(chunk);chunk=word;}
    else chunk+=(chunk?' ':'')+word;
   }
   if(chunk)chunks.push(chunk);
   for(const part of chunks)segments.push({kind:'narration',text:part});
  }
  if(!segments.length||segments.length>36)throw originalError;
  return parseDungeonMasterResponse(JSON.stringify({...value,narration:undefined,narrationSegments:segments}));
 }
}

/**
 * Recover formatting-only defects in otherwise usable gameplay output.
 * Keep all adjudication fields unchanged; never invent an action or NPC identity.
 * Strict parsing remains the final gate.
 */
export function parseGameplayDungeonMasterResponse(text) {
 try { return parseDungeonMasterResponse(text); }
 catch (originalError) {
  let value;
  try { value=JSON.parse(String(text).trim().replace(/^\x60\x60\x60(?:json)?\s*/i,'').replace(/\s*\x60\x60\x60$/,'')); }
  catch { throw originalError; }
  if(!value||typeof value!=='object'||Array.isArray(value)||
     !Array.isArray(value.narrationSegments)||!value.narrationSegments.length||
     value.narrationSegments.length>36)throw originalError;
  const cleaned=[];
  for(const original of value.narrationSegments) {
   // Only normalize the display envelope. Do not change narration meaning,
   // combat fields, locations, checks, equipment, or world updates.
   const segment=typeof original==='string'?{kind:'narration',text:original}:original;
   if(!segment||typeof segment!=='object'||Array.isArray(segment)||
      !['narration','dialogue'].includes(segment.kind)||
      typeof segment.text!=='string'||!segment.text.trim()||
      segment.text.length>1500)throw originalError;
   const next={...segment,text:segment.text.trim()};
   if(next.kind==='dialogue'){
    if(typeof next.speakerRole!=='string'||!next.speakerRole.trim()){
     // A missing role is purely presentational; do not invent a name.
     next.speakerRole='Unknown speaker';
    } else next.speakerRole=next.speakerRole.trim();
    if(next.speakerRole.length>70)throw originalError;
   }
   for(const key of ['speakerName','speakerId']){
    if(next[key]===null||next[key]==='')delete next[key];
   }
   if(next.revealsName===null)delete next.revealsName;
   cleaned.push(next);
  }
  // narration is a redundant mirror. The ordered validated segments are truth.
  const {narration,...rest}=value;
  return parseDungeonMasterResponse(JSON.stringify({...rest,narrationSegments:cleaned}));
 }
}
