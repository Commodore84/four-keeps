import {afterEach,describe,it,expect,vi} from 'vitest';
import handler from '../api/dm.js';
afterEach(()=>{vi.unstubAllEnvs();vi.unstubAllGlobals()});
const response=()=>({statusCode:0,body:null as any,setHeader:vi.fn(),
 status(code:number){this.statusCode=code;return this;},json(body:any){this.body=body;return this;}});
const intro=[
 {kind:'narration',text:'A shopkeeper gives you a nod.'},
 {kind:'dialogue',speakerRole:'Merchant',speakerName:'Harl Mesk',text:'“You look lost.”'},
 {kind:'dialogue',speakerRole:'Merchant',speakerName:'Harl Mesk',revealsName:true,text:'“My name is Harl Mesk.”'}
];
describe('DM dialogue output',()=>{
 it('returns validated ordered segments while leaving all gameplay outcomes authoritative',async()=>{
  vi.stubEnv('FOUR_KEEPS_ACCESS_CODE','test-access-code-at-least-sixteen');
  vi.stubEnv('OPENAI_API_KEY','test-provider-key');
  const narration=intro.map(x=>x.text).join(' ');
  const payload={narration,narrationSegments:intro,newFacts:['Met Harl Mesk'],
   worldUpdates:{npcs:[{name:'Harl Mesk',role:'Merchant',location:'Dasahi',relationship:'Neutral',notes:[]}]}};
  const fetch=vi.fn(async()=>({ok:true,json:async()=>({status:'completed',output:[{
   type:'message',content:[{type:'output_text',text:JSON.stringify(payload)}]
  }]})}));
  vi.stubGlobal('fetch',fetch);
  const res=response();
  await handler({method:'POST',headers:{'x-four-keeps-access':'test-access-code-at-least-sixteen'},
   body:{message:'Who are you?',character:{scores:{str:8,dex:16,con:14,int:14,wis:12,cha:10},
    proficiencyBonus:2,proficientSkills:['Stealth'],currentHitPoints:10,maxHitPoints:10},
    gameState:{characterIdentity:{name:'Nighthawk',classId:'rogue'},partyAllies:[],partyInteractions:{companions:[]}},
    world:{npcs:[],places:[],clues:[],quests:[]}}},res);
  expect(res.statusCode).toBe(200);
  expect(res.body.narrationSegments).toEqual(intro);
  expect(res.body.narration).toBe(narration);
  const sent=JSON.parse(fetch.mock.calls[0][1].body);
  expect(sent.instructions).toContain('DIALOGUE RENDERING');
  expect(sent.instructions).toContain('Do not fabricate names');
 });
 it('drops malformed speaker segments instead of trusting arbitrary model text',async()=>{
  vi.stubEnv('FOUR_KEEPS_ACCESS_CODE','test-access-code-at-least-sixteen');
  vi.stubEnv('OPENAI_API_KEY','test-provider-key');
  const fetch=vi.fn(async()=>({ok:true,json:async()=>({status:'completed',output:[{
   type:'message',content:[{type:'output_text',text:JSON.stringify({
     narration:'Someone speaks.',narrationSegments:[{kind:'dialogue',text:'“Hello.”',speakerRole:'Knight'.repeat(100)}]
   })}]
  }]})}));
  vi.stubGlobal('fetch',fetch);
  const res=response();
  await handler({method:'POST',headers:{'x-four-keeps-access':'test-access-code-at-least-sixteen'},
   body:{message:'Hello',character:{scores:{str:8,dex:16,con:14,int:14,wis:12,cha:10},
    proficiencyBonus:2,proficientSkills:['Stealth'],currentHitPoints:10,maxHitPoints:10},
    gameState:{characterIdentity:{name:'Nighthawk',classId:'rogue'},partyAllies:[]},
    world:{npcs:[],places:[],clues:[],quests:[]}}},res);
  expect(res.statusCode).toBe(200);
  expect(res.body.narrationSegments).toBeUndefined();
  expect(res.body.narration).toBe('Someone speaks.');
 });
});
