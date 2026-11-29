import {describe,it,expect} from 'vitest';
import {NPC_CLASS_IDS} from './npcClassKits';
import {NPC_SUBCLASSES,npcSubclassForClass,validNpcSubclass} from './npcSubclasses';
describe('Level-three NPC subclass integrity',()=>{
 it('provides one explicitly pending 2024 subclass for each class without falsely claiming automation',()=>{
  expect(NPC_SUBCLASSES).toHaveLength(12);
  for(const cls of NPC_CLASS_IDS){
   const choices=npcSubclassForClass(cls);
   expect(choices).toHaveLength(1);
   expect(validNpcSubclass(cls,3,choices[0].id)).toBe(true);
   expect(Array.isArray(choices[0].automated)).toBe(true);
   expect(choices[0].pending.length).toBeGreaterThan(0);
   expect(validNpcSubclass(cls,2,choices[0].id)).toBe(false);
  }
 });
 it('rejects subclass selections belonging to other classes',()=>{
  expect(validNpcSubclass('fighter',3,'thief')).toBe(false);
  expect(validNpcSubclass('fighter',3,'champion')).toBe(true);
  expect(validNpcSubclass('fighter',3,'invented')).toBe(false);
 });
});
