import {describe,expect,it} from 'vitest';
import {boundedMapView,zoomMapAround} from './AnchamidaRegionMap';

describe('Anchamida bounded viewport',()=>{
 it('never allows offsets at minimum zoom',()=>{
  expect(boundedMapView({zoom:1,x:10000,y:-9000},360,540)).toEqual({zoom:1,x:0,y:0});
 });
 it('bounds all four map edges even after extreme dragging',()=>{
  expect(boundedMapView({zoom:3,x:99999,y:-99999},360,540)).toEqual({zoom:3,x:360,y:-540});
  expect(boundedMapView({zoom:3,x:-99999,y:99999},360,540)).toEqual({zoom:3,x:-360,y:540});
 });
 it('clamps legacy persisted offsets and zoom on viewport resize',()=>{
  expect(boundedMapView({zoom:99,x:3000,y:-3000},220,330)).toEqual({zoom:6,x:550,y:-825});
  expect(boundedMapView({zoom:2,x:100,y:-150},100,150)).toEqual({zoom:2,x:50,y:-75});
 });
 it('keeps an off-center focal point anchored when zooming in',()=>{
  const before={zoom:2,x:0,y:0};
  const after=zoomMapAround(before,3,{x:90,y:180},{width:360,height:540});
  expect(after.zoom).toBe(3);
  expect(after.x).toBe(45);
  expect(after.y).toBe(45);
 });
 it('zooming back to 1 clears any translation',()=>{
  expect(zoomMapAround({zoom:4,x:200,y:-120},1,{x:60,y:80},{width:360,height:540})).toEqual({zoom:1,x:0,y:0});
 });
 it('invalid stored numeric values cannot escape bounds',()=>{
  expect(boundedMapView({zoom:NaN,x:Infinity,y:NaN},350,525)).toEqual({zoom:1,x:0,y:0});
 });
});
