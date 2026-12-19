import {afterEach,it,expect,vi} from 'vitest';
import handler from '../api/dm.js';
afterEach(()=>{vi.unstubAllEnvs();vi.unstubAllGlobals();});
function response(){return {code:0,body:null as any,setHeader:vi.fn(),status(code:number){this.code=code;return this;},json(body:any){this.body=body;return this;}};}
function setup(output:any,status='completed',partType='output_text'){
 vi.stubEnv('FOUR_KEEPS_ACCESS_CODE','test-access-code-at-least-sixteen');vi.stubEnv('OPENAI_API_KEY','test-key-not-a-credential');
 const fetch=vi.fn(async()=>({ok:true,json:async()=>({status,output:[{type:'message',content:[{type:partType,text:JSON.stringify({...output,...(typeof output?.narration==='string'&&!output.narrationSegments?{narrationSegments:[{kind:'narration',text:output.narration}]}:{})})}]}]})}));vi.stubGlobal('fetch',fetch);return fetch;
}
const character={scores:{str:8,dex:16,con:14,int:14,wis:12,cha:10},proficiencyBonus:2,proficientSkills:['Stealth'],expertiseSkills:['Stealth'],resources:{'Second Wind':{maximum:2,used:1}},currentHitPoints:7,maxHitPoints:12};
const req=(body:any)=>({method:'POST',headers:{'x-four-keeps-access':'test-access-code-at-least-sixteen'},body});
it('passes imported identity, class choices, counters and scene evidence to the provider while proposing verified encounter handoff',async()=>{
 const fetch=setup({narration:'The tower remains quiet.',combatStart:{enemyName:'Invented opponent',trigger:{kind:'enemy_attack',detail:'A hostile opponent charges the tower guard.'}}}),res=response();
 await handler(req({message:'What is here?',character,gameState:{characterIdentity:{name:'Aster',classId:'fighter'},adventureSession:{site:'watchtower',status:'exploring',visited:['frontier','crossroads','watchtower'],interactions:[{response:'The watchkeeper reported travelers.'}]},playerBuild:{classChoices:{'fighting-style':['Defense']},spellbook:[],invocations:[]}}}),res);
 expect(res.code).toBe(200);expect(res.body.combatStart).toEqual({enemyName:'Invented opponent'});const body=JSON.parse(fetch.mock.calls[0][1].body);expect(body.input[0].content).toContain('Second Wind');expect(body.input[0].content).toContain('Defense');expect(body.input[0].content).toContain('The watchkeeper reported travelers.');
});
it('preserves imported Rogue expertise across signed check request and dice adjudication',async()=>{
 setup({narration:'The tracks are uncertain.',checkRequest:{skill:'Stealth',difficulty:'moderate',mode:'normal',reason:'Stay hidden'}});const first=response();await handler(req({message:'I hide.',character}),first);expect(first.body.checkRequest.token).toBeTruthy();
 setup({narration:'You move quietly.'});const second=response();await handler(req({checkToken:first.body.checkRequest.token,dice:[10],character}),second);expect(second.body.checkResult.modifier).toBe(7);expect(second.body.checkResult.total).toBe(17);
});
it('allows a tactical encounter to begin from a resolved Stealth check without bypassing the saved roll',async()=>{
 setup({narration:'You approach unseen.',checkRequest:{skill:'Stealth',difficulty:'moderate',mode:'normal',reason:'Approach the warehouse rat.'}});
 const first=response();await handler(req({message:'I approach the rat with my bow ready.',character}),first);
 expect(first.body.checkRequest?.token).toBeTruthy();
 setup({narration:'Your stealth succeeds, but the rats spot your drawn bow and rush you. Roll initiative.',
  combatStart:{enemyName:'Warehouse rats',templateId:'warehouse-vermin',trigger:{kind:'enemy_attack',detail:'The rats rush the adventurer and lunge with their teeth.'}}});
 const second=response();
 await handler(req({checkToken:first.body.checkRequest.token,dice:[15],character,
  gameState:{characterIdentity:{name:'Nighthawk',classId:'rogue'},
   adventureSession:{site:'frontier',status:'exploring'},location:'Dasahi'}}),second);
 expect(second.code).toBe(200);
 expect(second.body.checkResult).toMatchObject({skill:'Stealth',kept:15,success:true});
 expect(second.body.combatStart).toEqual({enemyName:'Warehouse rats',templateId:'warehouse-vermin'});
});
it('reports unavailable AI configuration without calling a provider',async()=>{
 vi.stubEnv('FOUR_KEEPS_ACCESS_CODE','');const fetch=vi.fn();vi.stubGlobal('fetch',fetch);const res=response();await handler(req({message:'Hello'}),res);expect(res.code).toBe(503);expect(fetch).not.toHaveBeenCalled();
});

it('returns a clarification without applying proposed world changes, combat, or checks',async()=>{
 const fetch=setup({narration:'Which gate?',clarificationRequest:{question:'Do you mean the north gate?'},combatStart:{enemyName:'Guard'},newFacts:['Gate opened'],travelDestination:'crossroads',checkRequest:{skill:'Stealth',difficulty:'easy',mode:'normal',reason:'Gate'},worldUpdates:{quests:[{title:'Open gate',status:'completed',objective:'Enter'}]}}),res=response();
 await handler(req({message:'Go through the gate',character,gameState:{characterIdentity:{name:'Aster',classId:'fighter'},adventureSession:{site:'frontier',status:'exploring'}}}),res);
 expect(res.code).toBe(200);
 expect(res.body.clarificationRequest.question).toBe('Do you mean the north gate?');
 expect(res.body.combatStart).toBeNull();expect(res.body.checkRequest).toBeNull();
 expect(res.body.newFacts).toEqual([]);expect(res.body.worldUpdates).toEqual({});expect(res.body.travelDestination).toBeNull();
 const body=JSON.parse(fetch.mock.calls[0][1].body);
 expect(body.instructions).toContain('clarificationRequest (null or {question: string})');
});
it('continues safely when the provider asks a follow-up question after an answer',async()=>{
 const fetch=setup({narration:'Are you sure?',clarificationRequest:{question:'Are you sure?'}}),res=response();
 await handler(req({message:'Attack dragon',clarification:{question:'Are you sure?',answer:'Yes, I attack.'},character,gameState:{characterIdentity:{name:'Aster',classId:'fighter'},adventureSession:{site:'frontier',status:'exploring'}}}),res);
 expect(res.code).toBe(200);expect(res.body.clarificationRequest.question).toBe('Are you sure?');expect(res.body.newFacts).toEqual([]);expect(res.body.worldUpdates).toEqual({});
 const body=JSON.parse(fetch.mock.calls[0][1].body);
 expect(body.input[0].content).toContain('Yes, I attack.');
});

it.each(['incomplete','failed','in_progress'])('rejects a %s provider response even when its partial text is valid JSON',async status=>{
 setup({narration:'The encounter begins.',combatStart:{enemyName:'Guard'},newFacts:['The gate opened']},status);
 const res=response();
 await handler(req({message:'Open the gate',character}),res);
 expect(res.code).toBe(502);
 expect(res.body).toEqual({error:'The Dungeon Master response was incomplete. Retry your action.'});
});

it('rejects a provider refusal without exposing its text as narration',async()=>{
 setup('provider refusal','completed','refusal');
 const res=response();
 await handler(req({message:'Open the gate',character}),res);
 expect(res.code).toBe(502);
 expect(res.body).toEqual({error:'The Dungeon Master could not answer this action. Retry your action.'});
});

const exploration = {
 characterIdentity:{name:'Aster',classId:'fighter'},
 adventureSession:{site:'frontier',status:'exploring'},
 sharedEncounter:{status:'completed',round:2}
};

it.each([
 ['combatStart',{enemyName:'A second guard'}],
 ['travelDestination','crossroads'],
 ['clarificationRequest',{question:'Which guard do you mean?'}],
])('allows %s after a completed fight while preserving its context',async (field,value)=>{
 const fetch=setup({narration:'A new scene unfolds.',[field]:field==='combatStart'?{...value,trigger:{kind:'enemy_attack',detail:'A new guard lunges forward with a sword.'}}:value});
 const res=response();
 await handler(req({message:'I continue',character,gameState:exploration}),res);
 expect(res.code).toBe(200);
 expect(res.body[field]).toEqual(value);
 expect(JSON.parse(fetch.mock.calls[0][1].body).input[0].content).toContain('"sharedEncounter":{"status":"completed"');
});

it.each([
 {sharedEncounter:{status:'active',round:2}},
 {adventureSession:{site:'frontier',status:'exploring',pendingEncounter:{enemyName:'Guard'}}}
])('suppresses a second encounter proposal while an encounter is active or pending',async state=>{
 setup({narration:'A new enemy approaches.',combatStart:{enemyName:'Another guard'}});
 const res=response();
 await handler(req({message:'I continue',character,gameState:{...exploration,...state}}),res);
 expect(res.code).toBe(200);
 expect(res.body.combatStart).toBeNull();
});

it('rejects contradictory combat and travel before the client can commit world state',async()=>{
 setup({narration:'The enemy attacks as you depart.',combatStart:{enemyName:'Road bandit'},travelDestination:'crossroads',newFacts:['Left village']});
 const res=response();
 await handler(req({message:'I travel to the crossroads',character,gameState:{characterIdentity:{name:'Aster',classId:'fighter'},adventureSession:{site:'frontier',status:'exploring'}}}),res);
 expect(res.code).toBe(502);expect(res.body.error).toContain('conflicting combat and travel');
});

it('checks game access and AI configuration without calling the provider',async()=>{
 const fetch=setup({narration:'unused'}),res=response();
 await handler({method:'GET',headers:{'x-four-keeps-access':'test-access-code-at-least-sixteen'},body:{}},res);
 expect(res.code).toBe(200);expect(res.body).toEqual({ready:true,provider:'configured',liveModelTested:false});expect(fetch).not.toHaveBeenCalled();
});
it('rejects incorrect access code on the token-free configuration check',async()=>{
 const fetch=setup({narration:'unused'}),res=response();
 await handler({method:'GET',headers:{'x-four-keeps-access':'incorrect'},body:{}},res);
 expect(res.code).toBe(401);expect(fetch).not.toHaveBeenCalled();
});

it('applies owned tool proficiency with skill expertise, and rejects an unowned tool',async()=>{
 const tool="Thieves' Tools";
 const gear={owned:[{name:tool,quantity:1}],tools:[tool],toolProficiencies:[tool]};
 const caster={...character,level:7};
 const scene={characterIdentity:{name:'Raven',classId:'rogue'},equipment:gear,adventureSession:{site:'frontier',status:'exploring'}};
 const checkRequest={skill:'Stealth',tool,difficulty:'moderate',mode:'normal'};
 setup({narration:'The mechanism might draw attention.',checkRequest});
 const first=response();
 await handler(req({message:'I work quietly with my thieves’ tools.',character:caster,gameState:scene}),first);
 expect(first.body.checkRequest).toMatchObject({skill:'Stealth',tool,mode:'advantage'});
 setup({narration:'You stay quiet.'});
 const second=response();
 await handler(req({checkToken:first.body.checkRequest.token,dice:[1,2]}),second);
 expect(second.body.checkResult).toMatchObject({tool,modifier:7,total:17,success:true});
 setup({narration:'The mechanism might draw attention.',checkRequest});
 const absent=response();
 await handler(req({message:'I work with thieves’ tools.',character:caster,gameState:{...scene,equipment:{...gear,owned:[]}}}),absent);
 expect(absent.body).toMatchObject({checkRequest:null,narration:expect.stringContaining('not in your inventory')});
});

it('seals Lucky eligibility and applies an optional point to a DM skill check without trusting a forged roll',async()=>{
 setup({narration:'The shadowed passage narrows.',checkRequest:{skill:'Stealth',difficulty:'moderate',mode:'normal',reason:'Move unseen'}});
 const first=response();
 await handler(req({message:'I sneak ahead.',character,gameState:{lucky:{remaining:2}}}),first);
 expect(first.body.checkRequest).toMatchObject({luckyEligible:true,mode:'normal'});
 setup({narration:'You slip past the guards.'});
 const second=response();
 await handler(req({checkToken:first.body.checkRequest.token,dice:[4,17],luckyUsed:true,character}),second);
 expect(second.body.checkResult).toMatchObject({mode:'advantage',kept:17,luckyUsed:true});
 const malformed=response();
 await handler(req({checkToken:first.body.checkRequest.token,dice:[4],luckyUsed:true,character}),malformed);
 expect(malformed.body.checkResult).toBeUndefined();
 expect(malformed.code).not.toBe(200);
 const unauthorized=response();
 setup({narration:'The guards notice you.',checkRequest:{skill:'Stealth',difficulty:'moderate',mode:'normal'}});
 const firstWithout=response();
 await handler(req({message:'Sneak without Lucky',character}),firstWithout);
 await handler(req({checkToken:firstWithout.body.checkRequest.token,dice:[4,17],luckyUsed:true,character}),unauthorized);
 expect(unauthorized.body.checkResult).toBeUndefined();
 expect(unauthorized.code).not.toBe(200);
});
it('Lucky cancels sealed disadvantage instead of stacking dice',async()=>{
 setup({narration:'The mud slows you.',checkRequest:{skill:'Stealth',difficulty:'moderate',mode:'disadvantage'}});
 const issued=response();
 await handler(req({message:'I cross carefully',character,gameState:{lucky:{remaining:1}}}),issued);
 expect(issued.body.checkRequest.mode).toBe('disadvantage');
 setup({narration:'You make it through.'});
 const resolved=response();
 await handler(req({checkToken:issued.body.checkRequest.token,dice:[12],luckyUsed:true,character}),resolved);
 expect(resolved.body.checkResult).toMatchObject({mode:'normal',kept:12,luckyUsed:true});
});

it.each(['Stealth','Sleight of Hand','Investigation','Persuasion','Deception'])('seals %s, accounts for exhaustion and preserves consequence boundaries',async(skill)=>{
 const state={characterIdentity:{name:'Raven',classId:'rogue'},adventureSession:{site:'frontier',status:'exploring'}};
 const rogue={...character,level:11,proficiencyBonus:4,proficientSkills:[skill],expertiseSkills:[skill],exhaustionLevel:2};
 setup({narration:'The outcome is uncertain.',checkRequest:{skill,difficulty:'hard',mode:'normal'},newFacts:['Success already claimed'],worldUpdates:{places:[{name:'Premature discovery'}]}});
 const issued=response();await handler(req({message:'I attempt the risky action.',character:rogue,gameState:state}),issued);
 expect(issued.body.checkRequest.token).toBeTruthy();
 expect(issued.body.newFacts).toEqual([]);expect(issued.body.worldUpdates).toEqual({});
 setup({narration:'The attempt fails, leaving the guard suspicious.',questActions:[{type:'objective',id:'secret-job',objectiveId:'succeed'},{type:'complete',id:'secret-job'},{type:'fail',id:'secret-job'}]});
 const failed=response();await handler(req({checkToken:issued.body.checkRequest.token,dice:[1],gameState:state,character:{...rogue,exhaustionLevel:0}}),failed);
 const ability=skill==='Stealth'||skill==='Sleight of Hand'?3:skill==='Investigation'?2:0;
 expect(failed.body.checkResult).toMatchObject({kept:1,effectiveRoll:10,modifier:ability+8-4,total:10+ability+8-4,success:false});
 expect(failed.body.questActions).toEqual([{type:'fail',id:'secret-job'}]);
 setup({narration:'The action succeeds.',questActions:[{type:'objective',id:'secret-job',objectiveId:'succeed'}]});
 const success=response();await handler(req({checkToken:issued.body.checkRequest.token,dice:[20],gameState:state}),success);
 expect(success.body.checkResult.success).toBe(true);
 expect(success.body.questActions).toEqual([{type:'objective',id:'secret-job',objectiveId:'succeed'}]);
});

it('uses Reliable Talent for a proficient tool without the paired skill',async()=>{
 const tool="Thieves' Tools",state={characterIdentity:{name:'Raven',classId:'rogue'},adventureSession:{site:'frontier',status:'exploring'},equipment:{owned:[{name:tool,quantity:1}],tools:[tool],toolProficiencies:[tool]}};
 setup({narration:'The lock resists.',checkRequest:{skill:'Sleight of Hand',tool,difficulty:'moderate',mode:'normal'}});
 const issued=response();await handler(req({message:'I pick the lock.',character:{...character,level:7,proficiencyBonus:3},gameState:state}),issued);
 expect(issued.body.checkRequest.mode).toBe('normal');
 setup({narration:'The lock clicks open.'});
 const result=response();await handler(req({checkToken:issued.body.checkRequest.token,dice:[2],gameState:state}),result);
 expect(result.body.checkResult).toMatchObject({effectiveRoll:10,modifier:6,total:16,success:true});
});

it.each(['short','long'])('adjudicates actual %s rest duration at the saved location',async(restRequest)=>{
 const fetch=setup({narration:'Shelter is unsafe.',restDecision:'denied'}),res=response();
 await handler(req({message:'I rest at the roadside ruins.',restRequest,restWaitMinutes:600,character,gameState:{characterIdentity:{name:'Raven',classId:'rogue'},adventureSession:{site:'watchtower',status:'exploring'},location:'Roadside ruins',elapsedMinutes:700}}),res);
 expect(res.body.restDecision).toBe('denied');
 const sent=JSON.parse(fetch.mock.calls[0][1].body);
 expect(sent.instructions).toContain(restRequest==='short'?'one-hour Short Rest':'eight-hour Long Rest');
 expect(sent.input[0].content).toContain('Roadside ruins');expect(sent.input[0].content).toContain('"elapsedMinutes":700');
});

it('returns bounded elapsed minutes only after an uncertain check resolves',async()=>{
 setup({narration:'Search the cellar.',checkRequest:{skill:'Investigation',difficulty:'moderate',mode:'normal'},timeAdvanceMinutes:20});
 const issued=response();await handler(req({message:'I search.',character}),issued);
 expect(issued.body.timeAdvanceMinutes).toBe(0);
 setup({narration:'The search consumed twenty minutes.',timeAdvanceMinutes:20});
 const resolved=response();await handler(req({checkToken:issued.body.checkRequest.token,dice:[1]}),resolved);
 expect(resolved.body.timeAdvanceMinutes).toBe(20);
});
