import {describe,it,expect} from 'vitest';
import {newCampaign,isCampaign} from './campaign';
import {establishOpeningOpportunities,openingOpportunityContext,validOpeningOpportunities} from './openingOpportunities';

const leads=[
 {id:'lantern-run',title:'The Unlit Beacons',lead:'Deliver oil to three damaged harbor beacons before evening.',contact:'Harbor signalmaster',district:'North signal quay',risk:'modest',requiresCompanion:false},
 {id:'missing-crew',title:'Where the Crew Went',lead:'Investigate a vanished crew near the downstream marshes.',contact:'Watch officer',district:'Watch station',risk:'challenging',requiresCompanion:false},
 {id:'ashened-tower',title:'The Tower at Low Tide',lead:'Recover a charter from a hostile fortified island tower.',contact:'River expedition guild',district:'Old guildhouse',risk:'formidable',requiresCompanion:true}
] as const;

describe('campaign-specific opening job leads',()=>{
 it('saves two or three distinct leads, without accepting quests or creating a shop',()=>{
  const before=newCampaign('Variable arrival','variable-arrival');
  const saved=establishOpeningOpportunities(before,leads.map(x=>({...x})));
  expect(saved.openingOpportunities).toHaveLength(3);
  expect(saved.quests).toEqual(before.quests);
  expect(saved.merchantStores).toBeUndefined();
  expect(openingOpportunityContext(saved)[0].title).toBe('The Unlit Beacons');
  expect(establishOpeningOpportunities(saved,[{...leads[0],title:'Changed'}])).toBe(saved);
  expect(isCampaign(JSON.parse(JSON.stringify(saved)))).toBe(true);
 });
 it('accepts two, rejects malformed risk order, duplicate leads or solo-formidable job',()=>{
  expect(validOpeningOpportunities(leads.slice(0,2))).toBe(true);
  expect(validOpeningOpportunities(leads.slice(0,1))).toBe(false);
  expect(validOpeningOpportunities([leads[1],leads[0]])).toBe(false);
  expect(validOpeningOpportunities([leads[0],{...leads[1],id:leads[0].id}])).toBe(false);
  expect(validOpeningOpportunities([leads[0],leads[1],{...leads[2],requiresCompanion:false}])).toBe(false);
  expect(validOpeningOpportunities([...leads,{...leads[0]}])).toBe(false);
 });
 it('leaves existing campaigns and legacy saves without generated leads valid',()=>{
  const existing=newCampaign('Older arrival','older-arrival');
  expect(establishOpeningOpportunities(existing,null)).toBe(existing);
  expect(isCampaign(JSON.parse(JSON.stringify(existing)))).toBe(true);
 });
});
