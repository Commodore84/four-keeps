import {afterEach,describe,it,expect,vi} from 'vitest';
import handler from '../api/dm.js';
afterEach(()=>{vi.unstubAllEnvs();vi.unstubAllGlobals();});
const response=()=>({statusCode:0,body:null as any,setHeader:vi.fn(),
 status(code:number){this.statusCode=code;return this;},json(body:any){this.body=body;return this;}});
const character={scores:{str:8,dex:16,con:14,int:14,wis:12,cha:10},proficiencyBonus:2,
 proficientSkills:['Stealth'],currentHitPoints:10,maxHitPoints:10};
const state=(partyAllies:any[]=[])=>({characterIdentity:{name:'Nighthawk',classId:'rogue'},
 adventureSession:{site:'frontier',status:'exploring'},partyAllies});
const req=(gameState:any)=>({method:'POST',headers:{'x-four-keeps-access':'test-access-code-at-least-sixteen'},
 body:{message:'Would Mara travel with me?',character,gameState}});
function setup(npcRecruitmentOffer:any){
 vi.stubEnv('FOUR_KEEPS_ACCESS_CODE','test-access-code-at-least-sixteen');
 vi.stubEnv('OPENAI_API_KEY','test-key-not-a-credential');
 const fetch=vi.fn(async()=>({ok:true,json:async()=>({status:'completed',
  output:[{type:'message',content:[{type:'output_text',text:JSON.stringify({
   narration:'Mara agrees to consider joining.',narrationSegments:[{kind:'narration',text:'Mara agrees to consider joining.'}],npcRecruitmentOffer})}]}]})}));
 vi.stubGlobal('fetch',fetch);
 return fetch;
}
describe('server-bounded DM companion offers',()=>{
 it('provides authoritative existing party roster and only returns a validated willingness offer',async()=>{
  const fetch=setup({name:'Mara',classId:'cleric',willing:true}),res=response();
  await handler(req(state([{name:'Tess',classId:'fighter',level:2,active:true}])),res);
  expect(res.statusCode).toBe(200);
  expect(res.body.npcRecruitmentOffer).toEqual({name:'Mara',classId:'cleric',willing:true});
  const sent=JSON.parse(fetch.mock.calls[0][1].body);
  expect(sent.input[0].content).toContain('Tess');
  expect(sent.input[0].content).toContain('fighter');
 });
 it('refuses invalid, unwilling or unsupported class offers',async()=>{
  for(const offer of [{name:'Mara',classId:'cleric',willing:false},
   {name:'Mara',classId:'necromancer',willing:true},{name:' M',classId:'cleric',willing:true}]){
   vi.unstubAllGlobals();
   setup(offer);
   const res=response();
   await handler(req(state()),res);
   expect(res.body.npcRecruitmentOffer).toBeNull();
  }
 });
 it('does not offer a duplicate party member or bypass the three-companion limit',async()=>{
  const fetch=setup({name:'Mara',classId:'cleric',willing:true});
  const party=[{name:'Mara',classId:'cleric',level:1,active:true},
   {name:'Kell',classId:'fighter',level:1,active:true}];
  const duplicate=response();
  await handler(req(state(party)),duplicate);
  expect(duplicate.body.npcRecruitmentOffer).toBeNull();
  const full=response();
  await handler(req(state([...party,{name:'Tess',classId:'ranger',level:1,active:true}])),full);
  expect(full.body.npcRecruitmentOffer).toBeNull();
  expect(fetch.mock.calls).toHaveLength(2);
 });
});

describe('four-member DM party context',()=>{
 it('sends the full party and prevents a fourth NPC offer, even with a reserve',async()=>{
  const fetch=setup({name:'Fourth NPC',classId:'wizard',willing:true}),res=response();
  const roster=[
   {name:'Kell',classId:'fighter',level:3,subclassId:'champion',preferredRole:'defender',temperamentMode:'custom',temperament:{proactive:80,risk:30,independent:60},active:true,currentHp:24,maxHp:28},
   {name:'Mara',classId:'cleric',level:3,subclassId:'life',preferredRole:'support',temperamentMode:'dm',active:true,currentHp:5,maxHp:22},
   {name:'Tess',classId:'ranger',level:2,active:false,currentHp:17,maxHp:17}
  ];
  const request=req(state(roster));
  request.body.world={npcs:[{name:'Kell',role:'Veteran',relationship:'Respects the player',
    notes:['Protects the rear guard']},{name:'Unknown Stranger',role:'Informant',
    relationship:'Unknown',notes:[]}]};
  await handler(request,res);
  expect(res.statusCode).toBe(200);
  expect(res.body.npcRecruitmentOffer).toBeNull();
  const sent=JSON.parse(fetch.mock.calls[0][1].body);
  const context=sent.input[0].content;
  for(const name of ['Kell','Mara','Tess','champion','travelingPartySize','combatReadyPartySize','availablePartySlots'])
   expect(context).toContain(name);
  expect(context).toContain('defender');
  expect(context).toContain('support');
  expect(context).toContain('proactive');
  expect(context).toContain('Respects the player');
  expect(context).toContain('Protects the rear guard');
  expect(context.slice(context.indexOf('AUTHORITATIVE CHARACTER AND SPELLCASTING STATE'))).not.toContain('Unknown Stranger');
  expect(sent.instructions).toContain('establishedIdentity');
  expect(sent.instructions).toContain('Temperament values');
  expect(sent.instructions).toContain('potential recruit');
  expect(sent.instructions).toContain('never force a fight');
  expect(sent.instructions).toContain('up to three traveling NPCs');
 });
});
