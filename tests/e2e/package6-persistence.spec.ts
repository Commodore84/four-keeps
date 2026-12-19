import {test,expect,type Page} from '@playwright/test';
async function navigate(page:Page,tab:'Adventure'|'Player'|'Journal'|'Map'|'Keep'|'Settings'|'Developer'|'Table'){
 const menu=page.getByRole('button',{name:'Open navigation menu'});
 await menu.waitFor({state:'visible',timeout:2500}).catch(()=>{});
 if(await menu.count()===0){if(tab==='Settings'){await page.getByRole('button',{name:'Settings',exact:true}).click();return;}throw new Error('Navigation menu is unavailable on the portal screen');}
 if(await menu.getAttribute('aria-expanded')!=='true')await menu.click();
 await page.getByRole('navigation',{name:'Primary navigation'}).getByRole('button',{name:tab,exact:true}).click();
}
async function returnToHome(page:Page){
 const menu=page.getByRole('button',{name:'Open navigation menu'});
 await expect(menu).toBeVisible();
 if(await menu.getAttribute('aria-expanded')!=='true')await menu.click();
 await page.getByRole('navigation',{name:'Primary navigation'}).getByRole('button',{name:'Home',exact:true}).click();
 await expect(page.getByLabel('Four Keeps landing page')).toBeVisible();
}
async function openDevelopment(page:Page){
 await navigate(page,'Settings');
 await navigate(page,'Developer');
 const panel=page.getByLabel('Development section');
 if(!(await panel.getByLabel('Legacy campaign creation').isVisible()))await panel.locator('summary').first().click();
}

async function ensureAdvancementOpen(page:Page){
 const details=page.getByLabel('Character advancement');
 if(await details.getAttribute('open')===null)await details.locator('summary').click();
}
async function recordImportedTestRest(page:Page){
 await navigate(page,'Developer');
 const rest=page.getByLabel('Imported player development tools').getByLabel('Player rest recovery');
 await rest.getByRole('checkbox',{name:/DM confirms safe, uninterrupted rest/}).check();
 const wait=rest.getByRole('checkbox',{name:/Include [0-9]+ minutes of approved waiting/});
 if(await wait.count())await wait.check();
 await rest.getByRole('button',{name:'Complete long rest'}).click();
 await expect(rest).toContainText('Rest completed and saved.');
 await navigate(page,'Player');
 await ensureAdvancementOpen(page);
}
async function awardImportedTestXP(page:Page,amount:string,reason:string){
 await navigate(page,'Developer');
 const tools=page.getByLabel('Imported player development tools');
 await tools.getByLabel('Manual XP award').locator('summary').click();
 await tools.getByLabel('Award XP amount').fill(amount);
 await tools.getByLabel('Award XP reason').fill(reason);
 await tools.getByRole('button',{name:'Record XP award'}).click();
 await recordImportedTestRest(page);
}
const word=(s:string)=>new RegExp('^'+s+'\\b');
async function saved(page:Page){return page.evaluate(async()=>{const db=await new Promise<IDBDatabase>((resolve,reject)=>{const r=indexedDB.open('four-keeps-local',1);r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(r.error);});return new Promise<any>(resolve=>{const r=db.transaction('campaigns','readonly').objectStore('campaigns').getAll();r.onsuccess=()=>{db.close();resolve(r.result[0]);};});});}

async function createRogue(page:Page){
 await page.goto('/four-keeps/');await page.getByRole('button',{name:'Characters',exact:true}).click();await page.getByRole('button',{name:'Create character',exact:true}).click();
 const creator=page.getByLabel('Character creator',{exact:true});await creator.getByRole('button',{name:word('Rogue')}).click();
 for(const skill of ['Perception','Acrobatics','Investigation','Deception'])await creator.getByRole('group',{name:/^Class skills/}).getByRole('checkbox',{name:word(skill)}).check();
 for(const [label,choices] of [['Expertise',['Perception','Acrobatics']],['Weapon Masteries',['Dagger','Shortbow']]] as [string,string[]][])for(const choice of choices)await creator.getByRole('group',{name:new RegExp('^'+label)}).getByRole('checkbox',{name:word(choice)}).check();
 await creator.getByRole('button',{name:'Continue to abilities'}).click();await creator.getByRole('button',{name:'Standard Array'}).click();
 for(const [ability,score] of Object.entries({Str:8,Dex:15,Con:13,Int:14,Wis:12,Cha:10}))await creator.getByLabel(ability+' base score',{exact:true}).selectOption(String(score));
 await creator.getByRole('button',{name:'Continue to origins'}).click();
 await creator.getByRole('button',{name:/^Elf/}).click();await creator.getByRole('radio',{name:/^Wood Elf/}).check();await creator.getByRole('button',{name:/^Criminal/}).click();await creator.getByLabel('Replacement for tool').selectOption('Herbalism Kit');
 await creator.getByLabel('Dex background bonus').selectOption('2');await creator.getByLabel('Con background bonus').selectOption('1');await creator.getByRole('button',{name:'Continue to equipment'}).click();
 await creator.getByRole('group',{name:'Class equipment',exact:true}).getByRole('radio').first().check();await creator.getByRole('group',{name:'Background equipment',exact:true}).getByRole('radio').first().check();
 await creator.getByRole('button',{name:'Continue to spells'}).click();await creator.getByRole('button',{name:'Continue to identity'}).click();await creator.getByLabel('name *',{exact:true}).fill('Raven');
 await creator.getByRole('button',{name:'Continue to future levels'}).click();await creator.getByRole('button',{name:'Continue to playstyle & ambitions'}).click();await creator.getByRole('button',{name:'Continue to review'}).click();
 await returnToHome(page);await page.getByRole('button',{name:'Campaigns',exact:true}).click();await page.getByRole('button',{name:'New Adventure'}).click();
 const value=await page.getByLabel('Starting character').getByRole('option',{name:/Raven/}).getAttribute('value');await page.getByLabel('Starting character').selectOption(value!);await page.getByRole('button',{name:'Begin Adventure',exact:true}).click();
 await expect.poll(async()=> (await saved(page))?.characterIdentity?.classId).toBe('rogue');
}
test('iPhone permanent advancement, temporary separation and dismissed companion gear survive IndexedDB reload and rejoin',async({page})=>{
 test.setTimeout(180000);
 await page.setViewportSize({width:402,height:844});
 await createRogue(page);await navigate(page,'Player');
 const panel=page.getByLabel('Party companions');
 async function openParty(){if(await panel.getAttribute('open')===null)await panel.locator('summary').first().click();}
 async function invite(name:string,cls:string,membership:string,count:number){
  await openParty();await panel.getByLabel('Companion name').fill(name);await panel.getByLabel('Companion class').selectOption(cls);
  await panel.getByLabel('Party membership').selectOption(membership);await panel.getByRole('checkbox',{name:/NPC has agreed to join/}).check();
  await panel.getByRole('button',{name:'Invite selected character'}).click();await expect.poll(async()=> (await saved(page))?.partyAllies?.length).toBe(count);
 }
 await invite('Tess','fighter','permanent',1);await invite('Escort','rogue','escort',2);
 const initial=await saved(page), permanent=initial.partyAllies[0],temporary=initial.partyAllies[1];
 await awardImportedTestXP(page,'300','Verified browser acceptance reward');
 const sheet=page.getByLabel('Imported player character');await sheet.getByLabel('Level-up hit points').fill('5');await sheet.getByRole('checkbox',{name:'I confirm these level-up choices'}).check();await sheet.getByRole('button',{name:'Confirm and save level 2'}).click();
 await expect.poll(async()=> (await saved(page)).character.level).toBe(2);
 await openParty();const tess=panel.getByLabel('Companion Tess');await expect(tess).toContainText('Permanent · Party level 2 · 300 XP');await expect(panel.getByLabel('Companion Escort')).toContainText('Independent advancement');
 const inventory=tess.getByLabel('Tess inventory');await inventory.locator('summary').click();await inventory.getByLabel('Tess transfer item').selectOption({label:'Arrows'});await inventory.getByLabel('Tess transfer quantity').fill('2');await inventory.getByRole('button',{name:'Transfer item'}).click();
 await expect.poll(async()=> (await saved(page)).partyAllies.find((a:any)=>a.id===permanent.id).inventory?.gear.find((g:any)=>g.name==='Arrows')?.quantity).toBe(22);
 const before=await saved(page),expected=before.partyAllies.find((a:any)=>a.id===permanent.id);
 expect(before.partyAllies.find((a:any)=>a.id===temporary.id)).toMatchObject({level:1,xp:0,membership:'escort'});
 await tess.getByRole('button',{name:'Dismiss',exact:true}).click();await expect.poll(async()=> (await saved(page)).departedPartyAllies?.length).toBe(1);
 await page.reload();await page.getByRole('button',{name:'Campaigns',exact:true}).click();await page.getByRole('button',{name:'Continue Adventure'}).click();await navigate(page,'Player');
 expect((await saved(page)).departedPartyAllies[0]).toEqual({...expected,active:false});
 await invite('Tess','fighter','permanent',2);
 await page.reload();await page.getByRole('button',{name:'Campaigns',exact:true}).click();await page.getByRole('button',{name:'Continue Adventure'}).click();await navigate(page,'Player');
 const after=await saved(page);expect(after.partyAllies.find((a:any)=>a.id===permanent.id)).toEqual(expected);
 expect(after.partyAllies.find((a:any)=>a.id===temporary.id)).toMatchObject({level:1,xp:0,membership:'escort'});
 expect(after.inventoryLedger).toEqual(before.inventoryLedger);expect(after.xp).toBe(300);
 expect(after.world.npcs.filter((n:any)=>n.name==='Tess')).toHaveLength(1);
});
