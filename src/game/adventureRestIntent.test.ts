import {describe,it,expect} from 'vitest';
import {adventureRestIntent} from './adventureRestIntent';
describe('explicit adventuring recovery intent',()=>{
 it.each(['I make camp for the night','I pitch my tent and sleep overnight','I rent a room for the night','I stay at the inn tonight','I take a long rest'])('routes %s through Long Rest safety review',message=>expect(adventureRestIntent(message,true)).toBe('long'));
 it.each(['I take a short rest','I nap for an hour','Can I take a short rest?'])('routes %s through Short Rest safety review',message=>expect(adventureRestIntent(message,true)).toBe('short'));
 it.each(['Where is an inn?','Can I camp here overnight?','What is a long rest?','I ask the guard about lodging','I cast Sleep on the guard','I inspect the rest of the room','I ask Mara about a rest'])('does not spend time for %s',message=>expect(adventureRestIntent(message,true)).toBeNull());
});
