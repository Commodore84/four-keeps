import type {ReactNode} from 'react';

export function SheetSection({title,children,label,id}:{title:string;children:ReactNode;label?:string;id?:string}) {
 return <section id={id} aria-label={label??title} className="space-y-2 rounded-lg border border-white/15 bg-panel/60 p-2.5">
  <h3 className="text-sm font-semibold text-gold">{title}</h3>{children}
 </section>;
}

export function StatTile({label,value,detail}:{label:string;value:ReactNode;detail?:ReactNode}) {
 return <div className="min-w-0 rounded-lg border border-white/15 bg-ink/40 px-1.5 py-2 text-center">
  <div className="text-[10px] text-parchment/65">{label}</div>
  <strong className="block text-xl leading-6 tabular-nums">{value}</strong>
  {detail&&<div className="text-[11px] text-parchment/65">{detail}</div>}
 </div>;
}

export function DetailRow({label,children}:{label:string;children:ReactNode}) {
 return <div className="flex min-h-8 items-center justify-between gap-2 border-b border-white/10 py-1 text-sm last:border-0"><span className="min-w-0">{label}</span><strong className="shrink-0 tabular-nums">{children}</strong></div>;
}
