import {describe,it,expect} from 'vitest';
import {narrationLines,narrationDelay,narrationBlocks,visualNarrationLines,readableNarrationParagraphs,quotedSpeechBlocks,visibleSpeakerNames} from './DMNarration';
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

describe('ongoing merchant dialogue fallback',()=>{
 it('keeps the merchant caption throughout a follow-up turn with inline speech and narrated gestures',()=>{
  const text='The merchant nods once, approving without being sentimental about it.\n\n“Sensibly chosen,” he says. “Harl Mesk is down along the waterfront—same stretch of docks, just farther east.”\n\nHe gestures loosely toward the open door and the line of piers beyond. “You won’t need to leave Dasahi for it. Just follow the waterfront.”';
  const blocks=narrationBlocks(text);
  expect(blocks.filter(b=>b.kind==='dialogue').map(b=>b.speaker)).toEqual(['Merchant','Merchant','Merchant']);
  expect(blocks.filter(b=>b.kind==='dialogue').map(b=>b.text)).toEqual(['“Sensibly chosen,”','“Harl Mesk is down along the waterfront—same stretch of docks, just farther east.”','“You won’t need to leave Dasahi for it. Just follow the waterfront.”']);
  expect(blocks.map(b=>b.text).join(' ').replace(/\s+/g,' ')).toBe(text.replace(/\s+/g,' '));
 });
 it('does not invent a speaker for a quotation without actor context',()=>{
  expect(narrationBlocks('A note reads “Meet me at dawn.”')).toEqual([{kind:'narration',text:'A note reads “Meet me at dawn.”'}]);
 });
});

describe('dockworker first introduction fallback',()=>{
 it('formats spoken words after a descriptive NPC scene and a self-introduction',()=>{
  const text='Before long, one building stands out for all the wrong reasons: a broad warehouse with a warped sliding door. A harried dockworker in a stained work coat is arguing with two laborers beside a split crate, then turns at your approach.\n\nHis face has the look of a man who has recently discovered that rats can make a bad day worse.\n\n"You here for the vermin?" he asks, eyeing the bow with immediate interest. "If so, you want Harl Mesk. That’d be me."';
  const blocks=narrationBlocks(text);
  expect(blocks.filter(b=>b.kind==='dialogue')).toEqual([
   {kind:'dialogue',speaker:'Dockworker',text:'"You here for the vermin?"'},
   {kind:'dialogue',speaker:'Dockworker',text:'"If so, you want Harl Mesk. That’d be me."'}
  ]);
  expect(blocks.map(b=>b.text).join(' ').replace(/\s+/g,' ')).toBe(text.replace(/\s+/g,' '));
 });
 it('does not attribute a sign or unknown quotation to a previously met NPC across messages',()=>{
  expect(narrationBlocks('A sign reads "Closed until morning."').every(b=>b.kind==='narration')).toBe(true);
  expect(narrationBlocks('"Are you there?"').every(b=>b.kind==='narration')).toBe(true);
 });
});

describe('known NPC dialogue across subsequent turns',()=>{
 it('recognizes known Harl Mesk without a job-title introduction or structured model segments',()=>{
  const text='Harl Mesk gives you a quick once-over, taking in the bow and the cautious stance. He nods, apparently satisfied.\n\n"Good," he says. "Then I’ll keep this plain. Something’s gotten into the warehouse and it’s chewing through grain sacks."\n\nHe jerks a thumb toward the warped door. "I need the vermin dealt with so my people can get back inside. Posted pay is five gold when the job’s done."';
  const blocks=narrationBlocks(text,['Harl Mesk']);
  expect(blocks.filter(b=>b.kind==='dialogue').map(b=>b.speaker)).toEqual(['Harl Mesk','Harl Mesk','Harl Mesk']);
  expect(blocks.filter(b=>b.kind==='dialogue').map(b=>b.text)).toEqual(['"Good,"','"Then I’ll keep this plain. Something’s gotten into the warehouse and it’s chewing through grain sacks."','"I need the vermin dealt with so my people can get back inside. Posted pay is five gold when the job’s done."']);
  expect(blocks.map(b=>b.text).join(' ').replace(/\s+/g,' ')).toBe(text.replace(/\s+/g,' '));
 });
 it('does not reveal a name that is only in engine world state',()=>{
  const text='The man nods. "Good. The door is there."';
  expect(narrationBlocks(text,[]).some(block=>block.kind==='dialogue'&&block.speaker==='Harl Mesk')).toBe(false);
 });
});

describe('historical save with visible speaker but missing known-name ledger',()=>{
 it('renders already-visible Harl Mesk speech in the saved reply without modifying the journal',()=>{
  const text='Harl Mesk gives you a quick once-over, taking in the bow, the cautious stance, and the fact that you arrived under your own power rather than being carried by panicked stevedores. He nods, apparently satisfied.\n\n"Good," he says. "Then I’ll keep this plain. Something’s gotten into the warehouse and it’s chewing through grain sacks and spooking the crew. Big rats, from the sound and the marks. We shut the place up as best we could after one of the lads got nipped, but the scratching hasn’t stopped."\n\nHe jerks a thumb toward the warped door. "I need the vermin dealt with so my people can get back inside. Posted pay is five gold when the job’s done. If you’re taking it, they’re in there."\n\nThe warehouse door stands a little crooked on its track with claw marks low on the boards.';
  const blocks=narrationBlocks(text,[]);
  expect(blocks.filter(block=>block.kind==='dialogue').map(block=>block.speaker)).toEqual(['Harl Mesk','Harl Mesk','Harl Mesk']);
  expect(blocks.map(block=>block.text).join(' ').replace(/\s+/g,' ')).toBe(text.replace(/\s+/g,' '));
 });
 it('does not attribute a quoted notice to a proper name that is merely mentioned',()=>{
  expect(narrationBlocks('The sign by Harl Mesk reads "No entry."')).toEqual([{kind:'narration',text:'The sign by Harl Mesk reads "No entry."'}]);
 });
});

describe('multi-turn player-visible NPC identity and quoted prose',()=>{
 const message='Mara Vell studies you over the rim of her mug for a moment, weighing the question rather than pouncing on it. “Possibly,” she says. “I’ve worked beside worse prospects than a stranger who knows enough to ask for help after getting chewed on.” She sets the mug down. “I don’t sign on to madness, cruelty, or vague heroics with no coin behind them.\\n\\nBut honest danger? That I understand.” Her gaze flicks to your condition, then back to your face. “What job are you taking, and what share are you offering?”';
 it('remembers a name established in a previous DM message without leaking hidden identities',()=>{
  const previous=[{kind:'dm',text:'The woman pulls up a chair. “My name is Mara Vell.”'},{kind:'player',text:'Join my party?'},{kind:'dm',text:message}];
  expect(visibleSpeakerNames(previous,2)).toEqual(['Mara Vell']);
  expect(visibleSpeakerNames(previous,0)).toEqual([]);
 });
 it('splits narration and every quote under Mara Vell, preserving words across paragraphs',()=>{
  const blocks=quotedSpeechBlocks(message,['Mara Vell'])!;
  expect(blocks.filter(b=>b.kind==='dialogue').map(b=>b.speaker)).toEqual(['Mara Vell','Mara Vell','Mara Vell','Mara Vell']);
  expect(blocks.filter(b=>b.kind==='dialogue')[2].text).toContain('But honest danger? That I understand.');
  expect(blocks.map(b=>b.text).join(' ').replace(/\\s+/g,' ')).toBe(message.replace(/\\s+/g,' '));
 });
 it('does not invent a speaker for a quoted note',()=>{
  expect(quotedSpeechBlocks('A note reads “Meet me at dawn.”',['Mara Vell'])).toBeNull();
 });
});
