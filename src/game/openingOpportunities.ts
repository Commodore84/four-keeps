import type {Campaign} from './campaign';

/** Campaign-specific rumors. These are leads, not accepted quests or guaranteed rewards. */
export type OpeningOpportunity={
 id:string; title:string; lead:string; contact:string; district:string;
 risk:'modest'|'challenging'|'formidable'; requiresCompanion:boolean;
};
const word=(s:unknown,min:number,max:number)=>typeof s==='string'&&s.trim()===s&&s.length>=min&&s.length<=max&&!/[<>\r\n]/.test(s);
export function validOpeningOpportunities(value:unknown):value is OpeningOpportunity[]{
 if(!Array.isArray(value)||value.length<2||value.length>3)return false;
 const ids=new Set<string>(),titles=new Set<string>();
 if(!value.every((x:unknown)=>{
  if(!x||typeof x!=='object'||Array.isArray(x))return false;
  const o=x as OpeningOpportunity;
  if(!word(o.id,3,64)||!/^[a-z][a-z0-9-]+$/.test(o.id)||!word(o.title,4,90)||
   !word(o.lead,12,260)||!word(o.contact,3,80)||!word(o.district,3,90)||
   !['modest','challenging','formidable'].includes(o.risk)||typeof o.requiresCompanion!=='boolean')return false;
  if(o.risk==='formidable'&&!o.requiresCompanion)return false;
  if(o.requiresCompanion&&o.risk!=='formidable')return false;
  const title=o.title.toLowerCase();if(ids.has(o.id)||titles.has(title))return false;
  ids.add(o.id);titles.add(title);
  return true;
 }))return false;
 return value[0].risk==='modest'&&value[1].risk==='challenging'&&(value.length===2||value[2].risk==='formidable');
}
/** Saved once: AI retries or future visits cannot silently swap existing job leads. */
export function establishOpeningOpportunities(campaign:Campaign,value:unknown):Campaign{
 if(campaign.openingOpportunities?.length)return campaign;
 if(!validOpeningOpportunities(value))return campaign;
 return {...campaign,openingOpportunities:value.map(x=>({...x}))};
}
export function openingOpportunityContext(campaign:Campaign){
 return (campaign.openingOpportunities??[]).map(x=>({...x}));
}
