import {describe,it,expect} from 'vitest';
import {newCampaign} from './campaign';
import {OPENING_INTENT,openingPaletteForCampaign,openingIntentForCampaign,prepareAdventureOpening,commitAdventureOpening,needsAdventureOpening,prepareAdventureAction,commitAdventureAction,adventureMemory,pauseAdventureForClarification,answerAdventureClarification} from './adventureOrchestrator';

describe('AI adventure opening orchestration',()=>{
 it('grounds imported campaign opening in Dasahi without moving a legacy campaign',()=>{
  const imported={...newCampaign('imported'),location:'Dasahi',characterBuild:{} as ReturnType<typeof newCampaign>['characterBuild']};
  const opening=openingIntentForCampaign(imported);
  expect(opening).toContain('Dasahi');
  expect(opening).toContain('Anchamida');
  expect(opening).toContain('public waterfront by boat');
  expect(opening).toContain('structured mapAction');
  expect(opening).not.toContain('Frontier Village');
  const legacy={...newCampaign('legacy'),location:'Frontier Village'};
  expect(openingIntentForCampaign(legacy)).toContain('Frontier Village');
  expect(openingIntentForCampaign(legacy)).not.toContain('Dasahi');
 });

 it('gives distinct stable creative seeds to new campaigns without changing world state',()=>{
   const first=newCampaign('Start','new-campaign-a');
   const second=newCampaign('Start','new-campaign-b');
   expect(openingPaletteForCampaign(first).sessionKey).not.toBe(openingPaletteForCampaign(second).sessionKey);
   expect(openingPaletteForCampaign(first)).toEqual(openingPaletteForCampaign(first));
   expect(openingIntentForCampaign(first)).not.toEqual(openingIntentForCampaign(second));
   expect(first.world).toEqual(second.world);
 });
 it('starts at the docks without an instant shop encounter or mandatory tutorial',()=>{
  expect(OPENING_INTENT).toContain('JUST DISEMBARKED');
  expect(OPENING_INTENT).toContain('shops are in distinct districts'.replace('shops','Shops'));
  expect(OPENING_INTENT).toContain('do not place a named general store');
  expect(OPENING_INTENT).toContain('do not deliver a repeated three-item quest menu');
  expect(OPENING_INTENT).toContain('3–5 short mobile-friendly paragraphs');
 });
  const make=()=>({...newCampaign('Journey','opening-test','2026-01-01T00:00:00Z'),characterIdentity:{name:'Aster',speciesId:'human',backgroundId:'sage',classId:'wizard',draftId:'draft',pronouns:'',appearance:'',personality:'',backstory:''}});
  it('retains sensory grounding and player agency',()=>{
    expect(OPENING_INTENT).toContain('sensory details');
    expect(OPENING_INTENT).toContain('saved starting location');
    expect(OPENING_INTENT).toContain('do not decide the character walks');
    expect(OPENING_INTENT).toContain('open view of the waterfront');
  });
  it('starts a compatible authored session without modifying the player character',()=>{
    const c=make(),next=prepareAdventureOpening(c);
    expect(next.character).toEqual(c.character);
    expect(next.adventureSession?.site).toBe('frontier');
    expect(needsAdventureOpening(next)).toBe(true);
    expect(prepareAdventureOpening(next)).toBe(next);
  });
  it('commits exactly one DM opening and supports resume',()=>{
    const c=prepareAdventureOpening(make());
    const opened=commitAdventureOpening(c,'A bell rings from the old road.');
    expect(opened.journal.filter(e=>e.id==='opening-test-dm-opening')).toHaveLength(1);
    expect(commitAdventureOpening(opened,'A different opening')).toBe(opened);
    const restored=JSON.parse(JSON.stringify(opened));
    expect(needsAdventureOpening(restored)).toBe(false);
    expect(commitAdventureOpening(restored,'A regenerated scene').journal).toEqual(restored.journal);
    expect(restored.journal.find((e:{id:string})=>e.id==='opening-test-dm-opening').text).toBe('A bell rings from the old road.');

    expect(needsAdventureOpening(opened)).toBe(false);
  });
  it('rejects an empty or unstarted opening',()=>{
    expect(()=>commitAdventureOpening(make(),'Hello')).toThrow();
    expect(()=>commitAdventureOpening(prepareAdventureOpening(make()),'  ')).toThrow();
  });
});

describe('persistent AI adventure actions',()=>{
  const campaign=()=>prepareAdventureOpening({...newCampaign('Journey','action-test','2026-01-01T00:00:00Z'),characterIdentity:{name:'Aster',speciesId:'human',backgroundId:'sage',classId:'wizard',draftId:'draft',pronouns:'',appearance:'',personality:'',backstory:''}});
  it('persists pending intent and retries the same ID without duplicate turns',()=>{
    const pending=prepareAdventureAction(campaign(),'I ask the guard about the bell','turn-1');
    expect(prepareAdventureAction(pending,'I ask the guard about the bell','turn-1')).toBe(pending);
    expect(()=>prepareAdventureAction(pending,'Another action','turn-2')).toThrow();
    const committed=commitAdventureAction(pending,'turn-1','The guard lowers his voice.');
    expect(committed.pendingAdventureAction).toBeUndefined();
    expect(committed.journal.filter(e=>e.id.startsWith('turn-1'))).toHaveLength(2);
    expect(commitAdventureAction(committed,'turn-1','Duplicate')).toBe(committed);
    expect(()=>commitAdventureAction(pending,'other-id','Stale')).toThrow();
  });
  it('keeps an action pending through a DM question and the player answer',()=>{
    const pending=prepareAdventureAction(campaign(),'I look at the store','turn-clarify');
    const asked=pauseAdventureForClarification(pending,'turn-clarify','Which store?');
    const answered=answerAdventureClarification(asked,'The dockside general store');
    expect(answered.pendingAdventureAction?.id).toBe('turn-clarify');
    expect(answered.pendingClarification?.answer).toBe('The dockside general store');
    const followup=pauseAdventureForClarification({...answered,pendingClarification:undefined},'turn-clarify','Do you want to browse?');
    expect(followup.pendingClarification?.question).toBe('Do you want to browse?');
    expect(followup.pendingAdventureAction?.id).toBe('turn-clarify');
    const resolved=commitAdventureAction(answerAdventureClarification(followup,'Yes'),'turn-clarify','The merchant opens the shelves.');
    expect(resolved.pendingAdventureAction).toBeUndefined();
    expect(resolved.journal.filter(e=>e.id.startsWith('turn-clarify'))).toHaveLength(6);
    expect(resolved.journal.filter(e=>e.id.startsWith('turn-clarify')).map(e=>e.text)).toEqual(['I look at the store','Which store?','The dockside general store','Do you want to browse?','Yes','The merchant opens the shelves.']);
    expect(resolved.journal.filter(e=>e.text==='I look at the store')).toHaveLength(1);
  });
  it('remembers structured NPCs and reported clues without upgrading their certainty',()=>{
    const pending=prepareAdventureAction(campaign(),'Who was here?','turn-3');
    const done=commitAdventureAction(pending,'turn-3','A witness saw a figure.',undefined,['A bell rang at dusk'],{
      npcs:[{name:'Mira',role:'Guard',location:'Frontier Village',relationship:'neutral',notes:['Knows the road']}],
      clues:[{text:'A hooded figure was seen',evidence:'reported',source:'Mira'}]
    });
    expect(adventureMemory(done).npcs[0].name).toBe('Mira');
    expect(adventureMemory(done).clues[0].evidence).toBe('reported');
    expect(adventureMemory(done).establishedFacts).toContain('A bell rang at dusk');
  });
});
