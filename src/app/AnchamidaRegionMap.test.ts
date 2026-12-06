import {describe,it,expect} from 'vitest';
import {boundedMapCamera} from './AnchamidaRegionMap';

describe('Frostmere dual map camera',()=>{
 it('does not allow panning outside the map frame at 1x',()=>expect(boundedMapCamera({zoom:1,x:900,y:-900},320,240)).toEqual({zoom:1,x:0,y:0}));
 it('clamps independent camera zoom and offsets',()=>expect(boundedMapCamera({zoom:3,x:999,y:-999},320,240)).toEqual({zoom:2.5,x:240,y:-180}));
});
