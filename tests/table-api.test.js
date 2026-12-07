import {describe,expect,it,vi,afterEach} from 'vitest';
import handler,{sanitizeTableRequest} from '../api/table.js';
const originalCode=process.env.FOUR_KEEPS_ACCESS_CODE,originalKey=process.env.OPENAI_API_KEY;
afterEach(()=>{
 vi.unstubAllGlobals();
 if(originalCode===undefined)delete process.env.FOUR_KEEPS_ACCESS_CODE;else process.env.FOUR_KEEPS_ACCESS_CODE=originalCode;
 if(originalKey===undefined)delete process.env.OPENAI_API_KEY;else process.env.OPENAI_API_KEY=originalKey;
});
function server(){
 const response={statusCode:200,headers:{},setHeader(key,value){this.headers[key]=value;},status(code){this.statusCode=code;return this;},json(body){this.body=body;return this;}};
 return response;
}
describe('table discussion API is safely separated from adventure actions',()=>{
 it('sanitizes untrusted context, roster and dialogue',()=>{
  const data=sanitizeTableRequest({message:'X'.repeat(1400),companions:Array.from({length:6},(_,i)=>({name:'Ally'+i,classId:'cleric',role:'support'})),history:[{kind:'bad',text:'hack'},{kind:'user',speaker:'You',text:'What about the north entrance?'},{kind:'dm',speaker:'DM',text:'hello'}]});
  expect(data.message).toHaveLength(1200);
  expect(data.companions).toHaveLength(3);
  expect(data.history).toHaveLength(2);\n  expect(data.history[0]).toEqual({kind:'user',speaker:'You',text:'What about the north entrance?'});
 });
 it('rejects requests without the separate game access code',async()=>{
  process.env.FOUR_KEEPS_ACCESS_CODE='a-very-long-demo-access-code';
  process.env.OPENAI_API_KEY='test-api-key';
  const req={method:'POST',headers:{'x-four-keeps-access':'wrong'},body:{message:'hello'}};
  const res=server();
  await handler(req,res);
  expect(res.statusCode).toBe(401);
  expect(res.body.error).toMatch(/access code/i);
 });
 it('returns only roster-bound dialogue and a plan, never game state',async()=>{
  process.env.FOUR_KEEPS_ACCESS_CODE='a-very-long-demo-access-code';
  process.env.OPENAI_API_KEY='test-api-key';
  vi.stubGlobal('fetch',vi.fn().mockResolvedValue({ok:true,json:async()=>({output:[{type:'message',content:[{type:'output_text',text:JSON.stringify({replies:[{speaker:"Mara's Player",text:'I can help.'},{speaker:'Intruder',text:'no'}],plan:'Use the side entrance',gameState:{gold:999}})}]}]})}));
  const req={method:'POST',headers:{'x-four-keeps-access':'a-very-long-demo-access-code'},body:{message:'How should we approach?',history:[{kind:'user',speaker:'You',text:'I prefer a quiet approach'},{kind:'player',speaker:"Mara's Player",text:'I can cover the rear'}],companions:[{name:'Mara',classId:'cleric',role:'support',identity:{role:'Watchkeeper',relationship:'friendly',notes:['Protects travelers']}}]}};
  const res=server();
  await handler(req,res);
  expect(res.statusCode).toBe(200);
  expect(res.body).toEqual({replies:[{speaker:"Mara's Player",text:'I can help.'}],plan:'Use the side entrance'});
  const payload=JSON.parse(globalThis.fetch.mock.calls[0][1].body);
  expect(payload.instructions).toMatch(/NOT the Adventure/);\n  const discussion=JSON.parse(payload.input);\n  expect(discussion.priorTableConversation).toHaveLength(2);\n  expect(discussion.priorTableConversation[0]).toMatchObject({kind:'user',text:'I prefer a quiet approach'});\n  expect(discussion.roster[0].identity).toEqual({role:'Watchkeeper',relationship:'friendly',notes:['Protects travelers']});
 });
});
