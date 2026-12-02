import {describe,it,expect} from 'vitest';
import {parseMerchantDiscountRequest,merchantPurchaseReply,merchantPurchaseNarration,merchantPurchaseRequest,sanitizeMerchantNarration} from './merchantDialogue';

describe('natural merchant conversation parsing',()=>{
 it.each([
  ['Could you give me 10% off?',1000,10],
  ['How about a 5% discount?',1000,5],
  ['Could you knock 15% off the whole order?',1000,15],
  ['Would you take 9 GP for it?',1000,10],
  ['I offer 90 SP for everything.',1000,10],
  ['Could you accept 900 CP?',1000,10],
  ['I will pay 8 gold for the lot.',1000,20],
 ])('recognizes a concrete proposed discount in %s', (message,total,expected)=>{
  expect(parseMerchantDiscountRequest(message,total)).toBe(expected);
 });
 it.each(['What is your best price?','Could you do better?','What are your opening hours?','I will take it','I offer 20 GP for it'])('%s',message=>{
  // Price discussions without a valid lower numeric offer never authorize a discount.
  expect(parseMerchantDiscountRequest(message,1000)).toBeNull();
 });
 it.each(['Deal','Sounds good','You have a deal','I will take them','Confirm purchase','That works for me'])('%s',message=>{
  expect(merchantPurchaseReply(message)).toBe('accept');
 });
 it.each(['No thanks','Cancel order','Not today','Forget it'])('%s',message=>{
  expect(merchantPurchaseReply(message)).toBe('cancel');
 });
 it.each(['Could I have 10% off?','Maybe later','I would buy it for 8 GP'])('%s',message=>{
  expect(merchantPurchaseReply(message)).toBeNull();
 });
});

describe('completed merchant checkout',()=>{
 it('names actual purchased quantities in natural narration',()=>{
  const result=merchantPurchaseNarration('1 × Potion of Healing, 20 × Arrows');
  expect(result).toContain('potion of healing');
  expect(result).toContain('arrows');
  expect(result).not.toContain('20 × Arrows');
  expect(result).toContain('Need anything else');
  expect(result).not.toContain('Purchase confirmed');
 });
});


describe('in-world purchase dialogue',()=>{
 it('renders a shopping cart as the character speaking, not a mechanical receipt',()=>{
  const details='4 × Dagger, 1 × Shortbow, 1 × Studded Leather Armor, 1 × Burglar’s Pack, 1 × Quiver, 60 × Arrows, 1 × Disguise Kit, 1 × Gaming Set (Dice)';
  const player=merchantPurchaseRequest(details);
  expect(player).toMatch(/^I'll take four daggers, a shortbow/);
  expect(player).toContain('60 arrows');
  expect(player).toContain('a disguise kit');
  expect(player).toContain('a suit of studded leather armor');
  expect(player).not.toContain(' × ');
  const reply=merchantPurchaseNarration(details);
  expect(reply).toContain('dagger');
  expect(reply).not.toContain(' × ');
  expect(reply).not.toContain('purchases—');
 });
});

describe('merchant narration inventory guard',()=>{
 const dump='The merchant says, “Here’s the current stock.” - Club — 1 sp each (12 in stock) - Dagger — 2 gp each (12 in stock) - Greatclub — 2 sp each (12 in stock) - Handaxe — 5 gp each (12 in stock) - Javelin — 5 sp each (12 in stock)';
 it('replaces long inventory dumps with an in-world response',()=>{
  const result=sanitizeMerchantNarration(dump);
  expect(result.inventoryDump).toBe(true);
  expect(result.text).not.toContain('12 in stock');
  expect(result.text).not.toContain('Club');
  expect(result.text).toContain('merchant');
 it('replaces long spoken comma-separated weapon price lists while allowing item quotes',()=>{
  const dump='The merchant nods. Merchant: “If you’d like to browse weapons first, here’s what I have on hand: Club for 1 cp, Dagger for 200 cp, Greatclub for 20 cp, Handaxe for 500 cp, Javelin for 50 cp, Shortbow for 2500 cp, and Halberd for 2000 cp.”';
  const cleaned=sanitizeMerchantNarration(dump);
  expect(cleaned.inventoryDump).toBe(true);
  expect(cleaned.text).toContain('merchant');
  expect(cleaned.text).toContain('Anything particular');
  expect(cleaned.text).not.toContain('Shortbow for');
  expect(cleaned.text).not.toContain('cp');
  const brief='The merchant says, “The dagger is 2 gp, and the shortbow is 25 gp.”';
  expect(sanitizeMerchantNarration(brief)).toEqual({text:brief,inventoryDump:false});
 });
 });
 it('does not alter ordinary merchant banter or individual-item prices',()=>{
  const text='The merchant smiles. “That shortbow is 25 gp. Good choice.”';
  expect(sanitizeMerchantNarration(text)).toEqual({text,inventoryDump:false});
 });
});
