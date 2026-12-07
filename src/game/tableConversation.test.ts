import {beforeEach,describe,expect,it,vi} from 'vitest';
import {readTableConversation,readTablePlan,saveTableConversation,sanitizeTableConversation,tableStorageKey} from './tableConversation';

const values=new Map<string,string>();
beforeEach(()=>{
 values.clear();
 vi.stubGlobal('localStorage',{getItem:(key:string)=>values.get(key)??null,setItem:(key:string,value:string)=>{values.set(key,value);}});
});
describe('out of character table storage',()=>{
 it('keeps table history and a strategy separate for each campaign',()=>{
  saveTableConversation('campaign-a',{messages:[{id:'1',kind:'user',speaker:'You',text:'Should we sneak in?'}],plan:'Sneak in; fighter waits outside'});
  expect(readTablePlan('campaign-a')).toContain('fighter');
  expect(readTableConversation('campaign-b')).toEqual({messages:[],plan:''});
  expect(values.has(tableStorageKey('campaign-a'))).toBe(true);
 });
 it('sanitizes corrupt messages and caps oversized history and plan',()=>{
  const history=Array.from({length:90},(_,i)=>({id:String(i),kind:'dm',speaker:'DM',text:'x'}));
  const clean=sanitizeTableConversation({messages:[{kind:'server',speaker:'Unknown',text:'bad'},...history],plan:'z'.repeat(900)});
  expect(clean.messages).toHaveLength(80);
  expect(clean.messages[0].id).toBe('10');
  expect(clean.plan).toHaveLength(500);
 });
 it('recovers from invalid stored JSON',()=>{
  values.set(tableStorageKey('campaign-a'),'{not-json');
  expect(readTableConversation('campaign-a')).toEqual({messages:[],plan:''});
 });
});
