import type {Campaign} from './campaign';

/** Spend one earned Heroic Inspiration to replace exactly one *already rolled* d20.
 * The replacement must be used, even if lower; the original is preserved for audit.
 * Pure and idempotent with respect to the pending check's locked token. */
export function rerollPendingCheckWithInspiration(campaign:Campaign,index:number,replacement:number):Campaign{
 const pending=campaign.pendingCheck,dice=pending?.dice;
 if(!campaign.heroicInspiration?.nighthawk||!pending||!dice||pending.inspirationUsed||
   !Number.isInteger(index)||index<0||index>=dice.length||
   !Number.isInteger(replacement)||replacement<1||replacement>20||
   dice.length<1||dice.length>2||dice.some(v=>!Number.isInteger(v)||v<1||v>20))
  throw Error('Heroic Inspiration requires an existing verified skill-check roll and an available inspiration.');
 const nextDice=dice.map((v,i)=>i===index?replacement:v);
 return {...campaign,heroicInspiration:{...campaign.heroicInspiration,nighthawk:false},
  pendingCheck:{...pending,dice:nextDice,inspirationUsed:true,inspirationOriginalDice:[...dice]}};
}
