import {CatalogJumpNavigation} from './CatalogJumpNavigation';
import {Star} from 'lucide-react';
import type {Campaign} from '../game/campaign';
import {magicItemRecommendation} from '../game/magicRecommendations';
import {useEffect,useMemo,useRef,useState} from 'react';
import {Search,SlidersHorizontal,X} from 'lucide-react';
import {MAGIC_ITEMS,readMagicWishlist,writeMagicWishlist} from '../game/magicWishlist';
import {ALCHEMY_JUG_LIQUIDS,magicItemExtendedRules,magicItemUseDescription} from '../game/magicItemUseDescriptions';
const RARITY_STYLES:Record<string,string>={
 Common:'border-slate-400/50 bg-slate-500/15 text-slate-200',
 Uncommon:'border-green-500/50 bg-green-500/15 text-green-300',
 Rare:'border-blue-500/50 bg-blue-500/15 text-blue-300',
 'Very Rare':'border-purple-500/50 bg-purple-500/15 text-purple-300',
 Legendary:'border-orange-500/50 bg-orange-500/15 text-orange-300',
 Artifact:'border-red-500/50 bg-red-500/15 text-red-300',
 Varies:'border-white/30 bg-white/10 text-parchment',
};
export const isMultiVariantReference=(rarity:string)=>rarity.includes(',')||rarity.includes('Varies');
const rarityTier=(value:string)=>{
 if(value.includes(',')||value.includes('Varies'))return 'Varies';
 return ['Very Rare','Legendary','Uncommon','Common','Rare','Artifact'].find(tier=>value.startsWith(tier))??'Varies';
};
export const itemGroup=(category:string,name:string)=>{
 const c=category.toLowerCase(),n=name.toLowerCase();
 if(n.startsWith('rod of ')||n==='immovable rod')return 'Rods';
 if(n==='spell scroll')return 'Scrolls';
 if(c.includes('weapon'))return 'Weapons';
 if(c.includes('armor')||c.includes('shield'))return 'Armor and shields';
 if(c.includes('potion')||n.startsWith('potion '))return 'Potions';
 if(c.includes('scroll')||n.startsWith('spell scroll'))return 'Scrolls';
 if(c.includes('ring'))return 'Rings';
 if(c.includes('wand'))return 'Wands';
 if(c.includes('staff')||n.startsWith('staff '))return 'Staffs';
 if(c.includes('rod'))return 'Rods';
 if(n.includes('bag')||n.includes('backpack')||n.includes('portable hole'))return 'Storage and containers';
 if(/boots|cloak|gloves|gauntlets|hat|helm|robe|bracers|belt|amulet|necklace|periapt|brooch|circlet|goggles|slippers|horseshoes/.test(n))return 'Wearable wonders';
 if(/figurine|statue|apparatus|carpet|broom|boat|fortress|chariot|vehicle|saddle|feather token/.test(n))return 'Constructs, companions and transport';
 if(/manual|tome|book|deck|card|scrollcase/.test(n))return 'Books, decks and knowledge';
 if(/instrument|horn|drum|lyre|pipes|chime|bell|sending stones|spirit board/.test(n))return 'Musical and signaling items';
 if(/gem|stone|crystal|orb|bead|dust|powder|ioun|pearl|ruby/.test(n))return 'Gems, stones and magical substances';
 if(/cube|gate|portal|mirror|teleport|dimensional|shackle/.test(n))return 'Planar and dimensional items';
 if(/candle|lantern|lamp|light|torch/.test(n))return 'Light and illumination';
 return 'Other wondrous items';
};
export const itemSubgroup=(category:string,name:string)=>{
 const c=category.toLowerCase(),n=name.toLowerCase();
 if(n.startsWith('rod of ')||n==='immovable rod')return 'Magic rods';
 if(n==='spell scroll')return 'Spell scrolls';
 if(c.includes('weapon'))return /ammunition|arrow|bolt/.test(n)?'Ammunition':/bow|crossbow|sling|blowgun/.test(n)?'Ranged weapons':'Melee weapons';
 if(c.includes('armor')||c.includes('shield'))return c.includes('shield')?'Shields':'Armor';
 if(c.includes('potion')||n.startsWith('potion '))return /healing|vitality|restoration/.test(n)?'Healing and restoration':'Other potions';
 if(c.includes('scroll'))return 'Spell scrolls';
 if(c.includes('ring'))return 'Magic rings';
 if(c.includes('wand'))return 'Magic wands';
 if(c.includes('staff'))return 'Magic staffs';
 if(c.includes('rod'))return 'Magic rods';
 if(/bag|backpack|portable hole|quiver|chest|bottle|decanter|haversack|pouch|flask/.test(n))return 'Containers and storage';
 if(/boots|slippers|horseshoes/.test(n))return 'Footwear and movement';
 if(/cloak|robe|mantle|cape/.test(n))return 'Cloaks and robes';
 if(/gloves|gauntlets|bracers|belt/.test(n))return 'Gloves, bracers and belts';
 if(/hat|helm|headband|circlet|goggles|eyes/.test(n))return 'Headwear and vision';
 if(/amulet|necklace|periapt|medallion|brooch/.test(n))return 'Amulets and jewelry';
 if(/instrument|horn|drum|lyre|pipes/.test(n))return 'Musical instruments';
 if(/figurine|statue|stone|gem|orb|crystal/.test(n))return 'Figurines, stones and gems';
 if(/manual|tome|book|deck|card|spellbook|demonomicon/.test(n))return 'Books, decks and knowledge';
 if(/apparatus|carpet|broom|boat|chariot|vehicle|saddle|feather token/.test(n))return 'Travel and vehicles';
 if(/figurine|statue|fortress|guardian|golem/.test(n))return 'Companions and constructs';
 if(/cube|gate|portal|mirror|dimensional|shackle/.test(n))return 'Portals, barriers and dimensions';
 if(/dust|powder|bead|ioun/.test(n))return 'Magical powders and beads';
 if(/candle|lantern|lamp|torch|light/.test(n))return 'Light and illumination';
 if(/chime|bell/.test(n))return 'Signals and sound';
 if(/broom|carpet|wing|flight|flying/.test(n))return 'Flight and aerial travel';
 return 'Miscellaneous wondrous items';
};
export function MagicItemCompendium({campaignId,campaign,showDmRecommendations=true,onEditCharacter}:{campaignId:string|null;campaign?:Campaign|null;showDmRecommendations?:boolean;onEditCharacter?:()=>void}){
 const [wanted,setWanted]=useState<string[]>([]);
 const [tab,setTab]=useState<'all'|'wishlist'|'recommended'>('all');
 const [explainedPick,setExplainedPick]=useState<string|null>(null);
 const [search,setSearch]=useState('');
 const [searchOpen,setSearchOpen]=useState(false);
 const [filtersOpen,setFiltersOpen]=useState(false);
 const filtersRef=useRef<HTMLDivElement>(null);
 const [category,setCategory]=useState('All');
 const [rarity,setRarity]=useState('All');
 const [group,setGroup]=useState('All');
 useEffect(()=>setWanted(campaignId?readMagicWishlist(campaignId):[]),[campaignId]);
 useEffect(()=>{if(!showDmRecommendations&&tab==='recommended')setTab('all');},[showDmRecommendations,tab]);
 const recommendations=useMemo(()=>new Map(showDmRecommendations?MAGIC_ITEMS.map(item=>[item.id,magicItemRecommendation(campaign??null,item)] as const):[]),[campaign,showDmRecommendations]);
 const categories=useMemo(()=>['All',...new Set(MAGIC_ITEMS.map(item=>item.category))],[]);
 const groups=useMemo(()=>['All',...new Set(MAGIC_ITEMS.map(item=>itemGroup(item.category,item.name)))].sort((a,b)=>a==='All'?-1:b==='All'?1:a.localeCompare(b)),[]);
 const subgroups=useMemo(()=>['All',...new Set(MAGIC_ITEMS.filter(item=>(category==='All'||item.category===category)&&(group==='All'||itemGroup(item.category,item.name)===group)).map(item=>itemSubgroup(item.category,item.name)))].sort((a,b)=>a==='All'?-1:b==='All'?1:a.localeCompare(b)),[category,group]);
 const [subgroup,setSubgroup]=useState('All');
 const rarities=['All','Common','Uncommon','Rare','Very Rare','Legendary','Artifact','Varies'];
 const filtered=MAGIC_ITEMS.filter(item=>(tab==='all'||tab==='wishlist'&&wanted.includes(item.id)||tab==='recommended'&&showDmRecommendations&&Boolean(recommendations.get(item.id)))&&(category==='All'||item.category===category)&&(group==='All'||itemGroup(item.category,item.name)===group)&&(subgroup==='All'||itemSubgroup(item.category,item.name)===subgroup)&&(rarity==='All'||rarityTier(item.rarity)===rarity)&&item.name.toLowerCase().includes(search.trim().toLowerCase())).sort((a,b)=>itemGroup(a.category,a.name).localeCompare(itemGroup(b.category,b.name))||itemSubgroup(a.category,a.name).localeCompare(itemSubgroup(b.category,b.name))||(tab==='recommended'?(recommendations.get(b.id)?.stars??0)-(recommendations.get(a.id)?.stars??0):0)||a.name.localeCompare(b.name));
 const activeFilterCount=[category,rarity,group,subgroup].filter(value=>value!=='All').length;
 const activeGroups=[...new Set(filtered.map(item=>itemGroup(item.category,item.name)))];
 const activeSubgroups=[...new Set(filtered.map(item=>itemGroup(item.category,item.name)+'|'+itemSubgroup(item.category,item.name)))];
 const openFilters=()=>{
  setFiltersOpen(true);
  requestAnimationFrame(()=>filtersRef.current?.scrollIntoView({behavior:'smooth',block:'start'}));
 };
 function toggle(id:string){
  if(!campaignId||MAGIC_ITEMS.some(item=>item.id===id&&isMultiVariantReference(item.rarity)))return;
  const next=wanted.includes(id)?wanted.filter(item=>item!==id):[...wanted,id];
  try {writeMagicWishlist(campaignId,next);setWanted(next);}catch{ /* Storage unavailable; do not claim a saved favorite. */ }
 }
 return <section aria-label="Magic Item Compendium" className="space-y-4 pt-6">
  <h2 className="font-serif text-2xl text-gold">Magic Items</h2>
  <p className="text-sm text-parchment/75">Browse 2024 magic items and mark items you'd like to find. Your choices may inform future DM rewards; they never guarantee an item.</p>
  {showDmRecommendations&&campaign?.characterIdentity&&<div className="flex flex-wrap items-center justify-between gap-2"><p className="text-xs text-parchment/65">Stars reflect build fit and saved ambitions, not rarity or availability. Magic items are future goals, never automatic rewards. Tap stars to see why.</p>{onEditCharacter&&<button type="button" onClick={onEditCharacter} className="rounded border border-gold/40 px-3 py-2 text-xs text-gold">Edit character ambitions</button>}</div>}
  {!campaignId&&<p className="rounded-lg border border-gold/30 p-3 text-sm">Open a campaign to save a wish list.</p>}
  <div aria-label="Magic item floating controls" className="sticky top-0 z-30 -mx-5 !mt-0 space-y-1 border-b border-gold/30 bg-ink px-5 py-2 shadow-lg">
   <div className="flex items-center gap-1" aria-label="Magic item display options">
    <div className="flex min-w-0 flex-1 gap-1" role="group" aria-label="Browse magic items">
     <button type="button" aria-label="Browse All" onClick={()=>setTab('all')} aria-pressed={tab==='all'} className={'min-h-10 min-w-0 shrink-0 rounded-md border px-2 text-xs '+(tab==='all'?'border-gold bg-gold/15 text-gold':'border-white/25 text-parchment')}>All</button>
     <button type="button" onClick={()=>setTab('wishlist')} aria-pressed={tab==='wishlist'} className={'min-h-10 min-w-0 shrink-0 rounded-md border px-2 text-xs '+(tab==='wishlist'?'border-gold bg-gold/15 text-gold':'border-white/25 text-parchment')}>Wish List ({wanted.length})</button>
     {showDmRecommendations&&campaign?.characterIdentity&&<button type="button" onClick={()=>setTab('recommended')} aria-pressed={tab==='recommended'} className={'min-h-10 min-w-0 truncate rounded-md border px-2 text-xs '+(tab==='recommended'?'border-gold bg-gold/15 text-gold':'border-white/25 text-parchment')}>Recommended</button>}
    </div>
    <button type="button" aria-label={searchOpen?'Collapse magic item search':'Expand magic item search'} aria-expanded={searchOpen} onClick={()=>setSearchOpen(value=>!value)} className={'relative flex h-10 w-10 shrink-0 items-center justify-center rounded-md border '+(search||searchOpen?'border-gold text-gold':'border-white/25 text-parchment')}><Search size={18}/>{search&&!searchOpen&&<span className="absolute right-1 top-1 h-1.5 w-1.5 rounded-full bg-gold" aria-hidden="true"/>}</button>
    <button type="button" aria-label="Show magic item filters" aria-expanded={filtersOpen} onClick={openFilters} className={'relative flex h-10 w-10 shrink-0 items-center justify-center rounded-md border '+(activeFilterCount>0||filtersOpen?'border-gold text-gold':'border-white/25 text-parchment')}><SlidersHorizontal size={18}/>{activeFilterCount>0&&<span aria-label={activeFilterCount+' active filters'} className="absolute -right-1 -top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-gold px-0.5 text-[10px] font-bold text-ink">{activeFilterCount}</span>}</button>
   </div>
   {searchOpen&&<input autoFocus aria-label="Search magic items" value={search} onChange={e=>setSearch(e.target.value)} placeholder="Search magic items" className="w-full rounded-md border border-white/25 bg-panel px-3 py-2 text-base"/>}
   <CatalogJumpNavigation embedded contextualSubgroups title="Magic item" groups={activeGroups.map(g=>({id:'magic-group-'+groups.indexOf(g),label:g}))} subgroups={activeSubgroups.map(key=>{const [g,sg]=key.split('|');return {id:'magic-subgroup-'+groups.indexOf(g)+'-'+encodeURIComponent(sg),label:g+' — '+sg,parentId:'magic-group-'+groups.indexOf(g)};})}/>
  </div>
  {filtersOpen&&<div ref={filtersRef} aria-label="Magic item filter panel" className="scroll-mt-44 space-y-3 rounded-lg border border-white/20 bg-panel p-3">
   <div className="flex items-center justify-between gap-2"><h3 className="font-semibold text-sm text-gold">Filter magic items</h3><button type="button" aria-label="Close magic item filters" onClick={()=>setFiltersOpen(false)} className="flex min-h-10 items-center gap-1 rounded border border-white/25 px-2 text-xs"><X size={15}/>Close</button></div>
   <div className="grid grid-cols-2 gap-2">
    <label className="text-xs">Category<select aria-label="Magic item category" value={category} onChange={e=>{setCategory(e.target.value);setGroup('All');setSubgroup('All');}} className="mt-1 w-full rounded-lg border border-white/20 bg-panel p-2 text-base">{categories.map(c=><option key={c}>{c}</option>)}</select></label>
    <label className="text-xs">Rarity<select aria-label="Magic item rarity" value={rarity} onChange={e=>setRarity(e.target.value)} className="mt-1 w-full rounded-lg border border-white/20 bg-panel p-2 text-base">{rarities.map(r=><option key={r}>{r}</option>)}</select></label>
   </div>
   <label className="block text-xs">Item group<select aria-label="Magic item group" value={group} onChange={e=>{setGroup(e.target.value);setSubgroup('All');}} className="mt-1 w-full rounded-lg border border-white/20 bg-panel p-2 text-base">{groups.map(g=><option key={g}>{g}</option>)}</select></label>
   <label className="block text-xs">Subgroup<select aria-label="Magic item subgroup" value={subgroups.includes(subgroup)?subgroup:'All'} onChange={e=>setSubgroup(e.target.value)} className="mt-1 w-full rounded-lg border border-white/20 bg-panel p-2 text-base">{subgroups.map(g=><option key={g}>{g}</option>)}</select></label>
   {activeFilterCount>0&&<button type="button" className="min-h-10 rounded border border-gold/40 px-3 text-xs text-gold" onClick={()=>{setCategory('All');setRarity('All');setGroup('All');setSubgroup('All');}}>Clear filters</button>}
  </div>}
  <p className="text-xs text-parchment/60">{filtered.length} items · grouped by type and subgroup · combined-variant references cannot be wishlisted</p>
  {filtered.map((item,index)=>{
   const previous=filtered[index-1];
   const currentGroup=itemGroup(item.category,item.name),currentSubgroup=itemSubgroup(item.category,item.name);
   const newGroup=!previous||itemGroup(previous.category,previous.name)!==currentGroup;
   const newSubgroup=newGroup||itemSubgroup(previous.category,previous.name)!==currentSubgroup;
   const recommendation=recommendations.get(item.id)??null;
   const usage=magicItemUseDescription(item);
   const extendedRules=magicItemExtendedRules(item.id);
   return <div key={item.id}>{newGroup&&<h3 id={"magic-group-"+groups.indexOf(currentGroup)} className="scroll-mt-44 mt-5 border-b border-gold/40 pb-2 font-serif text-xl text-gold">{currentGroup}</h3>}{newSubgroup&&<h4 id={"magic-subgroup-"+groups.indexOf(currentGroup)+"-"+encodeURIComponent(currentSubgroup)} className="scroll-mt-44 mt-3 text-sm font-semibold text-parchment/80">{currentSubgroup}</h4>}<article className="rounded-xl border border-white/15 bg-panel p-3">
   <div className="flex items-start gap-3">
    <button type="button" disabled={!campaignId||isMultiVariantReference(item.rarity)} aria-label={isMultiVariantReference(item.rarity)?`Choose a specific variant of ${item.name} instead`:wanted.includes(item.id)?`Remove ${item.name} from Wish List`:`Add ${item.name} to Wish List`} aria-pressed={wanted.includes(item.id)} onClick={()=>toggle(item.id)} className="rounded-lg border border-white/20 px-3 py-2 text-xl text-gold disabled:opacity-40">{wanted.includes(item.id)?'♥':'♡'}</button>
    <div className="min-w-0 flex-1">
     <div className="flex flex-wrap items-center gap-1.5"><h3 className="font-semibold text-parchment">{item.name}</h3>
      {recommendation&&<span className="inline-flex shrink-0 items-center"><button type="button" title={recommendation.reason} aria-label={'DM recommendation: '+recommendation.stars+' of 3 stars for '+item.name+'. '+recommendation.reason} aria-expanded={explainedPick===item.id} onClick={()=>setExplainedPick(old=>old===item.id?null:item.id)} className="inline-flex items-center gap-0.5 rounded px-0.5 focus-visible:outline focus-visible:outline-2 focus-visible:outline-gold">{Array.from({length:recommendation.stars},(_,i)=><Star key={i} size={12} fill="currentColor" aria-hidden="true" className={recommendation.stars===3?'text-amber-300':recommendation.stars===2?'text-sky-300':'text-slate-300'}/>)}</button></span>}
     </div>{isMultiVariantReference(item.rarity)&&<p className="text-xs text-gold">Rules reference only — select a specific rarity or variant</p>}
     <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-parchment/65"><span className={`rounded-md border px-2 py-0.5 font-semibold ${RARITY_STYLES[rarityTier(item.rarity)]}`}>{item.rarity}</span><span>{itemGroup(item.category,item.name)} · {item.category}{item.attunement?' · Attunement':''}</span></div>
    </div>
   </div>
   {recommendation&&explainedPick===item.id&&<p role="note" className="mt-2 rounded border border-gold/50 bg-ink/80 p-2 text-xs leading-relaxed text-parchment">{recommendation.reason} <strong>Future acquisition goal — not currently guaranteed or granted.</strong></p>}
   <p className="mt-2 whitespace-pre-wrap break-words text-sm leading-relaxed text-parchment/85">{usage??item.description}</p>
   {item.id==='dmg24-alchemy-jug'&&<table className="mt-3 w-full text-left text-sm">
    <caption className="pb-1 text-left font-semibold">Alchemy Jug liquids</caption>
    <thead><tr><th scope="col" className="pb-1">Liquid</th><th scope="col" className="pb-1 text-right">Maximum per dawn</th></tr></thead>
    <tbody>{ALCHEMY_JUG_LIQUIDS.map(([liquid,amount])=><tr key={liquid} className="border-t border-white/10">
     <th scope="row" className="py-1 pr-2 font-normal">{liquid}</th><td className="py-1 text-right">{amount}</td>
    </tr>)}</tbody>
   </table>}
   {(item.mechanics?.recharge||item.mechanics?.attunementRequirement||extendedRules)&&<div className="mt-2 space-y-1 text-sm text-parchment/80">
    {item.mechanics?.recharge&&<p>{item.mechanics.recharge}</p>}
    {item.mechanics?.attunementRequirement&&<p>Attunement requires {item.mechanics.attunementRequirement}.</p>}
    {extendedRules&&<a className="inline-block text-gold underline" href={extendedRules} target="_blank" rel="noopener noreferrer">Full rules for {item.name}</a>}
   </div>}
  </article></div>})}
  {filtered.length===0&&<p className="py-8 text-center text-sm text-parchment/70">No matching items.</p>}
  <p className="text-xs text-parchment/50">Includes SRD 5.2.1 material by Wizards of the Coast LLC (CC BY 4.0), plus practical summaries of additional 2024 DMG items. Use the full rules for artifact properties, random tables, and unusual interactions.</p>
 <a className="text-sm underline text-gold" href="https://www.dndbeyond.com/sources/dnd/dmg-2024" target="_blank" rel="noopener noreferrer">Official 2024 Dungeon Master’s Guide</a>
 </section>;
}
