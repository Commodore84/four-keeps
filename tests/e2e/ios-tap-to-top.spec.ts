import {test,expect} from '@playwright/test';

test('tapping the iPhone top edge returns long character-builder content to its menu',async({page})=>{
 await page.setViewportSize({width:390,height:844});
 await page.goto('/four-keeps/');
 await page.getByRole('button',{name:'Characters',exact:true}).click();
 await page.getByRole('button',{name:'Create character'}).click();
 const scroller=page.getByLabel('Page content',{exact:true});
 await scroller.evaluate(el=>el.scrollTo({top:el.scrollHeight,behavior:'instant'}));
 await expect.poll(()=>scroller.evaluate(el=>el.scrollTop)).toBeGreaterThan(500);
 await page.getByRole('banner',{name:'Four Keeps persistent header'}).getByRole('button',{name:'Scroll to top of page'}).click();
 await expect.poll(()=>scroller.evaluate(el=>el.scrollTop)).toBeLessThan(5);
 await expect(page.getByRole('heading',{name:'My Characters'})).toBeInViewport();
});
