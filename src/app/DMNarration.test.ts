import {describe,it,expect} from 'vitest';
import {narrationLines,narrationDelay,narrationBlocks,visualNarrationLines,readableNarrationParagraphs} from './DMNarration';
describe('DM narration line segmentation',()=>{
 it('preserves paragraph pauses and all words',()=>{
  const text='The market wakes as bells ring. A cart rattles down the lane.\n\nA watchman raises one eyebrow.';
  const lines=narrationLines(text);
  expect(lines.length).toBeGreaterThan(1);
  expect(narrationBlocks(text)).toHaveLength(2);
  expect(narrationBlocks(text).map(block=>block.text).join(' ')).toBe(text.replace(/\s+/g,' ').trim());
 });
 it('breaks long narration into short readable lines',()=>{
  const lines=narrationLines('The village square is bustling with merchants and travelers who have come from distant roads to trade strange wares and tell improbable stories.');
  expect(lines.length).toBeGreaterThan(1);
  expect(lines.every(line=>line.length<=90)).toBe(true);
 });
});

describe('narration pacing',()=>{it('slows progressive options 20 percent and preserves instant',()=>{expect(narrationDelay).toEqual({slow:1020,normal:624,fast:312,instant:0});});});

describe('paragraph and dialogue structure',()=>{
 it('normalizes soft wraps but preserves paragraph boundaries',()=>{
  expect(narrationBlocks('Morning settles over\nDasahi.\n\nA cart rattles by.')).toEqual([
   {kind:'narration',text:'Morning settles over Dasahi.'},
   {kind:'narration',text:'A cart rattles by.'}
  ]);
 });
 it('renders explicitly attributed dialogue and alternating speakers without inventing labels',()=>{
  expect(narrationBlocks('The market is busy.\n\nMara: "Fresh figs!"\n\nA guard looks over.\n\nGuard: "Move along."')).toEqual([
   {kind:'narration',text:'The market is busy.'},
   {kind:'dialogue',speaker:'Mara',text:'"Fresh figs!"'},
   {kind:'narration',text:'A guard looks over.'},
   {kind:'dialogue',speaker:'Guard',text:'"Move along."'}
  ]);
 });
 it('continues a clearly identified merchant quotation across narration beats',()=>{
  expect(narrationBlocks('Merchant: “Three jobs, if you like.”\n\nHe raises one finger. “First, the warehouse.”\n\nA second finger. “There is a bandit on the road.”')).toEqual([
   {kind:'dialogue',speaker:'Merchant',text:'“Three jobs, if you like.”'},
   {kind:'narration',text:'He raises one finger.'},
   {kind:'dialogue',speaker:'Merchant',text:'“First, the warehouse.”'},
   {kind:'narration',text:'A second finger.'},
   {kind:'dialogue',speaker:'Merchant',text:'“There is a bandit on the road.”'}
  ]);
 });
 it('retains unattributed speech as narration and does not invent a speaker',()=>{
  expect(narrationBlocks('Someone calls, "Wait!"')).toEqual([{kind:'narration',text:'Someone calls, "Wait!"'}]);
 });
 it('retains attribution wording while styling quoted speech',()=>{
  expect(narrationBlocks('Mara says, "Hello."')).toEqual([
   {kind:'narration',text:'Mara says,'},
   {kind:'dialogue',speaker:'Mara',text:'"Hello."'}
  ]);
 });
});

describe('visual line layout',()=>{
 it('reveals complete measured lines without changing source paragraphs',()=>{
  expect(visualNarrationLines('one two three four five',9,value=>value.length)).toEqual(['one two','three','four five']);
 });
 it('reflows lines when viewport width changes',()=>{
  const text='Morning settles over the harbor';
  expect(visualNarrationLines(text,12,value=>value.length).length).toBeGreaterThan(visualNarrationLines(text,40,value=>value.length).length);
 });
});

describe('phone-readable DM narration',()=>{
 it('splits an unbroken long paragraph at sentence boundaries without losing text',()=>{
  const original=Array.from({length:10},(_,i)=>'The waterfront has a busy stall number '+i+'.').join(' ');
  const paragraphs=readableNarrationParagraphs(original,18);
  expect(paragraphs.length).toBeGreaterThan(2);
  expect(paragraphs.join(' ')).toBe(original);
 });
 it('preserves separate named merchant speech',()=>{
  const blocks=narrationBlocks('You step off the boat.\n\nMara: “Welcome to my general store.”');
  expect(blocks).toEqual([{kind:'narration',text:'You step off the boat.'},{kind:'dialogue',speaker:'Mara',text:'“Welcome to my general store.”'}]);
 });
});
