import {test,expect} from '@playwright/test';

test('Ask DM uses the same in-memory access code as Settings',async({page})=>{
 await page.goto('/four-keeps/');
 await page.evaluate(()=>{
  const now=new Date().toISOString();
  localStorage.setItem('four-keeps-access-code','test-access-code-shared-with-dm');
  localStorage.setItem('four-keeps-character-drafts-v1',JSON.stringify([{
   schemaVersion:1,id:'ask-dm-test',status:'draft',
   rules:{edition:'2024',allowCompatibleLegacy:false},step:'abilities',
   identity:{name:'Test Rogue',pronouns:'',appearance:'',personality:'',backstory:'',portrait:null},
   selections:{classId:'rogue'},createdAt:now,updatedAt:now
  }]));
 });
 await page.reload();
 let receivedAccessCode='';
 await page.route('**/api/ask-dm',async route=>{
  receivedAccessCode=route.request().headers()['x-four-keeps-access']??'';
  await route.fulfill({status:200,contentType:'application/json',body:JSON.stringify({answer:'Tools help with relevant checks.'})});
 });
 await page.getByRole('button',{name:'Characters',exact:true}).click();
 await page.getByRole('button',{name:/Test Rogue.*Resume draft/}).click();
 await page.getByRole('textbox',{name:'Your question'}).fill('Which tool should I choose?');
 await page.getByRole('button',{name:'Ask DM',exact:true}).click();
 await expect(page.getByText('Tools help with relevant checks.')).toBeVisible();
 expect(receivedAccessCode).toBe('test-access-code-shared-with-dm');
});
