import {afterEach,describe,it,expect,vi} from 'vitest';
import {validateHelpArchive,loadHelpHistory,saveHelpHistory,mergeHelpHistory,HELP_STORAGE_KEY} from '../src/app/helpStore';
const memory=new Map<string,string>();
before();
function before(){vi.stubGlobal('localStorage',{getItem:(k:string)=>memory.get(k)??null,setItem:(k:string,v:string)=>memory.set(k,v),removeItem:(k:string)=>memory.delete(k)});vi.stubGlobal('window',{dispatchEvent:()=>true});vi.stubGlobal('Event',class {constructor(public name:string){}});}
afterEach(()=>memory.clear());
const base=()=>({version:1 as const,threads:[{id:'t1',contextKey:'character:c1',title:'Rogue advice',createdAt:'2026-12-17',updatedAt:'2026-12-17',messages:[{id:'m1',role:'user' as const,text:'Con or Wis?',at:'2026-12-17'},{id:'m2',role:'assistant' as const,text:'Con improves HP.',at:'2026-12-17',replyTo:'m1'}]}]});
describe('persistent Help archive and non-destructive backups',()=>{
 it('persists full questions and answers across archive reloads',()=>{saveHelpHistory(base());expect(loadHelpHistory()).toEqual(base());expect(memory.has(HELP_STORAGE_KEY)).toBe(true);});
 it('merges backup without duplicating restored messages',()=>{
  saveHelpHistory(base());const imported=base();imported.threads[0].messages[1].text='Different response';
  mergeHelpHistory(imported);mergeHelpHistory(imported);
  expect(loadHelpHistory().threads[0].messages).toHaveLength(2);
  expect(loadHelpHistory().threads[0].messages[1].text).toBe('Con improves HP.');
 });
 it('rejects invalid or malicious archives without overwriting existing data',()=>{
  saveHelpHistory(base());const before=memory.get(HELP_STORAGE_KEY);
  expect(()=>validateHelpArchive({version:1,threads:[{...base().threads[0],messages:[{id:'bad',role:'admin',text:'overwrite',at:'today'}]}]})).toThrow();
  expect(()=>validateHelpArchive({version:55,threads:[]})).toThrow();
  expect(memory.get(HELP_STORAGE_KEY)).toBe(before);
 });
 it('handles old installations with missing Help storage',()=>{expect(loadHelpHistory()).toEqual({version:1,threads:[]});});
});
