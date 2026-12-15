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
