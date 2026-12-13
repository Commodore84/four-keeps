import {afterEach,describe,expect,it,vi} from 'vitest';
import handler from '../api/dm.js';
afterEach(()=>{vi.unstubAllGlobals();vi.unstubAllEnvs();});
const character={scores:{str:8,dex:16,con:14,int:14,wis:12,cha:10},proficiencyBonus:2,
 proficientSkills:['Perception'],currentHitPoints:11,maxHitPoints:11};
const city={city:'Dasahi',availableTypes:['general','outfitter','apothecary','arcanist'],knownStores:[],
 currentStore:null};
const base={characterIdentity:{name:'Nighthawk',classId:'rogue'},location:'Dasahi',
 adventureSession:{site:'frontier',status:'exploring'},merchant:{city,items:[]}};
const req=(message:string,state:any=base)=>({method:'POST',headers:{'x-four-keeps-access':'test-access-code-at-least-sixteen'},
 body:{message,character,gameState:state}});
const res=()=>({code:0,body:null as any,setHeader:vi.fn(),status(code:number){this.code=code;return this;},
 json(body:any){this.body=body;return this;}});
function setup(response:any){
 vi.stubEnv('FOUR_KEEPS_ACCESS_CODE','test-access-code-at-least-sixteen');
 vi.stubEnv('OPENAI_API_KEY','test-key-not-a-credential');
 const call=vi.fn(async()=>({ok:true,json:async()=>({status:'completed',
 output:[{type:'message',content:[{type:'output_text',text:JSON.stringify({
  narrationSegments:[{kind:'narration',text:'A shop opens ahead.'}],newFacts:[],worldUpdates:{},...response
 })}]}]})}));
 vi.stubGlobal('fetch',call);return call;
}
describe('DM-generated stores and stable proprietor identity',()=>{
 it('generates a shop and person only on an explicit visit and gives the DM existing city registry',async()=>{
  const fetch=setup({merchantVisit:{type:'general',storeName:'The Brass Lantern',keeperName:'Harl Mesk'}});
  const result=res();await handler(req('I walk into the general store and greet the owner.'),result);
  expect(result.code).toBe(200);
  expect(result.body.merchantVisit).toEqual({type:'general',storeName:'The Brass Lantern',keeperName:'Harl Mesk'});
  const sent=JSON.parse(fetch.mock.calls[0][1].body);
  expect(sent.instructions).toContain('CITY SPECIALIST MERCHANTS');
  expect(sent.input[0].content).toContain('Dasahi');
 });
 it('refuses shops absent from the city and will not rename a known shop',async()=>{
  setup({merchantVisit:{type:'arcanist',storeName:'The Painted Rune',keeperName:'Asta'}});
  const a=res();await handler(req('I enter the store.',{...base,merchant:{...base.merchant,city:{...city,city:'Ancolo',availableTypes:['general','outfitter']}}}),a);
  expect(a.body.merchantVisit).toBeNull();
  const known={...city,knownStores:[{type:'general',storeName:'The Brass Lantern',keeperName:'Harl Mesk'}]};
  setup({merchantVisit:{type:'general',storeName:'Wrong Name',keeperName:'Harl Mesk'}});
  const b=res();await handler(req('I return to the general store.',{...base,merchant:{...base.merchant,city:known}}),b);
  expect(b.body.merchantVisit).toBeNull();
 });
 it('does not mistake asking for directions for a store visit, even if the AI invents one',async()=>{
  setup({merchantVisit:{type:'outfitter',storeName:'The Iron Dock',keeperName:'Mera Sell'}});
  const result=res();await handler(req('Where can I find an outfitter?'),result);
  expect(result.code).toBe(200);expect(result.body.merchantVisit).toBeNull();
 });
});
