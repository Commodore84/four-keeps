/** Immutable, player-safe snapshots of calculations made by deterministic combat resolvers.
 * Never expose enemy AC or hidden target information. Historic saves may omit this field. */
export type CombatCalculation = {
 id:string;
 kind:'attack'|'damage'|'saving-throw';
 label:string;
 dice:number[];
 selected?:number;
 modifier?:number;
 total:number;
 dc?:number;
 outcome?:'hit'|'miss'|'success'|'failure';
 components?:{label:string;value:number}[];
 createdAt:string;
};
export function appendCombatCalculation<T extends {combatCalculations?:CombatCalculation[]}>(campaign:T,record:CombatCalculation):T{
 if(!record.id||!Number.isFinite(record.total)||!record.dice.every(d=>Number.isInteger(d)&&d>=0&&d<=20)||record.components?.some(c=>!Number.isFinite(c.value)))throw new Error('Invalid combat calculation');
 return {...campaign,combatCalculations:[...(campaign.combatCalculations??[]),record].slice(-60)};
}

/** Validate optional snapshots on JSON backup import without affecting legacy files. */
export function validCombatCalculations(value:unknown):boolean{
 if(value===undefined)return true;
 if(!Array.isArray(value)||value.length>60)return false;
 return value.every((v:unknown)=>{
  if(!v||typeof v!=='object')return false;
  const e=v as Partial<CombatCalculation>;
  return typeof e.id==='string'&&e.id.length>0&&e.id.length<=100&&
   ['attack','damage','saving-throw'].includes(e.kind??'')&&
   typeof e.label==='string'&&e.label.length>0&&e.label.length<=180&&
   Array.isArray(e.dice)&&e.dice.length<=40&&e.dice.every(d=>Number.isInteger(d)&&d>=0&&d<=20)&&
   Number.isFinite(e.total)&&Math.abs(e.total!)<=100000&&
   (e.selected===undefined||Number.isInteger(e.selected)&&e.selected>=1&&e.selected<=20)&&
   (e.modifier===undefined||Number.isFinite(e.modifier)&&Math.abs(e.modifier)<=1000)&&
   (e.dc===undefined||Number.isInteger(e.dc)&&e.dc>=0&&e.dc<=1000)&&
   (e.outcome===undefined||['hit','miss','success','failure'].includes(e.outcome))&&
   (e.components===undefined||Array.isArray(e.components)&&e.components.length<=12&&e.components.every(c=>c&&typeof c.label==='string'&&c.label.length<=100&&Number.isFinite(c.value)&&Math.abs(c.value)<=100000))&&
   typeof e.createdAt==='string'&&e.createdAt.length<=64;
 });
}
