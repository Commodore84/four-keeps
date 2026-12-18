import {test,expect} from '@playwright/test';

test('character builder shared header stays accessible while scrolling and jumps to steps',async({page})=>{
 await page.setViewportSize({width:390,height:844});
 await page.goto('/four-keeps/');
 await page.getByRole('button',{name:'Characters',exact:true}).click();
 await page.getByRole('button',{name:'Create character'}).click();
 const header=page.getByRole('banner',{name:'Four Keeps persistent header'});
 const scroller=page.locator('[data-creator-scroll]');
 await expect(header).toBeVisible();
 await scroller.evaluate(el=>el.scrollTo({top:el.scrollHeight,behavior:'instant'}));
 await expect.poll(()=>scroller.evaluate(el=>el.scrollTop)).toBeGreaterThan(500);
 await expect(header).toBeInViewport();
 const summary=page.getByLabel('Live character summary');
 await expect(summary).toBeInViewport();
 const rectangles=await page.evaluate(()=>({header:document.querySelector('[aria-label="Four Keeps persistent header"]')?.getBoundingClientRect().bottom??0,summary:document.querySelector('[aria-label="Live character summary"]')?.getBoundingClientRect().top??0}));
 expect(rectangles.summary).toBeGreaterThanOrEqual(rectangles.header-2);
 await header.getByRole('button',{name:'Build Steps'}).click();
 await expect(page.getByRole('navigation',{name:'Character creation steps'})).toBeInViewport();
 await header.getByRole('button',{name:'Scroll to top of page'}).click();
 await expect.poll(()=>scroller.evaluate(el=>el.scrollTop)).toBeLessThan(5);
 await header.getByRole('button',{name:'Open navigation menu'}).click();
 await expect(page.getByRole('navigation',{name:'Primary navigation'}).getByRole('button',{name:'Help'})).toBeVisible();
 await page.getByRole('navigation',{name:'Primary navigation'}).getByRole('button',{name:'Home'}).click();
 await expect(page.getByLabel('Four Keeps landing page')).toBeVisible();
});
for(const width of [320,390,402])test('iPhone character builder bottom clearance and persistence at '+width+'px',async({page})=>{
 await page.setViewportSize({width,height:812});
 await page.goto('/four-keeps/');
 await page.getByRole('button',{name:'Characters',exact:true}).click();
 await page.getByRole('button',{name:'Create character'}).click();
 const scroller=page.locator('[data-creator-scroll]');
 const header=page.getByRole('banner',{name:'Four Keeps persistent header'});
 await expect(header).toBeVisible();
 await scroller.evaluate(el=>el.scrollTo({top:el.scrollHeight,behavior:'instant'}));
 const geometry=await page.evaluate(()=>{
  const screen=document.querySelector('.four-keeps-screen');
  const card=document.querySelector('[aria-label="Character creator"]');
  const inner=document.querySelector('[data-creator-scroll]');
  if(!(screen instanceof HTMLElement)||!(card instanceof HTMLElement)||!(inner instanceof HTMLElement))throw new Error('screen shell missing');
  return {screenBottom:screen.getBoundingClientRect().bottom,
   viewport:window.innerHeight,
   cardGap:window.innerHeight-card.getBoundingClientRect().bottom,
   bottom:inner.scrollHeight-inner.clientHeight-inner.scrollTop};
 });
 expect(Math.abs(geometry.screenBottom-geometry.viewport)).toBeLessThanOrEqual(1);
 expect(geometry.cardGap).toBeGreaterThanOrEqual(0);
 expect(geometry.cardGap).toBeLessThanOrEqual(40);
 expect(geometry.bottom).toBeLessThan(2);
 await expect(header).toBeInViewport();
 const summary=page.getByLabel('Live character summary');
 await expect(summary).toBeInViewport();
 expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
 const before=await page.evaluate(()=>localStorage.getItem('four-keeps-character-drafts-v1'));
 expect(before).toBeTruthy();
 await page.reload();
 const after=await page.evaluate(()=>localStorage.getItem('four-keeps-character-drafts-v1'));
 expect(after).toBe(before);
 await page.getByRole('button',{name:'Characters',exact:true}).click();
 await expect(page.getByLabel('Four Keeps persistent header')).toBeVisible();
});
