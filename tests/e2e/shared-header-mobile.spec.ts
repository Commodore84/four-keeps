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
});