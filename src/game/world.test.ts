import { describe, expect, it } from 'vitest';
import { emptyWorld, mergeWorld, normalizeWorld } from './world';
describe('structured world memory', () => {
  it('keeps NPC identity while updating relationship', () => {
    const first = mergeWorld(emptyWorld(), { npcs: [{ name: 'Mira Thorn', role: 'Innkeeper', location: 'Black Kettle Inn', relationship: 'neutral', notes: ['Knows Seln'] }] });
    const next = mergeWorld(first, { npcs: [{ name: 'Mira Thorn', relationship: 'friendly', notes: ['Offered shelter'] }] });
    expect(next.npcs).toHaveLength(1);
    expect(next.npcs[0].role).toBe('Innkeeper');
    expect(next.npcs[0].relationship).toBe('friendly');
    expect(next.npcs[0].notes).toHaveLength(2);
  });
  it('does not reopen a completed or failed remembered quest when the DM repeats it', () => {
    for (const status of ['completed','failed'] as const) {
      const established = mergeWorld(emptyWorld(), { quests: [
        {title:'Bridge Accord',status,objective:'Reach the river',notes:['Resolved with Mira']}
      ] });
      const replayed = mergeWorld(established, {quests:[
        {title:'Bridge Accord',objective:'Ask Mira about the bridge'}
      ]});
      expect(replayed.quests).toHaveLength(1);
      expect(replayed.quests[0].status).toBe(status);
      expect(replayed.quests[0].notes).toEqual(['Resolved with Mira']);
    }
  });
  it('records a legitimate open-to-completed change without replaying an obsolete open status', () => {
    const open = mergeWorld(emptyWorld(), {quests:[{title:'Bridge Accord',status:'open',objective:'Meet Mira'}]});
    const closed = mergeWorld(open, {quests:[{title:'Bridge Accord',status:'completed',notes:['Mira signed the agreement']}]});
    expect(closed.quests).toHaveLength(1);
    expect(closed.quests[0].status).toBe('completed');
    expect(mergeWorld(closed, {quests:[{title:'Bridge Accord',status:'open'}]}).quests[0].status).toBe('completed');
  });
  it('keeps rumor separate from confirmed fact', () => {
    const state = mergeWorld(emptyWorld(), { clues: [{ text: 'The keep is haunted', evidence: 'rumor', source: 'Guard' }] });
    expect(state.clues[0].evidence).toBe('rumor');
  });
  it('rejects unknown statuses and sanitizes malformed records', () => {
    const state = normalizeWorld({ quests: [{ title: 'Find Seln', status: 'invented', objective: 'Ask at the inn' }], npcs: [null] });
    expect(state.quests[0].status).toBe('open');
    expect(state.npcs).toHaveLength(0);
  });
});
describe('persistent NPC independent skill bonuses',()=>{
 it('bounds discovery modifiers, keeps the first established values and preserves older NPC saves',()=>{
  let world=mergeWorld(emptyWorld(),{npcs:[{name:'Mara Vell',role:'Guide',location:'Quarry',
   skillBonuses:{Perception:3,Investigation:5,Athletics:100}}]});
  expect(world.npcs[0].skillBonuses).toEqual({Perception:3,Investigation:5});
  expect(normalizeWorld(JSON.parse(JSON.stringify(world)))).toEqual(world);
  world=mergeWorld(world,{npcs:[{name:'Mara Vell',relationship:'Friendly',
   skillBonuses:{Perception:12,Investigation:12}}]});
  expect(world.npcs[0].relationship).toBe('Friendly');
  expect(world.npcs[0].skillBonuses).toEqual({Perception:3,Investigation:5});
  expect(normalizeWorld({npcs:[{name:'Old Scout',role:'Guide'}]}).npcs[0].skillBonuses).toBeUndefined();
  expect(normalizeWorld({npcs:[{name:'Untrained',skillBonuses:{Perception:30,Investigation:-8}}]}).npcs[0].skillBonuses).toBeUndefined();
 });
});

it('retains early NPC identity and clue evidence across more than sixty later discoveries',()=>{
 let world=mergeWorld(emptyWorld(),{npcs:[{name:'Mira Thorn',role:'Innkeeper',location:'Dasahi'}],clues:[{text:'The harbor ledger is hidden',evidence:'confirmed',source:'Mira'}]});
 for(let i=0;i<65;i++)world=mergeWorld(world,{npcs:[{name:'Traveler '+i,role:'Traveler'}],clues:[{text:'Clue '+i,evidence:'reported'}]});
 expect(world.npcs).toHaveLength(66);expect(world.clues).toHaveLength(66);
 const loaded=normalizeWorld(JSON.parse(JSON.stringify(world)));
 expect(mergeWorld(loaded,{npcs:[{name:'Mira Thorn',relationship:'friendly'}]}).npcs[0]).toMatchObject({id:'mira-thorn',role:'Innkeeper',relationship:'friendly'});
 expect(loaded.clues[0].evidence).toBe('confirmed');
});
