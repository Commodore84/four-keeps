import {describe,it,expect} from 'vitest';
import {newCampaign,isCampaign} from './campaign';
import {mergeWorld} from './world';
import {attachDialogueSegments,resolveDialogueSegments} from './dialogueSegments';

const initial=()=>({...newCampaign('Names'),world:mergeWorld(undefined,{npcs:[{name:'Mara',role:'Scout',location:'Dasahi',relationship:'Friendly',notes:['Travel companion']}]})});
const introduction=[
 {kind:'narration',text:'The shopkeeper inclines his head.'},
 {kind:'dialogue',speakerRole:'Merchant',speakerName:'Harl Mesk',text:'“Welcome to my store.”'},
 {kind:'narration',text:'He smiles, then offers a hand.'},
 {kind:'dialogue',speakerRole:'Merchant',speakerName:'Harl Mesk',revealsName:true,text:'“My name is Harl Mesk.”'},
 {kind:'dialogue',speakerRole:'Merchant',speakerName:'Harl Mesk',text:'“What brings you here?”'}
];
const story=introduction.map(x=>x.text).join(' ');
const update={npcs:[{name:'Harl Mesk',role:'Merchant',location:'Dasahi',relationship:'Neutral',notes:['Runs a shop']}]};
describe('knowledge-gated dialogue',()=>{
 it('renders role before an introduction and just the known name afterward',()=>{
  expect(resolveDialogueSegments(introduction,story,initial().world,update)?.filter(x=>x.kind==='dialogue').map(x=>x.speaker))
   .toEqual(['Merchant','Merchant','Harl Mesk']);
  const added=attachDialogueSegments({...initial(),world:mergeWorld(initial().world,update),
   journal:[{id:'player',text:'Hello',kind:'player',createdAt:'2026-12-07'},
    {id:'reply',text:story,kind:'dm',createdAt:'2026-12-07'}]},introduction,story,initial().world,update);
  expect(added.knownNpcNames).toEqual(['Mara','Harl Mesk']);
  expect(added.journal[1].segments?.filter(x=>x.kind==='dialogue').map(x=>x.speaker)).toEqual(['Merchant','Merchant','Harl Mesk']);
  expect(isCampaign(JSON.parse(JSON.stringify(added)))).toBe(true);
  expect(resolveDialogueSegments([{kind:'dialogue',speakerName:'Harl Mesk',speakerRole:'Merchant',text:'“Come back tomorrow.”'}],
   '“Come back tomorrow.”',added.world,undefined,added.knownNpcNames)?.[0].speaker).toBe('Harl Mesk');
  expect(added.journal[1].segments?.[1].speaker).toBe('Merchant');
 });
 it('never leaks an unintroduced name or shows species/class in speaker labels',()=>{
  const unknown=[{kind:'dialogue',speakerRole:'Merchant',speakerName:'Harl Mesk',text:'“Careful.”'}];
  expect(resolveDialogueSegments(unknown,'“Careful.”',initial().world,update)?.[0].speaker).toBe('Merchant');
  expect(resolveDialogueSegments([{...unknown[0],speakerRole:'Elf Fighter'}],'“Careful.”',initial().world,update)?.[0].speaker).toBe('Speaker');
  expect(resolveDialogueSegments([{...unknown[0],revealsName:true}], '“Careful.”',initial().world,update)?.[0].speaker).toBe('Merchant');
 });
 it('rejects invented, omitted, duplicated or incomplete segments without losing narration',()=>{
  expect(resolveDialogueSegments([{kind:'dialogue',speakerRole:'Merchant',text:'“Hello.”'}],'A cart rattles by.',undefined,undefined)).toBeUndefined();
  expect(resolveDialogueSegments([{kind:'dialogue',text:'“Hello.”'}],'“Hello.”',undefined,undefined)).toBeUndefined();
  const c=initial();expect(attachDialogueSegments(c,[{kind:'narration',text:'Wrong'}],'Real text',c.world,{})).toBe(c);
 });
});

describe('v44 multi-turn speaker continuity',()=>{
 it('keeps Mara Vell and a merchant distinct across narration, introductions and future turns',()=>{
  const base=newCampaign('Speaker persistence');
  const update={npcs:[
   {name:'Mara Vell',role:'Woman',location:'Dasahi',relationship:'Friendly',notes:[]},
   {name:'Harl Mesk',role:'Merchant',location:'Dasahi',relationship:'Neutral',notes:[]}
  ]};
  const segments=[
   {kind:'narration',text:'A woman sets down the parcel.'},
   {kind:'dialogue',speakerRole:'Woman',speakerName:'Mara Vell',text:'“I can help.”'},
   {kind:'dialogue',speakerRole:'Woman',speakerName:'Mara Vell',text:'“I am Mara Vell.”',revealsName:true},
   {kind:'narration',text:'The merchant leans over the counter.'},
   {kind:'dialogue',speakerRole:'Merchant',speakerName:'Harl Mesk',text:'“I am Harl Mesk.”',revealsName:true},
   {kind:'dialogue',speakerRole:'Woman',speakerName:'Mara Vell',text:'“We should leave before dusk.”'}
  ];
  const narration=segments.map(x=>x.text).join(' ');
  const saved=attachDialogueSegments({...base,journal:[{id:'reply',kind:'dm',text:narration,createdAt:'2026-12-07'}]},
   segments,narration,base.world,update);
  expect(saved.journal[0].segments?.filter(x=>x.kind==='dialogue').map(x=>x.speaker))
   .toEqual(['Woman','Woman','Merchant','Mara Vell']);
  expect(saved.knownNpcNames).toContain('Mara Vell');
  expect(saved.knownNpcNames).toContain('Harl Mesk');
  const next=[{kind:'dialogue',speakerRole:'Woman',speakerName:'Mara Vell',text:'“Still here?”'},
   {kind:'narration',text:'A door swings shut.'},
   {kind:'dialogue',speakerRole:'Merchant',speakerName:'Harl Mesk',text:'“Yes.”'}];
  expect(resolveDialogueSegments(next,next.map(x=>x.text).join(' '),mergeWorld(base.world,update),{},saved.knownNpcNames)
   ?.filter(x=>x.kind==='dialogue').map(x=>x.speaker)).toEqual(['Mara Vell','Harl Mesk']);
  expect(isCampaign(JSON.parse(JSON.stringify(saved)))).toBe(true);
 });
 it('binds supplied persistent NPC IDs to world records and rejects identity spoofing',()=>{
  const world=mergeWorld(undefined,{npcs:[{name:'Mara Vell',role:'Scout',location:'Dasahi',relationship:'Friendly',notes:[]}]});
  const id=world.npcs[0].id;
  const dialogue=[{kind:'dialogue',speakerId:id,speakerName:'Mara Vell',speakerRole:'Woman',text:'“Over here.”'}];
  expect(resolveDialogueSegments(dialogue,'“Over here.”',world,{},['Mara Vell'])?.[0].speaker).toBe('Mara Vell');
  expect(resolveDialogueSegments([{...dialogue[0],speakerName:'Impostor'}],'“Over here.”',world,{},['Mara Vell'])).toBeUndefined();
 });
});
