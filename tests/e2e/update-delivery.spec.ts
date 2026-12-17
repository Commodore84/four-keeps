import {test,expect} from '@playwright/test';

test('installed app notices an updated release and reloads without deleting local data',async({page})=>{
  await page.setViewportSize({width:390,height:844});
  await page.addInitScript(()=>localStorage.setItem('fk-update-save-probe','keep-me'));
  let requests=0;
  await page.route(/\/release\.json\?check=/,async route=>{
    requests++;
    await route.fulfill({status:200,contentType:'application/json',body:JSON.stringify({version:'next-release-for-test'}),headers:{'Cache-Control':'no-store'}});
  });
  await page.goto('/four-keeps/');
  const notice=page.getByRole('status',{name:'Four Keeps update available'});
  await expect(notice).toBeVisible({timeout:10000});
  expect(requests).toBeGreaterThan(0);
  await notice.getByRole('button',{name:'Update'}).click();
  await expect(page).toHaveURL(/fk-refresh=/);
  expect(await page.evaluate(()=>localStorage.getItem('fk-update-save-probe'))).toBe('keep-me');
});
test('home Refresh bypasses stale navigation response and keeps stored data',async({page})=>{
  await page.addInitScript(()=>localStorage.setItem('fk-update-save-probe','keep-me'));
  await page.goto('/four-keeps/');
  await page.getByRole('button',{name:'Refresh Four Keeps'}).click();
  await expect(page).toHaveURL(/fk-refresh=/);
  expect(await page.evaluate(()=>localStorage.getItem('fk-update-save-probe'))).toBe('keep-me');
});
