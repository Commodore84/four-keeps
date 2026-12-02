import {test,expect,type Page} from '@playwright/test';
async function navigate(page:Page,tab:string) {
 const menu=page.getByRole('button',{name:'Open navigation menu'});
 await menu.click();
 await page.getByRole('navigation',{name:'Primary navigation'}).getByRole('button',{name:tab,exact:true}).click();
}
test('portrait iPhone displays two 4:3 map panes with tap-through Dasahi prototype',async({page})=>{
 test.setTimeout(90000);
 await page.setViewportSize({width:353,height:768});
 await page.goto('/four-keeps/');
 await page.evaluate(()=>{
  const draft={schemaVersion:1,id:'dual-map-rogue',status:'draft',rules:{edition:'2024',allowCompatibleLegacy:true},step:'review',
   identity:{name:'Raven',pronouns:'they/them',appearance:'',personality:'',backstory:'',portrait:null},
   selections:{speciesId:'elf',lineageId:'wood-elf',backgroundId:'criminal',classId:'rogue',toolReplacement:'Herbalism Kit',
    classChoices:{'class-skills':['Perception','Acrobatics','Investigation','Deception'],expertise:['Perception','Acrobatics'],'weapon-mastery':['Dagger','Shortbow']},
    abilities:{method:'standard',base:{Str:8,Dex:15,Con:14,Int:13,Wis:12,Cha:10},bonusMode:'two-one',bonuses:{Dex:2,Int:1},rolls:[],rollDice:[]},
    equipment:{classPackage:0,backgroundPackage:0,purchases:{},equipped:{weapons:[]}}},createdAt:new Date().toISOString(),updatedAt:new Date().toISOString()};
  localStorage.setItem('four-keeps-character-drafts-v1',JSON.stringify([draft]));
 });
 await page.reload();
 await page.getByRole('button',{name:'Campaigns',exact:true}).click();
 await page.getByRole('button',{name:'New Adventure'}).click();
 await page.getByLabel('Starting character').selectOption('dual-map-rogue');
 await page.getByRole('button',{name:'Begin Adventure'}).click();
 await navigate(page,'Map');
 const world=page.getByTestId('world-map-pane');
 const city=page.getByTestId('detail-map-pane');
 await expect(world).toBeVisible();
 await expect(city).toHaveCount(0);
 const empty=page.getByRole('note',{name:'Detailed map placeholder'});
 await expect(empty).toBeVisible();
 await expect(empty).toContainText('Detailed maps acquired in game can be viewed here by tapping on that location on the world map above.');
 await expect(empty.getByRole('heading')).toHaveCount(0);
 const worldTitle=page.getByRole('heading',{name:'Anchamida',exact:true});
 expect(await worldTitle.evaluate(el=>getComputedStyle(el).textAlign)).toBe('center');
 await page.screenshot({path:'test-results/anchamida-empty-map-portrait.png',fullPage:false});
 await page.getByRole('button',{name:'Dasahi'}).click();
 await expect(city).toHaveCount(0);
 await expect(empty).toBeVisible();
 await page.getByRole('button',{name:'Dasahi'}).click();
 await expect(empty).toHaveCount(0);
 await expect(city).toBeVisible();
 const cityTitle=page.getByRole('heading',{name:'Dasahi',exact:true});
 expect(await cityTitle.evaluate(el=>getComputedStyle(el).textAlign)).toBe('center');
 const worldFont=await worldTitle.evaluate(el=>getComputedStyle(el).fontFamily);
 const cityFont=await cityTitle.evaluate(el=>getComputedStyle(el).fontFamily);
 expect(worldFont).toBe(cityFont);
 expect(Number.parseFloat(await cityTitle.evaluate(el=>getComputedStyle(el).fontSize))).toBeLessThan(Number.parseFloat(await worldTitle.evaluate(el=>getComputedStyle(el).fontSize)));
 const [a,b]=await Promise.all([world.boundingBox(),city.boundingBox()]);
 expect(a&&b).toBeTruthy();
 expect(a!.width/a!.height).toBeCloseTo(4/3,1);
 expect(b!.width/b!.height).toBeCloseTo(4/3,1);
 expect(b!.y).toBeGreaterThan(a!.y+a!.height);
 await expect(page.getByRole('button',{name:'Zoom in'})).toHaveCount(0);
 await expect(page.getByRole('button',{name:'Travel',exact:true})).toHaveCount(0);
 await expect(page.getByRole('button',{name:'Dasahi'})).toBeVisible();
 await page.screenshot({path:'test-results/anchamida-dual-map-portrait.png',fullPage:false});
 await page.getByRole('button',{name:'Dasahi'}).click();
 await expect(city).toBeVisible();
 await city.getByRole('button',{name:'Harbor'}).click();
 await expect(page.getByLabel('Selected city location')).toContainText('Harbor');
 await expect(world).toBeVisible();
 const limits=await page.evaluate(()=>{
  const get=(selector:string)=>getComputedStyle(document.querySelector(selector)!);
  return {
   htmlOverflow:get('html').overflow,bodyOverflow:get('body').overflow,
   rootOverflow:get('#root').overflow,
   htmlOverscroll:get('html').overscrollBehavior,
   panelOverscroll:get('#main-content').overscrollBehavior,
   documentScrollHeight:document.documentElement.scrollHeight,
   viewportHeight:window.innerHeight
  };
 });
 expect(limits).toMatchObject({
  htmlOverflow:'hidden',bodyOverflow:'hidden',rootOverflow:'hidden',
  htmlOverscroll:'none',panelOverscroll:'none'
 });
 expect(limits.documentScrollHeight).toBeLessThanOrEqual(limits.viewportHeight+1);
 const scrollHost=page.locator('#main-content');
 await scrollHost.evaluate(el=>el.scrollTop=el.scrollHeight);
 const bottom=await scrollHost.evaluate(el=>el.scrollTop);
 await page.mouse.move(170,430);
 await page.mouse.wheel(0,1800);
 await expect.poll(()=>scrollHost.evaluate(el=>el.scrollTop)).toBe(bottom);
 expect(await page.evaluate(()=>window.scrollY)).toBe(0);
 await scrollHost.evaluate(el=>el.scrollTop=0);
 await page.mouse.wheel(0,-1800);
 expect(await page.evaluate(()=>window.scrollY)).toBe(0);
 // The same bound applies to Adventure, Player, Journal and Settings, not
 // merely to the Map tab. Pages must remain scrollable inside main-content.
 for(const tab of ['Adventure','Player','Journal','Settings','Map'] as const){
  await navigate(page,tab);
  const bounds=await page.evaluate(()=>{
   const main=document.getElementById('main-content')!;
   return {
    mainOverscroll:getComputedStyle(main).overscrollBehavior,
    rootOverscroll:getComputedStyle(document.documentElement).overscrollBehavior,
    childOverscroll:getComputedStyle(main.firstElementChild!).overscrollBehavior,
    documentY:window.scrollY
   };
  });
  expect(bounds).toMatchObject({
   mainOverscroll:'none',rootOverscroll:'none',childOverscroll:'none',documentY:0
  });
 }
});

