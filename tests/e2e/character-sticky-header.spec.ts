import {test,expect} from '@playwright/test';

test('character builder header stays accessible while scrolling and jumps to steps',async({page})=>{
 await page.setViewportSize({width:390,height:844});
 await page.goto('/four-keeps/');
 await page.getByRole('button',{name:'Characters',exact:true}).click();
 await page.getByRole('button',{name:'Create character'}).click();
 const header=page.getByRole('banner',{name:'Character builder persistent header'});
 const scroller=page.getByLabel('Page content',{exact:true});
 await expect(header).toBeVisible();
 await scroller.evaluate(el=>el.scrollTo({top:el.scrollHeight,behavior:'instant'}));
 await expect.poll(()=>scroller.evaluate(el=>el.scrollTop)).toBeGreaterThan(500);
 await expect(header).toBeInViewport();
 const summary=page.getByLabel('Live character summary');
 await expect(summary).toBeInViewport();
 const rectangles=await page.evaluate(()=>({header:document.querySelector('[aria-label="Character builder persistent header"]')?.getBoundingClientRect().bottom??0,summary:document.querySelector('[aria-label="Live character summary"]')?.getBoundingClientRect().top??0}));
 expect(rectangles.summary).toBeGreaterThanOrEqual(rectangles.header-2);
 await header.getByRole('button',{name:'Build Steps'}).click();
 await expect(page.getByRole('navigation',{name:'Character creation steps'})).toBeInViewport();
 await header.getByRole('button',{name:'Scroll to top'}).click();
 await expect.poll(()=>scroller.evaluate(el=>el.scrollTop)).toBeLessThan(5);
 await expect(header).toBeInViewport();
 await header.getByRole('button',{name:'Home'}).click();
 await expect(page.getByLabel('Four Keeps landing page')).toBeVisible();
});
