/** Parses a proposed price only; never authorizes a discount or purchase. */
export function parseMerchantDiscountRequest(message:string,totalCp:number):number|null {
 const explicit=message.match(/\b(\d{1,2})\s*%\s*(?:off|discount|less|reduction)\b|\b(?:discount|off|reduce|lower|take|knock)\D{0,35}?(\d{1,2})\s*%/i);
 if(explicit)return Number(explicit[1]??explicit[2]);
 const money=message.match(/\b(?:for|at|offer|take|accept|pay)\s+(\d+(?:\.\d{1,2})?)\s*(gp|gold|sp|silver|cp|copper)\b/i);
 if(!money||!Number.isSafeInteger(totalCp)||totalCp<=0)return null;
 const factor=/^(gp|gold)$/i.test(money[2])?100:/^(sp|silver)$/i.test(money[2])?10:1;
 const offered=Math.round(Number(money[1])*factor);
 if(!Number.isSafeInteger(offered)||offered<=0||offered>=totalCp)return null;
 return Math.ceil((totalCp-offered)*100/totalCp);
}
export function merchantPurchaseReply(message:string):'accept'|'cancel'|null {
 const normalized=message.trim().toLowerCase().replace(/[.!]+$/,'').trim();
 if(/^(?:yes|yes please|confirm|confirm purchase|buy|buy it|purchase|deal|sounds good|i(?:'ll| will) take (?:it|them|the lot)|i(?:'ll| will) buy (?:it|them)|you have a deal|that works for me)$/.test(normalized))return 'accept';
 if(/^(?:no|no thanks|cancel|cancel order|decline|never mind|nevermind|forget it|not today)$/.test(normalized))return 'cancel';
 return null;
}

/** Convert the actual settled line items into something the character would say aloud. */
export function merchantPurchaseRequest(details:string):string {
 const entries=details.split(', ').map(part=>{
  const match=/^(\d+) × (.+)$/.exec(part.trim());
  return {quantity:Number(match?.[1]??1),name:match?.[2]??part};
 });
 const numberWords=['zero','a','two','three','four','five','six','seven','eight','nine','ten'];
 const nouns=entries.map(({quantity,name})=>{
  const item=name.toLowerCase();
  if(quantity===1){
   const label=item==='gaming set (dice)'?'set of dice':item==='studded leather armor'?'suit of studded leather armor':item==='arrows'?'arrow':item;
   return (/^[aeiou]/.test(label)?'an ':'a ')+label;
  }
  const plural=item==='arrows'?'arrows':item==='gaming set (dice)'?'sets of dice':item==='studded leather armor'?'sets of studded leather armor':/\b(?:armor|leather|equipment|rope)$/.test(item)?item:item.endsWith('s')?item:item.endsWith('y')?item.slice(0,-1)+'ies':item+'s';
  return (numberWords[quantity]??String(quantity))+' '+plural;
 });
 return "I'll take "+(nouns.length<3?nouns.join(' and '):nouns.slice(0,-1).join(', ')+', and '+nouns.at(-1))+'.';
}
/** Brief grounded merchant response; never a mechanical line-item receipt. */
export function merchantPurchaseNarration(details:string):string {
 const items=details.split(', ').map(part=>part.replace(/^\d+ × /,'').toLowerCase());
 const first=items[0]??'equipment';
 const second=items[1];
 const goods=second?first+' and '+second:first;
 return 'The merchant retrieves the '+goods+(items.length>2?' along with the rest of your supplies':'')+', checks everything over, and sets the order on the counter. “There you are. All yours. Need anything else?”';
}


/** Reject AI-generated inventory tables/stock dumps from the roleplay transcript. */
export function sanitizeMerchantNarration(narration:string):{text:string;inventoryDump:boolean} {
 const prices=[...narration.matchAll(/\b\d+(?:\.\d+)?\s*(?:gp|sp|cp|gold|silver|copper)\b/gi)].length;
 const stocks=[...narration.matchAll(/\b(?:\d+\s*(?:in stock|available|left)|stock\s*:\s*\d+)\b/gi)].length;
 const itemLines=[...narration.matchAll(/(?:^|\s)-\s*(?:club|dagger|greatclub|handaxe|javelin|light hammer|mace|quarterstaff|sickle|spear|dart|crossbow|shortbow|longbow|arrows|bolts)\b/gi)].length;
 // The DM can also place a whole catalog in one spoken sentence rather than bullets.
 // This pattern specifically catches repeated item/price pairs without treating a
 // natural answer about one or two items as a catalog dump.
 const inlinePrices=[...narration.matchAll(/\b(?:club|dagger|greatclub|handaxe|javelin|light hammer|mace|quarterstaff|sickle|spear|dart|(?:light|heavy) crossbow|shortbow|longbow|sling|battleaxe|flail|glaive|greataxe|greatsword|halberd|arrows|bolts)\s+(?:for|at|—|:)\s*\d+(?:\.\d+)?\s*(?:gp|sp|cp|gold|silver|copper)\b/gi)].length;
 const inventoryDump=(prices>=3&&stocks>=2)||(prices>=4&&itemLines>=3)||(stocks>=4&&itemLines>=3)||(inlinePrices>=4&&prices>=4);
 if(!inventoryDump)return {text:narration,inventoryDump:false};
 // A malformed DM answer should still sound like a person, not a system warning
 // or a second itemized list. The actual inventory lives in the opt-in storefront.
 return {text:'The merchant glances toward the shelves, then back at you. “You’re welcome to look around. I have a few things that might suit you. Anything particular you’re after?”',inventoryDump:true};
}
