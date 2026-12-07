import {test,expect} from '@playwright/test';

test('iPhone Adventure separates narration and speech with only player-known NPC names',async({page})=>{
 await page.goto('/four-keeps/');
 const navigate=async(tab:string)=>{
  const menu=page.getByRole('button',{name:'Open navigation menu'});
  if(await menu.count()===0){await page.getByRole('button',{name:tab,exact:true}).click();return;}
  if(await menu.getAttribute('aria-expanded')!=='true')await menu.click();
  await page.getByRole('navigation',{name:'Primary navigation'}).getByRole('button',{name:tab,exact:true}).click();
 };
 await navigate('Settings');
 await navigate('Developer');
 const panel=page.getByLabel('Development section');
 if(!(await panel.getByLabel('Legacy campaign creation').isVisible()))await panel.locator('summary').first().click();
 await panel.getByLabel('New campaign name').fill('Known speakers test');
 await panel.getByRole('button',{name:'New',exact:true}).click();
 await page.evaluate(async()=>{
  const db=await new Promise<IDBDatabase>((ok,bad)=>{const r=indexedDB.open('four-keeps-local');r.onsuccess=()=>ok(r.result);r.onerror=()=>bad(r.error)});
  const records=await new Promise<any[]>((ok,bad)=>{const r=db.transaction('campaigns','readonly').objectStore('campaigns').getAll();r.onsuccess=()=>ok(r.result);r.onerror=()=>bad(r.error)});
  const c=records.find(v=>v.title==='Known speakers test');if(!c)throw Error('Missing campaign');
  c.world={npcs:[{id:'harl-mesk',name:'Harl Mesk',role:'Merchant',location:'Dasahi',relationship:'Neutral',notes:['Operates a general store']},{id:'secret-innkeeper',name:'Secret Innkeeper',role:'Innkeeper',location:'Dasahi',relationship:'Unknown',notes:['Unknown to the player']}],places:[],clues:[],quests:[]};
  c.knownNpcNames=['Harl Mesk'];
  const now=new Date().toISOString();
  c.journal=[{id:'merchant-early',kind:'dm',createdAt:now,text:'The shopkeeper nods. “Care for a look?”',
   segments:[{kind:'narration',text:'The shopkeeper nods.'},{kind:'dialogue',speaker:'Merchant',text:'“Care for a look?”'}]},
   {id:'merchant-introduction',kind:'dm',createdAt:now,text:'He offers his hand. “My name is Harl Mesk.” “How can I help?”',
   segments:[{kind:'narration',text:'He offers his hand.'},{kind:'dialogue',speaker:'Merchant',text:'“My name is Harl Mesk.”'},{kind:'dialogue',speaker:'Harl Mesk',text:'“How can I help?”'}]}];
  await new Promise<void>((ok,bad)=>{const tx=db.transaction('campaigns','readwrite');tx.objectStore('campaigns').put(c);tx.oncomplete=()=>ok();tx.onerror=()=>bad(tx.error)});
  db.close();
 });
 await page.reload();
 await page.getByRole('button',{name:'Campaigns',exact:true}).click();
 await page.getByRole('button',{name:'Continue Adventure'}).click();
 const adventures=page.getByLabel('Adventure').getByRole('article');
 await expect(adventures).toHaveCount(2);
 await adventures.first().getByLabel('Dungeon Master narration').click();
 await adventures.last().getByLabel('Dungeon Master narration').click();
 await expect(adventures.first().locator('blockquote').getByText('Merchant',{exact:true})).toBeVisible();
 await expect(adventures.last().locator('blockquote').getByText('Harl Mesk',{exact:true})).toBeVisible();
 await expect(adventures.locator('blockquote')).toHaveCount(3);
 await expect(adventures.locator('blockquote').getByText(/Fighter|Elf|Level 1/)).toHaveCount(0);
 await page.screenshot({path:'test-results/iphone-known-speaker-dialogue.png',fullPage:false});
 await navigate('Journal');
 await page.getByRole('navigation',{name:'Journal sections'}).getByRole('button',{name:'People'}).click();
 await expect(page.locator('details > summary').filter({hasText:'Harl Mesk'})).toBeVisible();
 await expect(page.locator('details > summary').filter({hasText:'Secret Innkeeper'})).toHaveCount(0);
});
