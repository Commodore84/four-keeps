import type {Campaign} from './campaign';
import {recruitPartyAlly,PARTY_ROLES,type PartyRole,type PartyTemperament} from './partyAllies';
import type {NpcClassId} from './npcClassKits';
import {mergeWorld} from './world';

export const PARTY_CREATION_MODES=['recruit-later','dm-generated','custom'] as const;
export type PartyCreationMode=typeof PARTY_CREATION_MODES[number];
export const PARTY_APPROACHES=['dm','proactive','reactive','aggressive','cautious','methodical','improvisational'] as const;
export type PartyApproach=typeof PARTY_APPROACHES[number];
export type PartySetupProfile={role:PartyRole|'any';approach:PartyApproach};
export const DEFAULT_PARTY_PROFILES:PartySetupProfile[]=[
 {role:'defender',approach:'dm'},{role:'support',approach:'dm'},{role:'controller',approach:'dm'}
];
const ROLE_CLASSES:Record<PartyRole,NpcClassId[]>={
 defender:['fighter','paladin','barbarian','cleric'],
 support:['cleric','druid','bard','paladin'],
 damage:['rogue','ranger','fighter','warlock','sorcerer'],
 controller:['wizard','druid','sorcerer','monk'],
 specialist:['ranger','bard','rogue','wizard']
};
const NAMES=['Kell Ashford','Mara Venn','Tess Merrow','Orin Vale','Sera Kestrel','Bren Hollow','Ilya Flint','Davin Grey','Elara Moss','Tarin Holt','Nessa Quill','Rowan Pike'];
const OUTLOOKS=['Thoughtful, loyal to commitments','Curious, skeptical of easy answers','Warm, guarded about trust','Pragmatic, avoids unnecessary cruelty','Resolute, protective of innocents','Restless, quick to challenge assumptions'];
function seeded(seed:string){
 let state=2166136261;
 for(const ch of seed){state=Math.imul(state^ch.charCodeAt(0),16777619)>>>0}
 return ()=>{state=(Math.imul(state,1664525)+1013904223)>>>0;return state/4294967296};
}
const pick=<T,>(items:readonly T[],random:()=>number):T=>items[Math.floor(random()*items.length)];
const clamp=(v:number)=>Math.max(0,Math.min(100,Math.round(v)));
const approachTemperament=(style:PartyApproach,random:()=>number):PartyTemperament=>{
 const baseline={proactive:clamp(30+random()*40),risk:clamp(30+random()*40),independent:clamp(30+random()*40)};
 if(style==='proactive')baseline.proactive=80;
 if(style==='reactive')baseline.proactive=20;
 if(style==='aggressive')baseline.risk=85;
 if(style==='cautious')baseline.risk=15;
 if(style==='methodical'){baseline.proactive=65;baseline.risk=30}
 if(style==='improvisational'){baseline.proactive=70;baseline.risk=70}
 return baseline;
};
/** Establishes three DM-portrayed fellow adventurers as part of campaign setup.
 * Their 2024 class kits remain partial, and these profiles grant no combat modifiers.
 */
export function establishStartingParty(campaign:Campaign,mode:PartyCreationMode,
 profiles:readonly PartySetupProfile[]=DEFAULT_PARTY_PROFILES,companionCount=3):Campaign{
 if(!PARTY_CREATION_MODES.includes(mode))throw Error('Invalid party creation mode.');
 if((campaign.partyAllies??[]).length>0)throw Error('Party creation only applies before recruitment.');
 if(!Number.isInteger(companionCount)||companionCount<0||companionCount>3)throw Error('Party setup supports zero to three companions.');
 if(mode==='recruit-later')return campaign;
 if(mode==='custom'&&(profiles.length!==companionCount||profiles.some(p=>
  (p.role!=='any'&&!PARTY_ROLES.includes(p.role))||!PARTY_APPROACHES.includes(p.approach))))
  throw Error('Choose three valid companion profiles.');
 const random=seeded(campaign.id+':party-setup');
 const generated=mode==='custom'?profiles:([
  {role:'defender',approach:'dm'},{role:'support',approach:'dm'},
  {role:pick(PARTY_ROLES,random),approach:'dm'}
 ] as PartySetupProfile[]).sort(()=>random()-.5).slice(0,companionCount);
 const usedClasses=new Set<NpcClassId>();
 const usedNames=new Set<string>();
 let result=campaign;
 for(let i=0;i<companionCount;i++){
  const target=generated[i];
  const role=target.role==='any'?pick(PARTY_ROLES,random):target.role;
  const matching=ROLE_CLASSES[role];
  const classId=pick(matching.filter(c=>!usedClasses.has(c)).length?
   matching.filter(c=>!usedClasses.has(c)):matching,random);
  usedClasses.add(classId);
  const availableNames=NAMES.filter(n=>!usedNames.has(n)&&
   !result.world?.npcs.some(w=>w.name.toLowerCase()===n.toLowerCase()));
  const name=pick(availableNames,random);
  usedNames.add(name);
  result=recruitPartyAlly(result,{id:'ally-'+('party'+i+String(Math.floor(random()*1e6)).padStart(6,'0')).slice(0,16),
   name,classId},true,campaign.createdAt);
  const temperament=approachTemperament(target.approach,random);
  result={...result,partyAllies:result.partyAllies!.map(a=>a.name===name?{
   ...a,preferredRole:role,temperamentMode:target.approach==='dm'?'dm' as const:'custom' as const,
   ...(target.approach==='dm'?{}:{temperament})
  }:a)};
  const description=pick(OUTLOOKS,random);
  result={...result,world:mergeWorld(result.world,{npcs:[{
   name,role:'Traveling '+role+' ('+classId+')',
   location:result.location,relationship:'Established adventuring companion',
   notes:['Personality at introduction: '+description,'Independent DM-controlled companion']
  }]})};
 }
 return result;
}
