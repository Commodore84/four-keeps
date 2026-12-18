import {test,expect} from '@playwright/test';
import {mapWheel} from './touchInput';

test.use({viewport:{width:390,height:844},isMobile:true,hasTouch:true});

test('region markers toggle and zoom labels without changing region hit areas',async({page})=>{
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
 await section.getByLabel('Legacy campaign creation').getByLabel('New campaign name').fill('Discovery markers');
 await section.getByLabel('Legacy campaign creation').getByRole('button',{name:'New',exact:true}).click();
 await navigate('Map');
 const toggle=page.getByRole('button',{name:'Show Map Details'});
 await expect(toggle).toHaveAttribute('aria-pressed','false');
 await expect(toggle).toContainText('Details');
 const world=page.getByTestId('world-map-pane');
 await expect(world.locator('.region-discovery-marker')).toHaveCount(0);
 await toggle.click();
 await expect(toggle).toHaveAttribute('aria-pressed','true');
 await expect(world.locator('.region-discovery-marker')).toHaveCount(12);
 await expect(world.locator('.region-discovery-name')).toHaveCount(0);
 await toggle.click();
 await expect(toggle).toHaveAttribute('aria-pressed','false');
 await expect(world.locator('.region-discovery-marker')).toHaveCount(0);
 await page.getByRole('button',{name:'Open Shadowsong Forest regional map'}).click();
 await expect(page.getByTestId('frostmere-region')).toBeVisible();
 await page.getByRole('button',{name:'Close Region'}).click();
 await toggle.click();
 await world.scrollIntoViewIfNeeded();
 await world.hover();
 for(let i=0;i<5;i++)await mapWheel(page,world,-80);
 // Ctrl+wheel is the existing desktop/trackpad camera control.
 await page.keyboard.down('Control');
 for(let i=0;i<5;i++)await mapWheel(page,world,-90,true);
 await page.keyboard.up('Control');
 await expect(world.locator('.region-discovery-name')).toHaveCount(12);
 await expect(world.locator('.region-discovery-name').first()).toContainText('Frostmere Highlands');
 await page.screenshot({path:'test-results/anchamida-region-discovery-iphone.png'});
});
