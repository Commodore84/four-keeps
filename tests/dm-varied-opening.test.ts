import {afterEach,describe,it,expect,vi} from 'vitest';
import handler from '../api/dm.js';
afterEach(()=>{vi.unstubAllEnvs();vi.unstubAllGlobals();});
const opportunities=[
 {id:'beacon-oil',title:'The Unlit Beacons',lead:'Deliver oil to harbor beacons before darkness falls.',contact:'Harbor signalmaster',district:'North quay',risk:'modest',requiresCompanion:false},
 {id:'missing-crew',title:'Where the Crew Went',lead:'Investigate a lost crew in the tidal marshes.',contact:'Watch officer',district:'Watch office',risk:'challenging',requiresCompanion:false},
 {id:'low-tide-tower',title:'The Low Tide Tower',lead:'Recover a charter from a fortified island tower.',contact:'Expedition guild',district:'Guildhall',risk:'formidable',requiresCompanion:true}
];
const request=(opening=true)=>({method:'POST',headers:{'x-four-keeps-access':'test-access-code-at-least-sixteen'},
 body:{message:opening?'The player is arriving at Dasahi harbor.':'Where can I find work?',opening,
 character:{scores:{str:10,dex:14,con:12,int:12,wis:12,cha:10},proficiencyBonus:2,currentHitPoints:9,maxHitPoints:9},
 gameState:{location:'Dasahi',characterIdentity:{name:'Aster',classId:'rogue'},
 adventureSession:{site:'frontier',status:'exploring'},
 merchant:{city:{city:'Dasahi',availableTypes:['general','outfitter','apothecary','arcanist'],knownStores:[]},items:[]},
 openingOpportunities:opening?[]:opportunities}}});
const res=()=>({code:0,body:null as any,setHeader:vi.fn(),status(x:number){this.code=x;return this;},json(x:any){this.body=x;return this;}});
function setup(data:any){
 vi.stubEnv('FOUR_KEEPS_ACCESS_CODE','test-access-code-at-least-sixteen');
 vi.stubEnv('OPENAI_API_KEY','test-key');
 const fetch=vi.fn(async()=>({ok:true,json:async()=>({status:'completed',
 output:[{type:'message',content:[{type:'output_text',text:JSON.stringify({narration:'The tide pulls against the pier.',narrationSegments:[{kind:'narration',text:'The tide pulls against the pier.'}],newFacts:[],worldUpdates:{},...data})}]}]})}));
 vi.stubGlobal('fetch',fetch);return fetch;
}
describe('varied first session opportunities and dockside arrival',()=>{
 it('returns two/three independently described job leads without auto-entering a shop or awarding quests',async()=>{
  const fetch=setup({openingOpportunities:opportunities,merchantVisit:{type:'general',storeName:'Convenient Shop',keeperName:'Convenient Owner'}});
  const result=res();await handler(request(),result);
  expect(result.code).toBe(200);
  expect(result.body.openingOpportunities).toEqual(opportunities);
  expect(result.body.merchantVisit).toBeNull();
  expect(result.body.questActions).toEqual([]);
  expect(result.body.combatStart).toBeNull();
  const provider=JSON.parse(fetch.mock.calls[0][1].body);
  expect(provider.instructions).toContain('just stepped off a boat');
  expect(provider.instructions).toContain('PUBLIC WATERFRONT');
  expect(provider.instructions).toContain('openingOpportunities');
  expect(provider.instructions).toContain('different in each new campaign');
 });
 it('discards invalid rank/order, duplicate work or a third high-risk solo assignment',async()=>{
  setup({openingOpportunities:[opportunities[1],opportunities[0]],merchantVisit:null});
  const result=res();await handler(request(),result);
  expect(result.body.openingOpportunities).toBeNull();
 });
 it('refuses to teleport from the docks merely because the player asks to browse',async()=>{
  setup({merchantVisit:{type:'outfitter',storeName:'The Salt Iron',keeperName:'Riva Pell'}});
  const r=res();const req=request(false);req.body.message='Can I browse the outfitters?';
  await handler(req,r);
  expect(r.body.merchantVisit).toBeNull();
 });
 it('provides saved opportunities to the DM on later work inquiries',async()=>{
  const fetch=setup({openingOpportunities:opportunities});
  const result=res();await handler(request(false),result);
  const provider=JSON.parse(fetch.mock.calls[0][1].body);
  expect(provider.input[0].content).toContain('The Unlit Beacons');
  expect(provider.input[0].content).toContain('The Low Tide Tower');
  expect(result.body.openingOpportunities).toBeNull();
 });
});
