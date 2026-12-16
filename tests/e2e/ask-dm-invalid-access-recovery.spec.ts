import {test,expect} from '@playwright/test';

test('Ask DM explains invalid saved code and can verify replacement without losing question',async({page})=>{
 await page.goto('/four-keeps/');
 await page.evaluate(()=>{
  const now=new Date().toISOString();
  localStorage.setItem('four-keeps-access-code','old-test-code');
  localStorage.setItem('four-keeps-character-drafts-v1',JSON.stringify([{schemaVersion:1,id:'auth-test',status:'draft',rules:{edition:'2024',allowCompatibleLegacy:false},step:'abilities',identity:{name:'Rogue Test',pronouns:'',appearance:'',personality:'',backstory:'',portrait:null},selections:{classId:'rogue'},createdAt:now,updatedAt:now}]));
 });
 await page.reload();
 await page.route('**/api/ask-dm',async route=>{
  const code=route.request().headers()['x-four-keeps-access'];
  await route.fulfill({status:code==='correct-test-code'?200:401,contentType:'application/json',body:JSON.stringify(code==='correct-test-code'?{answer:'The Disguise Kit is useful for infiltration.'}:{error:'Incorrect game access code.'})});
 });
 await page.route('**/api/dm',async route=>{
  const ok=route.request().headers()['x-four-keeps-access']==='correct-test-code';
  await route.fulfill({status:ok?200:401,contentType:'application/json',body:JSON.stringify(ok?{ready:true}:{error:'Incorrect game access code.'})});
 });
 await page.getByRole('button',{name:'Characters',exact:true}).click();
 await page.getByRole('button',{name:/Rogue Test.*Resume draft/}).click();
 const prompt='Which kit should I use?';
 await page.getByRole('textbox',{name:'Your question'}).fill(prompt);
 await page.getByRole('button',{name:'Ask DM',exact:true}).click();
 await expect(page.getByRole('alert')).toContainText('rejected');
 await expect(page.getByRole('textbox',{name:'Your question'})).toHaveValue(prompt);
 await page.getByRole('textbox',{name:'Verify or replace game access code'}).fill('correct-test-code');
 await page.getByRole('button',{name:'Verify & Save'}).click();
 await expect(page.getByText('DM access verified and saved on this device. You can retry your question.')).toBeVisible();
 await page.getByRole('button',{name:'Ask DM',exact:true}).click();
 await expect(page.getByText('The Disguise Kit is useful for infiltration.')).toBeVisible();
});
