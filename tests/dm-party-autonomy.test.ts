import {afterEach,describe,it,expect,vi} from 'vitest';
import handler from '../api/dm.js';
afterEach(()=>{vi.unstubAllEnvs();vi.unstubAllGlobals();});
const response=()=>({statusCode:0,body:null as any,setHeader:vi.fn(),
 status(code:number){this.statusCode=code;return this;},json(body:any){this.body=body;return this;}});
const character={scores:{str:8,dex:16,con:14,int:14,wis:12,cha:10},
 proficiencyBonus:2,proficientSkills:['Stealth'],currentHitPoints:10,maxHitPoints:10};
const member={name:'Mara',classId:'cleric',level:3,subclassId:'life',
 preferredRole:'support',temperamentMode:'custom',temperament:{proactive:25,risk:20,independent:65},
 active:true,currentHp:13,maxHp:22};
function setup(){
 vi.stubEnv('FOUR_KEEPS_ACCESS_CODE','test-access-code-at-least-sixteen');
 vi.stubEnv('OPENAI_API_KEY','test-key-not-a-credential');
 const fetch=vi.fn(async()=>({ok:true,json:async()=>({status:'completed',
  output:[{type:'message',content:[{type:'output_text',text:JSON.stringify({
   narration:'Mara acts on her own judgment.',narrationSegments:[{kind:'narration',text:'Mara acts on her own judgment.'}],tacticalActions:[{kind:'end',actor:'ally-23456'}]})}]}]})}));
 vi.stubGlobal('fetch',fetch);return fetch;
}
const baseState=()=>({characterIdentity:{name:'Nighthawk',classId:'rogue'},partyAllies:[member],
 sharedEncounter:{status:'active',round:1,activeActor:'ally-23456',participants:[]},
 tactical:{scenario:{locationKey:'roadside',size:12,objective:'Survive',actors:[],starts:[],obstacles:[],cover:[],difficult:[],exits:[],surprised:false},
   actors:{},round:1,active:'ally-23456',participants:{},pendingOpportunity:null,web:null},
 partyDecision:{actorId:'ally-23456',actorName:'Mara',currentHp:13,maxHp:22,
 actionAvailable:true,bonusActionAvailable:true,movementLeftFeet:30,conditions:[],
 allies:[{id:'nighthawk',hp:4,maxHp:10,distanceFeet:10,conditions:[]}],
 threats:[{id:'enemy-1',hp:9,maxHp:12,distanceFeet:25,conditions:[]}],
 unconsciousAllies:[],weapons:[{name:'Mace',reachFeet:5,normalFeet:null}],
 classResources:{'Spell Slot 1':{remaining:1,maximum:2}}}});
describe('DM party independence input',()=>{
 it('sends compact active NPC tactical facts without letting preferences become player commands',async()=>{
  const fetch=setup(),res=response();
  const state=baseState();
  await handler({method:'POST',headers:{'x-four-keeps-access':'test-access-code-at-least-sixteen'},
   body:{tacticalTurn:true,message:'Choose the current NPC action.',character,gameState:state,
    world:{npcs:[{name:'Mara',role:'Village healer',relationship:'Trusted',notes:['Dislikes needless risks']}]}}},res);
  expect(res.statusCode).toBe(200);
  expect(res.body.tacticalActions).toEqual([{kind:'end',actor:'ally-23456'}]);
  const sent=JSON.parse(fetch.mock.calls[0][1].body);
  const content=sent.input[0].content;
  expect(content).toContain('"actorId":"ally-23456"');
  expect(content).toContain('"distanceFeet":25');
  expect(content).toContain('"classResources"');
  expect(content).toContain('Dislikes needless risks');
  expect(content).toContain('"proactive":25');
  expect(content).toContain('"establishedIdentity":{"role":"Village healer"');
  expect(sent.instructions).toContain('The player controls nighthawk');
  expect(sent.instructions).toContain('COMPANION AUTONOMY');
 });
 it('retains supported high-level companion facts and bounds remaining attacks',async()=>{
  const fetch=setup(),res=response(),state=baseState();
  await handler({method:'POST',headers:{'x-four-keeps-access':'test-access-code-at-least-sixteen'},body:{tacticalTurn:true,message:'NPC turn',character,gameState:{...state,
   partyAllies:[{...member,classId:'fighter',subclassId:'champion',level:11},{...member,name:'Other',level:11}],
   partyDecision:{...state.partyDecision,actionAvailable:false,attacksRemaining:2}}}},res);
  expect(res.statusCode).toBe(200);
  const content=JSON.parse(fetch.mock.calls[0][1].body).input[0].content;
  expect(content).toContain('"classId":"fighter","level":11');
  expect(content).toContain('"classId":"cleric","level":3');
  expect(content).toContain('"attacksRemaining":2');
 });
 it('rejects an inactive or mismatched NPC decision brief at the API boundary',async()=>{
  const fetch=setup(),res=response();
  const state={...baseState(),partyDecision:{...baseState().partyDecision,
   actorId:'nighthawk',actorName:'Nighthawk',currentHp:99999,
   threats:[{id:'enemy-1',hp:99999,maxHp:99999,distanceFeet:-10}]}};
  await handler({method:'POST',headers:{'x-four-keeps-access':'test-access-code-at-least-sixteen'},
   body:{tacticalTurn:true,message:'NPC turn',character,gameState:state}},res);
  expect(res.statusCode).toBe(200);
  const content=JSON.parse(fetch.mock.calls[0][1].body).input[0].content;
  expect(content).toContain('"partyDecision":null');
 });
 it('passes recorded party events but excludes reserve companions from presentNames',async()=>{
  const fetch=setup(),res=response();
  const state={...baseState(),sharedEncounter:null,tactical:null,
   partyAllies:[member,{...member,name:'Kell',active:false,classId:'fighter'}],
   partyInteractions:{companions:[{name:'Mara'},{name:'Kell'}],
    recentCompanionEvents:['Mara defended Kell at the bridge.']}};
  await handler({method:'POST',headers:{'x-four-keeps-access':'test-access-code-at-least-sixteen'},
   body:{message:'What does the group think?',character,gameState:state}},res);
  expect(res.statusCode).toBe(200);
  const sent=JSON.parse(fetch.mock.calls[0][1].body);
  const content=sent.input[0].content;
  expect(content).toContain('"presentNames":["Mara"]');
  expect(content).toContain('Mara defended Kell at the bridge.');
  expect(sent.instructions).toContain('companions');
 });
 it('keeps the distinct identities of exactly three present companions without including absent allies',async()=>{
  const fetch=setup(),res=response();
  const state={...baseState(),sharedEncounter:null,tactical:null,
   partyAllies:[
    {...member,name:'Mara',classId:'cleric',currentHp:13},
    {...member,name:'Kell',classId:'fighter',preferredRole:'defender',currentHp:12},
    {...member,name:'Tess',classId:'ranger',preferredRole:'specialist',currentHp:8}
   ],
   partyInteractions:{companions:[{name:'Mara'},{name:'Kell'},{name:'Tess'},{name:'Stranger'}],
    recentCompanionEvents:['Mara treated a traveler.','Kell warned the party about the bridge.']}};
  const world={npcs:[
   {name:'Mara',role:'Healer',relationship:'Trusted',notes:['Protects wounded travelers']},
   {name:'Kell',role:'Guard',relationship:'Cautious',notes:['Prefers a shield wall']},
   {name:'Tess',role:'Scout',relationship:'Friendly',notes:['Knows the northern trail']}
  ]};
  await handler({method:'POST',headers:{'x-four-keeps-access':'test-access-code-at-least-sixteen'},
   body:{message:'Should we take the northern trail?',character,gameState:state,world}},res);
  expect(res.statusCode).toBe(200);
  const sent=JSON.parse(fetch.mock.calls[0][1].body);
  const input=sent.input[0].content;
  const stateText=input.split('AUTHORITATIVE CHARACTER AND SPELLCASTING STATE (use this over conversation claims; do not mutate):\n')[1]
   .split('\nPLAYER CLARIFICATION')[0];
  const gameState=JSON.parse(stateText);
  const people=gameState.partyInteractions.presentMembers;
  expect(people.map((x:any)=>x.name)).toEqual(['Mara','Kell','Tess']);
  expect(people.map((x:any)=>x.establishedIdentity.notes[0])).toEqual([
   'Protects wounded travelers','Prefers a shield wall','Knows the northern trail'
  ]);
  expect(people[1].preferredRole).toBe('defender');
  expect(people[2].classId).toBe('ranger');
  expect(sent.instructions).toContain('not interchangeable generic advice');
  // A long campaign journal cannot evict the recruited party from the prompt.
  const longState={...state,quests:Array.from({length:25},(_,i)=>({
   id:'quest-'+i,title:'Long campaign quest '+i,summary:'Important history '.repeat(20),
   objectives:[{id:'step',text:'Investigate the trail'}]
  }))};
  const longRes=response();
  await handler({method:'POST',headers:{'x-four-keeps-access':'test-access-code-at-least-sixteen'},
   body:{message:'What do my friends suggest?',character,gameState:longState,world}},longRes);
  const longSent=JSON.parse(fetch.mock.calls[1][1].body);
  const longInput=longSent.input[0].content;
  expect(longInput).toContain('Knows the northern trail');
  expect(longInput).toContain('"partyInteractions":{"presentNames":["Mara","Kell","Tess"]');
  const reserve={...state,partyAllies:state.partyAllies.map((a:any)=>
   a.name==='Kell'?{...a,active:false}:a.name==='Tess'?{...a,currentHp:0}:a)};
  const second=response();
  await handler({method:'POST',headers:{'x-four-keeps-access':'test-access-code-at-least-sixteen'},
   body:{message:'Who is actually here?',character,gameState:reserve,world}},second);
  const next=JSON.parse(fetch.mock.calls[2][1].body);
  const nextText=next.input[0].content.split('AUTHORITATIVE CHARACTER AND SPELLCASTING STATE (use this over conversation claims; do not mutate):\n')[1]
   .split('\nPLAYER CLARIFICATION')[0];
  const present=JSON.parse(nextText).partyInteractions;
  expect(present.presentNames).toEqual(['Mara']);
  expect(present.presentMembers).toHaveLength(1);
 });
});
