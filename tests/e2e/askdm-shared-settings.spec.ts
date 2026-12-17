import {test,expect} from '@playwright/test';
test('Help respects saved settings code across refresh',async({page})=>{
 await page.addInitScript(()=>localStorage.setItem('four-keeps-access-code','test-access-code'));
 let code='';
 await page.route('**/api/help',route=>{code=route.request().headers()['x-four-keeps-access']||'';return route.fulfill({status:200,contentType:'application/json',body:JSON.stringify({answer:'Help remembers this question.'})});});
 await page.goto('/four-keeps/');
 await page.getByRole('button',{name:'Help',exact:true}).click();
 await page.getByRole('textbox',{name:'Ask Help question'}).fill('Does my character have proficiency?');
 await page.getByRole('button',{name:'Ask Help',exact:true}).click();
 await expect(page.getByText('Help remembers this question.')).toBeVisible();
 expect(code).toBe('test-access-code');
 await page.reload();
 await page.getByRole('button',{name:'Help',exact:true}).click();
 await expect(page.getByText('Help remembers this question.')).toBeVisible();
});
