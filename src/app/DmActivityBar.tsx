/** Indeterminate activity: never claims to measure actual DM completion. */
export function DmActivityBar({label='Dungeon Master is thinking…',compact=false}:{label?:string;compact?:boolean}){
 return <div role="status" aria-label="Dungeon Master activity" className={compact?"mx-auto w-20 py-1":"space-y-2"} aria-live="polite">
  {!compact&&<p className="text-xs text-parchment/75">{label}</p>}
  <div className={compact?"relative h-1 w-full overflow-hidden rounded-full bg-gold/15":"relative h-1.5 w-full overflow-hidden rounded-full bg-gold/15"} aria-hidden="true">
   <span className="dm-activity-indicator absolute inset-y-0 left-0 w-[32%] rounded-full bg-gold"/>
  </div>
 </div>;
}
