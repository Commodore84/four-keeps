import {test,expect} from '@playwright/test';

test.use({viewport:{width:390,height:844},isMobile:true,hasTouch:true});

test('iPhone single-finger drag pans the zoomed map without activating regional links',async({page})=>{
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
 await section.getByLabel('Legacy campaign creation').getByLabel('New campaign name').fill('One finger map pan');
 await section.getByLabel('Legacy campaign creation').getByRole('button',{name:'New',exact:true}).click();
 await navigate('Map');
 const world=page.getByTestId('world-map-pane');
 await expect(world).toBeVisible();
 await expect(page.getByRole('button',{name:'Show Map Details'})).toHaveAttribute('aria-pressed','false');
 await page.getByRole('button',{name:'Show Map Details'}).click();
 await expect(world.locator('.region-discovery-marker')).toHaveCount(12);
 await expect(world.locator('.region-discovery-icon').first()).toHaveCSS('width','20px');
 await world.scrollIntoViewIfNeeded();
 await world.hover();
 await page.keyboard.down('Control');
 for(let i=0;i<6;i++)await page.mouse.wheel(0,-100);
 await page.keyboard.up('Control');
 await expect.poll(()=>world.locator('.region-discovery-name').count()).toBe(12);
 const before=await page.getByTestId('world-map-camera').getAttribute('style');
 const rect=await world.boundingBox();expect(rect).toBeTruthy();
 const x=rect!.x+rect!.width*.45,y=rect!.y+rect!.height*.56;
 const client=await page.context().newCDPSession(page);
 await client.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x,y,id:1}]});
 for(let i=1;i<=8;i++)await client.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x:x+i*8,y:y+i*3,id:1}]});
 await client.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
 await expect.poll(()=>page.getByTestId('world-map-camera').getAttribute('style')).not.toBe(before);
 await expect(page.getByTestId('frostmere-region')).toHaveCount(0);
 await expect(world.locator('.region-discovery-marker')).toHaveCount(12);
 const beforePinch=await page.getByTestId('world-map-camera').getAttribute('style');
 await client.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x:x-55,y,id:2},{x:x+55,y,id:3}]});
 for(let i=1;i<=5;i++)await client.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x:x-55+i*6,y,id:2},{x:x+55-i*6,y,id:3}]});
 await client.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
 await expect.poll(()=>page.getByTestId('world-map-camera').getAttribute('style')).not.toBe(beforePinch);
 await page.getByRole('button',{name:'Show Map Details'}).click();
 await expect(world.locator('.region-discovery-marker')).toHaveCount(0);
 await page.screenshot({path:'test-results/anchamida-one-finger-pan.png'});
});
