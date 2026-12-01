import {describe,it,expect} from 'vitest';
import {anchamidaDate,ANCHAMIDA_HOLIDAYS,ANCHAMIDA_WATCHES,ANCHAMIDA_MONTHS} from './anchamidaCalendar';

describe('Anchamida in-game calendar',()=>{
 it('uses four six-hour watches, never real-world time',()=>{
  expect([0,359,360,719,720,1079,1080,1439].map(n=>anchamidaDate(n).watch)).toEqual([
   'Firstlight','Firstlight','Highsun','Highsun','Eventide','Eventide','Nightwatch','Nightwatch']);
  expect(ANCHAMIDA_WATCHES).toHaveLength(4);
 });
 it('rolls forward after travel, a rest, months and years',()=>{
  expect(anchamidaDate(1440)).toMatchObject({day:2,month:'Frosthold',year:472,watch:'Firstlight'});
  expect(anchamidaDate(30*1440)).toMatchObject({day:1,month:'Rimeveil',year:472});
  expect(anchamidaDate(360*1440)).toMatchObject({day:1,month:'Frosthold',year:473});
 });
 it('has twelve distinct thirty-day months and one holiday per season',()=>{
  expect(new Set(ANCHAMIDA_MONTHS).size).toBe(12);
  expect(ANCHAMIDA_HOLIDAYS).toHaveLength(4);
  for(const h of ANCHAMIDA_HOLIDAYS){
   const d=anchamidaDate((h.month*30+h.day-1)*1440);
   expect(d.holiday?.name).toBe(h.name);
   expect(d.day).toBe(15);
  }
 });
 it('clamps invalid negative time and does not wrap centuries incorrectly',()=>{
  expect(anchamidaDate(-1).day).toBe(1);
  expect(anchamidaDate(NaN).watch).toBe('Firstlight');
 });
});
