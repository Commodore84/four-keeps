import {useState} from 'react';
import type {Campaign} from '../game/campaign';
import {FEAT_REGISTRY,evaluateFeatLab,previewOriginMechanic} from '../game/featEngine';

type LabClass='rogue'|'fighter'|'cleric'|'wizard'|'monk'|'warlock';
const classes:LabClass[]=['rogue','fighter','cleric','wizard','monk','warlock'];
const button='min-h-10 rounded-md border border-gold/40 px-3 py-2 text-sm disabled:opacity-40';
/** Deliberately read-only: no test fixture is ever saved to a real character or campaign. */
export function DeveloperFeatLab({campaign}:{campaign?:Campaign}){
 const [cls,setCls]=useState<LabClass>('rogue');
 const [level,setLevel]=useState(1);
 const [selected,setSelected]=useState('alert');
 const [granted,setGranted]=useState<string[]>([]);
 const [d20,setD20]=useState(12);
 const [second,setSecond]=useState(16);
 const [third,setThird]=useState(19);
 const [hitDie,setHitDie]=useState(4);
 const [luckyUsed,setLuckyUsed]=useState(0);
 const [result,setResult]=useState<ReturnType<typeof evaluateFeatLab>>();
 const isGranted=granted.includes(selected);
 const feat=FEAT_REGISTRY.find(f=>f.id===selected)!;
 function reset(){setGranted([]);setResult(undefined);setD20(12);setSecond(16);setThird(19);setHitDie(4);setLuckyUsed(0);setLevel(1);setSelected('alert');setCls('rogue');}
 function test(){
  const eligible=selected!=='lucky'||luckyUsed<Math.ceil(level/4)+1;
  setResult(isGranted&&eligible?evaluateFeatLab(selected,level,d20,second,third,luckyUsed):undefined);
  if(isGranted&&eligible&&selected==='lucky')setLuckyUsed(old=>old+1);
 }
 return <details aria-label="Developer Feat Lab" className="mb-3 rounded-xl border border-gold/35 bg-panel p-3">
  <summary className="cursor-pointer font-serif text-lg">Feat Lab</summary>
  <div className="mt-3 space-y-3 text-sm">
   <p className="text-xs text-parchment/70">Disposable test character. Nothing here changes {campaign?.characterIdentity?.name??'your character'}, equipment or active adventures.</p>
   <div className="grid grid-cols-2 gap-2">
    <label className="space-y-1">Test class<select className="w-full rounded border border-white/25 bg-panel p-2" aria-label="Feat Lab class" value={cls} onChange={e=>{setCls(e.target.value as LabClass);setResult(undefined)}}>{classes.map(x=><option key={x} value={x}>{x}</option>)}</select></label>
    <label className="space-y-1">Level<select className="w-full rounded border border-white/25 bg-panel p-2" aria-label="Feat Lab level" value={level} onChange={e=>{setLevel(Number(e.target.value));setLuckyUsed(0);setResult(undefined)}}>{Array.from({length:20},(_,i)=><option key={i} value={i+1}>{i+1}</option>)}</select></label>
   </div>
   <label className="block space-y-1">Feat
    <select aria-label="Feat Lab feat" className="w-full rounded border border-white/25 bg-panel p-2" value={selected} onChange={e=>{setSelected(e.target.value);setLuckyUsed(0);setResult(undefined)}}>
     {FEAT_REGISTRY.map(f=><option key={f.id} value={f.id}>{f.name} ({f.support})</option>)}
    </select>
   </label>
   <p className="text-xs text-parchment/70">{feat.description}</p>
   <p aria-label="Feat Lab support" className="text-xs text-gold">{feat.support==='automated'?'Implemented passive effect':feat.support==='partial'?'Partially automated in existing gameplay':'DM adjudication or implementation still required'}</p>
   <div className="flex flex-wrap gap-2">
    <button className={button} type="button" onClick={()=>{setGranted(old=>old.includes(selected)?old:[...old,selected]);setResult(undefined)}} disabled={isGranted}>Grant to test character</button>
    <button className={button} type="button" onClick={()=>{setGranted(old=>old.filter(x=>x!==selected));setLuckyUsed(0);setResult(undefined)}} disabled={!isGranted}>Revoke test grant</button>
    <button className={button} type="button" onClick={reset}>Reset Lab</button>
   </div>
   <div aria-label="Feat Lab grants" className="text-xs text-parchment/70">Granted to disposable {cls}: {granted.length?granted.map(id=>FEAT_REGISTRY.find(f=>f.id===id)?.name).join(' · '):'None'}</div>
   <div className="flex items-end gap-2">
    <label className="space-y-1">Test d20 result
     <input aria-label="Feat Lab d20" className="block w-20 rounded border border-white/25 bg-panel p-2" type="number" min={1} max={20} value={d20} onChange={e=>{setD20(Number(e.target.value));setResult(undefined)}}/>
    </label>
    <button className={button} type="button" disabled={!isGranted||!Number.isInteger(d20)||d20<1||d20>20||selected==='lucky'&&luckyUsed>=Math.ceil(level/4)+1} onClick={test}>Evaluate test</button>
   </div>
   {(selected==='lucky'||selected==='elven-accuracy')&&<div className="grid grid-cols-2 gap-2">
    <label>Second d20<input aria-label="Feat Lab second d20" type="number" min={1} max={20} className="block w-full rounded border border-white/25 bg-panel p-2" value={second} onChange={e=>{setSecond(Number(e.target.value));setResult(undefined)}}/></label>
    {selected==='elven-accuracy'&&<label>Third d20<input aria-label="Feat Lab third d20" type="number" min={1} max={20} className="block w-full rounded border border-white/25 bg-panel p-2" value={third} onChange={e=>{setThird(Number(e.target.value));setResult(undefined)}}/></label>}
    {selected==='lucky'&&<p className="col-span-2 text-xs">Test Luck Points remaining: {Math.max(0,Math.ceil(level/4)+1-luckyUsed)}. This is a dice example, not a live combat roll.</p>}
   </div>}
   {['healer','musician','tavern-brawler'].includes(selected)&&
    <label className="flex items-center gap-2 text-xs">Test Hit Die
      <input type="number" aria-label="Feat Lab Hit Die" min="1" max="12" value={hitDie}
       className="w-20 rounded border border-white/25 bg-panel p-2"
       onChange={e=>{setHitDie(Number(e.target.value));setResult(undefined)}}/>
    </label>}
   {result&&<div aria-label="Feat Lab result" className="space-y-1 rounded-lg border border-gold/30 p-3">
    <strong>{result.feat.name} — level {result.level}</strong>
    <p>Proficiency Bonus: +{result.proficiencyBonus} · Dice: {result.dice.join(' / ')} · Highest: {result.bestD20}</p>
    <p>Initiative modifier from feat: +{result.initiativeBonus} · test total: {result.totalInitiative}</p>
    <p>Maximum HP from feat: +{result.hpBonus}</p>
    {['healer','musician','tavern-brawler'].includes(selected)||selected.startsWith('magic-initiate-')?
      <p aria-label="Feat Lab Origin mechanics" className="text-xs text-parchment/80">{previewOriginMechanic(selected,level,hitDie)}</p>:null}
    <p className="text-xs text-parchment/70">{result.note}</p>
    <p className="text-xs text-parchment/60">Other class modifiers and situational benefits are not part of this isolated passive-effect probe.</p>
   </div>}
  </div>
 </details>
}
