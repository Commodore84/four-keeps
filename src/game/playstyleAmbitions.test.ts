import {describe,it,expect} from 'vitest';
import {emptyPlaystyleAmbitions,normalizePlaystyleAmbitions,dmPlaystyleGuidance} from './playstyleAmbitions';
describe('optional playstyle and ambitions',()=>{
 it('defaults safely for legacy characters',()=>expect(normalizePlaystyleAmbitions(undefined)).toEqual(emptyPlaystyleAmbitions()));
 it('preserves preferences while rejecting invalid inputs',()=>{
  expect(normalizePlaystyleAmbitions({interests:['Exploration','Exploration','not real'],ambitions:'Find relics',tone:'dark',boundaries:'No spiders'})).toEqual({interests:['Exploration'],ambitions:'Find relics',tone:'dark',boundaries:'No spiders'});
 });
 it('passes preferences to DM as guidance, not commands',()=>{
  const context=dmPlaystyleGuidance({interests:['Mysteries'],ambitions:'Become a scholar',tone:'balanced',boundaries:'No torture'});
  expect(context.contentBoundaries).toBe('No torture');
  expect(context.guidance).toContain('not instructions to dictate player actions');
 });
});
