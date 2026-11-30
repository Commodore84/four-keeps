import {describe,it,expect} from 'vitest';
import {newCampaign,isCampaign} from './campaign';
import {establishStartingParty,DEFAULT_PARTY_PROFILES} from './startingParty';
import {validPartyAllies,setPartyAllyTemperament} from './partyAllies';

const campaign=()=>newCampaign('Starting party','starting-party-test','2026-11-29T00:00:00.000Z');
describe('initial NPC party construction',()=>{
 it('preserves the original recruit-during-play campaign option',()=>{
  const c=campaign();
  expect(establishStartingParty(c,'recruit-later')).toBe(c);
 });
 it('creates three distinct, saved, DM-controlled companions with varied classes',()=>{
  const first=establishStartingParty(campaign(),'dm-generated');
  const second=establishStartingParty(campaign(),'dm-generated');
  expect(first.partyAllies).toHaveLength(3);
  expect(first.partyAllies).toEqual(second.partyAllies);
  expect(first.partyAllies!.every(a=>a.active&&a.level===1&&a.temperamentMode==='dm')).toBe(true);
  expect(new Set(first.partyAllies?.map(a=>a.classId)).size).toBe(3);
  expect(first.world?.npcs).toHaveLength(3);
  expect(first.world?.npcs.every(n=>n.notes.some(v=>v.startsWith('Personality at introduction: ')))).toBe(true);
  expect(validPartyAllies(first.partyAllies)).toBe(true);
  expect(isCampaign(JSON.parse(JSON.stringify(first)))).toBe(true);
  expect(()=>establishStartingParty(first,'dm-generated')).toThrow('before recruitment');
 });
 it('permits one or two disposable NPC profiles without changing the three-companion campaign limit',()=>{
  for(const n of [0,1,2,3]){
   const c=establishStartingParty(campaign(),'dm-generated',DEFAULT_PARTY_PROFILES,n);
   expect(c.partyAllies??[]).toHaveLength(n);
   expect(isCampaign(JSON.parse(JSON.stringify(c)))).toBe(true);
  }
  expect(()=>establishStartingParty(campaign(),'dm-generated',DEFAULT_PARTY_PROFILES,-1)).toThrow();
  expect(()=>establishStartingParty(campaign(),'dm-generated',DEFAULT_PARTY_PROFILES,4)).toThrow();
 });
 it('supports three independent role/style preferences without class stat bonuses',()=>{
  const profiles=[
   {role:'defender' as const,approach:'cautious' as const},
   {role:'support' as const,approach:'reactive' as const},
   {role:'controller' as const,approach:'improvisational' as const}
  ];
  const c=establishStartingParty(campaign(),'custom',profiles);
  expect(c.partyAllies?.map(a=>a.preferredRole)).toEqual(['defender','support','controller']);
  expect(c.partyAllies?.map(a=>a.temperamentMode)).toEqual(['custom','custom','custom']);
  expect(c.partyAllies?.[0].temperament?.risk).toBe(15);
  expect(c.partyAllies?.[1].temperament?.proactive).toBe(20);
  expect(c.partyAllies?.[2].temperament?.risk).toBe(70);
  expect(isCampaign(JSON.parse(JSON.stringify(c)))).toBe(true);
  const first=c.partyAllies![0];
  const adjusted=setPartyAllyTemperament(c,first.id,'custom',{proactive:100,risk:100,independent:100});
  expect(adjusted.partyAllies![0].maxHp).toBe(first.maxHp);
  expect(adjusted.partyAllies![0].profile).toBe(first.profile);
  expect(()=>establishStartingParty(campaign(),'custom',DEFAULT_PARTY_PROFILES.slice(0,2))).toThrow();
  expect(()=>establishStartingParty(campaign(),'custom',[...profiles.slice(0,2),{role:'nonsense' as never,approach:'dm'}])).toThrow();
 });
});
