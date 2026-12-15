import type {Campaign} from '../game/campaign';
import {rulesExplanations} from '../game/rulesExplanations';

/** Unobtrusive, expandable explanations of committed engine results.
 * No action buttons, rolling, side effects, hidden target disclosure, or new scroll region. */
export function RulesTransparency({campaign}:{campaign:Campaign|null}){
 if(!campaign)return null;
 const records=rulesExplanations(campaign);
 return <details aria-label="Rules explanations" className="rounded-xl border border-white/15 bg-panel/80 px-3 py-2 text-sm">
  <summary className="min-h-9 cursor-pointer py-2 font-semibold text-gold">Rules breakdown <span className="font-normal text-parchment/60">· {records.length?'saved calculations':'no recorded calculations yet'}</span></summary>
  <div className="space-y-2 border-t border-white/15 pt-3">
   <p className="text-xs text-parchment/65">Read-only details from saved rolls and rules. Missing DCs, enemy defenses and older dice records are never guessed. DM narration does not override engine results.</p>
   {records.length?records.map(record=><details key={record.id} className="rounded-lg border border-white/15 p-3">
    <summary className="cursor-pointer font-semibold">{record.title}<span className="mt-1 block text-xs font-normal text-parchment/70">{record.summary}</span></summary>
    <ul className="mt-3 list-disc space-y-2 pl-4 text-xs leading-5 text-parchment/80">{record.facts.map((fact,index)=><li key={index}>{fact}</li>)}</ul>
   </details>):<p className="text-xs text-parchment/65">Complete a check, attack, spell save, spell cast or XP award to see its recorded details.</p>}
  </div>
 </details>;
}
