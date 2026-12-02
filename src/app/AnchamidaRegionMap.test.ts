import {describe,expect,it} from 'vitest';
import {boundedMapCamera} from './AnchamidaRegionMap';

describe('independent 4:3 map camera',()=>{
 it('starts with no offset and prevents exposed edges at 1x',()=>{
  expect(boundedMapCamera({zoom:1,x:600,y:-300},320,240)).toEqual({zoom:1,x:0,y:0});
 });
 it('supports limited 2.5x zoom and bounds both map axes',()=>{
  expect(boundedMapCamera({zoom:7,x:999,y:-999},320,240)).toEqual({zoom:2.5,x:240,y:-180});
 });
 it('keeps offsets finite for invalid input',()=>{
  expect(boundedMapCamera({zoom:NaN,x:Infinity,y:NaN},320,240)).toEqual({zoom:1,x:0,y:0});
 });
});
