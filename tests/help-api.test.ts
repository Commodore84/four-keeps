import {afterEach,describe,it,expect,vi} from 'vitest';
import handler from '../api/help';
afterEach(()=>{vi.unstubAllEnvs();vi.unstubAllGlobals();});
function response(){return {code:0,body:null as any,setHeader:vi.fn(),status(n:number){this.code=n;return this;},json(v:any){this.body=v;return this;}};}
function req(overrides:Record<string,unknown>={}){return {method:'POST',headers:{'x-four-keeps-access':'test-secret'},body:{question:'Should I prioritize Con or Wis?',context:{source:'verified-local-app',screen:'Rogue builder',character:{name:'Rogue Test',classId:'rogue',abilities:{con:14,wis:10}}},history:[]},...overrides};}
describe('read-only context aware Help API',()=>{
 it('uses the shared game code, verified context and configurable Responses API',async()=>{
  vi.stubEnv('FOUR_KEEPS_ACCESS_CODE','test-secret');vi.stubEnv('OPENAI_API_KEY','openai-test');vi.stubEnv('OPENAI_MODEL','gpt-5.4');
  const fetchMock=vi.fn(async()=>({ok:true,status:200,json:async()=>({output:[{type:'message',content:[{type:'output_text',text:'Keep Constitution 14 for HP and concentration.'}]}]})}));
  vi.stubGlobal('fetch',fetchMock);
  const res=response();await handler(req() as any,res as any);expect(res.code).toBe(200);expect(res.body.answer).toContain('Constitution 14');
  const [url,options]=fetchMock.mock.calls[0] as unknown as [string,{body:string;headers:Record<string,string>}];
  const payload=JSON.parse(options.body);expect(url).toContain('/v1/responses');expect(payload.instructions).toContain('Rogue Test');
  expect(payload.instructions).toContain('read-only');expect(payload.store).toBe(false);
 });
 it('rejects bad game code without calling AI provider',async()=>{
  vi.stubEnv('FOUR_KEEPS_ACCESS_CODE','test-secret');vi.stubEnv('OPENAI_API_KEY','openai-test');
  const mock=vi.fn();vi.stubGlobal('fetch',mock);
  const res=response();await handler(req({headers:{'x-four-keeps-access':'incorrect'}}) as any,res as any);
  expect(res.code).toBe(401);expect(mock).not.toHaveBeenCalled();
 });
 it('rejects oversized context and unauthorized methods',async()=>{
  vi.stubEnv('FOUR_KEEPS_ACCESS_CODE','test-secret');vi.stubEnv('OPENAI_API_KEY','openai-test');
  const tooBig=req();tooBig.body.context= {source:'verified-local-app',screen:'x'.repeat(16000)} as any;
  const res=response();await handler(tooBig as any,res as any);expect(res.code).toBe(413);
  const wrong=response();await handler(req({method:'GET'}) as any,wrong as any);expect(wrong.code).toBe(405);
 });
 it('preserves provider error classification without disclosing secrets',async()=>{
  vi.stubEnv('FOUR_KEEPS_ACCESS_CODE','test-secret');vi.stubEnv('OPENAI_API_KEY','openai-test');
  vi.stubGlobal('fetch',vi.fn(async()=>({ok:false,status:401,json:async()=>({error:{code:'expired_secret_key',message:'DO_NOT_EXPOSE_SECRET'}})})));
  const res=response();await handler(req() as any,res as any);expect(res.code).toBe(502);expect(JSON.stringify(res.body)).not.toContain('DO_NOT_EXPOSE_SECRET');
 });
});
