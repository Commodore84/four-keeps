/**
 * Four Keeps out-of-character table discussion.
 * Deliberately never imports campaign mutation, dice, inventory or battle resolvers.
 * Response is dialogue only; any plan is advisory until the game acts on it.
 */
const MODEL = process.env.OPENAI_MODEL || 'gpt-5.4';
const ROLES = ['user', 'dm', 'player'];
const MAX_HISTORY = 24;
function string(value, max=1200) {return typeof value==='string' ? value.trim().slice(0,max) : '';}
export function sanitizeTableRequest(body) {
  const message=string(body?.message,1200);
  const history=Array.isArray(body?.history) ? body.history.slice(-MAX_HISTORY).filter(v=>v && ROLES.includes(v.kind) && typeof v.text==='string').map(v=>({kind:v.kind, speaker:string(v.speaker,80), text:string(v.text,1200)})) : [];
  const companions=Array.isArray(body?.companions) ? body.companions.slice(0,3).filter(v=>v&&typeof v.name==='string').map(v=>({
   name:string(v.name,70),classId:string(v.classId,35),role:string(v.role,35),
   temperament:v.temperament&&typeof v.temperament==='object'?{
     proactive:Math.min(100,Math.max(0,(Number.isFinite(Number(v.temperament.proactive))?Number(v.temperament.proactive):50))),
     risk:Math.min(100,Math.max(0,(Number.isFinite(Number(v.temperament.risk))?Number(v.temperament.risk):50))),
     independent:Math.min(100,Math.max(0,(Number.isFinite(Number(v.temperament.independent))?Number(v.temperament.independent):50)))}:null,
   identity:v.identity&&typeof v.identity==='object'?{
     role:string(v.identity.role,80),relationship:string(v.identity.relationship,100),
     notes:Array.isArray(v.identity.notes)?v.identity.notes.slice(0,4).map(n=>string(n,180)).filter(Boolean):[]
   }:null
 })) : [];
  const context={location:string(body?.context?.location,100),summary:string(body?.context?.summary,1200),recentEvents:Array.isArray(body?.context?.recentEvents)?body.context.recentEvents.slice(-6).map(x=>string(x,160)):[],currentPlan:string(body?.context?.currentPlan,500)};
  return {message,history,companions,context};
}
export default async function handler(req,res) {
  res.setHeader('Cache-Control','no-store');
  if(req.method!=='POST')return res.status(405).json({error:'Method not allowed'});
  const code=process.env.FOUR_KEEPS_ACCESS_CODE;
  if(!code||code.length<16)return res.status(503).json({error:'Table access is not configured.'});
  if(req.headers['x-four-keeps-access']!==code)return res.status(401).json({error:'Incorrect game access code.'});
  if(!process.env.OPENAI_API_KEY)return res.status(503).json({error:'AI key not configured.'});
  const {message,history,companions,context}=sanitizeTableRequest(req.body);
  if(!message)return res.status(400).json({error:'Enter a message for the table.'});
  const roster=companions.map((a,i)=>({label:a.name+"'s Player",character:a.name,cls:a.classId,role:a.role,temperament:a.temperament,identity:a.identity,seat:i+1}));
  const instructions=[
    'You facilitate a private, out-of-character tabletop RPG discussion for Four Keeps. You portray one DM and the simulated PEOPLE playing the recruited companion characters. The only real human is the user. Do not claim other players are real humans.',
    'This is NOT the Adventure. Never narrate an action as completed, advance in-world time, roll dice, create encounter outcomes, consume resources, recruit characters, edit inventory or alter campaign state. Discuss plans and rules only. The human player decides when to return to Adventure. An agreed plan is an intention, NOT an executed action.',
    'Each simulated player is labeled "<Character Name>\'s Player", has a consistent style influenced by their companion temperament, and may politely disagree or suggest alternatives. Do not invent separate real-person names. Speak naturally, concise and distinct, like a small friendly gaming group, not a committee.',
    'Build each simulated player a stable conversational viewpoint using only the supplied class, preferred role, temperament and already-established character identity. Their character facts are not the player\'s real-life biography; never invent personal histories, new player names, friendships, secrets or motives. Let personalities emerge from the roster and prior Table discussion. A player may challenge a plan and speak in first person about controlling their own character.',
    'The priorTableConversation includes human user turns (kind:user, speaker:You) and simulated replies. Follow the full dialogue, especially direct questions and prior agreements; do not silently discard the human\'s earlier preferences. A table plan remains advisory, and may be renegotiated.',
    'Only speak for players in the provided roster. Do not invent player companions if the roster is empty: only the DM may respond. Normally produce 1 to 3 dialogue entries, only those who have relevant things to say. Never force all companions to reply. DM is the rules authority, but acknowledge uncertainty rather than fabricate D&D rules.',
    'No metagaming: use only given world information or general rules knowledge, never hidden DM facts. If asked a question without enough information say what is unknown.',
    'If the group clearly agrees to a specific actionable strategy, provide a short plan summary; otherwise set plan to an empty string. Do not invent consensus. Any agreement may influence future character choices but does not guarantee obedience.',
    'Return JSON ONLY: {"replies":[{"speaker":"DM or <Character Name>\'s Player","text":"..."}],"plan":"short agreed strategy or empty string"}'
  ].join('\n');
  const payload={roster,scene:context,priorTableConversation:history,currentUserMessage:message};
  try {
    const reply=await fetch('https://api.openai.com/v1/responses',{
      method:'POST',headers:{Authorization:'Bearer '+process.env.OPENAI_API_KEY,'Content-Type':'application/json'},
      body:JSON.stringify({model:MODEL,instructions,input:JSON.stringify(payload),max_output_tokens:850,text:{format:{type:'json_object'}}}),
      signal:AbortSignal.timeout(35000)
    });
    if(!reply.ok)return res.status(502).json({error:'Table discussion unavailable. Try again.'});
    const data=await reply.json();
    const text=(data.output||[]).flatMap(item=>item.type==='message'?(item.content||[]):[]).filter(c=>c.type==='output_text').map(c=>c.text).join('');
    let parsed;try{parsed=JSON.parse(text)}catch{return res.status(502).json({error:'Table response could not be read. Try again.'})}
    const allowed=new Set(['DM',...roster.map(r=>r.label)]);
    const replies=Array.isArray(parsed.replies)?parsed.replies.slice(0,4).filter(v=>v&&allowed.has(v.speaker)&&string(v.text)).map(v=>({speaker:v.speaker,text:string(v.text,1400)})):[];
    if(!replies.length)return res.status(502).json({error:'Table response was empty. Try again.'});
    return res.status(200).json({replies,plan:string(parsed.plan,500)});
  } catch {
    return res.status(502).json({error:'Table discussion unavailable. Try again.'});
  }
}
