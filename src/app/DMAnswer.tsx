import {Fragment, type ReactNode} from 'react';

/** Render the small, safe Markdown subset used by the AI in character advice.
 * Never interpret raw HTML or URLs as markup; text stays escaped by React. */
function inline(text:string):ReactNode[] {
 const chunks=text.split(/(\*\*[^*\n]+\*\*|__[^_\n]+__|(?<!\*)\*[^*\n]+\*(?!\*)|`[^`\n]+`)/g);
 return chunks.filter(Boolean).map((part,i)=>{
  if((part.startsWith('**')&&part.endsWith('**'))||(part.startsWith('__')&&part.endsWith('__')))return <strong key={i} className="font-semibold text-parchment">{part.slice(2,-2)}</strong>;
  if(part.startsWith('*')&&part.endsWith('*'))return <em key={i}>{part.slice(1,-1)}</em>;
  if(part.startsWith('`')&&part.endsWith('`'))return <code key={i} className="rounded bg-white/10 px-1">{part.slice(1,-1)}</code>;
  return <Fragment key={i}>{part}</Fragment>;
 });
}
export function DMAnswer({content}:{content:string}) {
 const lines=content.replace(/\r\n?/g,'\n').split('\n');
 const nodes:ReactNode[]=[];
 let list:string[]=[];
 let para:string[]=[];
 const flushPara=()=>{
  if(para.length){nodes.push(<p key={'p'+nodes.length} className="leading-relaxed">{inline(para.join(' '))}</p>);para=[];}
 };
 const flushList=()=>{
  if(list.length){nodes.push(<ul key={'l'+nodes.length} className="ml-5 list-disc space-y-1 leading-relaxed">{list.map((item,i)=><li key={i}>{inline(item)}</li>)}</ul>);list=[];}
 };
 for(const raw of lines){
  const line=raw.trim();
  if(!line){flushPara();flushList();continue;}
  const heading=line.match(/^#{1,4}\s+(.+)$/);
  const bullet=line.match(/^(?:[-*+]\s+|\d+[.)]\s+)(.+)$/);
  if(heading){
   flushPara();flushList();
   nodes.push(<h5 key={'h'+nodes.length} className="font-serif text-base font-semibold leading-snug text-gold">{inline(heading[1])}</h5>);
  }else if(bullet){flushPara();list.push(bullet[1]);}
  else {flushList();para.push(line);}
 }
 flushPara();flushList();
 return <div className="space-y-3 break-words text-sm text-parchment/95">{nodes}</div>;
}
