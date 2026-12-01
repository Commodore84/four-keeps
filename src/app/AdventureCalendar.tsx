import {useState} from 'react';
import {CalendarDays,Sun,Sunrise,Sunset,Moon,ChevronDown} from 'lucide-react';
import {anchamidaDate,ANCHAMIDA_HOLIDAYS,ANCHAMIDA_MONTHS,ANCHAMIDA_SEASONS} from '../game/anchamidaCalendar';

/** The adventure clock is descriptive, not a ticking real-world timer. */
export function AdventureCalendar({elapsedMinutes=0}:{elapsedMinutes?:number}){
 const [expanded,setExpanded]=useState(false);
 const date=anchamidaDate(elapsedMinutes);
 const WatchIcon=[Sunrise,Sun,Sunset,Moon][date.watchIndex];
 return <section aria-label="Anchamida calendar" className="border-t border-white/10">
  <button type="button" onClick={()=>setExpanded(v=>!v)} aria-label="View Anchamida calendar" aria-expanded={expanded} className="flex min-h-8 w-full items-center justify-between gap-2 py-1 text-xs text-gold/90">
   <span className="flex min-w-0 items-center gap-1.5"><CalendarDays size={14} aria-hidden="true"/><span className="truncate">{date.day} {date.month}, {date.year}</span></span>
   <span className="flex shrink-0 items-center gap-1.5"><WatchIcon size={15} aria-hidden="true"/>{date.watch}<ChevronDown size={14} className={expanded?'rotate-180':''} aria-hidden="true"/></span>
  </button>
  {expanded&&<div className="max-h-64 overflow-auto rounded-lg border border-gold/30 bg-panel p-3 text-xs shadow-lg" aria-label="Anchamida calendar details">
   <p className="mb-2 text-parchment">{date.season} · Day {date.dayOfYear+1} of 360 · Year {date.year} of the Concord</p>
   <p className="mb-2 text-parchment/70">Four six-hour periods: Firstlight, Highsun, Eventide, Nightwatch. Time advances through in-game actions, not a live clock.</p>
   {date.holiday&&<p className="mb-2 font-semibold text-gold">Today: {date.holiday.name} — {date.holiday.description}</p>}
   <div className="grid grid-cols-2 gap-2">
    {ANCHAMIDA_SEASONS.map((season,index)=><div key={season}><strong className="text-gold">{season}</strong>
     {ANCHAMIDA_MONTHS.slice(index*3,index*3+3).map((name,i)=><p key={name} className={date.month===name?'font-semibold text-parchment':'text-parchment/65'}>{index*3+i+1}. {name}</p>)}
    </div>)}
   </div>
   <p className="mt-2 font-semibold text-gold">Seasonal holidays</p>
   {ANCHAMIDA_HOLIDAYS.map(h=><p key={h.name} className="mt-1 text-parchment/75">{h.day} {ANCHAMIDA_MONTHS[h.month]} · <span className="text-parchment">{h.name}</span> — {h.description}</p>)}
  </div>}
 </section>;
}
