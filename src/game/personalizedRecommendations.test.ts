import {describe,it,expect,vi,afterEach} from 'vitest';
import {newCampaign} from './campaign';
import {personalizeRecommendation} from './personalizedRecommendations';
afterEach(()=>{vi.unstubAllGlobals()});
const base={stars:1 as const,reason:'A useful existing build match.'};
describe('preference-aware existing recommendations',()=>{
 it('never promotes unsupported equipment or magic items',()=>{
  const c=newCampaign('test');c.characterBuild={id:'x',playstyle:{interests:['Treasure hunting'],ambitions:'Relics',tone:'balanced',boundaries:''}} as typeof c.characterBuild;
  expect(personalizeRecommendation(c,'Gloves of Thievery',null,'magic')).toBeNull();
 });
 it('preserves legacy build-fit when no player preferences are saved',()=>{
  const c=newCampaign('test');
  expect(personalizeRecommendation(c,'Rope',base,'equipment')).toEqual(base);
 });
 it('explains matching interests but never exceeds three stars or leaks boundaries',()=>{
  const c=newCampaign('test');c.characterBuild={id:'x',playstyle:{interests:['Exploration'],ambitions:'',tone:'dark',boundaries:'No violence'}} as typeof c.characterBuild;
  const got=personalizeRecommendation(c,'Rope',base,'equipment')!;
  expect(got.stars).toBe(2);
  expect(got.reason).toContain('exploration and travel');
  expect(got.reason).not.toContain('No violence');
  expect(personalizeRecommendation(c,'Rope',{...base,stars:3},'equipment')?.stars).toBe(3);
 });
 it('responds to changed saved preferences without changing equipment or loot',()=>{
  const c=newCampaign('test');c.characterBuild={id:'x',playstyle:{interests:['Mysteries'],ambitions:'',tone:'balanced',boundaries:''}} as typeof c.characterBuild;
  expect(personalizeRecommendation(c,'Rope',base,'equipment')).toEqual(base);
  c.characterBuild!.playstyle={interests:['Exploration'],ambitions:'',tone:'balanced',boundaries:''};
  expect(personalizeRecommendation(c,'Rope',base,'equipment')?.stars).toBe(2);
 });
});
