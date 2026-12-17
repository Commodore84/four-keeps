import {test,expect,type Page} from '@playwright/test';
async function menuTo(page:Page,name:string){
 const open=page.getByRole('button',{name:'Open navigation menu'});
 await expect(open).toBeVisible();
 await open.click();
 const menu=page.getByRole('navigation',{name:'Primary navigation'});
 await expect(menu).toBeVisible();
 const dest=menu.getByRole('button',{name,exact:true});
 await expect(dest).toBeVisible();
 const rect=await dest.boundingBox();
 expect(rect).not.toBeNull();
 expect(rect!.x).toBeGreaterThanOrEqual(0);
 expect(rect!.x+rect!.width).toBeLessThanOrEqual(page.viewportSize()!.width+1);
 await dest.click();
}
test.describe('shared navigation on mobile',()=>{
 for(const width of [320,390,402]){
  test('entry pages, menu actions and safe area at '+width,async({page})=>{
   await page.setViewportSize({width,height:844});
   await page.goto('/four-keeps/');
   await expect(page.getByLabel('Four Keeps landing page')).toBeVisible();
   const homeBounds=await page.evaluate(()=>({
    top:document.querySelector('[aria-label="Four Keeps landing page"]')?.getBoundingClientRect().top??0,
    scrollWidth:document.documentElement.scrollWidth
   }));
   expect(homeBounds.top).toBeGreaterThanOrEqual(75);
   expect(homeBounds.scrollWidth).toBeLessThanOrEqual(width+1);
   await page.getByRole('button',{name:'Campaigns',exact:true}).click();
   const header=page.getByRole('banner',{name:'Four Keeps persistent header'});
   await expect(header).toBeVisible();
   await menuTo(page,'Characters');
   await expect(page.getByRole('heading',{name:'My Characters'})).toBeVisible();
   await menuTo(page,'Help');
   await expect(page.getByRole('banner',{name:'Four Keeps persistent header'})).toBeVisible();
   await menuTo(page,'Campaigns');
   await menuTo(page,'Home');
   await expect(page.getByLabel('Four Keeps landing page')).toBeVisible();
  });
 }
 test('new adventure and interior menu remain usable after scrolling',async({page})=>{
  await page.setViewportSize({width:390,height:844});
  await page.goto('/four-keeps/');
  await page.getByRole('button',{name:'Campaigns',exact:true}).click();
  await page.getByRole('button',{name:/new adventure/i}).first().click();
  await expect(page.getByRole('banner',{name:'Four Keeps persistent header'})).toBeVisible();
  const scroll=page.getByLabel('Page content',{exact:true});
  await scroll.evaluate(el=>el.scrollTo({top:el.scrollHeight,behavior:'instant'}));
  await expect(page.getByRole('button',{name:'Open navigation menu'})).toBeInViewport();
  await menuTo(page,'Help');
  await menuTo(page,'Home');
 });
 test('every interior and in-game page uses identical header height, placement and branded button',async({page})=>{
  await page.setViewportSize({width:390,height:844});
  await page.goto('/four-keeps/');
  await page.getByRole('button',{name:'Campaigns',exact:true}).click();
  const metrics=async()=>page.getByRole('banner',{name:'Four Keeps persistent header'}).evaluate(el=>{
   const header=el.getBoundingClientRect();
   const button=el.querySelector<HTMLButtonElement>('button[aria-label="Open navigation menu"]');
   const castle=button?.querySelector<HTMLImageElement>('img[src="/four-keeps-emblem.svg"]');
   const title=el.querySelector<HTMLElement>('.four-keeps-header-wordmark');
   const rect=button?.getBoundingClientRect();
   if(!button||!castle||!title||!rect)throw new Error('Shared header branding missing');
   return {top:header.top,bottom:header.bottom,height:header.height,buttonY:rect.top,
    buttonSize:rect.height,font:getComputedStyle(title).fontFamily,buttonIcon:castle.getAttribute('src')};
  });
  const expected=await metrics();
  expect(expected.buttonSize).toBeGreaterThanOrEqual(44);
  for(const route of ['Characters','Help','Campaigns']){
   await menuTo(page,route);
   const actual=await metrics();
   expect(actual.height).toBeCloseTo(expected.height,1);
   expect(actual.top).toBeCloseTo(expected.top,1);
   expect(actual.buttonY).toBeCloseTo(expected.buttonY,1);
   expect(actual.font).toBe(expected.font);
  }
  await page.getByRole('button',{name:/New Adventure/}).first().click();
  expect((await metrics()).height).toBeCloseTo(expected.height,1);
  await menuTo(page,'Settings');
  expect((await metrics()).height).toBeCloseTo(expected.height,1);
  expect((await metrics()).buttonY).toBeCloseTo(expected.buttonY,1);
  await menuTo(page,'Adventure');
  const adventure=await metrics();
  expect(adventure.height).toBeCloseTo(expected.height,1);
  expect(adventure.font).toBe(expected.font);
 });

 test('Help Back returns to the exact originating screen with shared header',async({page})=>{
  await page.setViewportSize({width:390,height:844});
  await page.goto('/four-keeps/');
  await page.getByRole('button',{name:'Campaigns',exact:true}).click();
  await menuTo(page,'Help');
  const header=page.getByRole('banner',{name:'Four Keeps persistent header'});
  await expect(page.getByRole('heading',{name:'Help & Guidance'}).last()).toBeVisible();
  await expect(header.getByRole('button',{name:'Back to previous screen'})).toBeVisible();
  await header.getByRole('button',{name:'Back to previous screen'}).click();
  await expect(page.getByRole('heading',{name:'Campaigns',exact:true})).toBeVisible();
  await menuTo(page,'Settings');
  await menuTo(page,'Help');
  await header.getByRole('button',{name:'Back to previous screen'}).click();
  await expect(page.getByRole('heading',{name:'Settings',exact:true}).last()).toBeVisible();
 });

 test('Character Help retains builder state beneath persistent castle header',async({page})=>{
  await page.setViewportSize({width:390,height:844});
  await page.goto('/four-keeps/');
  await page.getByRole('button',{name:'Characters',exact:true}).click();
  await page.getByRole('button',{name:'Create character'}).click();
  const header=page.getByRole('banner',{name:'Four Keeps persistent header'});
  await menuTo(page,'Help');
  const help=page.getByRole('dialog',{name:'Character Help'});
  await expect(help).toBeVisible();
  await expect(help.getByRole('heading',{name:'Help & Guidance'})).toBeVisible();
  await expect(header).toBeInViewport();
  const hb=await header.boundingBox(),db=await help.boundingBox();
  expect(db!.y).toBeGreaterThanOrEqual(hb!.y+hb!.height-2);
  await help.evaluate(el=>el.scrollTo({top:el.scrollHeight,behavior:'instant'}));
  await expect(header.getByRole('button',{name:'Back to previous screen'})).toBeInViewport();
  await header.getByRole('button',{name:'Back to previous screen'}).click();
  await expect(help).not.toBeVisible();
  await expect(page.getByRole('navigation',{name:'Character creation steps'})).toBeVisible();
 });

});