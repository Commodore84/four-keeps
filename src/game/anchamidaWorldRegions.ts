/**
 * Four Keeps world-map regional footprints.
 *
 * Positions are percentages of the approved 4:3 world artwork. A region's
 * square percentage footprint represents a 4:3 crop in actual pixels.
 * Regional footprints are intentionally allowed to overlap.
 *
 * This is DM/developer geography data, NOT player discovery state.
 * Only an asset-backed region is interactive on the world map.
 */
export type WorldRegionId =
  | 'frostmere-highlands' | 'northern-foothills' | 'northeastern-bay'
  | 'shadowsong-forest' | 'thalen-riverlands' | 'eastern-frontier'
  | 'eastern-desert' | 'southern-wetlands' | 'southern-uplands'
  | 'southwest-coast' | 'southeastern-coast' | 'ember-isle';

export type WorldRegion = {
  id: WorldRegionId;
  name: string;
  /** top-left X, top-left Y, width, height (% of source 4:3 image). */
  bounds: {left: number; top: number; width: number; height: number};
  /** Future image, undefined until art is approved and bundled. */
  artwork?: string;
  /** Descriptive anchors; gameplay discovery is resolved separately. */
  landmarks: readonly string[];
  hiddenSites?: readonly string[];
};

/** Planning draft: footprints may be refined without changing world-point GPS. */
export const ANCHAMIDA_WORLD_REGIONS: readonly WorldRegion[] = [
  {id:'frostmere-highlands',name:'Frostmere Highlands',
   bounds:{left:29,top:10,width:25,height:25},artwork:'/frostmere-highlands.webp?v=1448-20261206',
   landmarks:['Ancolo','Frostmere Lake','Frostmere Pass','Shattered Observatory']},
  {id:'northern-foothills',name:'Northern Foothills',
   bounds:{left:8,top:13,width:29,height:29},artwork:'/northern-foothills.webp?v=1448-20261206',
   landmarks:['Frostpine Watch','Rimewatch','Northwest Highlands']},
  {id:'northeastern-bay',name:'Northeastern Bay',
   bounds:{left:70,top:11,width:29,height:29},artwork:'/northeastern-bay.webp?v=1448-20261206',
   landmarks:['Northeastern Bay','Eastern Dry Highlands'],hiddenSites:['Sunken City','Sunken Grotto']},
  {id:'shadowsong-forest',name:'Shadowsong Forest',
   bounds:{left:7,top:34,width:34,height:34},artwork:'/shadowsong-forest.webp?v=1448-20261206',
   landmarks:['Miwillia','Stoneveil Falls','Elderroot Circle','Briar Hollow'],hiddenSites:['Whispering Vault']},
  {id:'thalen-riverlands',name:'Thalen Riverlands',
   bounds:{left:35,top:34,width:35,height:35},artwork:'/thalen-riverlands.webp?v=1448-20261206',
   landmarks:['Thalen Market','Old Willow Bridge','River Confluence','Greenreach Plains']},
  {id:'eastern-frontier',name:'Eastern Frontier',
   bounds:{left:62,top:28,width:29,height:29},artwork:'/eastern-frontier.webp?v=1448-20261206',
   landmarks:['Chasha’r','Cinderwatch','Eastern River']},
  {id:'eastern-desert',name:'Eastern Desert',
   bounds:{left:69,top:43,width:30,height:30},artwork:'/eastern-desert.webp?v=1448-20261206',
   landmarks:['Sunscar Mesa','Oasis of Veils','Dustmere Outpost'],hiddenSites:['Lost Caravan']},
  {id:'southern-wetlands',name:'Southern Wetlands',
   bounds:{left:35,top:56,width:29,height:29},artwork:'/southern-wetlands.webp?v=1448-20261206',
   landmarks:['Southern Wetlands','Marshlight Ford'],hiddenSites:['Mistfen Refuge']},
  {id:'southern-uplands',name:'Southern Uplands',
   bounds:{left:48,top:66,width:31,height:31},artwork:'/southern-uplands.webp?v=1448-20261206',
   landmarks:['Stagstone','Fallen Keep','Southern Hill Fort']},
  {id:'southwest-coast',name:'Southwest Coast',
   bounds:{left:12,top:65,width:34,height:34},artwork:'/southwest-coast.webp?v=1448-20261206',
   landmarks:['Dasahi','Whitecap Harbor','Sapphire Beacon','Southwestern Harbor']},
  {id:'southeastern-coast',name:'Southeastern Coast',
   bounds:{left:66,top:66,width:30,height:30},artwork:'/southeastern-coast.webp?v=1448-20261206',
   landmarks:['Eastern Coastal Settlement','Southern Ridge']},
  {id:'ember-isle',name:'Ember Isle',
   bounds:{left:75,top:73,width:24,height:24},artwork:'/ember-isle.webp?v=1448-20261206',
   landmarks:['Volcanic Island','Volcano']},
] as const;

export function worldRegionById(id: WorldRegionId): WorldRegion {
  const region=ANCHAMIDA_WORLD_REGIONS.find(region=>region.id===id);
  if(!region)throw new Error('Unknown Four Keeps world region: '+id);
  return region;
}

export function regionContains(region: WorldRegion,x:number,y:number): boolean {
  const {left,top,width,height}=region.bounds;
  return x>=left&&x<=left+width&&y>=top&&y<=top+height;
}

/** Only approved illustrated regions are selectable, avoiding dead-end taps. */
export function selectableWorldRegions(): WorldRegion[] {
  return ANCHAMIDA_WORLD_REGIONS.filter(region=>Boolean(region.artwork));
}

/** All 12 regions are known to the DM, but a regional illustration is optional. */
export function regionsForWorldPoint(x:number,y:number): WorldRegion[] {
  return ANCHAMIDA_WORLD_REGIONS.filter(region=>regionContains(region,x,y));
}
