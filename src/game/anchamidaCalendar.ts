/** Shared Anchamida calendar. Mechanics retain elapsed minutes; players see four six-hour watches. */
export const ANCHAMIDA_MONTHS = [
  'Frosthold','Rimeveil','Thawmark',
  'Rainmoot','Bloomtide','Greenmantle',
  'Brightmere','Goldfield','Harvestmere',
  'Emberleaf','Duskmere','Hallowfen',
] as const;
export const ANCHAMIDA_SEASONS = ['Winter','Spring','Summer','Autumn'] as const;
export const ANCHAMIDA_WATCHES = ['Firstlight','Highsun','Eventide','Nightwatch'] as const;
export const ANCHAMIDA_HOLIDAYS = [
 {name:'Hearthwake',month:1,day:15,description:'Gather around communal fires, share food and shelter, and remember those lost to winter.'},
 {name:'The Greening',month:4,day:15,description:'Celebrate planting, new beginnings, and blessings for travelers and farmers.'},
 {name:'The Grand Fair',month:7,day:15,description:'Celebrate trade, craftsmanship, traveling merchants, performances, and games.'},
 {name:'Veilfall',month:10,day:15,description:'Honor the departed with lanterns, masks, and old stories.'},
] as const;
export const ANCHAMIDA_START_YEAR = 472;
export const ANCHAMIDA_MINUTES_PER_WATCH = 360;
export const ANCHAMIDA_MINUTES_PER_DAY = 1440;
export const ANCHAMIDA_DAYS_PER_MONTH = 30;
export const ANCHAMIDA_DAYS_PER_YEAR = 360;
export type AnchamidaDate = {
 year:number; monthIndex:number; day:number; month:string; season:string; watch:string;
 watchIndex:number; dayOfYear:number; holiday:(typeof ANCHAMIDA_HOLIDAYS)[number]|null;
};
export function anchamidaDate(elapsedMinutes:number=0):AnchamidaDate {
 const minutes=Number.isFinite(elapsedMinutes)?Math.max(0,Math.floor(elapsedMinutes)):0;
 const days=Math.floor(minutes/ANCHAMIDA_MINUTES_PER_DAY);
 const dayOfYear=days%ANCHAMIDA_DAYS_PER_YEAR;
 const monthIndex=Math.floor(dayOfYear/ANCHAMIDA_DAYS_PER_MONTH);
 const day=dayOfYear%ANCHAMIDA_DAYS_PER_MONTH+1;
 const watchIndex=Math.floor(minutes%ANCHAMIDA_MINUTES_PER_DAY/ANCHAMIDA_MINUTES_PER_WATCH);
 return {year:ANCHAMIDA_START_YEAR+Math.floor(days/ANCHAMIDA_DAYS_PER_YEAR),
  monthIndex,month:ANCHAMIDA_MONTHS[monthIndex],day,dayOfYear,
  season:ANCHAMIDA_SEASONS[Math.floor(monthIndex/3)],watchIndex,watch:ANCHAMIDA_WATCHES[watchIndex],
  holiday:ANCHAMIDA_HOLIDAYS.find(h=>h.month===monthIndex&&h.day===day)??null};
}
export function formattedAnchamidaDate(elapsedMinutes:number=0):string {
 const date=anchamidaDate(elapsedMinutes);
 return `${date.day} ${date.month}, ${date.year}`;
}
