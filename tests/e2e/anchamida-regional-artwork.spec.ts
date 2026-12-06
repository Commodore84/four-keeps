import {test,expect} from '@playwright/test';

test.use({viewport:{width:390,height:844},isMobile:true,hasTouch:true});

test('all eleven other Anchamida regions open their own 1448x1086 bundled images on iPhone',async({page})=>{
 test.setTimeout(120000);
 await page.goto('/four-keeps/');
 await page.getByRole('button',{name:'Settings',exact:true}).click();
 const navigate=async(tab:string)=>{
  const menu=page.getByRole('button',{name:'Open navigation menu'});
  if(await menu.getAttribute('aria-expanded')!=='true')await menu.click();
  await page.getByRole('navigation',{name:'Primary navigation'}).getByRole('button',{name:tab,exact:true}).click();
 };
 await navigate('Developer');
 const section=page.getByLabel('Development section');
 if(!(await section.getByLabel('Legacy campaign creation').isVisible()))await section.locator('summary').first().click();
 await section.getByLabel('Legacy campaign creation').getByLabel('New campaign name').fill('Regional art smoke');
 await section.getByLabel('Legacy campaign creation').getByRole('button',{name:'New',exact:true}).click();
 await navigate('Map');
 const world=page.getByTestId('world-map-pane');
 await expect(world).toBeVisible();
 for(const [name,filename] of [
  ['Shadowsong Forest','shadowsong-forest.webp'],
  ['Southwest Coast','southwest-coast.webp'],
  ['Eastern Frontier','eastern-frontier.webp'],
  ['Northern Foothills','northern-foothills.webp'],
  ['Northeastern Bay','northeastern-bay.webp'],
  ['Southern Wetlands','southern-wetlands.webp'],
  ['Thalen Riverlands','thalen-riverlands.webp'],
  ['Eastern Desert','eastern-desert.webp'],
  ['Southern Uplands','southern-uplands.webp'],
  ['Southeastern Coast','southeastern-coast.webp'],
  ['Ember Isle','ember-isle.webp'],
 ] as const){
  await page.getByRole('button',{name:'Open '+name+' regional map'}).click({timeout:9000});
  const region=page.getByTestId('frostmere-region');
  await expect(region).toBeVisible();
  const img=region.locator('img');
  await expect(img).toHaveAttribute('src','/'+filename+'?v=1448-20261206');
  await expect.poll(()=>img.evaluate((el:HTMLImageElement)=>el.complete&&el.naturalWidth===1448&&el.naturalHeight===1086)).toBe(true);
  await expect(region.getByText(name,{exact:true})).toBeVisible();
  await page.getByRole('button',{name:'Close Region'}).click();
  await expect(region).toHaveCount(0);
 }
 await expect(world).toBeVisible();
});
