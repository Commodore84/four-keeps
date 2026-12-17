import {afterEach,describe,it,expect,vi} from 'vitest';
import handler from '../api/ask-dm';
afterEach(()=>{vi.unstubAllEnvs();vi.unstubAllGlobals();});
const secret='test-access-code-at-least-sixteen';
const request=()=>({method:'POST',headers:{'x-four-keeps-access':secret},body:{question:'For an Arcane Trickster, should I take 14 CON or 14 WIS?',draft:{selections:{classId:'rogue',subclassId:'arcane-trickster'}},history:[{role:'user',content:'I prefer Perception'}]}});
function res(){return {statusCode:0,body:null as any,setHeader:vi.fn(),status(n:number){this.statusCode=n;return this;},json(v:any){this.body=v;return this;}};}
function setup(fetchMock:unknown){vi.stubEnv('FOUR_KEEPS_ACCESS_CODE',secret);vi.stubEnv('OPENAI_API_KEY','test-api-key');vi.stubEnv('OPENAI_MODEL','gpt-5.4');vi.stubGlobal('fetch',fetchMock);}
describe('character-creation DM uses the shared provider configuration',()=>{
 it('sends a model-configured Responses API request and reads output_text',async()=>{
  const fetchMock=vi.fn(async()=>({ok:true,status:200,json:async()=>({output:[{type:'message',content:[{type:'output_text',text:'Both stats matter, but CON helps maintain concentration.'}]}]})}));
  setup(fetchMock);const response=res();await handler(request(),response);
  expect(response.statusCode).toBe(200);
  expect(response.body.answer).toContain('CON helps');
  const [url,config]=fetchMock.mock.calls[0] as unknown as [string,{body:string;headers:Record<string,string>}];
  expect(url).toBe('https://api.openai.com/v1/responses');
  expect(config.headers.Authorization).toBe('Bearer test-api-key');
  const payload=JSON.parse(config.body);
  expect(payload.model).toBe('gpt-5.4');
  expect(payload.input.at(-1).content).toContain('14 CON');
  expect(payload.store).toBe(false);
  expect(payload.instructions).toContain('Arcane');
 });
 it('separates provider quota failures from game access-code rejection',async()=>{
  const fetchMock=vi.fn(async()=>({ok:false,status:429,json:async()=>({error:{code:'insufficient_quota'}})}));
  setup(fetchMock);const response=res();await handler(request(),response);
  expect(response.statusCode).toBe(429);
  expect(response.body.code).toBe('provider_quota');
  expect(response.body.error).toContain('API credits');
 });
 it('reports provider authentication failure without disclosing secrets',async()=>{
  const fetchMock=vi.fn(async()=>({ok:false,status:401,json:async()=>({error:{code:'invalid_api_key',message:'SECRET'}})}));
  setup(fetchMock);const response=res();await handler(request(),response);
  expect(response.statusCode).toBe(502);
  expect(response.body.code).toBe('provider_auth');
  expect(JSON.stringify(response.body)).not.toContain('SECRET');
 });
 it('does not call provider with invalid game access',async()=>{
  const fetchMock=vi.fn();setup(fetchMock);
  const q=request();q.headers['x-four-keeps-access']='incorrect-code';
  const response=res();await handler(q,response);
  expect(response.statusCode).toBe(401);expect(fetchMock).not.toHaveBeenCalled();
 });
 it('handles empty provider output and network errors as retryable diagnostics',async()=>{
  setup(vi.fn(async()=>({ok:true,status:200,json:async()=>({output:[]})})));
  const empty=res();await handler(request(),empty);
  expect(empty.body.code).toBe('provider_empty');
  setup(vi.fn(async()=>{throw new Error('provider network secret')}));
  const network=res();await handler(request(),network);
  expect(network.body.code).toBe('provider_network');
  expect(JSON.stringify(network.body)).not.toContain('secret');
 });
});
