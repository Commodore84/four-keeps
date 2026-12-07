import {test,expect} from '@playwright/test';

test('quest journal shows saved objectives after reload on iPhone',async({page})=>{
 await page.goto('/four-keeps/');
 const navigate=async(tab:string)=>{
  const menu=page.getByRole('button',{name:'Open navigation menu'});
  await menu.waitFor({state:'visible',timeout:2500}).catch(()=>{});
  if(await menu.count()===0){if(tab==='Settings'){await page.getByRole('button',{name:'Settings',exact:true}).click();return;}throw Error('Navigation unavailable');}
  if(await menu.getAttribute('aria-expanded')!=='true')await menu.click();
  await page.getByRole('navigation',{name:'Primary navigation'}).getByRole('button',{name:tab,exact:true}).click();
 };
 await navigate('Settings');
 await navigate('Developer');
 const panel=page.getByLabel('Development section');
 if(!(await panel.getByLabel('Legacy campaign creation').isVisible()))await panel.locator('summary').first().click();
 await panel.getByLabel('New campaign name').fill('Quest journal proof');
 await panel.getByRole('button',{name:'New',exact:true}).click();
 await page.evaluate(async()=>{
  const db=await new Promise<IDBDatabase>((ok,bad)=>{const r=indexedDB.open('four-keeps-local');r.onsuccess=()=>ok(r.result);r.onerror=()=>bad(r.error)});
  const records=await new Promise<any[]>((ok,bad)=>{const r=db.transaction('campaigns','readonly').objectStore('campaigns').getAll();r.onsuccess=()=>ok(r.result);r.onerror=()=>bad(r.error)});
  const c=records.find(v=>v.title==='Quest journal proof');
  if(!c)throw Error('Campaign missing');
  c.world={...(c.world??{npcs:[],places:[],clues:[],quests:[]}),npcs:[{id:'mira',name:'Mira',role:'Guard',location:'Dasahi',relationship:'friendly',notes:['Agreed to repair the bridge']}]};
  c.campaignThreads=[{id:'bridge-accord',title:'Bridge Accord',summary:'The agreement with Mira',status:'open',createdAt:new Date().toISOString(),updatedAt:new Date().toISOString()}];
  c.campaignConsequences=[{id:'promise',threadId:'bridge-accord',subjectKind:'npc',subjectId:'mira',detail:'Mira has agreed to repair the crossing',sourceActionId:'decision-1',createdAt:new Date().toISOString()}];
  c.quests=[{id:'missing-caravan',title:'The Missing Caravan',kind:'side',summary:'Investigate the road',status:'active',objectives:[{id:'trail',text:'Find the trail',complete:true},{id:'report',text:'Report the discovery',complete:false}],promisedReward:'50 GP',createdAt:new Date().toISOString(),updatedAt:new Date().toISOString()}];
  await new Promise<void>((ok,bad)=>{const tx=db.transaction('campaigns','readwrite');tx.objectStore('campaigns').put(c);tx.oncomplete=()=>ok();tx.onerror=()=>bad(tx.error)});
  db.close();
 });
 await page.reload();
 await page.getByRole('button',{name:'Campaigns',exact:true}).click();
 await page.getByRole('button',{name:'Continue Adventure'}).click();
 await navigate('Journal');
 await expect(page.getByRole('button',{name:'Quests',exact:true})).toBeVisible();
 await page.getByText('Campaign Threads (1)').click();
 await expect(page.getByText('Bridge Accord')).toBeVisible();
 await expect(page.getByText('Mira has agreed to repair the crossing')).toBeVisible();
 await page.getByText('The Missing Caravan').click();
 await expect(page.getByText('Report the discovery')).toBeVisible();
 await expect(page.getByText('Promised Reward: 50 GP',{exact:false})).toBeVisible();
});
