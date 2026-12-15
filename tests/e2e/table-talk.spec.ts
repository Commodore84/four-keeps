import {test,expect} from '@playwright/test';
test.use({viewport:{width:390,height:844},isMobile:true,hasTouch:true});
test('Table is a separate persistent out-of-character conversation with the same adventure',async({page})=>{
 await page.goto('/four-keeps/');
 await page.getByRole('button',{name:'Settings',exact:true}).click();
 const navigate=async(label:string)=>{
  const menu=page.getByRole('button',{name:'Open navigation menu'});
  if(await menu.getAttribute('aria-expanded')!=='true')await menu.click();
  await page.getByRole('navigation',{name:'Primary navigation'}).getByRole('button',{name:label,exact:true}).click();
 };
 await navigate('Developer');
 const development=page.getByLabel('Development section');
 if(!(await development.getByLabel('Legacy campaign creation').isVisible()))await development.locator('summary').first().click();
 await development.getByLabel('Legacy campaign creation').getByLabel('New campaign name').fill('Table Talk Test');
 await development.getByLabel('Legacy campaign creation').getByRole('button',{name:'New',exact:true}).click();
 await navigate('Table');
 await expect(page.getByRole('heading',{name:'Table',exact:true})).toBeVisible();
 await expect(page.getByText('Out of character. Discuss strategy and rules without advancing the adventure.')).toBeVisible();
 await expect(page.getByText('No companions yet.')).toBeVisible();
 let calls=0;
 await page.route('**/api/table',async route=>{
  calls++;
  const post=route.request().postDataJSON();
  expect(post.companions).toHaveLength(0);
  if(calls===1) {
   expect(post.message).toBe('What should our approach be?');
   expect(post.history).toHaveLength(0);
  } else {
   expect(post.message).toBe('What did I suggest earlier?');
   expect(post.history).toEqual(expect.arrayContaining([
    expect.objectContaining({kind:'user',speaker:'You',text:'What should our approach be?'}),
    expect.objectContaining({kind:'dm',speaker:'DM',text:'You can discuss the approach before taking action.'})
   ]));
  }
  await route.fulfill({status:200,contentType:'application/json',body:JSON.stringify({
    replies:[{speaker:'DM',text:calls===1?'You can discuss the approach before taking action.':'You suggested scouting the entrance first.'}],
    plan:'Scout the entrance before advancing'
  })});
 });
 // Stub the locally configured access code in the app settings and let the page use it.
 await navigate('Settings');
 await page.getByRole('checkbox',{name:'AI Dungeon Master mode'}).check();
 await page.getByLabel('Game access code').fill('test-access-code-that-is-long');
 await navigate('Table');
 // Table uses the same persistent bottom dock as Adventure, never a second
 // floating chat form in the middle of the conversation.
 const dock=page.getByLabel('Adventure message dock');
 await expect(dock.getByRole('textbox',{name:'Talk to the table'})).toHaveCount(1);
 await expect(page.getByRole('textbox',{name:'Talk to the table'})).toHaveCount(1);
 await expect(page.getByRole('button',{name:'Send to Table'})).toHaveCount(1);
 await expect(page.locator('#table-message')).toHaveCount(0);
 await expect(dock.getByRole('textbox')).toHaveAttribute('placeholder','What would you like to discuss?');
 await page.getByRole('textbox',{name:'Talk to the table'}).fill('What should our approach be?');
 await page.getByRole('button',{name:'Send to Table'}).click();
 await expect(page.getByText('You can discuss the approach before taking action.')).toBeVisible();
 await expect(page.getByText('Scout the entrance before advancing')).toBeVisible();
 await page.getByRole('textbox',{name:'Talk to the table'}).fill('What did I suggest earlier?');
 await page.getByRole('button',{name:'Send to Table'}).click();
 await expect(page.getByText('You suggested scouting the entrance first.')).toBeVisible();
 await expect.poll(()=>calls).toBe(2);
 await navigate('Adventure');
 await expect(page.getByRole('textbox',{name:'Message the Dungeon Master'})).toHaveCount(1);
 await navigate('Table');
 await expect(page.getByText('You can discuss the approach before taking action.')).toBeVisible();
 await page.reload();
 await page.getByRole('button',{name:'Campaigns',exact:true}).click();
 await page.getByRole('button',{name:/Continue Adventure/}).click();
 await navigate('Table');
 await expect(page.getByText('Scout the entrance before advancing')).toBeVisible();
});
