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
  {expanded&&<div className="rounded-lg border border-gold/30 bg-panel px-3 py-2.5 text-xs shadow-lg" aria-label="Anchamida calendar details">
   <p className="mb-2 text-parchment/75">{date.season} · Day {date.dayOfYear+1} of 360 · Year {date.year} of the Concord</p>
   {date.holiday&&<p className="mb-2 font-semibold text-gold">Today: {date.holiday.name} — {date.holiday.description}</p>}
   <div className="grid grid-cols-2 gap-x-4 gap-y-2.5">
    {ANCHAMIDA_SEASONS.map((season,index)=><div key={season} className="min-w-0">
     <strong className="text-gold">{season}</strong>
     {ANCHAMIDA_MONTHS.slice(index*3,index*3+3).map((name,i)=><p key={name} className={date.month===name?'font-semibold leading-5 text-parchment':'leading-5 text-parchment/65'}>{index*3+i+1}. {name}</p>)}
     <p className="mt-0.5 leading-5 text-gold/85">{ANCHAMIDA_HOLIDAYS[index].name} · 15 {ANCHAMIDA_MONTHS[ANCHAMIDA_HOLIDAYS[index].month]}</p>
    </div>)}
   </div>
   <p className="mt-2 border-t border-white/10 pt-2 leading-5 text-parchment/65">Watches (6h each): Firstlight · Highsun · Eventide · Nightwatch</p>
  </div>}
 </section>;
}
