import {describe,it,expect} from 'vitest';
import {parseDungeonMasterResponse as parse} from '../api/dm-response.js';
describe('DM live response contract',()=>{
 it('accepts explicit structured narration and confirmed combat identity',()=>expect(parse('\x60\x60\x60json\n{"narrationSegments":[{"kind":"narration","text":"A robber draws steel."}],"combatStart":{"enemyName":"Highway robber"}}\n\x60\x60\x60')).toMatchObject({narration:'A robber draws steel.',combatStart:{enemyName:'Highway robber'}}));
 it('rejects malformed JSON rather than saving raw JSON as narrative',()=>expect(()=>parse('{"narration":')).toThrow('invalid response'));
 it('rejects empty narration and malformed combat handoffs',()=>{
  for(const value of [{narration:' '},{narrationSegments:[{kind:'narration',text:'Fight'}],combatStart:{}},{narrationSegments:[{kind:'narration',text:'Fight'}],combatStart:{enemyName:' '}},{narrationSegments:[{kind:'narration',text:'Fight'}],combatStart:{enemyName:3}},{narrationSegments:[{kind:'narration',text:'Fight'}],combatStart:{enemyName:'X'.repeat(61)}}])expect(()=>parse(JSON.stringify(value))).toThrow();
 });
 it('accepts clarification questions and rejects empty clarification payloads',()=>{
  expect(parse(JSON.stringify({narrationSegments:[{kind:'narration',text:'Before you move, one question.'}],clarificationRequest:{question:'Do you mean the north gate?'}})).clarificationRequest.question).toBe('Do you mean the north gate?');
  expect(()=>parse(JSON.stringify({narrationSegments:[{kind:'narration',text:'Question'}],clarificationRequest:{question:' '}}))).toThrow('invalid clarification');
 });
 it('permits narration without an encounter',()=>expect(parse(JSON.stringify({narrationSegments:[{kind:'narration',text:'You return to the crossroads.'}],combatStart:null})).narration).toBe('You return to the crossroads.'));
});

describe('canonical segment validation',()=>{
 it('derives narration and rejects a conflicting second prose source',()=>{
  expect(parse(JSON.stringify({narrationSegments:[{kind:'narration',text:'She nods.'},{kind:'dialogue',text:'“Hello.”',speakerRole:'Merchant'}]})).narration).toBe('She nods. “Hello.”');
  expect(()=>parse(JSON.stringify({narration:'Different story.',narrationSegments:[{kind:'narration',text:'Actual story.'}]}))).toThrow('conflicting');
 });
 it('rejects missing, truncated, and malformed segments before gameplay adjudication',()=>{
  for(const value of [{narration:'An unformatted reply.'},{narrationSegments:[]},
   {narrationSegments:[{kind:'dialogue',text:'“Hello.”'}]},
   {narrationSegments:[{kind:'dialogue',text:'“Hello.”',speakerRole:'X'.repeat(71)}]},
   {narrationSegments:[{kind:'narration',text:'  Space  '}]}])
    expect(()=>parse(JSON.stringify(value))).toThrow();
 });
});
