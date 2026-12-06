import {test,expect} from '@playwright/test';

test('legacy adventure shows the bundled world map and opens Frostmere',async({page})=>{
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
 await section.getByLabel('Legacy campaign creation').getByLabel('New campaign name').fill('Map smoke');
 await section.getByLabel('Legacy campaign creation').getByRole('button',{name:'New',exact:true}).click();
 await navigate('Map');
 const world=page.getByTestId('world-map-pane');
 await expect(world).toBeVisible();
 const img=world.locator('img');
 await expect(img).toHaveAttribute('src','/four-keeps-world.webp?v=1448-20261206');
 await expect.poll(()=>img.evaluate((el:HTMLImageElement)=>el.complete&&el.naturalWidth===1448&&el.naturalHeight===1086)).toBe(true);
 await page.getByRole('button',{name:'Open Frostmere Highlands regional map'}).click();
 const region=page.getByTestId('frostmere-region');
 await expect(region).toBeVisible();
 const regionalImg=region.locator('img');
 await expect(regionalImg).toHaveAttribute('src','/frostmere-highlands.webp?v=1448-20261206');
 await expect.poll(()=>regionalImg.evaluate((el:HTMLImageElement)=>el.complete&&el.naturalWidth===1448&&el.naturalHeight===1086)).toBe(true);
 await page.getByRole('button',{name:'Close Region'}).click();
 await expect(region).toHaveCount(0);
});
