/** Explicit rest intent only; a question about lodging, a camp or safety does
 * not spend time. Camping and lodging use the same DM safety adjudication. */
export function adventureRestIntent(message:string,imported=false):'short'|'long'|null{
 const lower=message.toLowerCase().trim();
 // Sleep is also an Arcane Trickster spell. Discussion or a phrase such as
 // 'the rest of the room' is not an attempt to recover.
 if(/\b(?:cast|casting|conjure|recite|prepare|learn)\b.*\bsleep\b/.test(lower)||/\b(?:the rest of|rest of the|ask .* about (?:a |the )?rest)\b/.test(lower))return null;
 if(/^(?:can|could|should|would|where|how|what|is|are|do|does)\b/.test(lower)&&!/(?:can|could) (?:i|we) (?:take|start|have) (?:a )?(?:short|long) rest\b/.test(lower))return null;
 if(/\b(?:short rest|long rest)\b/.test(lower))return /\blong rest\b/.test(lower)?'long':'short';
 const shortTime=/\b(an? hour|one hour|60 minutes|nap|brief break)\b/.test(lower);
 const longTime=/\b(eight hours|8 hours|overnight|until morning|through the night|sleep for the night|for the night|tonight)\b/.test(lower);
 if(/\b(?:make camp|set up camp|pitch (?:my |our |a |the )?tent|camp|bed down|rent (?:a |the )?room|stay (?:at |in )?(?:an? |the )?(?:inn|tavern|room))\b/.test(lower)&&longTime)return 'long';
 const natural=/\b(rest|resting|rests|sleep|sleeping|nap|napping|bed down|turn in for the night|take a break|lie down|lay down)\b/.test(lower);
 return natural&&(shortTime||longTime||imported)?longTime?'long':'short':null;
}
