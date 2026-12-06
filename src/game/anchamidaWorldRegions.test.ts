import {describe,expect,it} from 'vitest';
import {ANCHAMIDA_WORLD_REGIONS,regionContains,regionsForWorldPoint,selectableWorldRegions,worldRegionById} from './anchamidaWorldRegions';

describe('Four Keeps regional footprint registry',()=>{
 it('defines twelve unique regions in 4:3 normalized artwork coordinates',()=>{
  expect(ANCHAMIDA_WORLD_REGIONS).toHaveLength(12);
  expect(new Set(ANCHAMIDA_WORLD_REGIONS.map(r=>r.id)).size).toBe(12);
  for(const {bounds} of ANCHAMIDA_WORLD_REGIONS){
   expect(bounds.width).toBe(bounds.height);
   expect(bounds.left).toBeGreaterThanOrEqual(0);
   expect(bounds.top).toBeGreaterThanOrEqual(0);
   expect(bounds.left+bounds.width).toBeLessThanOrEqual(100);
   expect(bounds.top+bounds.height).toBeLessThanOrEqual(100);
  }
 });
 it('only opens map assets that have actually been approved',()=>{
  expect(selectableWorldRegions().map(r=>r.id)).toEqual(['frostmere-highlands','northern-foothills','northeastern-bay','shadowsong-forest','thalen-riverlands','eastern-frontier','eastern-desert','southern-wetlands','southern-uplands','southwest-coast','southeastern-coast','ember-isle']);
  expect(worldRegionById('frostmere-highlands').artwork).toBe('/frostmere-highlands.webp?v=1448-20261206');
  expect(worldRegionById('shadowsong-forest').artwork).toBe('/shadowsong-forest.webp?v=1448-20261206');
  expect(worldRegionById('southwest-coast').artwork).toBe('/southwest-coast.webp?v=1448-20261206');
  expect(worldRegionById('eastern-frontier').artwork).toBe('/eastern-frontier.webp?v=1448-20261206');
  expect(worldRegionById('northern-foothills').artwork).toBe('/northern-foothills.webp?v=1448-20261206');
  expect(worldRegionById('northeastern-bay').artwork).toBe('/northeastern-bay.webp?v=1448-20261206');
  expect(worldRegionById('southern-wetlands').artwork).toBe('/southern-wetlands.webp?v=1448-20261206');
  expect(worldRegionById('thalen-riverlands').artwork).toBe('/thalen-riverlands.webp?v=1448-20261206');
  expect(worldRegionById('eastern-desert').artwork).toBe('/eastern-desert.webp?v=1448-20261206');
  expect(worldRegionById('southern-uplands').artwork).toBe('/southern-uplands.webp?v=1448-20261206');
  expect(worldRegionById('southeastern-coast').artwork).toBe('/southeastern-coast.webp?v=1448-20261206');
  expect(worldRegionById('ember-isle').artwork).toBe('/ember-isle.webp?v=1448-20261206');
 });
 it('aligns Ancolo and its northern alpine lake with Frostmere',()=>{
  const r=worldRegionById('frostmere-highlands');
  expect(regionContains(r,40.649,21.053)).toBe(true);
  expect(regionsForWorldPoint(40.649,21.053).some(r=>r.id==='frostmere-highlands')).toBe(true);
 });
 it('keeps hidden sites in DM registry without creating visible map markers',()=>{
  expect(worldRegionById('northeastern-bay').hiddenSites).toContain('Sunken City');
  expect(worldRegionById('eastern-desert').hiddenSites).toContain('Lost Caravan');
 });
});
