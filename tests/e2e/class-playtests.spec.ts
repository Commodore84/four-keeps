import {test,expect,type Page} from '@playwright/test';
async function navigate(page:Page,tab:'Adventure'|'Player'|'Journal'|'Map'|'Keep'|'Settings'|'Developer'|'Table'){
 const menu=page.getByRole('button',{name:'Open navigation menu'});
 await menu.waitFor({state:'visible',timeout:2500}).catch(()=>{});
 if(await menu.count()===0){if(tab==='Settings'){await page.getByRole('button',{name:'Settings',exact:true}).click();return;}throw new Error('Navigation menu is unavailable on the portal screen');}
 if(await menu.getAttribute('aria-expanded')!=='true')await menu.click();
 await page.getByRole('navigation',{name:'Primary navigation'}).getByRole('button',{name:tab,exact:true}).click();
}
async function openDevelopment(page:Page){
 await navigate(page,'Settings');
 await navigate(page,'Developer');
 const panel=page.getByLabel('Development section');
 if(!(await panel.getByLabel('Legacy campaign creation').isVisible()))await panel.locator('summary').first().click();
}

async function awardImportedTestXP(page:Page,amount:string,reason:string){
 await navigate(page,'Developer');
 const tools=page.getByLabel('Imported player development tools');
 await tools.getByLabel('Manual XP award').locator('summary').click();
 await tools.getByLabel('Award XP amount').fill(amount);
 await tools.getByLabel('Award XP reason').fill(reason);
 await tools.getByRole('button',{name:'Record XP award'}).click();
 await navigate(page,'Player');
 await page.getByLabel('Character advancement').locator('summary').click();
}
const word=(s:string)=>new RegExp('^'+s+'\\b');
type ClassId='fighter'|'rogue'|'cleric'|'wizard'|'warlock';
const config={
 fighter:{skills:['Perception','Acrobatics'],choices:[['Fighting Style',['Defense']],['Weapon Masteries',['Greatsword','Flail','Javelin']]],scores:{Str:15,Dex:14,Con:13,Int:12,Wis:10,Cha:8},hp:12,weapon:'Greatsword'},
 rogue:{skills:['Perception','Acrobatics','Investigation','Deception'],choices:[['Expertise',['Perception','Acrobatics']],['Weapon Masteries',['Dagger','Shortbow']]],scores:{Str:8,Dex:15,Con:13,Int:14,Wis:12,Cha:10},hp:10,weapon:'Dagger'},
 cleric:{skills:['History','Medicine'],choices:[['Divine Order',['Protector']]],scores:{Str:10,Dex:13,Con:14,Int:12,Wis:15,Cha:8},hp:10,weapon:'Mace'},
 warlock:{skills:['Arcana','Deception'],choices:[],scores:{Str:8,Dex:14,Con:13,Int:12,Wis:10,Cha:15},hp:10,weapon:'Dagger'},
 wizard:{skills:['Arcana','History'],choices:[],scores:{Str:8,Dex:14,Con:13,Int:15,Wis:12,Cha:10},hp:8,weapon:'Quarterstaff'}
};
async function createAndImport(page:Page,id:ClassId,withLucky=false,withSkilled=false){
 const cfg=config[id];await page.goto('/four-keeps/');await page.getByRole('button',{name:'Characters',exact:true}).click();await page.getByRole('button',{name:'Create character',exact:true}).click();
 const creator=page.getByLabel('Character creator',{exact:true});await creator.getByRole('button',{name:word(id[0].toUpperCase()+id.slice(1))}).click();
 for(const skill of cfg.skills)await creator.getByRole('group',{name:/^Class skills/}).getByRole('checkbox',{name:word(skill)}).check();
 for(const [label,choices] of cfg.choices as [string,string[]][])for(const choice of choices)await creator.getByRole('group',{name:new RegExp('^'+label)}).getByRole('checkbox',{name:word(choice)}).check();
 await creator.getByRole('button',{name:'Continue to abilities'}).click();
 for(const [ability,score] of Object.entries(cfg.scores))await creator.getByLabel(ability+' base score',{exact:true}).selectOption(String(score));
 await creator.getByRole('button',{name:'Continue to origins'}).click();
 await creator.getByRole('button',{name:/^Elf/}).click();await creator.getByRole('radio',{name:/^Wood Elf/}).check();await creator.getByRole('button',{name:id==='cleric'?/^Acolyte/:withSkilled&&id==='rogue'?/^Noble/:withLucky&&id==='rogue'?/^Wayfarer/:/^Criminal/}).click();if(id==='rogue'&&!withSkilled)await creator.getByLabel('Replacement for tool').selectOption('Herbalism Kit');
 if(withSkilled&&id==='rogue'){
  const skills=creator.getByLabel('Skilled proficiency choices');
  for(const label of ['Arcana','Athletics','Survival'])await skills.getByRole('checkbox',{name:label,exact:true}).check();
 }
 await creator.getByLabel(id==='cleric'?'Wis background bonus':withSkilled?'Int background bonus':'Dex background bonus').selectOption('2');await creator.getByLabel(id==='cleric'?'Int background bonus':withSkilled?'Cha background bonus':withLucky&&id==='rogue'?'Wis background bonus':'Con background bonus').selectOption('1');await creator.getByRole('button',{name:'Continue to equipment'}).click();
 await creator.getByRole('group',{name:'Class equipment',exact:true}).getByRole('radio').first().check();await creator.getByRole('group',{name:'Background equipment',exact:true}).getByRole('radio').first().check();
 const row=creator.locator('section').filter({has:page.getByRole('heading',{name:'Inventory and equipment',exact:true})}).locator('div').filter({has:page.getByText(new RegExp('^\\d+ × '+cfg.weapon+'$'))}).last();
 await row.getByRole('button',{name:'Equip',exact:true}).click();
 await creator.getByRole('button',{name:'Continue to spells'}).click();
 if(id==='cleric'){
  for(const name of ['Guidance','Light','Sacred Flame'])await creator.getByRole('checkbox',{name:word(name)}).first().check();
  for(const name of ['Bless','Cure Wounds','Guiding Bolt','Healing Word'])await creator.getByRole('checkbox',{name:word(name)}).first().check();
  for(const name of ['Resistance','Thaumaturgy'])await creator.getByRole('checkbox',{name:word(name)}).last().check();
  await creator.getByRole('radio',{name:word('Cure Wounds')}).check();await creator.getByLabel('Magic Initiate ability').selectOption('Wis');
 }
 if(id==='warlock'){for(const name of ['Eldritch Blast','Minor Illusion'])await creator.getByRole('checkbox',{name:word(name)}).first().check();for(const name of ['Hex','Armor of Agathys'])await creator.getByRole('checkbox',{name:word(name)}).first().check();await creator.getByRole('radio',{name:word('Eldritch Mind')}).check();}
 if(id==='wizard'){
  for(const name of ['Fire Bolt','Mage Hand','Minor Illusion'])await creator.getByRole('checkbox',{name:word(name)}).check();
  for(const name of ['Alarm','Burning Hands','Charm Person','Detect Magic','Find Familiar','Magic Missile'])await creator.getByRole('checkbox',{name:word(name)}).first().check();
  for(const name of ['Alarm','Burning Hands','Charm Person','Magic Missile'])await creator.getByRole('checkbox',{name:word(name)}).last().check();
 }
 await creator.getByRole('button',{name:'Continue to identity'}).click();await creator.getByLabel('name *',{exact:true}).fill(id+' Hero');await creator.getByRole('button',{name:'Continue to future levels'}).click();await creator.getByRole('button',{name:'Continue to playstyle & ambitions'}).click();await creator.getByRole('button',{name:'Continue to review'}).click();await expect(creator.getByLabel('Character review')).toBeVisible();
 await page.getByRole('button',{name:/Home/}).click();await page.getByRole('button',{name:'Campaigns',exact:true}).click();await page.getByRole('button',{name:'New Adventure'}).click();const value=await page.getByLabel('Starting character').getByRole('option',{name:new RegExp(id+' Hero')}).getAttribute('value');await page.getByLabel('Starting character').selectOption(value!);await page.getByRole('button',{name:'Begin Adventure',exact:true}).click();
 await expect.poll(async()=> (await saved(page))?.characterIdentity?.classId).toBe(id);
}
async function saved(page:Page){return page.evaluate(async()=>{const db=await new Promise<IDBDatabase>((resolve,reject)=>{const r=indexedDB.open('four-keeps-local',1);r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(r.error);});return new Promise<any>(resolve=>{const r=db.transaction('campaigns','readonly').objectStore('campaigns').getAll();r.onsuccess=()=>{db.close();resolve(r.result[0]);};});});}
for(const id of ['rogue'] as const)test(id+' complete creation, solo encounter, rewards, short/long rest and resume',async({page})=>{
 test.setTimeout(90000);const errors:string[]=[];page.on('pageerror',e=>errors.push(e.message));await createAndImport(page,id);
 const snapshot=structuredClone((await saved(page)).characterBuild);expect(snapshot.selections.equipment.equipped.weapons).toHaveLength(1);
 await openDevelopment(page);
 const session=page.getByLabel('Adventure session',{exact:true});await session.getByRole('button',{name:'Start frontier adventure'}).click();await session.getByRole('button',{name:'Speak with the city watchkeeper'}).click();await session.getByRole('button',{name:'Travel to Road outside Dasahi'}).click();await session.getByRole('button',{name:'Travel to Roadside ruins'}).click();await expect(session).toContainText('Visited 3/3 locations');
 if(id==='wizard'){
  await page.evaluate(()=>{localStorage.setItem('four-keeps-access-code','browser-only-test-code');localStorage.setItem('four-keeps-dm-mode','on');});await page.reload();await page.getByRole('button',{name:'Campaigns',exact:true}).click();await page.getByRole('button',{name:'Continue Adventure'}).click();let sent:any;
  await page.route('**/api/dm',async route=>{sent=route.request().postDataJSON();await route.fulfill({status:200,contentType:'application/json',body:JSON.stringify({narration:'The reported footprints remain uncertain.',newFacts:[],worldUpdates:{},combatStart:null})});});
  await page.getByLabel('Message the Dungeon Master').fill('What does the watchkeeper report mean here?');await page.getByRole('button',{name:'Send message to Dungeon Master'}).click();await navigate(page,'Adventure');await expect(page.getByLabel('Adventure',{exact:true})).toContainText('The reported footprints remain uncertain.');await openDevelopment(page);expect(sent.gameState.playerBuild.spellbook).toContain('magic-missile');expect(sent.gameState.characterIdentity.classId).toBe('wizard');
 }
 const quick=session.getByLabel('Quick adventure encounter');for(const [field,value] of Object.entries({'player initiative':'20','enemy initiative':'10','enemy identifier':'tower-guard','enemy hp':'3','enemy ac':'10','enemy attack bonus':'2','enemy damage bonus':'1','enemy damage dice':'1d4'}))await quick.getByLabel('Quick '+field,{exact:true}).fill(value);
 await quick.getByRole('checkbox').check();await quick.getByRole('button',{name:'Start verified encounter'}).click();const battle=session.getByLabel('Companion encounter',{exact:true});
 await expect(battle.getByLabel('Verified equipped combat calculations')).toContainText(config[id].weapon);expect((await saved(page)).subclassActors).toBeUndefined();
 if(id==='fighter')await battle.getByRole('button',{name:/Spend Second Wind/}).click();
 if(id==='rogue'){await battle.getByLabel('Character campaign item',{exact:true}).selectOption('daggers');await battle.getByLabel('Campaign item quantity',{exact:true}).fill('1');await battle.getByRole('button',{name:'Spend campaign inventory'}).click();}
 if(id==='cleric'){
  await battle.getByRole('button',{name:'Cast origin spell without a slot'}).click();await expect(battle.getByLabel('Unified spell slots')).toContainText('2 remaining');
  await battle.getByRole('button',{name:'End companion turn'}).click();await battle.getByRole('button',{name:'End companion turn'}).click();
 }
 if(id==='wizard'){await expect(battle.getByLabel('Wizard verified spell resolution')).toBeVisible();await expect(battle.getByRole('button',{name:'Resolve verified Wizard spell'})).toBeDisabled();await expect(battle.getByLabel('Wizard resolved spell')).toHaveValue('Magic Missile');await expect(battle.getByRole('button',{name:'Resolve multi-target Magic Missile'})).toBeDisabled();await expect(battle.getByLabel('Wizard Magic Missile dart targets')).toBeVisible();}
 if(id==='wizard'||id==='cleric'){
  await battle.getByLabel('Unified prepared spell',{exact:true}).selectOption(id==='wizard'?'Magic Missile':'Guiding Bolt');await battle.getByRole('button',{name:'Cast prepared level-one spell'}).click();await expect(battle.getByLabel('Unified spell slots')).toContainText('1 remaining');
  await battle.getByLabel('Companion target',{exact:true}).selectOption('tower-guard');await battle.getByLabel('Companion damage',{exact:true}).fill('3');await battle.getByRole('button',{name:'Apply damage',exact:true}).click();
 }else{
  await battle.getByLabel('Companion target',{exact:true}).selectOption('tower-guard');await battle.getByLabel('Companion attack d20',{exact:true}).fill('15');await battle.getByLabel('Companion damage',{exact:true}).fill('5');await battle.getByRole('button',{name:'Attack with verified statistics'}).click();await expect(battle.getByLabel('Companion last event')).toContainText('hit');
 }
 await battle.getByLabel('Companion target',{exact:true}).selectOption('nighthawk');await battle.getByLabel('Companion damage',{exact:true}).fill('3');await battle.getByRole('button',{name:'Apply damage',exact:true}).click();await battle.getByRole('button',{name:'Finish companion encounter'}).click();
 await session.getByLabel('Encounter reward XP').fill('30');await session.getByLabel('Encounter reward gold').fill('5');await session.getByLabel('Encounter reward item',{exact:true}).fill(id+' keepsake');await session.getByRole('button',{name:'Save encounter rewards'}).click();await expect(session).toContainText('Rewards saved: 30 XP');await page.reload();await page.getByRole('button',{name:'Campaigns',exact:true}).click();await page.getByRole('button',{name:'Continue Adventure'}).click();await openDevelopment(page);await expect(session).toContainText('Rewards saved: 30 XP');
 let c=await saved(page);expect(c.character.currentHitPoints).toBe(config[id].hp-3);expect(c.characterBuild).toEqual(snapshot);if(id==='cleric'){expect(c.character.resources['Magic Initiate'].used).toBe(1);expect(c.character.spellSlots.usedLevel1).toBe(1);}if(id==='rogue')expect(c.inventoryLedger.gear.find((g:any)=>g.name==='Dagger').quantity).toBe(3);
 await session.getByRole('button',{name:'Resume exploration after encounter'}).click();await navigate(page,'Developer');const rest=page.getByLabel('Imported player development tools').getByLabel('Player rest recovery');await rest.getByRole('checkbox',{name:/DM confirms safe/}).check();await rest.getByLabel('Rest Hit Die result').fill('1');if(id==='wizard')await rest.getByRole('checkbox',{name:/Use Arcane Recovery/}).check();await rest.getByRole('button',{name:'Complete short rest'}).click();await expect(rest.getByRole('status')).toHaveText('Rest completed and saved.');
 c=await saved(page);expect(c.hitDiceRemaining).toBe(0);expect(c.character.currentHitPoints).toBe(config[id].hp);if(id==='fighter')expect(c.character.resources['Second Wind'].used).toBe(0);if(id==='wizard'){expect(c.character.resources['Arcane Recovery'].used).toBe(1);expect(c.character.spellSlots.usedLevel1).toBe(0);}if(id==='cleric')expect(c.character.spellSlots.usedLevel1).toBe(1);
 await rest.getByRole('checkbox',{name:/DM confirms safe/}).check();await rest.getByRole('button',{name:'Complete long rest'}).click();await expect.poll(async()=>(await saved(page)).hitDiceRemaining).toBe(1);await page.reload();await page.getByRole('button',{name:'Campaigns',exact:true}).click();await page.getByRole('button',{name:'Continue Adventure'}).click();c=await saved(page);expect(c.hitDiceRemaining).toBe(1);expect(c.character.currentHitPoints).toBe(config[id].hp);expect(c.characterBuild).toEqual(snapshot);expect(c.xp).toBe(30);if(c.character.spellSlots)expect(c.character.spellSlots.usedLevel1).toBe(0);for(const pool of Object.values(c.character.resources??{}) as any[])expect(pool.used).toBe(0);
 if(id==='fighter'){await navigate(page,'Developer');const again=page.getByLabel('Imported player development tools').getByLabel('Player rest recovery');await again.getByRole('checkbox',{name:/DM confirms safe/}).check();await expect(again.getByRole('button',{name:'Complete long rest'})).toBeDisabled();await again.getByRole('checkbox',{name:/Include 960 minutes/}).check();await again.getByRole('button',{name:'Complete long rest'}).click();await expect(again.getByRole('status')).toHaveText('Rest completed and saved.');expect((await saved(page)).elapsedMinutes).toBe(1980);}
 await navigate(page,'Developer');await expect(page.getByLabel('Saved character build')).toContainText('Background and character choices');expect(errors).toEqual([]);
});

test('rest save failure preserves Hit Dice, reports the failure, and permits a successful retry',async({page})=>{
 test.setTimeout(60000);await createAndImport(page,'fighter');await openDevelopment(page);
 const session=page.getByLabel('Adventure session',{exact:true});await session.getByRole('button',{name:'Start frontier adventure'}).click();await navigate(page,'Developer');const rest=page.getByLabel('Imported player development tools').getByLabel('Player rest recovery');
 await rest.getByRole('checkbox',{name:/DM confirms safe/}).check();await rest.getByLabel('Rest Hit Die result').fill('2');
 await page.evaluate(()=>{const original=IDBDatabase.prototype.transaction;(window as any).__originalTransaction=original;IDBDatabase.prototype.transaction=function(...args:any[]){if(args[1]==='readwrite')throw new DOMException('Test write failure','QuotaExceededError');return Reflect.apply(original,this,args);} as typeof original;});
 await rest.getByRole('button',{name:'Complete short rest'}).click();await expect(rest.getByRole('status')).toContainText('Rest could not be saved');expect((await saved(page)).hitDiceRemaining).toBe(1);await expect(rest.getByRole('checkbox',{name:/DM confirms safe/})).toBeChecked();
 await page.evaluate(()=>{IDBDatabase.prototype.transaction=(window as any).__originalTransaction;delete (window as any).__originalTransaction;});await rest.getByRole('button',{name:'Complete short rest'}).click();await expect(rest.getByRole('status')).toHaveText('Rest completed and saved.');expect((await saved(page)).hitDiceRemaining).toBe(0);
});

test('AI-led opening, world memory and saved pending action retry survive reload',async({page})=>{
 test.setTimeout(90000);
 await createAndImport(page,'fighter');
 await expect.poll(async()=>Boolean((await saved(page))?.characterIdentity)).toBe(true);
 await page.evaluate(()=>{localStorage.setItem('four-keeps-access-code','browser-test-code');localStorage.setItem('four-keeps-dm-mode','on');});
 const requests:any[]=[];let failure:string|null=null;
 let releaseOpening!:()=>void;
 const openingGate=new Promise<void>(resolve=>{releaseOpening=resolve;});
 await page.route('**/api/dm',async route=>{
   const body=route.request().postDataJSON();requests.push(body);
   if(body.opening)await openingGate;
   if(failure){await route.fulfill({status:502,contentType:'application/json',body:JSON.stringify({error:failure})});return;}
   await route.fulfill({status:200,contentType:'application/json',body:JSON.stringify({narration:body.opening?'A bell tolls from the abandoned keep. The road winds through a crowded marketplace, where a suspicious merchant argues with a particularly uncooperative mule. Beyond the village gates, the old tower waits beneath the gathering clouds.':'Mira says the bell rang at dusk.',newFacts:['A bell rang at dusk'],mapActions:body.opening?[{type:'create',site:{id:'dm-opening-bell-camp',name:'Bell Camp',description:'A quiet camp near the road',x:38,y:63,kind:'minor',createdAt:1000,discovered:true}}]:[],worldUpdates:{npcs:[{name:'Mira',role:'Watchkeeper',location:'Dasahi',relationship:'neutral',notes:['Knows the old road']}],clues:[{text:'A stranger passed at dusk',evidence:'reported',source:'Mira'}]},combatStart:null})});
 })
 await page.reload();await page.getByRole('button',{name:'Campaigns',exact:true}).click();await page.getByRole('button',{name:'Continue Adventure'}).click();
 // Inspect the first rendered narration frame in the browser. Polling
 // IndexedDB first can miss that frame on a busy CI runner.
 await page.evaluate(()=>{
  const probe=window as Window & {firstOpeningLineCount?:Promise<number>};
  probe.firstOpeningLineCount=new Promise(resolve=>{
   const observe=new MutationObserver(()=>{
    const narration=document.querySelector('[aria-label="Dungeon Master narration"]');
    const lines=narration?.querySelectorAll('.dm-narration-line');
    if(lines?.length){observe.disconnect();resolve(lines.length);}
   });
   observe.observe(document.body,{subtree:true,childList:true});
  });
 });
 releaseOpening();
 expect(await page.evaluate(()=>(window as Window & {firstOpeningLineCount?:Promise<number>}).firstOpeningLineCount)).toBe(1);
 await expect.poll(async()=> (await saved(page))?.journal?.some((entry:any)=>entry.id?.endsWith('-dm-opening'))).toBe(true);
 const narration=page.getByLabel('Dungeon Master narration').first();
 await expect(narration).toContainText('A bell tolls from the abandoned keep.');
 await narration.click();
 await expect(narration).toContainText('gathering clouds.');

 await expect(page.getByLabel('Narration speed')).toHaveCount(0);
 await navigate(page,'Settings');
 await expect(page.getByLabel('Narration speed')).toHaveValue('normal');
 await page.getByLabel('Narration speed').selectOption('instant');
 await navigate(page,'Adventure');
 await expect(page.getByLabel('Dungeon Master narration').first()).toContainText('A bell tolls');
 await expect(page.getByLabel('Adventure journal')).toHaveCount(0);
 await expect(page.getByLabel('AI adventure session')).toHaveCount(0);
 await expect(page.getByLabel('Adventure',{exact:true})).not.toContainText('The road bends toward a frontier village');

 expect(requests[0].opening).toBe(true);
 expect(requests[0].message).toContain('Dasahi');
 expect(requests[0].message).toContain('Anchamida');
 await expect.poll(async()=> (await saved(page))?.mapDynamicSites?.some((site:any)=>site.id==='dm-opening-bell-camp')).toBe(true);

 expect(requests[0].gameState.adventureSession.site).toBe('frontier');
 expect(requests[0].gameState.characterIdentity.classId).toBe('fighter');
 const firstOpening=(await saved(page)).journal.filter((entry:any)=>entry.id.endsWith('-dm-opening'));
 expect(firstOpening).toHaveLength(1);
 await page.reload();await page.getByRole('button',{name:'Campaigns',exact:true}).click();await page.getByRole('button',{name:'Continue Adventure'}).click();
 expect((await saved(page)).journal.filter((entry:any)=>entry.id.endsWith('-dm-opening'))).toEqual(firstOpening);
 expect(page.getByRole('button',{name:'Generate opening scene'})).toHaveCount(0);
 expect(requests.filter(request=>request.opening)).toHaveLength(1);

 await expect(page.getByLabel('Adventure journal')).toHaveCount(0);
 await page.getByRole('button',{name:'Open navigation menu'}).click();
 await page.getByRole('button',{name:'Journal',exact:true}).click();
 await expect(page.getByLabel('Adventure',{exact:true})).toHaveCount(0);
 await page.getByRole('navigation',{name:'Journal sections'}).getByRole('button',{name:'People'}).click();
 await expect(page.locator('details').filter({hasText:'Mira'}).first()).toBeVisible();
 await page.reload();await page.getByRole('button',{name:'Campaigns',exact:true}).click();await page.getByRole('button',{name:'Continue Adventure'}).click();
 await expect(page.getByLabel('Adventure',{exact:true})).toContainText('A bell tolls from the abandoned keep.');
 await expect(page.getByRole('button',{name:'Begin AI-led adventure'})).toHaveCount(0);
 const beforeFailure=await saved(page);
 failure='The Dungeon Master response was incomplete. Retry your action.';
 await page.getByLabel('Message the Dungeon Master').fill('Ask Mira about the bell');
 await page.getByRole('button',{name:'Send message to Dungeon Master'}).click();
 await expect(page.getByRole('button',{name:'Retry saved action'})).toBeVisible();
 const pending=await saved(page);
 const pendingId=pending.pendingAdventureAction.id;
 expect(pending.journal).toEqual(beforeFailure.journal);
 expect(pending.world).toEqual(beforeFailure.world);
 expect(pending.adventureSession).toEqual(beforeFailure.adventureSession);
 await page.reload();await page.getByRole('button',{name:'Campaigns',exact:true}).click();await page.getByRole('button',{name:'Continue Adventure'}).click();
 failure='The Dungeon Master proposed an incomplete encounter. Retry the action.';
 await page.getByRole('button',{name:'Retry saved action'}).click();
 await expect(page.getByText(/proposed an incomplete encounter/)).toBeVisible();
 expect((await saved(page)).pendingAdventureAction.id).toBe(pendingId);
 failure=null;
 await page.getByRole('button',{name:'Retry saved action'}).click();
 await expect(page.getByLabel('Adventure',{exact:true})).toContainText('Mira says the bell rang at dusk.');
 expect(requests.at(-1).actionId).toBe(pendingId);
 const final=await saved(page);
 expect(final.pendingAdventureAction).toBeUndefined();
 expect(final.journal.filter((e:any)=>e.id===pendingId+'-player')).toHaveLength(1);
 expect(final.world.clues[0].evidence).toBe('reported');
});


test('newly created fighter completes organic AI encounter, saves rewards and resumes AI exploration',async({page})=>{
 test.setTimeout(90000);
 const errors:string[]=[];page.on('pageerror',e=>errors.push(e.message));
 await createAndImport(page,'fighter');
 const original=await saved(page);
 expect(original.characterIdentity.name).toBe('fighter Hero');
 expect(original.location).toBe('Dasahi');
 await page.evaluate(()=>{localStorage.setItem('four-keeps-access-code','browser-test-code');localStorage.setItem('four-keeps-dm-mode','on');});
 const calls:any[]=[];let firstFightClarified=false;
 await page.route('**/api/dm',async route=>{
  const request=route.request().postDataJSON();calls.push(request);
  const opening=request.opening;
  const investigate=!opening && request.message.includes('investigate the road');
  const secondFight=!opening && request.message.includes('investigate the riverbank');
  const firstFight=!opening && request.message.includes('approach the bridge');
  const combat=firstFight || secondFight;
  if(firstFight && !request.clarification?.answer){
   await route.fulfill({status:200,contentType:'application/json',body:JSON.stringify({narration:'The guard gestures toward the bridge.',clarificationRequest:{question:'Do you approach the guarded bridge or the unguarded ford?'},combatStart:null,newFacts:[],worldUpdates:{}})});
   return;
  }
  if(firstFight && request.clarification?.answer)firstFightClarified=true;
  await route.fulfill({status:200,contentType:'application/json',body:JSON.stringify({
   narration:opening?'In Dasahi, the city watchkeeper reports strange lanterns along the road.':investigate?'A scout points out a camp beside the road outside Dasahi.':secondFight?'A poacher blocks the riverbank with a drawn blade.':combat?'A highway robber draws a sword and attacks.':'The guard acknowledges your return and the bridge is safe.',
   mapActions:investigate?[{type:'create',site:{id:'dm-first-journey-camp',name:'Lantern Camp',description:'A small camp beside the road outside Dasahi',x:61,y:72,kind:'minor',createdAt:1000,discovered:true}}]:[],
   combatStart:combat?{enemyName:secondFight?'Poacher':'Highway robber'}:null,newFacts:combat?['A highway robber attacked the bridge']:['The bridge is safe after the battle'],
   worldUpdates:combat?{clues:[{text:'A robber attacked the bridge',evidence:'confirmed',source:'Fighter'}]}:{quests:[{title:'Secure the bridge',status:'completed',objective:'Defeat the robber',notes:['The bridge is safe']}]}
  })});
 });
 await page.reload();await page.getByRole('button',{name:'Campaigns',exact:true}).click();await page.getByRole('button',{name:'Continue Adventure'}).click();
 await expect.poll(async()=> (await saved(page))?.journal?.some((entry:any)=>entry.id?.endsWith('-dm-opening'))).toBe(true);
 await expect(page.getByLabel('Adventure',{exact:true})).toContainText('In Dasahi');
 await page.getByLabel('Message the Dungeon Master').fill('I investigate the road and ask the watchkeeper about the lanterns.');
 await page.getByRole('button',{name:'Send message to Dungeon Master'}).click();
 await expect.poll(async()=> (await saved(page)).mapDynamicSites?.filter((site:any)=>site.id==='dm-first-journey-camp').length).toBe(1);
 const beforeRepeat=await saved(page);
 expect(beforeRepeat.inventoryLedger.currency).toEqual(original.inventoryLedger.currency);
 await page.getByLabel('Message the Dungeon Master').fill('I investigate the road again for the same lantern camp.');
 await page.getByRole('button',{name:'Send message to Dungeon Master'}).click();
 await expect.poll(async()=> (await saved(page)).mapDynamicSites?.filter((site:any)=>site.id==='dm-first-journey-camp').length).toBe(1);
 await navigate(page,'Developer');
 const routeSession=page.getByLabel('Adventure session',{exact:true});
 await routeSession.getByRole('button',{name:'Speak with the city watchkeeper'}).click();
 await routeSession.getByRole('button',{name:'Travel to Road outside Dasahi'}).click();
 await expect.poll(async()=> (await saved(page)).location).toBe('Road outside Dasahi');
 await navigate(page,'Adventure');
 await page.getByLabel('Message the Dungeon Master').fill('I approach the bridge cautiously.');
 await page.getByRole('button',{name:'Send message to Dungeon Master'}).click();
 await expect(page.getByText('guarded bridge', {exact:false})).toBeVisible();
 const beforeClarification=await saved(page);
 expect(beforeClarification.adventureSession.pendingEncounter).toBeFalsy();
 expect(beforeClarification.pendingAdventureAction.message).toBe('I approach the bridge cautiously.');
 const originalActionId=beforeClarification.pendingAdventureAction.id;
 await page.reload();await page.getByRole('button',{name:'Campaigns',exact:true}).click();await page.getByRole('button',{name:'Continue Adventure'}).click();
 await page.getByLabel('Message the Dungeon Master').fill('I mean the guarded bridge. I approach cautiously.');
 await page.getByRole('button',{name:'Send message to Dungeon Master'}).click();
 await expect.poll(async()=> (await saved(page)).adventureSession.pendingEncounter?.enemyName).toBe('Highway robber');
 expect(firstFightClarified).toBe(true);
 expect(calls.at(-1).actionId).toBe(originalActionId);
 expect(calls.at(-1).clarification.answer).toContain('guarded bridge');

 await expect(page.getByRole('button',{name:'Send message to Dungeon Master'})).toBeDisabled();
 await page.reload();await page.getByRole('button',{name:'Campaigns',exact:true}).click();await page.getByRole('button',{name:'Continue Adventure'}).click();
 const before=await saved(page);
 expect(before.adventureSession.pendingEncounter.enemyName).toBe('Highway robber');
 expect(before.location).toBe('Road outside Dasahi');
 expect(before.mapDynamicSites.filter((site:any)=>site.id==='dm-first-journey-camp')).toHaveLength(1);
 expect(before.characterBuild).toEqual(original.characterBuild);
 await page.getByLabel('Quick player initiative').fill('18');
 await page.getByLabel('Quick enemy initiative').fill('12');
 await page.getByLabel('Paste verified enemy statistics').fill('HP 10, AC 12');
 await page.getByRole('button',{name:'Fill verified enemy statistics'}).click();
 await expect(page.getByText('Still needed: attack bonus, damage bonus, damage dice',{exact:false})).toBeVisible();
 await expect(page.getByLabel('Quick enemy hp')).toHaveValue('10');
 await page.getByLabel('Paste verified enemy statistics').fill('attack bonus +3, damage bonus +1, damage dice 1d6');
 await page.getByRole('button',{name:'Fill verified enemy statistics'}).click();
 await expect(page.getByLabel('Quick enemy hp')).toHaveValue('10');
 await expect(page.getByLabel('Quick enemy ac')).toHaveValue('12');
 await expect(page.getByLabel('Quick enemy attack bonus')).toHaveValue('3');
 await expect(page.getByLabel('Quick enemy damage bonus')).toHaveValue('1');
 await expect(page.getByLabel('Quick enemy damage dice')).toHaveValue('1d6');
 await page.getByRole('checkbox',{name:/DM confirms this encounter/i}).check();
 await page.getByRole('button',{name:'Start verified encounter'}).click();
 const session=page.getByLabel('Adventure session',{exact:true});
 await expect(session.getByLabel('Adventure session status')).toContainText('fighter Hero');
 const battle=session.getByLabel('Companion encounter');
 await expect(battle).toContainText('fighter Hero');
 await expect(page.getByRole('button',{name:'Send message to Dungeon Master'})).toBeDisabled();
 await battle.getByRole('button',{name:/Spend Second Wind/}).click();
 await battle.getByLabel('Companion target',{exact:true}).selectOption('nighthawk');
 await battle.getByLabel('Companion damage',{exact:true}).fill('3');
 await battle.getByRole('button',{name:'Apply damage',exact:true}).click();
 await battle.getByRole('button',{name:'Finish companion encounter'}).click();
 await session.getByLabel('Encounter reward XP').fill('45');
 await session.getByLabel('Encounter reward gold').fill('7');
 await session.getByLabel('Encounter reward item',{exact:true}).fill('Bridge token');
 await session.getByRole('button',{name:'Save encounter rewards'}).click();
 await expect(session).toContainText('Rewards saved: 45 XP');
 await page.reload();await page.getByRole('button',{name:'Campaigns',exact:true}).click();await page.getByRole('button',{name:'Continue Adventure'}).click();
 const afterBattle=await saved(page);
 expect(afterBattle.mapDynamicSites.filter((site:any)=>site.id==='dm-first-journey-camp')).toHaveLength(1);
 expect(afterBattle.character.currentHitPoints).toBe(config.fighter.hp-3);
 expect(afterBattle.character.resources['Second Wind'].used).toBe(1);
 expect(afterBattle.inventoryLedger.currency.GP).toBe((original.inventoryLedger?.currency?.GP??0)+7);
 expect(afterBattle.inventoryLedger.gear).toEqual(expect.arrayContaining([expect.objectContaining({name:'Bridge token',quantity:1})]));
 expect(afterBattle.characterBuild).toEqual(original.characterBuild);
 expect(afterBattle.location).toBe('Road outside Dasahi');
 expect(afterBattle.companionEncounter.settlement.xp).toBe(45);
 await page.getByLabel('Adventure session',{exact:true}).getByRole('button',{name:'Resume exploration after encounter'}).click();
 await expect.poll(async()=> (await saved(page)).adventureSession.status).toBe('exploring');
 await page.getByLabel('Message the Dungeon Master').fill('I return to the guard. What happens next?');
 await page.getByRole('button',{name:'Send message to Dungeon Master'}).click();
 await expect(page.getByLabel('Adventure',{exact:true})).toContainText('The guard acknowledges your return');
 const last=await saved(page);
 expect(last.characterIdentity).toEqual(original.characterIdentity);
 expect(last.characterBuild).toEqual(original.characterBuild);
 expect(last.character.currentHitPoints).toBe(config.fighter.hp-3);
 expect(last.character.resources['Second Wind'].used).toBe(1);
 expect(last.location).toBe('Road outside Dasahi');
 expect(last.adventureSession.status).toBe('exploring');
 expect(last.inventoryLedger.currency.GP).toBe(afterBattle.inventoryLedger.currency.GP);
 expect(last.companionEncounter.settlement).toEqual(afterBattle.companionEncounter.settlement);
 expect(last.worldFacts).toContain('A highway robber attacked the bridge');
 expect(last.worldFacts).toContain('The bridge is safe after the battle');
 expect(last.world.quests.some((q:any)=>q.title==='Secure the bridge')).toBe(true);
 expect(calls.at(-1).gameState.characterIdentity.name).toBe('fighter Hero');
 expect(calls.at(-1).gameState.sharedEncounter.status).toBe('completed');
 expect(calls.at(-1).gameState.location).toBe('Road outside Dasahi');
 await page.getByLabel('Message the Dungeon Master').fill('I investigate the riverbank.');
 await page.getByRole('button',{name:'Send message to Dungeon Master'}).click();
 await expect.poll(async()=> (await saved(page)).adventureSession.pendingEncounter?.enemyName).toBe('Poacher');
 await expect.poll(async()=> (await saved(page)).adventureSession.pendingEncounter?.enemyName).toBe('Poacher');
 expect(calls.at(-1).gameState.sharedEncounter.status).toBe('completed');
 expect((await saved(page)).companionEncounter.settlement).toEqual(afterBattle.companionEncounter.settlement);
 expect(errors).toEqual([]);
});

test('organic combat proposal can be declined and AI narration resumes without losing state',async({page})=>{
 test.setTimeout(90000);
 await page.addInitScript(()=>{localStorage.setItem('four-keeps-access-code','browser-test-code');localStorage.setItem('four-keeps-dm-mode','on');});
 let calls=0;
 await page.route('**/api/dm',async route=>{
  calls++;
  await route.fulfill({status:200,contentType:'application/json',body:JSON.stringify({narration:calls===1?'A watchman greets you.':calls===2?'Which stranger do you mean?':calls===3?'A suspicious stranger reaches for a sword.':'The stranger lowers the sword and walks away.',clarificationRequest:calls===2?{question:'Which stranger do you mean?'}:null,combatStart:calls===3?{enemyName:'Suspicious stranger'}:null,newFacts:['The watchman is present'],worldUpdates:{}})});
 });
 await createAndImport(page,'fighter');
 await expect.poll(async()=> (await saved(page))?.journal?.some((entry:any)=>entry.id?.endsWith('-dm-opening'))).toBe(true);
 const initial=await saved(page);
 await page.getByLabel('Message the Dungeon Master').fill('I question the stranger.');
 await page.getByRole('button',{name:'Send message to Dungeon Master'}).click();
 await expect(page.getByText('Which stranger', {exact:false})).toBeVisible();
 await page.getByLabel('Message the Dungeon Master').fill('The stranger in the blue cloak by the door.');
 await page.getByRole('button',{name:'Send message to Dungeon Master'}).click();
 await expect(page.getByText('Opponent: Suspicious stranger',{exact:false})).toBeVisible();
 await expect(page.getByRole('button',{name:'Send message to Dungeon Master'})).toBeDisabled();
 await expect(page.getByRole('button',{name:'Decline encounter and continue exploring'})).toBeVisible();
 await page.getByRole('button',{name:'Decline encounter and continue exploring'}).click();
 const declined=await saved(page);
 expect(declined.adventureSession.status).toBe('exploring');
 expect(declined.adventureSession.pendingEncounter).toBeUndefined();
 expect(declined.character).toEqual(initial.character);
 expect(declined.location).toBe(initial.location);
 expect(declined.companionEncounter).toBeUndefined();
 expect(declined.journal.some((event:any)=>event.id.startsWith('declined-encounter-'))).toBe(true);
 await page.getByLabel('Message the Dungeon Master').fill('I explain that I do not want a fight.');
 await page.getByRole('button',{name:'Send message to Dungeon Master'}).click();
 await expect(page.getByLabel('Adventure',{exact:true})).toContainText('The stranger lowers the sword');
 const resumed=await saved(page);
 expect(resumed.character).toEqual(initial.character);
 expect(resumed.location).toBe(initial.location);
 expect(resumed.adventureSession.status).toBe('exploring');
 expect(resumed.worldFacts).toContain('The watchman is present');
 expect(calls).toBe(4);
});

test('DM clarification pauses dangerous action, persists answer, and resumes exactly once',async({page})=>{
 test.setTimeout(90000);
 await page.addInitScript(()=>{localStorage.setItem('four-keeps-access-code','browser-test-code');localStorage.setItem('four-keeps-dm-mode','on')});
 await createAndImport(page,'fighter');
 const calls:any[]=[];let failConfirmed=false;
 await page.route('**/api/dm',async route=>{
  const body=route.request().postDataJSON();calls.push(body);
  if(body.clarification?.answer&&failConfirmed){await route.fulfill({status:502,contentType:'application/json',body:JSON.stringify({error:'The Dungeon Master is temporarily unavailable.'})});return;}
  const response=body.opening?{narration:'You see a dragon on a distant ridge.',newFacts:[],worldUpdates:{},combatStart:null}
   : !body.clarification?.answer?{narration:'Before you attack, one question.',clarificationRequest:{question:'Are you sure you want to attack that dragon with a dagger?'},newFacts:[],worldUpdates:{},combatStart:null}
   : {narration:'You draw your dagger and approach. The dragon notices you.',newFacts:[],worldUpdates:{},combatStart:null};
  await route.fulfill({status:200,contentType:'application/json',body:JSON.stringify(response)});
 });
 await page.reload();await page.getByRole('button',{name:'Campaigns',exact:true}).click();await page.getByRole('button',{name:'Continue Adventure'}).click();
 await expect.poll(async()=> (await saved(page))?.journal?.some((entry:any)=>entry.id?.endsWith('-dm-opening'))).toBe(true);
 await page.getByLabel('Message the Dungeon Master').fill('I attack the dragon with my dagger');
 await page.getByRole('button',{name:'Send message to Dungeon Master'}).click();
 await expect(page.getByText('Are you sure', {exact:false})).toBeVisible();
 const paused=await saved(page);
 expect(paused.pendingAdventureAction.message).toBe('I attack the dragon with my dagger');
 expect(paused.journal.filter((e:any)=>e.text.includes('I attack the dragon'))).toHaveLength(1);
 expect(paused.journal.some((e:any)=>e.kind==='dm'&&e.text.includes('Are you sure'))).toBe(true);
 await page.getByRole('button',{name:'Open navigation menu'}).click();
 await page.getByRole('navigation',{name:'Primary navigation'}).getByRole('button',{name:'Home'}).click();
 await page.getByRole('button',{name:'Campaigns',exact:true}).click();await page.getByRole('button',{name:'Continue Adventure'}).click();
 await expect(page.getByText('Are you sure', {exact:false})).toBeVisible();
 failConfirmed=true;
 await page.getByLabel('Message the Dungeon Master').fill('Yes, I know it is dangerous. I attack.');
 await page.getByRole('button',{name:'Send message to Dungeon Master'}).click();
 await expect(page.getByRole('button',{name:'Retry DM response'})).toBeVisible();
 const pendingAfterError=await saved(page);
 expect(pendingAfterError.pendingClarification.answer).toContain('Yes, I know');
 await page.getByRole('button',{name:'Open navigation menu'}).click();
 await page.getByRole('navigation',{name:'Primary navigation'}).getByRole('button',{name:'Home'}).click();
 await page.getByRole('button',{name:'Campaigns',exact:true}).click();await page.getByRole('button',{name:'Continue Adventure'}).click();
 await expect(page.getByRole('button',{name:'Retry DM response'})).toBeVisible();
 failConfirmed=false;
 await page.getByRole('button',{name:'Retry DM response'}).click();
 await expect(page.getByLabel('Dungeon Master clarification')).toHaveCount(0);
 await expect(page.getByLabel('Adventure',{exact:true})).toContainText('The dragon notices you.');
 const final=await saved(page);
 expect(final.pendingAdventureAction).toBeUndefined();
 expect(final.pendingClarification).toBeUndefined();
 expect(final.journal.filter((e:any)=>e.text.includes('I attack the dragon'))).toHaveLength(1);
 expect(calls.at(-1).clarification.answer).toContain('Yes, I know');
 expect(calls.at(-1).actionId).toBe(calls.at(-2).actionId);
});

test('iPhone DM connection preflight verifies configuration without spending provider tokens',async({page})=>{
 await page.setViewportSize({width:375,height:812});
 await createAndImport(page,'fighter');
 await navigate(page,'Settings');
 await page.getByLabel('AI Dungeon Master mode').check();
 const calls:any[]=[];
 await page.route('**/api/dm',async route=>{
  const req=route.request();calls.push({method:req.method(),access:req.headers()['x-four-keeps-access']});
  await route.fulfill({status:200,contentType:'application/json',body:JSON.stringify({ready:true,provider:'configured',liveModelTested:false})});
 });
 await expect(page.getByRole('button',{name:'Check DM connection'})).toBeDisabled();
 await page.getByLabel('Game access code (remembered on this device)').fill('browser-test-code');
 await page.getByRole('button',{name:'Check DM connection'}).click();
 await expect(page.getByLabel('DM connection status')).toContainText('Live AI responses are not tested');
 expect(calls.filter(call=>call.method==='GET')).toEqual([{method:'GET',access:'browser-test-code'}]);
 await page.getByRole('button',{name:'Forget access code'}).click();
 await expect(page.getByLabel('DM connection status')).toHaveCount(0);
 await expect(page.getByRole('button',{name:'Check DM connection'})).toBeDisabled();
});
test('imported Rogue unlocks Cunning Action and selects Arcane Trickster spells at level three',async({page})=>{
 test.setTimeout(90000);
 await createAndImport(page,'rogue');await navigate(page,'Player');
 const sheet=page.getByLabel('Imported player character');
 await awardImportedTestXP(page,'900','Verified adventure rewards');
 await sheet.getByLabel('Level-up hit points').fill('5');
 await sheet.getByRole('checkbox',{name:'I confirm these level-up choices'}).check();
 await sheet.getByRole('button',{name:'Confirm and save level 2'}).click();
 await expect(sheet).toContainText('Level 2');
 await sheet.getByLabel('Level-up subclass').selectOption('rogue-arcane-trickster');
 await sheet.getByLabel('Arcane cantrip 1').selectOption('Minor Illusion');
 await sheet.getByLabel('Arcane cantrip 2').selectOption('Message');
 await sheet.getByLabel('Arcane spell 1').selectOption('Shield');
 await sheet.getByLabel('Arcane spell 2').selectOption('Magic Missile');
 await sheet.getByLabel('Arcane spell 3').selectOption('Disguise Self');
 await sheet.getByRole('checkbox',{name:'I confirm these level-up choices'}).check();
 await sheet.getByRole('button',{name:'Confirm and save level 3'}).click();
 await expect(sheet).toContainText('Level 3');
 const record=await saved(page);
 expect(record.importedSubclassId).toBe('rogue-arcane-trickster');
 expect(record.character.cantrips).toContain('Mage Hand');
 expect(record.character.preparedSpells).toContain('Shield');
 expect(record.character.spellSlots.level1).toBe(2);
 await page.reload();await page.getByRole('button',{name:'Campaigns',exact:true}).click();await page.getByRole('button',{name:'Continue Adventure'}).click();await navigate(page,'Player');await page.getByLabel('Character advancement').locator('summary').click();
 await expect(page.getByLabel('Imported player character')).toContainText('Level 3');
 await awardImportedTestXP(page,'1800','Verified Rogue level-four rewards');
 const advanced=page.getByLabel('Imported player character');
 await expect(advanced.getByLabel('Imported character level-up')).toContainText('Level 4');
 await advanced.getByLabel('Level-up improvement').selectOption('Ability Score Improvement');
 await advanced.getByLabel('Level-up hit points').fill('5');
 await advanced.getByRole('checkbox',{name:'I confirm these level-up choices'}).check();
 await advanced.getByRole('button',{name:'Confirm and save level 4'}).click();
 await advanced.getByRole('button',{name:'Show Features & Spells'}).click();
 await expect(advanced.getByLabel('Rogue rules reference')).toContainText('2d6');
 expect((await saved(page)).character.level).toBe(4);
 await page.reload();await page.getByRole('button',{name:'Campaigns',exact:true}).click();await page.getByRole('button',{name:'Continue Adventure'}).click();await navigate(page,'Player');await page.getByLabel('Character advancement').locator('summary').click();
 await expect(page.getByLabel('Imported player character')).toContainText('Level 4');
 await awardImportedTestXP(page,'20300','Verified Rogue progression to level seven');
 const levelSheet=page.getByLabel('Imported player character');
 for(const level of [5,6,7]){
  await levelSheet.getByLabel('Level-up hit points').fill('5');
  if(level===6){const expertise=levelSheet.getByLabel('Rogue level 6 Expertise');await expertise.getByRole('checkbox').nth(0).check();await expertise.getByRole('checkbox').nth(1).check();}
  await levelSheet.getByRole('checkbox',{name:'I confirm these level-up choices'}).check();
  await levelSheet.getByRole('button',{name:`Confirm and save level ${level}`}).click();
  await levelSheet.getByRole('button',{name:'Show Features & Spells'}).click();
  await expect(levelSheet.getByLabel('Rogue rules reference')).toContainText(`${Math.ceil(level/2)}d6`);
  await levelSheet.getByRole('button',{name:'Show Character'}).click();
  await levelSheet.getByLabel('Character advancement').locator('summary').click();
 }
 expect((await saved(page)).character.level).toBe(7);
 await levelSheet.getByRole('button',{name:'Show Features & Spells'}).click();
 await expect(levelSheet).toContainText('Reliable Talent');
 await page.reload();await page.getByRole('button',{name:'Campaigns',exact:true}).click();await page.getByRole('button',{name:'Continue Adventure'}).click();await navigate(page,'Player');await page.getByLabel('Character advancement').locator('summary').click();
 await expect(page.getByLabel('Imported player character')).toContainText('Level 7');
});

test('imported Warlock advances to Celestial and persists Pact Magic resources',async({page})=>{
 test.setTimeout(90000);await createAndImport(page,'warlock');await navigate(page,'Player');const sheet=page.getByLabel('Imported player character');
 await awardImportedTestXP(page,'2700','Verified rewards');
 await sheet.getByLabel('Level-up hit points').fill('5');await sheet.getByLabel('Warlock invocation 1').selectOption('Agonizing Blast');await sheet.getByLabel('Warlock invocation 2').selectOption('Armor of Shadows');await sheet.getByLabel('Warlock advancement spell').selectOption('Charm Person');await sheet.getByRole('checkbox',{name:'I confirm these level-up choices'}).check();await sheet.getByRole('button',{name:'Confirm and save level 2'}).click();
 await expect(sheet).toContainText('Level 2');await sheet.getByLabel('Level-up subclass').selectOption('warlock-celestial');await sheet.getByLabel('Warlock advancement spell').selectOption('Protection from Evil and Good');await sheet.getByRole('checkbox',{name:'I confirm these level-up choices'}).check();await sheet.getByRole('button',{name:'Confirm and save level 3'}).click();
 await expect(sheet).toContainText('Level 3');const c=await saved(page);expect(c.importedWarlockPactSlotLevel).toBe(2);expect(c.importedWarlockInvocations).toContain('Agonizing Blast');expect(c.character.resources['Healing Light'].maximum).toBe(4);await page.reload();await page.getByRole('button',{name:'Campaigns',exact:true}).click();await page.getByRole('button',{name:'Continue Adventure'}).click();await navigate(page,'Player');await expect(page.getByLabel('Imported player character')).toContainText('Level 3');
});
test('imported Wizard advances to Diviner with persistent spellbook and level-two slots',async({page})=>{
 test.setTimeout(90000);await createAndImport(page,'wizard');await navigate(page,'Player');const sheet=page.getByLabel('Imported player character');
 await awardImportedTestXP(page,'2700','Verified rewards');
 await sheet.getByLabel('Level-up hit points').fill('5');await sheet.getByLabel('Wizard spellbook addition 1').selectOption('Shield');await sheet.getByLabel('Wizard spellbook addition 2').selectOption('Sleep');
 for(const name of ['Alarm','Burning Hands','Charm Person','Magic Missile','Shield'])await sheet.getByRole('checkbox',{name:'Prepare '+name}).check();
 await sheet.getByRole('checkbox',{name:'I confirm these level-up choices'}).check();await sheet.getByRole('button',{name:'Confirm and save level 2'}).click();await expect(sheet).toContainText('Level 2');
 await sheet.getByLabel('Level-up subclass').selectOption('wizard-diviner');await sheet.getByLabel('Wizard spellbook addition 1').selectOption('Misty Step');await sheet.getByLabel('Wizard spellbook addition 2').selectOption('Web');
 for(const name of ['Alarm','Burning Hands','Charm Person','Magic Missile','Shield','Misty Step'])await sheet.getByRole('checkbox',{name:'Prepare '+name}).check();
 await sheet.getByLabel('Wizard Portent roll 1').fill('17');await sheet.getByLabel('Wizard Portent roll 2').fill('3');await sheet.getByRole('checkbox',{name:'I confirm these level-up choices'}).check();await sheet.getByRole('button',{name:'Confirm and save level 3'}).click();
 await expect(sheet).toContainText('Level 3');const c=await saved(page);expect(c.importedSubclassId).toBe('wizard-diviner');expect(c.character.spellSlots.level2).toBe(2);expect(c.importedWizardPortents).toEqual([17,3]);expect(c.importedWizardSpellbook).toContain('Misty Step');await sheet.getByRole('button',{name:'Show Features & Spells'}).click();await expect(sheet.getByLabel('Earned subclass')).toContainText('Portent');await expect(sheet.getByLabel('Earned subclass')).not.toContainText('Greater Portent');await page.reload();await page.getByRole('button',{name:'Campaigns',exact:true}).click();await page.getByRole('button',{name:'Continue Adventure'}).click();await navigate(page,'Player');await expect(page.getByLabel('Imported player character')).toContainText('Level 3');
});

test('imported Arcane Trickster advances through levels nine and ten with persisted spell and ASI choices',async({page})=>{
 test.setTimeout(90000);
 await createAndImport(page,'rogue');
 await page.evaluate(async()=>{
  const db=await new Promise<IDBDatabase>((resolve,reject)=>{const req=indexedDB.open('four-keeps-local',1);req.onsuccess=()=>resolve(req.result);req.onerror=()=>reject(req.error);});
  const tx=db.transaction('campaigns','readwrite'),store=tx.objectStore('campaigns');
  const c:any=await new Promise(resolve=>{const r=store.getAll();r.onsuccess=()=>resolve(r.result[0]);});
  c.xp=64000;c.character.level=8;c.importedSubclassId='rogue-arcane-trickster';
  c.character.preparedSpells=['Shield','Magic Missile','Sleep','Charm Person','Disguise Self'];
  c.character.spellSlots={level1:4,usedLevel1:0,level2:2,usedLevel2:0};
  store.put(c);
  await new Promise<void>((resolve,reject)=>{tx.oncomplete=()=>resolve();tx.onerror=()=>reject(tx.error);});
  db.close();
 });
 await page.reload();await page.getByRole('button',{name:'Campaigns',exact:true}).click();await page.getByRole('button',{name:'Continue Adventure'}).click();await navigate(page,'Player');
 const sheet=page.getByLabel('Imported player character');
 await expect(sheet).toContainText('Level 8');
 await sheet.getByLabel('Character advancement').locator('summary').click();
 await sheet.getByLabel('Arcane Trickster new spell 1').selectOption('Hold Person');
 await sheet.getByLabel('Level-up hit points').fill('5');
 await sheet.getByRole('checkbox',{name:'I confirm these level-up choices'}).check();
 await sheet.getByRole('button',{name:'Confirm and save level 9'}).click();
 await expect(sheet).toContainText('Level 9');
 await sheet.getByLabel('Arcane Trickster new spell 1').selectOption('Detect Magic');
 await sheet.getByLabel('Level-up improvement').selectOption('Ability Score Improvement');
 await sheet.getByLabel('First ASI ability').selectOption('Dex');
 await sheet.getByLabel('Second ASI ability').selectOption('Dex');
 await sheet.getByRole('checkbox',{name:'I confirm these level-up choices'}).check();
 await sheet.getByRole('button',{name:'Confirm and save level 10'}).click();
 await expect(sheet).toContainText('Level 10');
 const record=await saved(page);
 expect(record.character.preparedSpells).toContain('Hold Person');
 expect(record.character.preparedSpells).toContain('Detect Magic');
 expect(record.character.spellSlots.level2).toBe(3);
 await page.reload();await page.getByRole('button',{name:'Campaigns',exact:true}).click();await page.getByRole('button',{name:'Continue Adventure'}).click();await navigate(page,'Player');await page.getByLabel('Character advancement').locator('summary').click();
 await expect(page.getByLabel('Imported player character')).toContainText('Level 10');
});

test('imported character summary and section navigation survive reload',async({page})=>{
 await createAndImport(page,'fighter');
 await navigate(page,'Player');
 const sheet=page.getByLabel('Imported player character');
 const summary=sheet.getByLabel('Persistent character summary');
 await expect(summary).toBeVisible();
 const campaign=await saved(page);
 await expect(summary).toContainText(campaign.characterIdentity.name);
 await expect(summary).toContainText('Level 1');
 await expect(summary).toContainText('HP');
 await expect(sheet.getByLabel('Character sheet sections').getByRole('button')).toHaveCount(4);
 await expect(sheet.getByLabel('Player ability scores')).toBeVisible();
 await page.screenshot({path:'test-results/sheet-character.png'});
 await sheet.getByRole('button',{name:'Show Combat'}).click();
 await page.screenshot({path:'test-results/sheet-combat.png'});
 await sheet.getByRole('button',{name:'Show Features & Spells'}).click();
 await page.screenshot({path:'test-results/sheet-features.png'});
 await sheet.getByRole('button',{name:'Show Equipment'}).click();
 await page.screenshot({path:'test-results/sheet-equipment.png'});
 await expect(sheet.getByLabel('Equipment and inventory')).toBeVisible();
 await page.reload();await page.getByRole('button',{name:'Campaigns',exact:true}).click();await page.getByRole('button',{name:'Continue Adventure'}).click();await navigate(page,'Player');
 await expect(page.getByLabel('Persistent character summary')).toContainText(campaign.characterIdentity.name);
 await expect(page.getByLabel('Imported player character')).toContainText('Level 1');
});
test('new Rogue starts at Frontier Village, buys supplies, and sees persisted Player sheet',async({page})=>{
 test.setTimeout(240000);
 await createAndImport(page,'rogue');
 await navigate(page,'Player');
 const sheet=page.getByLabel('Imported player character');
 await sheet.getByRole('button',{name:'Show Character',exact:true}).click();
 await expect(sheet.getByLabel('Player ability scores')).toBeVisible();
 await sheet.getByRole('button',{name:'Show Character',exact:true}).click();
 await expect(sheet.getByLabel('Player ability scores')).toContainText('Stealth');
 const abilities=sheet.getByLabel('Player ability scores');
 await expect(abilities.getByLabel('DEX ability group')).toContainText('Stealth');
 await expect(abilities.getByLabel('DEX ability group')).toContainText('Saving Throw');
 await expect(abilities.getByLabel('WIS ability group')).toContainText('Perception');
 await expect(abilities.getByLabel('STR ability group')).not.toContainText('Stealth');
 await sheet.getByRole('button',{name:'Show Combat',exact:true}).click();
 await expect(sheet.getByLabel('Combat and vital statistics')).toContainText('Proficiency Bonus');
 await sheet.getByRole('button',{name:'Show Combat',exact:true}).click();
 await expect(sheet.getByLabel('Hit points and Hit Dice')).toContainText('Temporary HP');
 await sheet.getByRole('button',{name:'Show Combat',exact:true}).click();
 await expect(sheet.getByLabel('Hit points and Hit Dice')).toContainText('Hit Dice remaining');
 await sheet.getByRole('button',{name:'Show Combat',exact:true}).click();
 await expect(sheet.getByLabel('Death saving throws')).toContainText('Successes:');
 await sheet.getByRole('button',{name:'Show Combat',exact:true}).click();
 await expect(sheet.getByLabel('Attacks and damage cantrips')).toContainText('Selected weapon masteries');
 await sheet.getByRole('button',{name:'Show Character',exact:true}).click();
 await expect(sheet.getByLabel('Equipment training and proficiencies')).toContainText('Weapon proficiencies');
 await sheet.getByRole('button',{name:'Show Features & Spells',exact:true}).click();
 await expect(sheet.getByLabel('Earned class features')).toContainText('Level 1');
 await sheet.getByRole('button',{name:'Show Features & Spells',exact:true}).click();
 await expect(sheet.getByLabel('Earned class features')).toContainText('Sneak Attack');
 await sheet.getByRole('button',{name:'Show Features & Spells',exact:true}).click();
 await expect(sheet.getByLabel('Rogue rules reference')).toContainText('1d6');
 await sheet.getByRole('button',{name:'Show Character',exact:true}).click();
 await sheet.getByLabel('Character advancement').locator('summary').click();
 await expect(sheet.getByLabel('Imported character level-up')).toContainText('Level 2');
 await sheet.getByRole('button',{name:'Show Character',exact:true}).click();
 await sheet.getByLabel('Character advancement').locator('summary').click();
 await expect(sheet.getByLabel('Imported character level-up')).not.toContainText('Level 14');
 await sheet.getByRole('button',{name:'Show Character',exact:true}).click();
 await sheet.getByLabel('Character advancement').locator('summary').click();
 await expect(sheet.getByLabel('Imported character level-up')).not.toContainText('Slippery Mind');
 await sheet.getByRole('button',{name:'Show Character',exact:true}).click();
 await sheet.getByLabel('Character advancement').locator('summary').click();
 await expect(sheet.getByLabel('Imported character level-up')).not.toContainText('Epic Boon');
 await sheet.getByRole('button',{name:'Show Features & Spells',exact:true}).click();
 await expect(sheet.getByLabel('Rogue rules reference')).not.toContainText('Cunning Strike:');
 await sheet.getByRole('button',{name:'Show Features & Spells',exact:true}).click();
 await expect(sheet.getByLabel('Rogue rules reference')).not.toContainText('Evasion');
 await sheet.getByRole('button',{name:'Show Features & Spells',exact:true}).click();
 await expect(sheet.getByLabel('Earned class features')).not.toContainText('Reliable Talent');
 await sheet.getByRole('button',{name:'Show Features & Spells',exact:true}).click();
 await expect(sheet.getByLabel('Player class resources')).toBeVisible();
 await sheet.getByRole('button',{name:'Show Features & Spells',exact:true}).click();
 await expect(sheet.getByLabel('Player spellcasting')).toBeVisible();
 await sheet.getByRole('button',{name:'Show Features & Spells',exact:true}).click();
 await expect(sheet.getByLabel('Player spellcasting')).not.toContainText('Level undefined');
 await sheet.getByRole('button',{name:'Show Features & Spells',exact:true}).click();
 await expect(sheet.getByLabel('Player spellcasting')).not.toContainText('Level 0 slots');
 await sheet.getByRole('button',{name:'Show Features & Spells',exact:true}).click();
 await expect(sheet.getByLabel('Class spell progression')).toHaveCount(0); // A level-one Rogue has no spellcasting progression.
 await sheet.getByRole('button',{name:'Show Features & Spells',exact:true}).click();
 await expect(sheet.getByLabel('Species traits')).toBeVisible();
 await sheet.getByRole('button',{name:'Show Features & Spells',exact:true}).click();
 await expect(sheet.getByLabel('Species traits')).toContainText('Fey Ancestry');
 await sheet.getByRole('button',{name:'Show Features & Spells',exact:true}).click();
 await expect(sheet.getByLabel('Species traits')).toContainText('Elven Lineage');
 await sheet.getByRole('button',{name:'Show Features & Spells',exact:true}).click();
 await expect(sheet.getByLabel('Species traits')).toContainText('chosen lineage');
 await sheet.getByRole('button',{name:'Show Features & Spells',exact:true}).click();
 await expect(sheet.getByLabel('Species traits')).not.toContainText('Pass without Trace (level 5)');
 await sheet.getByRole('button',{name:'Show Features & Spells',exact:true}).click();
 await expect(sheet.getByLabel('Species traits')).toContainText('Passive');
 await sheet.getByRole('button',{name:'Show Features & Spells',exact:true}).click();
 await expect(sheet.getByLabel('Species traits')).not.toContainText('Misty Step (level 5)');
 await sheet.getByRole('button',{name:'Show Features & Spells',exact:true}).click();
 await expect(sheet.getByLabel('Earned feats')).toBeVisible();
 await sheet.getByRole('button',{name:'Show Features & Spells',exact:true}).click();
 await expect(sheet.getByLabel('Player class resources')).toBeVisible();
 await sheet.getByRole('button',{name:'Show Features & Spells',exact:true}).click();
 await expect(sheet.getByLabel('Player spellcasting')).toBeVisible();
 const sectionMenu=sheet.getByLabel('Character sheet sections');
 await expect(sectionMenu.getByRole('button')).toHaveCount(4);
 for(const name of ['Character','Combat','Equipment','Features & Spells']) {
  await sheet.getByRole('button',{name:'Show '+name,exact:true}).click();
  await expect(sheet.getByLabel(name+' section')).toBeVisible();
 }
 await sheet.getByRole('button',{name:'Show Character',exact:true}).click();
 await expect(sheet.getByLabel('Character details')).toContainText('Background: criminal');
 await sheet.getByRole('button',{name:'Show Combat',exact:true}).click();
 await expect(sheet.getByLabel('Combat and vital statistics')).toContainText('Passive Perception');
 await sheet.getByRole('button',{name:'Show Combat',exact:true}).click();
 await expect(sheet.getByLabel('Combat and vital statistics')).toContainText('Armor Class');
 await sheet.getByRole('button',{name:'Show Combat',exact:true}).click();
 await expect(sheet.getByLabel('Combat and vital statistics')).toContainText('Initiative');
 await sheet.getByRole('button',{name:'Show Character',exact:true}).click();
 await expect(sheet.getByLabel('Equipment training and proficiencies')).toContainText('Tool proficiencies:');
 await sheet.getByRole('button',{name:'Show Combat',exact:true}).click();
 await expect(sheet.getByLabel('Owned weapon attacks')).toContainText('Shortbow');
 await sheet.getByRole('button',{name:'Show Features & Spells',exact:true}).click();
 await expect(sheet.getByLabel('Class features',{exact:true})).toContainText('Only earned features are listed');
 await sheet.getByRole('button',{name:'Show Features & Spells',exact:true}).click();
 await expect(sheet.getByLabel('Player class resources')).toContainText('Saved resource totals');
 await sheet.getByRole('button',{name:'Show Features & Spells',exact:true}).click();
 await expect(sheet.getByLabel('Player spellcasting')).toContainText('Saved spell and slot values are authoritative');
 await sheet.getByRole('button',{name:'Show Character',exact:true}).click();
 await expect(sheet.getByLabel('Character identity')).toContainText('Criminal');
 await sheet.getByRole('button',{name:'Show Features & Spells',exact:true}).click();
 await expect(sheet.getByLabel('Player class resources')).toContainText('Spend 1 use control appears only on your active encounter turn');
 await sheet.getByRole('button',{name:'Show Features & Spells',exact:true}).click();
 await expect(sheet.getByLabel('Player spellcasting')).toContainText('this section is read-only');
 await sheet.getByRole('button',{name:'Show Equipment',exact:true}).click();
 await expect(sheet.getByLabel('Equipment and inventory')).toBeVisible();
 await navigate(page,'Adventure');
 await page.evaluate(()=>{localStorage.setItem('four-keeps-access-code','browser-test-code');localStorage.setItem('four-keeps-dm-mode','on');});
 const dmRequests:any[]=[];
 await page.route('**/api/dm',route=>{dmRequests.push(route.request().postDataJSON());return route.fulfill({status:200,contentType:'application/json',body:JSON.stringify({narration:'The village shop is open; the watchkeeper watches the road.',worldUpdates:{},newFacts:[]})});});
 await page.reload();await page.getByRole('button',{name:'Campaigns',exact:true}).click();await page.getByRole('button',{name:'Continue Adventure'}).click();
 await expect.poll(async()=> (await saved(page))?.journal?.some((entry:any)=>entry.id?.endsWith('-dm-opening'))).toBe(true);

 // This lengthy inventory-layout regression exercises legacy generic-city stock,
 // not the four named cities where the DM must establish separate specialists.
 await page.evaluate(async()=>{
  const db=await new Promise<IDBDatabase>((ok,bad)=>{const r=indexedDB.open('four-keeps-local');r.onsuccess=()=>ok(r.result);r.onerror=()=>bad(r.error)});
  const records=await new Promise<any[]>((ok,bad)=>{const r=db.transaction('campaigns','readonly').objectStore('campaigns').getAll();r.onsuccess=()=>ok(r.result);r.onerror=()=>bad(r.error)});
  const c=records.find(x=>x.characterIdentity);if(!c)throw Error('Imported campaign missing');
  c.location='Legacy Test Market';c.merchantSettlementTier='city';
  await new Promise<void>((ok,bad)=>{const tx=db.transaction('campaigns','readwrite');tx.objectStore('campaigns').put(c);tx.oncomplete=()=>ok();tx.onerror=()=>bad(tx.error)});
  db.close();
 });
 await page.reload();await page.getByRole('button',{name:'Campaigns',exact:true}).click();await page.getByRole('button',{name:'Continue Adventure'}).click();

 await expect(page.getByLabel('Legacy Test Market marketplace')).toHaveCount(0);
 await page.getByLabel('Message the Dungeon Master').fill('I ask the shopkeeper what a dagger costs');
 await page.getByRole('button',{name:'Send message to Dungeon Master'}).click();
 await expect.poll(()=>dmRequests.length).toBeGreaterThanOrEqual(2);
 expect(dmRequests.at(-1).gameState.merchant.items).toContainEqual({id:'dagger',name:'Dagger',costCp:200,remaining:12,packQuantity:1});
 expect(dmRequests.at(-1).gameState.merchant.purchaseRule).toContain('explicit confirmation');
 await expect.poll(async()=>Boolean((await saved(page)).pendingAdventureAction)).toBe(false);
 const before=(await saved(page)).inventoryLedger;
 const requestsBeforeSearch=dmRequests.length;
 await page.getByLabel('Message the Dungeon Master').fill('I look for a place to buy some gear');
 await page.getByRole('button',{name:'Send message to Dungeon Master'}).click();
 await expect.poll(()=>dmRequests.length).toBeGreaterThan(requestsBeforeSearch);
 await expect.poll(async()=>Boolean((await saved(page)).pendingAdventureAction)).toBe(false);
 expect((await saved(page)).inventoryLedger).toEqual(before);
 await expect(page.getByText('The merchant cannot prepare that purchase')).toHaveCount(0);
 await page.getByLabel('Message the Dungeon Master').fill('I see what they have');
 await page.getByRole('button',{name:'Send message to Dungeon Master'}).click();
 await expect(page.getByLabel('Adventure',{exact:true})).toBeVisible();
 await expect(page.getByLabel('Legacy Test Market marketplace')).toHaveCount(0);
 await expect(page.getByRole('button',{name:'Browse Shop'})).toBeVisible();
 await expect(page.getByLabel('Adventure',{exact:true})).toContainText('Take your time');
 await page.getByRole('button',{name:'Browse Shop'}).click();
 const shop=page.getByLabel('Legacy Test Market marketplace');
 await expect(shop).toBeVisible();
 // The storefront replaces the narration while shopping, so it cannot be missed.
 await expect(page.getByLabel('Adventure storefront')).toBeVisible();
 await expect(page.getByLabel('Adventure',{exact:true})).toHaveCount(0);
 await expect(shop.getByLabel('Merchant specialties')).toHaveCount(0);
 await expect(shop.getByLabel('Current merchant')).toContainText('General');
 await expect(shop.getByLabel('Current merchant')).not.toContainText('Only this merchant');
 await expect(shop.getByLabel('Current merchant')).not.toContainText('Prices from the rules engine');

 await expect(shop.getByLabel('Current merchant').getByRole('tab',{name:'Buy'})).toBeVisible();
 await expect(shop.getByLabel('Current merchant').getByRole('tab',{name:'Sell'})).toBeVisible();
 await shop.getByRole('button',{name:'Compare Arrows',exact:true}).click();
 await expect(shop.getByLabel('Compare merchandise')).toContainText('Choose Compare on another item');
 await shop.getByRole('button',{name:'Compare Dagger',exact:true}).click();
 await expect(shop.getByLabel('Compare merchandise')).toContainText('Compare items (2/2)');
 await expect(shop.getByLabel('Compare merchandise')).toContainText('Dagger');
 await expect(shop.getByLabel('Compare merchandise')).toContainText('Arrows');
 await shop.getByRole('button',{name:'Compare Rope',exact:true}).click();
 await expect(shop.getByLabel('Compare merchandise')).not.toContainText('Arrows');
 await expect(shop.getByLabel('Compare merchandise')).toContainText('Rope');
 await shop.getByRole('button',{name:'Clear comparison'}).click();
 await expect(shop.getByLabel('Compare merchandise')).toHaveCount(0);
 await expect(shop.getByLabel('Shield description')).toContainText('+2 AC');
 const arrowRow=shop.getByLabel('Arrows',{exact:true});
 await expect(arrowRow).toContainText('1 GP / 20');
 await arrowRow.getByRole('button',{name:'Add Arrows'}).click();
 await expect(arrowRow.getByLabel('Arrows quantity')).toHaveText('1');
 await page.reload();
 await page.getByRole('button',{name:'Campaigns',exact:true}).click();
 await page.getByRole('button',{name:'Continue Adventure'}).click();
 await expect(shop.getByLabel('Arrows quantity')).toHaveText('1');
 await shop.getByRole('button',{name:'Remove Arrows'}).click();
 await expect(shop.getByLabel('Arrows quantity')).toHaveText('0');
 await expect(shop.getByLabel('Merchant inventory')).toContainText('Dagger');
 await expect(shop.getByRole('region',{name:'Camping and provisions',exact:true})).toBeVisible();
 await expect(shop.getByRole('region',{name:'Artisan tools',exact:true})).toBeVisible();
 await expect(shop.getByRole('region',{name:'Lighting and fire',exact:true})).toBeVisible();
 const sectionNav=shop.getByRole('navigation',{name:'Jump to merchandise section'});
 await expect(sectionNav).toBeVisible();
 await expect(shop.getByRole('navigation',{name:'Jump to merchandise subgroup'})).toHaveCount(0);
 await sectionNav.getByRole('button',{name:/Simple melee weapons/}).click();
 const selectedGroup=sectionNav.getByRole('button',{name:/Simple melee weapons/});
 await expect(selectedGroup).toHaveAttribute('aria-current','location');
 await expect.poll(async()=>selectedGroup.evaluate(button=>{
  const row=button.closest('nav')!;
  const tab=button.getBoundingClientRect();
  const bounds=row.getBoundingClientRect();
  return tab.left>=bounds.left-2&&tab.right<=bounds.right+2;
 })).toBe(true);
 await expect(page.locator('header h1 img[src="/four-keeps-emblem.svg"]')).toHaveCount(0);
 await expect(page.getByRole('button',{name:'Open navigation menu'}).locator('img[src="/four-keeps-emblem.svg"]')).toHaveCount(1);
 await expect(shop.getByRole('region',{name:'Simple melee weapons',exact:true})).toBeVisible();
 const dagger=shop.getByLabel('Dagger',{exact:true});
 await expect(dagger.getByLabel('Dagger availability')).toContainText(/Dagger.*\d+ owned(?: · Equipped)? · \d+ in stock/);
 await expect(dagger.getByLabel('Dagger description')).toBeVisible();
 await expect(dagger.getByText('Simple weapon proficiency',{exact:false})).toBeVisible();
 await expect(dagger.getByText('1d4 Piercing damage',{exact:false}).first()).toBeVisible();
 await expect(shop.getByLabel('Current wallet')).toBeVisible();
 const persistentNav=shop.getByLabel('Persistent merchandise navigation');
 const compactCart=shop.getByLabel('Compact purchase summary');
 await expect(persistentNav).toBeVisible();
 await expect(compactCart).toBeVisible();
 const merchantHeader=shop.getByLabel('Current merchant');
 expect((await merchantHeader.boundingBox())!.height).toBeLessThan(70);
 const mainNav=shop.getByRole('navigation',{name:'Jump to merchandise section'});
 await mainNav.getByRole('button',{name:/Ammunition/}).click();
 await expect(mainNav.getByRole('button',{name:/Ammunition/})).toHaveAttribute('aria-current','location');
 await expect(shop.getByRole('navigation',{name:'Jump to merchandise subgroup'})).toHaveCount(0);
 await page.setViewportSize({width:390,height:844});
 await page.screenshot({path:'test-results/compact-storefront-iphone.png',fullPage:false});

 expect(await shop.getByLabel('Persistent shopping toolbar').evaluate(element=>getComputedStyle(element).position)).toBe('sticky');
 expect(await compactCart.evaluate(element=>getComputedStyle(element).position)).not.toBe('sticky');
 await expect(page.getByLabel('Message the Dungeon Master')).toHaveCount(0);
 await expect(page.getByLabel('Adventure message dock')).toHaveCount(0);
 // Only the inventory is scrollable while browsing; neither Adventure nor the cart adds a second scroller.
 expect(await page.locator('#main-content').evaluate(element=>getComputedStyle(element).overflowY)).toBe('hidden');
 expect(await shop.getByLabel('Merchant inventory').evaluate(element=>getComputedStyle(element).overflowY)).toBe('auto');
 await expect.poll(async()=>{const cart=await compactCart.boundingBox();const main=await page.locator('#main-content').boundingBox();return cart&&main?Math.abs((cart.y+cart.height)-(main.y+main.height)):999;}).toBeLessThanOrEqual(8);
 await shop.getByRole('navigation',{name:'Jump to merchandise section'}).getByRole('button',{name:/Simple melee weapons/}).click();
 await expect.poll(async()=>{
  const nav=await persistentNav.boundingBox();
  const cart=await compactCart.boundingBox();
  const main=await page.locator('#main-content').boundingBox();
  return !!(nav&&cart&&main&&nav.y>=main.y&&nav.y+nav.height<cart.y&&cart.y+cart.height<=main.y+main.height+2);
 }).toBe(true);
 await page.setViewportSize({width:390,height:760});
 await expect.poll(async()=>{
  const nav=await persistentNav.boundingBox();
  const cart=await compactCart.boundingBox();
  const main=await page.locator('#main-content').boundingBox();
  return !!(nav&&cart&&main&&nav.y>=main.y&&nav.y+nav.height<cart.y&&cart.y+cart.height<=main.y+main.height+2);
 }).toBe(true);
 await page.screenshot({path:'test-results/v19-merchant-viewport-compact-iphone.png',fullPage:false});
 await page.setViewportSize({width:390,height:844});
 await expect.poll(async()=>{
  const main=await page.locator('#main-content').boundingBox();
  const cart=await compactCart.boundingBox();
  return !!(main&&cart&&main.y>0&&cart.y+cart.height<=main.y+main.height+2);
 }).toBe(true);
 await page.screenshot({path:'test-results/v19-merchant-viewport-expanded-iphone.png',fullPage:false});
 await expect(compactCart.getByLabel('Current wallet')).toBeVisible();
 expect((await compactCart.boundingBox())!.height).toBeLessThanOrEqual(112);
 await expect(compactCart.getByText(/Current load .*coins/)).not.toBeVisible();
 await expect(compactCart).toContainText('Cart details (0 items)');
 await compactCart.getByRole('button',{name:/Cart details/}).click();
 await expect(compactCart.getByRole('button',{name:/Cart details/})).toHaveAttribute('aria-expanded','true');
 expect(await compactCart.getByLabel('Cart item details').evaluate(element=>getComputedStyle(element).overflowY)).not.toBe('auto');
 await compactCart.getByRole('button',{name:/Cart details/}).click();

 const pick=shop.getByRole('button',{name:/DM recommendation:/}).first();
 await expect(pick).toBeVisible();
 await pick.click();
 await expect(shop.getByRole('note').filter({hasText:/Your related gear|No directly comparable owned gear/}).first()).toBeVisible();
 await expect(shop.getByLabel('City supplier orders')).toBeVisible();
 expect((await saved(page)).pendingMerchantSupplyOrder).toBeUndefined();
 await expect(shop.getByLabel('Merchant inventory')).toContainText('Dagger');
 await shop.getByRole('button',{name:'Add Dagger'}).click();
 await expect(dagger.getByLabel('Dagger quantity')).toHaveText('1');
 await shop.getByRole('button',{name:'Review purchase'}).click();
 await expect(shop.getByLabel('Confirm merchant purchase')).toBeVisible();
 expect((await saved(page)).inventoryLedger).toEqual(before);
 await page.reload();await page.getByRole('button',{name:'Campaigns',exact:true}).click();await page.getByRole('button',{name:'Continue Adventure'}).click();
 await expect(page.getByLabel('Confirm merchant purchase')).toBeVisible();
 const beforeCancelDmCalls=dmRequests.length;
 await page.getByLabel('Confirm merchant purchase').getByRole('button',{name:'Cancel'}).click();
 await expect(page.getByLabel('Adventure',{exact:true})).toBeVisible();
 await expect.poll(()=>dmRequests.length).toBeGreaterThan(beforeCancelDmCalls);
 await expect(page.getByRole('button',{name:'Browse Shop'})).toBeVisible();
 await page.getByRole('button',{name:'Browse Shop'}).click();
 await expect(page.getByLabel('Legacy Test Market marketplace')).toBeVisible();
 expect((await saved(page)).inventoryLedger).toEqual(before);
 expect((await saved(page)).journal.some((entry:any)=>/Purchase canceled; no money was spent|I cancel the purchase/i.test(entry.text))).toBe(false);
 const shopAfterCancel=page.getByLabel('Legacy Test Market marketplace');
 await shopAfterCancel.getByRole('button',{name:'Add Rope'}).evaluate(el=>el.scrollIntoView({block:'center'}));
 await shopAfterCancel.getByRole('button',{name:'Add Rope'}).click({timeout:10000});
 await shopAfterCancel.getByRole('button',{name:'Add Rope'}).click({timeout:10000});
 await shopAfterCancel.getByRole('button',{name:'Add Torch'}).click();
 const reviewButton=shopAfterCancel.getByRole('button',{name:'Review purchase'});
 await reviewButton.scrollIntoViewIfNeeded();
 const reviewBounds=await reviewButton.boundingBox();
 const mainBounds=await page.locator('#main-content').boundingBox();
 expect(reviewBounds).not.toBeNull();
 expect(mainBounds).not.toBeNull();
 expect(reviewBounds!.y+reviewBounds!.height).toBeLessThanOrEqual(mainBounds!.y+mainBounds!.height+2);
 await reviewButton.click();
 await expect(shopAfterCancel.getByLabel('Confirm merchant purchase')).toContainText('2 × Rope');
 await expect(shopAfterCancel.getByLabel('Confirm merchant purchase')).toContainText('Unit weight');
 await expect(shopAfterCancel.getByLabel('Confirm merchant purchase')).toContainText('Line weight');
 await shopAfterCancel.getByRole('button',{name:'Remove one rope from review'}).click();
 await expect(shopAfterCancel.getByLabel('Confirm merchant purchase')).toContainText('1 × Rope');
 await expect(shopAfterCancel.getByLabel('Confirm merchant purchase')).toContainText('Line weight');
 await page.reload();await page.getByRole('button',{name:'Campaigns',exact:true}).click();await page.getByRole('button',{name:'Continue Adventure'}).click();
 await expect(page.getByLabel('Confirm merchant purchase')).toContainText('1 × Rope');
 await page.getByLabel('Confirm merchant purchase').getByRole('button',{name:'Add one rope to review'}).click();
 await expect(page.getByLabel('Confirm merchant purchase')).toContainText('2 × Rope');

 await expect(shopAfterCancel.getByLabel('Confirm merchant purchase').getByRole('button',{name:'Add one rope to review'})).toBeVisible();
 await expect(shopAfterCancel.getByLabel('Merchant inventory')).toHaveCount(0);
 await expect(shopAfterCancel.getByRole('tablist',{name:'Shop transaction type'})).toHaveCount(0);
 const beforeConfirmDmCalls=dmRequests.length;
 await shopAfterCancel.getByLabel('Confirm merchant purchase').getByRole('button',{name:'Confirm purchase'}).click();
 await expect.poll(()=>dmRequests.length).toBeGreaterThan(beforeConfirmDmCalls);
 await expect.poll(async()=> (await saved(page)).merchantStockRemaining?.['location:legacy-test-market:city:general:rope']).toBe(38);
 expect((await saved(page)).journal.at(-1)?.kind).toBe('dm');
 expect((await saved(page)).journal.at(-1)?.text).not.toMatch(/^Purchased \d|I confirm the purchase/i);
 expect((await saved(page)).journal.at(-1)?.text.toLowerCase()).toContain('rope');
 expect((await saved(page)).journal.at(-2)?.text).toMatch(/^I'll take /);
 expect((await saved(page)).journal.at(-2)?.text).not.toContain(' × ');
 await expect.poll(async()=> (await saved(page)).inventoryLedger.gear.find((item:any)=>item.name==='Rope')?.quantity).toBeGreaterThan(0);
 await expect(page.getByLabel('Legacy Test Market marketplace')).toHaveCount(0);
 await page.reload();await page.getByRole('button',{name:'Campaigns',exact:true}).click();await page.getByRole('button',{name:'Continue Adventure'}).click();
 await expect(page.getByLabel('Legacy Test Market marketplace')).toHaveCount(0);
 expect((await saved(page)).merchantStockRemaining?.['location:legacy-test-market:city:general:rope']).toBe(38);
 const beforeDagger=(await saved(page)).inventoryLedger;
 await page.getByLabel('Message the Dungeon Master').fill('I buy one rope');
 await page.getByRole('button',{name:'Send message to Dungeon Master'}).click();
 await expect(page.getByRole('button',{name:'Browse Shop'})).toBeVisible();
 expect((await saved(page)).inventoryLedger).toEqual(beforeDagger);
 expect((await saved(page)).pendingMerchantPurchase).toBeUndefined();
 expect((await saved(page)).journal.at(-2)?.text).toBe('I buy one rope');
 await page.getByRole('button',{name:'Browse Shop'}).click();
 await expect(page.getByLabel('Legacy Test Market marketplace')).toBeVisible();
 await page.getByRole('button',{name:'Leave shop'}).click();
 await expect(page.getByLabel('Message the Dungeon Master')).toBeVisible();
 await expect(page.getByLabel('Adventure',{exact:true})).toBeVisible();
 await expect(page.getByText('Let me know if you need anything else.',{exact:false})).toBeVisible();
 await navigate(page,'Player');
 await page.getByRole('button',{name:'Show Equipment'}).click();
 await expect(page.getByLabel('Equipment and inventory')).toContainText('Dagger');
});

test('merchant welcome offers Browse shop without hiding the DM response',async({page})=>{
 test.setTimeout(90000);
 await createAndImport(page,'rogue');
 await navigate(page,'Adventure');
 await page.evaluate(()=>{localStorage.setItem('four-keeps-access-code','browser-test-code');localStorage.setItem('four-keeps-dm-mode','on');});
 const welcome='The merchant gives you a courteous nod as you step inside, where the smell of lamp oil, canvas, and dried wood replaces the sharper dock stink outside. Shelves hold a modest stock of weapons and practical goods rather than luxuries. Merchant: “Welcome in. If you want weapons, I can quote you the current prices and what I still have on hand. What are you looking for?” You can ask for a specific item, or ask to browse the weapons in stock.';
 await page.route('**/api/dm',route=>route.fulfill({status:200,contentType:'application/json',body:JSON.stringify({narration:welcome,merchantVisit:{type:'outfitter',storeName:'Brass and Briar',keeperName:'Harl Mesk'},worldUpdates:{},newFacts:[]})}));
 await page.reload();await page.getByRole('button',{name:'Campaigns',exact:true}).click();await page.getByRole('button',{name:'Continue Adventure'}).click();
 await expect.poll(async()=> (await saved(page))?.journal?.some((entry:any)=>entry.id?.endsWith('-dm-opening'))).toBe(true);
 await page.getByLabel('Message the Dungeon Master').fill('I go inside to shop');
 await page.getByRole('button',{name:'Send message to Dungeon Master'}).click();
 await expect.poll(async()=> (await saved(page)).journal.at(-1)?.text.includes('You can ask for a specific item, or ask to browse')).toBe(true);
 await expect(page.getByRole('button',{name:'Browse Shop'})).toBeVisible();
 await expect(page.getByLabel('Shop invitation')).not.toContainText('The merchant\'s wares are ready to browse.');
 expect((await saved(page)).merchantShopOpen).not.toBe(true);
 await page.reload();await page.getByRole('button',{name:'Campaigns',exact:true}).click();await page.getByRole('button',{name:'Continue Adventure'}).click();
 await expect(page.getByRole('button',{name:'Browse Shop'})).toBeVisible();
 await page.getByRole('button',{name:'Browse Shop'}).click();
 await expect(page.getByLabel('Adventure storefront')).toBeVisible();
 await expect(page.getByLabel('Message the Dungeon Master')).toHaveCount(0);
 await page.getByRole('button',{name:'Leave shop'}).click();
 await expect(page.getByLabel('Message the Dungeon Master')).toBeVisible();
});

test('DM weapon catalog quote becomes natural speech and named browse action opens the correct shop',async({page})=>{
 test.setTimeout(90000);
 await createAndImport(page,'rogue');
 await navigate(page,'Adventure');
 await page.evaluate(()=>{localStorage.setItem('four-keeps-access-code','browser-test-code');localStorage.setItem('four-keeps-dm-mode','on');});
 const longReply='The merchant rests a hand on the counter. Merchant: “If you’d like to browse weapons first, here’s what I have on hand: Club for 1 cp, Dagger for 200 cp, Greatclub for 20 cp, Handaxe for 500 cp, Shortbow for 2500 cp, Halberd for 2000 cp.” He gives the weapon rack a fond glance.';
 await page.route('**/api/dm',route=>route.fulfill({status:200,contentType:'application/json',body:JSON.stringify({narration:longReply,merchantVisit:{type:'outfitter',storeName:'Brass and Briar',keeperName:'Harl Mesk'},worldUpdates:{},newFacts:[]})}));
 await page.reload();await page.getByRole('button',{name:'Campaigns',exact:true}).click();await page.getByRole('button',{name:'Continue Adventure'}).click();
 await expect.poll(async()=> (await saved(page))?.journal?.some((entry:any)=>entry.id?.endsWith('-dm-opening'))).toBe(true);
 await page.getByLabel('Message the Dungeon Master').fill('I go inside to shop');
 await page.getByRole('button',{name:'Send message to Dungeon Master'}).click();
 await expect(page.getByRole('button',{name:'Browse Shop'})).toBeVisible();
 await expect(page.getByLabel('Shop invitation')).toContainText('Brass and Briar');
 await expect(page.getByRole('button',{name:'Browse Shop'})).toHaveText('Browse Shop');
 expect(await page.getByRole('button',{name:'Browse Shop'}).evaluate(el=>getComputedStyle(el).textTransform)).toBe('capitalize');
 await expect(page.getByLabel('Adventure',{exact:true})).not.toContainText('Halberd for 2000 cp');
 await expect(page.getByLabel('Adventure',{exact:true})).toContainText('Anything particular');
 // Names remain stable when the player reloads this newly established specialist.
 await page.reload();await page.getByRole('button',{name:'Campaigns',exact:true}).click();
 await page.getByRole('button',{name:'Continue Adventure'}).click();
 expect((await saved(page)).merchantStores['dasahi:outfitter'].storeName).toBe('Brass and Briar');
});

test('natural language shop request preserves dialogue, opens voluntarily, and completes a purchase once',async({page})=>{
 test.setTimeout(120000);
 await createAndImport(page,'rogue');
 await navigate(page,'Adventure');
 await page.evaluate(()=>{localStorage.setItem('four-keeps-access-code','browser-test-code');localStorage.setItem('four-keeps-dm-mode','on');});
 await page.route('**/api/dm',route=>route.fulfill({status:200,contentType:'application/json',body:JSON.stringify({narration:'The merchant hands over the supplies. No trouble if you change your mind.',merchantVisit:{type:'outfitter',storeName:'Brass and Briar',keeperName:'Harl Mesk'},worldUpdates:{},newFacts:[]})}));
 await page.reload();await page.getByRole('button',{name:'Campaigns',exact:true}).click();await page.getByRole('button',{name:'Continue Adventure'}).click();
 await expect.poll(async()=> (await saved(page))?.journal?.some((entry:any)=>entry.id?.endsWith('-dm-opening'))).toBe(true);
 const input=page.getByLabel('Message the Dungeon Master');
 await input.fill('I walk inland into Brass and Briar, the outfitter.');
 await page.getByRole('button',{name:'Send message to Dungeon Master'}).click();
 await expect.poll(async()=> (await saved(page))?.merchantStores?.['dasahi:outfitter']?.storeName).toBe('Brass and Briar');
 const before=await saved(page);
 await input.fill('I would like to buy two daggers and some arrows');
 await page.getByRole('button',{name:'Send message to Dungeon Master'}).click();
 await expect(page.getByRole('button',{name:'Browse Shop'})).toBeVisible();
 const offered=await saved(page);
 expect(offered.pendingMerchantPurchase).toBeUndefined();
 expect(offered.inventoryLedger).toEqual(before.inventoryLedger);
 expect(offered.journal.at(-2)?.text).toBe('I would like to buy two daggers and some arrows');
 await expect(page.getByLabel('Adventure',{exact:true})).toContainText('shop’s inventory is ready to browse');
 await page.getByRole('button',{name:'Browse Shop'}).click();
 const shop=page.getByLabel('Adventure storefront');
 await expect(shop).toBeVisible();
 await shop.getByRole('button',{name:'Add Dagger'}).click();
 await shop.getByRole('button',{name:'Add Dagger'}).click();
 await shop.getByRole('button',{name:'Add Arrows'}).click();
 await shop.getByRole('button',{name:'Review purchase'}).click();
 await expect(shop.getByLabel('Confirm merchant purchase')).toBeVisible();
 await shop.getByLabel('Confirm merchant purchase').getByRole('button',{name:'Confirm purchase'}).click();
 await expect(page.getByLabel('Adventure',{exact:true})).toBeVisible();
 await expect.poll(async()=>Boolean((await saved(page)).completedMerchantPurchaseIds?.length)).toBe(true);
 const bought=await saved(page);
 expect(bought.inventoryLedger.gear.find((g:any)=>g.name==='Dagger')?.quantity).toBeGreaterThanOrEqual(2);
 expect(bought.journal.some((entry:any)=>entry.kind==='player'&&entry.text.includes('two daggers and some arrows'))).toBe(true);
 expect(bought.journal.at(-1)?.kind).toBe('dm');
 await page.reload();await page.getByRole('button',{name:'Campaigns',exact:true}).click();await page.getByRole('button',{name:'Continue Adventure'}).click();
 expect((await saved(page)).completedMerchantPurchaseIds).toEqual(bought.completedMerchantPurchaseIds);
 expect((await saved(page)).inventoryLedger).toEqual(bought.inventoryLedger);
});

test('merchant purchase cancellation returns to Adventure with no charge and a merchant reply',async({page})=>{
 test.setTimeout(90000);
 await createAndImport(page,'rogue');
 await navigate(page,'Adventure');
 await page.evaluate(()=>{localStorage.setItem('four-keeps-access-code','browser-test-code');localStorage.setItem('four-keeps-dm-mode','on');});
 await page.route('**/api/dm',route=>route.fulfill({status:200,contentType:'application/json',body:JSON.stringify({narration:'“No trouble,” the merchant says. “Let me know if you need anything else.”',merchantVisit:{type:'outfitter',storeName:'Brass and Briar',keeperName:'Harl Mesk'},worldUpdates:{},newFacts:[]})}));
 await page.reload();await page.getByRole('button',{name:'Campaigns',exact:true}).click();await page.getByRole('button',{name:'Continue Adventure'}).click();
 await expect.poll(async()=> (await saved(page))?.journal?.some((entry:any)=>entry.id?.endsWith('-dm-opening'))).toBe(true);
 const before=await saved(page);
 await page.getByLabel('Message the Dungeon Master').fill('Could I buy a dagger?');
 await page.getByRole('button',{name:'Send message to Dungeon Master'}).click();
 await expect(page.getByRole('button',{name:'Browse Shop'})).toBeVisible();
 await page.getByRole('button',{name:'Browse Shop'}).click();
 const shop=page.getByLabel('Adventure storefront');
 await shop.getByRole('button',{name:'Add Dagger'}).click();
 await shop.getByRole('button',{name:'Review purchase'}).click();
 await expect(shop.getByLabel('Confirm merchant purchase')).toBeVisible();
 await shop.getByLabel('Confirm merchant purchase').getByRole('button',{name:'Cancel',exact:true}).click();
 await expect(page.getByLabel('Adventure',{exact:true})).toBeVisible();
 await expect(page.getByText('No trouble',{exact:false}).last()).toBeVisible();
 expect((await saved(page)).inventoryLedger).toEqual(before.inventoryLedger);
 expect((await saved(page)).pendingMerchantPurchase).toBeUndefined();
 await expect(page.getByRole('button',{name:'Browse Shop'})).toBeVisible();
});

test('merchant catalog reflects finite stock and refuses unavailable quantities',async({page})=>{
 test.setTimeout(90000);
 await createAndImport(page,'rogue');
 await navigate(page,'Adventure');
 await page.evaluate(()=>{localStorage.setItem('four-keeps-access-code','browser-test-code');localStorage.setItem('four-keeps-dm-mode','on');});
 await page.route('**/api/dm',route=>route.fulfill({status:200,contentType:'application/json',body:JSON.stringify({narration:'The general store is open.',merchantVisit:{type:'outfitter',storeName:'Brass and Briar',keeperName:'Harl Mesk'},worldUpdates:{},newFacts:[]})}));
 await page.reload();await page.getByRole('button',{name:'Campaigns',exact:true}).click();await page.getByRole('button',{name:'Continue Adventure'}).click();
 await expect.poll(async()=> (await saved(page))?.journal?.some((entry:any)=>entry.id?.endsWith('-dm-opening'))).toBe(true);
 const input=page.getByLabel('Message the Dungeon Master');
 const send=page.getByRole('button',{name:'Send message to Dungeon Master'});
 await input.fill('What do you sell?');await send.click();
 await expect(page.getByRole('button',{name:'Browse Shop'})).toBeVisible();
 await page.getByRole('button',{name:'Browse Shop'}).click();
 await expect(page.getByLabel('Dasahi marketplace').getByLabel('Current merchant')).toContainText('Brass and Briar');
 await expect(page.getByLabel('Dasahi marketplace').getByLabel('Dagger',{exact:true})).toContainText('12 in stock');
 await page.getByLabel('Dasahi marketplace').getByRole('button',{name:'Leave shop'}).click();
 await input.fill('I will buy 99999 daggers');await send.click();
 expect((await saved(page)).pendingMerchantPurchase).toBeUndefined();
 await input.fill('I will buy 2 daggers');await send.click();
 await expect(page.getByRole('button',{name:'Browse Shop'})).toBeVisible();
 expect((await saved(page)).pendingMerchantPurchase).toBeUndefined();
 await page.getByRole('button',{name:'Browse Shop'}).click();
 const catalog=page.getByLabel('Dasahi marketplace');
 await catalog.getByRole('button',{name:'Add Dagger'}).click();
 await catalog.getByRole('button',{name:'Add Dagger'}).click();
 await catalog.getByRole('button',{name:'Review purchase'}).click();
 await expect.poll(async()=>(await saved(page)).pendingMerchantPurchase?.quantity).toBe(2);
 await catalog.getByLabel('Confirm merchant purchase').getByRole('button',{name:'Confirm purchase'}).click();
 await expect.poll(async()=>(await saved(page)).merchantStockRemaining?.['location:dasahi:city:outfitter:dagger']).toBe(10);
 await page.reload();await page.getByRole('button',{name:'Campaigns',exact:true}).click();await page.getByRole('button',{name:'Continue Adventure'}).click();
 expect((await saved(page)).merchantStockRemaining['location:dasahi:city:outfitter:dagger']).toBe(10);
});
test('conversational sling ammunition packs use canonical price and persist 40 projectiles',async({page})=>{
 test.setTimeout(90000);
 await createAndImport(page,'rogue');await navigate(page,'Adventure');
 await page.evaluate(()=>{localStorage.setItem('four-keeps-access-code','browser-test-code');localStorage.setItem('four-keeps-dm-mode','on');});
 await page.route('**/api/dm',route=>route.fulfill({status:200,contentType:'application/json',body:JSON.stringify({narration:'You enter Brass and Briar, an adventuring outfitter.',merchantVisit:{type:'outfitter',storeName:'Brass and Briar',keeperName:'Harl Mesk'},worldUpdates:{},newFacts:[]})}));
 await page.reload();await page.getByRole('button',{name:'Campaigns',exact:true}).click();await page.getByRole('button',{name:'Continue Adventure'}).click();
 await expect.poll(async()=> (await saved(page))?.journal?.some((entry:any)=>entry.id?.endsWith('-dm-opening'))).toBe(true);
 const input=page.getByLabel('Message the Dungeon Master');
 const send=page.getByRole('button',{name:'Send message to Dungeon Master'});
 const before=await saved(page);
 await input.fill('I will buy 2 packs of sling bullets');await send.click();
 await expect(page.getByRole('button',{name:'Browse Shop'})).toBeVisible();
 expect((await saved(page)).pendingMerchantPurchase).toBeUndefined();
 await page.getByRole('button',{name:'Browse Shop'}).click();
 const catalog=page.getByLabel('Dasahi marketplace');
 await catalog.getByRole('button',{name:'Add Bullets, Sling (20)'}).click();
 await catalog.getByRole('button',{name:'Add Bullets, Sling (20)'}).click();
 await catalog.getByRole('button',{name:'Review purchase'}).click();
 await expect.poll(async()=>(await saved(page)).pendingMerchantPurchase?.unitCostCp).toBe(4);
 const pending=await saved(page);
 expect(pending.inventoryLedger).toEqual(before.inventoryLedger);
 await page.reload();await page.getByRole('button',{name:'Campaigns',exact:true}).click();await page.getByRole('button',{name:'Continue Adventure'}).click();
 await page.getByLabel('Confirm merchant purchase').getByRole('button',{name:'Confirm purchase'}).click();
 await expect.poll(async()=>(await saved(page)).merchantStockRemaining?.['location:dasahi:city:outfitter:bullets-sling']).toBe(58);
 const after=await saved(page);
 expect(after.inventoryLedger.gear).toContainEqual({name:'Bullets, Sling (20)',quantity:40});
 expect(after.completedMerchantPurchaseIds).toContain(pending.pendingMerchantPurchase.id);
 await page.reload();await page.getByRole('button',{name:'Campaigns',exact:true}).click();await page.getByRole('button',{name:'Continue Adventure'}).click();
 expect((await saved(page)).merchantStockRemaining['location:dasahi:city:outfitter:bullets-sling']).toBe(58);
});
test('merchant negotiation requires a persisted social check and never spends without purchase confirmation',async({page})=>{
 test.setTimeout(90000);
 await createAndImport(page,'rogue');await navigate(page,'Adventure');
 await page.evaluate(()=>{localStorage.setItem('four-keeps-access-code','browser-test-code');localStorage.setItem('four-keeps-dm-mode','on');});
 await page.route('**/api/dm',async route=>{
  const body=route.request().postDataJSON();
  const result=body.checkToken
    ? {narration:'The merchant grudgingly agrees to a discount.',checkResult:{skill:'Persuasion',dice:[20],kept:20,modifier:3,total:23,success:true},newFacts:[],worldUpdates:{}}
    : body.message?.includes('negotiate')
      ? {narration:'I might consider it. Make your case.',merchantDiscount:{itemId:'dagger',percent:20},checkRequest:{skill:'Persuasion',mode:'normal',reason:'Negotiate dagger price',token:'merchant-test-token'},newFacts:[],worldUpdates:{}}
      : {narration:'The shopkeeper is ready.',newFacts:[],worldUpdates:{}};
  await route.fulfill({status:200,contentType:'application/json',body:JSON.stringify({...result,...(/walk into Brass and Briar/i.test(body.message??'')?{merchantVisit:{type:'outfitter',storeName:'Brass and Briar',keeperName:'Harl Mesk'}}:{})})});
 });
 await page.reload();await page.getByRole('button',{name:'Campaigns',exact:true}).click();await page.getByRole('button',{name:'Continue Adventure'}).click();
 await expect.poll(async()=> (await saved(page))?.journal?.some((entry:any)=>entry.id?.endsWith('-dm-opening'))).toBe(true);
 const input=page.getByLabel('Message the Dungeon Master');
 const send=page.getByRole('button',{name:'Send message to Dungeon Master'});
 await input.fill('I walk into Brass and Briar, the outfitter.');
 await send.click();
 await expect.poll(async()=> (await saved(page))?.merchantStores?.['dasahi:outfitter']?.storeName).toBe('Brass and Briar');
 await input.fill('Can you negotiate a discount on a dagger?');await send.click();
 await expect.poll(async()=>(await saved(page)).pendingMerchantNegotiation?.itemId).toBe('dagger');
 expect((await saved(page)).merchantDiscount).toBeUndefined();
 await page.reload();await page.getByRole('button',{name:'Campaigns',exact:true}).click();await page.getByRole('button',{name:'Continue Adventure'}).click();
 await page.getByRole('button',{name:'Roll Persuasion'}).click();
 await expect.poll(async()=>(await saved(page)).merchantDiscount?.percent).toBe(20);
 expect((await saved(page)).pendingMerchantNegotiation).toBeUndefined();
 await page.getByLabel('Message the Dungeon Master').fill('I return to Brass and Briar and ask to buy a dagger.');await page.getByRole('button',{name:'Send message to Dungeon Master'}).click();
 await expect(page.getByRole('button',{name:'Browse Shop'})).toBeVisible();
 await page.getByRole('button',{name:'Browse Shop'}).click();
 const catalog=page.getByLabel('Dasahi marketplace');
 await catalog.getByRole('button',{name:'Add Dagger'}).click();
 await catalog.getByRole('button',{name:'Review purchase'}).click();
 await expect.poll(async()=>(await saved(page)).pendingMerchantPurchase?.unitCostCp).toBe(160);
 const before=await saved(page);
 await page.reload();await page.getByRole('button',{name:'Campaigns',exact:true}).click();await page.getByRole('button',{name:'Continue Adventure'}).click();
 expect((await saved(page)).inventoryLedger).toEqual(before.inventoryLedger);
 await page.getByLabel('Confirm merchant purchase').getByRole('button',{name:'Confirm purchase'}).click();
 await expect.poll(async()=>!(await saved(page)).pendingMerchantPurchase).toBe(true);
 expect((await saved(page)).merchantDiscount).toBeUndefined();
});
test('imported character sheet excludes developer tools and rest controls',async({page})=>{
 await createAndImport(page,'rogue');
 await navigate(page,'Player');
 const sheet=page.getByLabel('Imported player character');
 await expect(sheet.getByLabel('Character details')).toBeVisible();
 await expect(sheet.getByLabel('Player ability scores')).toBeVisible();
 await expect(sheet.getByText('Subclass actor management')).toHaveCount(0);
 await expect(sheet.getByText('Rest and recover')).toHaveCount(0);
 await expect(sheet.getByLabel('Manual XP award')).toHaveCount(0);
 await page.getByRole('button',{name:'Open navigation menu'}).click();
 const nav=page.getByRole('navigation',{name:'Primary navigation'});
 await expect(nav.getByRole('button',{name:'Developer',exact:true})).toBeVisible();
 await nav.getByRole('button',{name:'Developer'}).click();
 await expect(page.getByLabel('Imported player development tools')).toBeVisible();
 await expect(page.getByText('Subclass actor management').first()).toBeVisible();
 await expect(page.getByLabel('Manual XP award')).toBeVisible();
 await navigate(page,'Player');
 await expect(page.getByLabel('Manual XP award')).toHaveCount(0);
});


test('imported Rogue requests DM rest, confirms exactly once, and reloads',async({page})=>{
 test.setTimeout(90000);
 await createAndImport(page,'rogue');
 await expect.poll(async()=>Boolean((await saved(page))?.characterIdentity)).toBe(true);
 await page.evaluate(()=>{localStorage.setItem('four-keeps-access-code','browser-test-code');localStorage.setItem('four-keeps-dm-mode','on')});
 const requests:any[]=[];
 await page.route('**/api/dm',route=>{const body=route.request().postDataJSON();requests.push(body);return route.fulfill({status:200,contentType:'application/json',body:JSON.stringify(body.restRequest?{narration:'The watchkeeper confirms the inn is safe and uninterrupted.',restDecision:'approved'}:{narration:'The village is quiet.',worldUpdates:{},newFacts:[]})})});
 await page.reload();await page.getByRole('button',{name:'Campaigns',exact:true}).click();await page.getByRole('button',{name:'Continue Adventure'}).click();
 await expect.poll(async()=> (await saved(page))?.journal?.some((entry:any)=>entry.id?.endsWith('-dm-opening'))).toBe(true);
 await page.getByLabel('Message the Dungeon Master').fill('I want to take a short rest');
 await page.getByRole('button',{name:'Send message to Dungeon Master'}).click();
 await expect(page.getByRole('dialog',{name:'Rest recovery options'})).toBeVisible();
 expect(requests.at(-1).restRequest).toBe('short');
 const before=await saved(page);
 await page.getByRole('dialog',{name:'Rest recovery options'}).getByRole('button',{name:'Cancel'}).click();
 expect((await saved(page)).elapsedMinutes).toBe(before.elapsedMinutes);
 await page.getByRole('button',{name:'Send message to Dungeon Master'}).click();
 await expect(page.getByRole('dialog',{name:'Rest recovery options'})).toBeVisible();
 await page.getByRole('button',{name:'Finish Short Rest'}).click();
 await expect(page.getByRole('dialog',{name:'Rest recovery options'})).toHaveCount(0);
 const after=await saved(page);
 expect(after.elapsedMinutes).toBe((before.elapsedMinutes??0)+60);
 await page.reload();
 await expect.poll(async()=>(await saved(page))?.elapsedMinutes).toBe(after.elapsedMinutes);
});

test('DM denial never grants imported rest recovery',async({page})=>{
 test.setTimeout(90000);
 await createAndImport(page,'rogue');
 await expect.poll(async()=>Boolean((await saved(page))?.characterIdentity),{timeout:15000}).toBe(true);
 await page.evaluate(()=>{localStorage.setItem('four-keeps-access-code','browser-test-code');localStorage.setItem('four-keeps-dm-mode','on')});
 await page.route('**/api/dm',route=>{const body=route.request().postDataJSON();return route.fulfill({status:200,contentType:'application/json',body:JSON.stringify(body.restRequest?{narration:'Bandits interrupt the attempted rest.',restDecision:'denied'}:{narration:'The village is quiet.',newFacts:[],worldUpdates:{}})})});
 await page.reload();await page.getByRole('button',{name:'Campaigns',exact:true}).click();await expect(page.getByRole('button',{name:'Continue Adventure'})).toBeEnabled({timeout:15000});await page.getByRole('button',{name:'Continue Adventure'}).click();await expect.poll(async()=> (await saved(page))?.journal?.some((entry:any)=>entry.id?.endsWith('-dm-opening')),{timeout:30000}).toBe(true);
 const before=await saved(page);
 await page.getByLabel('Message the Dungeon Master').fill('I want to take a long rest');
 await page.getByRole('button',{name:'Send message to Dungeon Master'}).click();
 await expect(page.getByText('The DM denied or interrupted the rest. No resources changed.')).toBeVisible();
 await expect(page.getByRole('dialog',{name:'Rest recovery options'})).toHaveCount(0);
 const after=await saved(page);
 expect(after.elapsedMinutes).toBe(before.elapsedMinutes);
 expect(after.character.currentHitPoints).toBe(before.character.currentHitPoints);
});

test('invalid DM map batch is rejected without partial locations and later valid discovery survives reload',async({page})=>{
 test.setTimeout(90000);
 await createAndImport(page,'fighter');
 await expect.poll(async()=>Boolean((await saved(page))?.characterIdentity)).toBe(true);
 await page.evaluate(()=>{localStorage.setItem('four-keeps-access-code','browser-test-code');localStorage.setItem('four-keeps-dm-mode','on');});
 let turns=0;
 const site={id:'dm-recovery-lanterns',name:'Recovery Lanterns',description:'A camp on the Dasahi road',x:60,y:72,kind:'minor',createdAt:1000,discovered:true};
 await page.route('**/api/dm',async route=>{
  const body=route.request().postDataJSON();
  if(!body.opening)turns++;
  const actions=body.opening?[]:turns===1?[{type:'create',site},{type:'update',id:'dm-recovery-lanterns',archived:'false'}]:[{type:'create',site}];
  await route.fulfill({status:200,contentType:'application/json',body:JSON.stringify({narration:body.opening?'The watchkeeper stands near the Dasahi gate.':'The watchkeeper describes lanterns beside the road.',newFacts:[],worldUpdates:{},mapActions:actions,combatStart:null})});
 });
 await page.reload();await page.getByRole('button',{name:'Campaigns',exact:true}).click();await page.getByRole('button',{name:'Continue Adventure'}).click();
 await expect.poll(async()=> (await saved(page))?.journal?.some((entry:any)=>entry.id?.endsWith('-dm-opening'))).toBe(true);
 await page.getByLabel('Message the Dungeon Master').fill('I investigate the lanterns outside Dasahi.');
 await page.getByRole('button',{name:'Send message to Dungeon Master'}).click();
 await expect.poll(async()=> (await saved(page))?.journal?.some((entry:any)=>entry.text?.includes('lanterns beside the road')||entry.narration?.includes('lanterns beside the road'))).toBe(true);
 expect((await saved(page)).mapDynamicSites?.filter((s:any)=>s.id==='dm-recovery-lanterns')??[]).toHaveLength(0);
 await page.getByLabel('Message the Dungeon Master').fill('I ask again where the lanterns are.');
 await page.getByRole('button',{name:'Send message to Dungeon Master'}).click();
 await expect.poll(async()=> (await saved(page)).mapDynamicSites?.filter((s:any)=>s.id==='dm-recovery-lanterns').length).toBe(1);
 await page.reload();await page.getByRole('button',{name:'Campaigns',exact:true}).click();await page.getByRole('button',{name:'Continue Adventure'}).click();
 expect((await saved(page)).mapDynamicSites?.filter((s:any)=>s.id==='dm-recovery-lanterns')).toHaveLength(1);
});

test('conflicting provider transitions are rejected before narration and retry preserves the same player action',async({page})=>{
 test.setTimeout(90000);
 await createAndImport(page,'fighter');
 await expect.poll(async()=>Boolean((await saved(page))?.characterIdentity)).toBe(true);
 await page.evaluate(()=>{localStorage.setItem('four-keeps-access-code','browser-test-code');localStorage.setItem('four-keeps-dm-mode','on');});
 const requests:any[]=[];let conflicting=true;
 await page.route('**/api/dm',async route=>{
  const body=route.request().postDataJSON();requests.push(body);
  const result=body.opening?{narration:'The Dasahi watchkeeper greets you at the gate.'}:{narration:conflicting?'You travel and fight simultaneously.':'The watchkeeper explains the road is safe.',combatStart:conflicting?{enemyName:'Bandit'}:null,travelDestination:conflicting?'crossroads':null};
  await route.fulfill({status:200,contentType:'application/json',body:JSON.stringify({...result,newFacts:[],worldUpdates:{},mapActions:[]})});
 });
 await page.reload();await page.getByRole('button',{name:'Campaigns',exact:true}).click();await page.getByRole('button',{name:'Continue Adventure'}).click();
 await expect.poll(async()=> (await saved(page))?.journal?.some((e:any)=>e.id?.endsWith('-dm-opening'))).toBe(true);
 const initial=await saved(page);
 await page.getByLabel('Message the Dungeon Master').fill('I ask about the road ahead.');
 await page.getByRole('button',{name:'Send message to Dungeon Master'}).click();
 await expect(page.getByRole('button',{name:'Retry saved action'})).toBeVisible();
 const pending=await saved(page);
 expect(pending.pendingAdventureAction.message).toBe('I ask about the road ahead.');
 expect(pending.journal).toEqual(initial.journal);
 expect(pending.adventureSession).toEqual(initial.adventureSession);
 expect(pending.combat).toEqual(initial.combat);
 await page.reload();await page.getByRole('button',{name:'Campaigns',exact:true}).click();await page.getByRole('button',{name:'Continue Adventure'}).click();
 conflicting=false;
 await page.getByRole('button',{name:'Retry saved action'}).click();
 await expect(page.getByLabel('Adventure',{exact:true})).toContainText('The watchkeeper explains the road is safe.');
 const last=await saved(page);
 expect(last.pendingAdventureAction).toBeUndefined();
 expect(last.journal.filter((e:any)=>e.id===pending.pendingAdventureAction.id+'-player')).toHaveLength(1);
 expect(requests.at(-1).actionId).toBe(pending.pendingAdventureAction.id);
 expect(last.combat).toEqual(initial.combat);
});


test('fresh iPhone campaign Journal records encounters, people, places and read-only recall across reload',async({page})=>{
 test.setTimeout(90000);
 await page.setViewportSize({width:390,height:844});
 await createAndImport(page,'rogue');
 await page.evaluate(()=>{localStorage.setItem('four-keeps-access-code','browser-test-code');localStorage.setItem('four-keeps-dm-mode','on');});
 let calls=0;
 await page.route('**/api/dm',async route=>{
  calls++;
  const body=route.request().postDataJSON();
  await route.fulfill({status:200,contentType:'application/json',body:JSON.stringify({
   narration:body.opening?'The road leads toward the village. A bell rings above the gate.':'Mira points toward the old bridge and warns that a wagon broke there.',
   newFacts:[],combatStart:null,
   worldUpdates:{npcs:[{name:'Mira',role:'Watchkeeper',location:'Dasahi',relationship:'neutral',notes:['The bridge is damaged']}],places:[{name:'Old Bridge',description:'A damaged crossing',notes:['A wagon broke here']}]}
  })});
 });
 await page.reload();await page.getByRole('button',{name:'Campaigns',exact:true}).click();await page.getByRole('button',{name:'Continue Adventure'}).click();
 await expect.poll(async()=>Boolean((await saved(page))?.journal?.some((e:any)=>e.kind==='dm'))).toBe(true);
 await page.getByLabel('Message the Dungeon Master').fill('I ask Mira about the old bridge.');
 await page.getByRole('button',{name:'Send message'}).click();
 await expect.poll(async()=>Boolean((await saved(page))?.encounterJournal?.some((e:any)=>e.playerAction?.includes('Mira')))).toBe(true);
 const before=JSON.stringify(await saved(page));
 await navigate(page,'Journal');
 await page.getByRole('navigation',{name:'Journal sections'}).getByRole('button',{name:'Adventures'}).click();
 const nav=page.getByRole('navigation',{name:'Journal sections'});
 await expect(nav.getByRole('button')).toHaveCount(5);
 await expect(nav.getByRole('button',{name:'Bestiary'})).toBeVisible();
 await expect(page.getByText('Level 1',{exact:true})).toBeVisible();
 const encounter=page.locator('article').filter({hasText:'Mira points toward the old bridge'}).first();
 await encounter.getByRole('button').click();
 await expect(encounter).toContainText('I ask Mira about the old bridge.');
 await expect(encounter).toContainText('Mira points toward the old bridge');
 await nav.getByRole('button',{name:'People'}).click();
 await expect(page.locator('details').filter({hasText:'Mira'}).last()).toBeVisible();
 await nav.getByRole('button',{name:'Places'}).click();
 await expect(page.locator('details').filter({hasText:'Old Bridge'}).last()).toBeVisible();
 await page.getByLabel('Ask the DM about campaign history').getByRole('textbox').fill('What do we know about Mira?');
 await page.getByLabel('Ask the DM about campaign history').getByRole('button').click();
 await expect(page.getByText('The bridge is damaged',{exact:false}).last()).toBeVisible();
 expect(JSON.stringify(await saved(page))).toBe(before);
 expect(calls).toBeGreaterThanOrEqual(2);
 await page.reload();await page.getByRole('button',{name:'Campaigns',exact:true}).click();await page.getByRole('button',{name:'Continue Adventure'}).click();
 await navigate(page,'Journal');
 await page.getByRole('navigation',{name:'Journal sections'}).getByRole('button',{name:'Adventures'}).click();
 await expect(page.locator('article').filter({hasText:'Mira points toward the old bridge'})).toHaveCount(1);
 await nav.getByRole('button',{name:'People'}).click();
 await expect(page.locator('details').filter({hasText:'Mira'}).last()).toBeVisible();
 await nav.getByRole('button',{name:'Places'}).click();
 await expect(page.locator('details').filter({hasText:'Old Bridge'}).last()).toBeVisible();
 expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
});


test('DM treats custom leatherwork inquiry as dialogue without a merchant transaction',async({page})=>{
 test.setTimeout(90000);
 await page.setViewportSize({width:390,height:844});
 await createAndImport(page,'rogue');
 await page.evaluate(()=>{localStorage.setItem('four-keeps-access-code','browser-test-code');localStorage.setItem('four-keeps-dm-mode','on');});
 const requests:any[]=[];
 await page.route('**/api/dm',async route=>{
  const body=route.request().postDataJSON();requests.push(body);
  await route.fulfill({status:200,contentType:'application/json',body:JSON.stringify({
   narration:body.opening?'Dasahi awakens around you.':'You could ask around the market for a leatherworker or an armorer. Would you like to inquire with the locals?',
   newFacts:[],worldUpdates:{},mapActions:[]
  })});
 });
 await page.reload();await page.getByRole('button',{name:'Campaigns',exact:true}).click();await page.getByRole('button',{name:'Continue Adventure'}).click();
 await expect.poll(async()=>Boolean((await saved(page))?.journal?.some((e:any)=>e.kind==='dm'))).toBe(true);
 const before=await saved(page);
 await page.getByLabel('Message the Dungeon Master').fill('Can I look around for where I could get a leather arm warmer made?');
 await page.getByRole('button',{name:'Send message to Dungeon Master'}).click();
 await expect(page.getByLabel('Adventure',{exact:true})).toContainText('ask around the market for a leatherworker');
 const after=await saved(page);
 expect(requests.length).toBeGreaterThanOrEqual(2);
 expect(after.pendingMerchantPurchase).toBeUndefined();
 expect(after.inventoryLedger).toEqual(before.inventoryLedger);
 expect(after.merchantStockRemaining).toEqual(before.merchantStockRemaining);
 expect(after.journal.some((e:any)=>e.kind==='player'&&e.text.includes('leather arm warmer'))).toBe(true);
 await expect(page.getByText('The merchant cannot prepare that purchase')).toHaveCount(0);
});


test('iPhone opening has intentional loading, safe retry and one saved opening',async({page})=>{
 test.setTimeout(90000);
 await page.setViewportSize({width:390,height:844});
 await createAndImport(page,'rogue');
 await page.evaluate(()=>{localStorage.setItem('four-keeps-access-code','browser-test-code');localStorage.setItem('four-keeps-dm-mode','on');});
 let count=0;let fail=true;
 await page.route('**/api/dm',async route=>{
  const body=route.request().postDataJSON();
  if(!body.opening)throw Error('Unexpected non-opening DM call');
  count++;
  await new Promise(resolve=>setTimeout(resolve,250));
  if(fail){await route.fulfill({status:503,contentType:'application/json',body:JSON.stringify({error:'Temporary provider issue'})});return;}
  await route.fulfill({status:200,contentType:'application/json',body:JSON.stringify({narration:'The harbor bells welcome you to Dasahi.',newFacts:[],worldUpdates:{},mapActions:[]})});
 });
 await page.reload();
 await page.getByRole('button',{name:'Campaigns',exact:true}).click();
 await page.getByRole('button',{name:'Continue Adventure'}).click();
 const opening=page.getByRole('region',{name:'Adventure opening'});
 await expect(opening).toContainText('Your adventure begins');
 await expect(page.getByRole('region',{name:'Adventuring consumables'})).toHaveCount(0);
 await expect(opening).toContainText('preparing your opening scene');
 await expect(opening.getByRole('status',{name:'Dungeon Master activity'})).toBeVisible();
 await expect(page.getByLabel('Message the Dungeon Master')).toBeDisabled();
 await expect(page.getByRole('button',{name:'Send message to Dungeon Master'})).toBeDisabled();
 await expect(opening.getByRole('button',{name:'Try opening again'})).toBeVisible();
 await expect(opening.getByRole('status',{name:'Dungeon Master activity'})).toHaveCount(0);
 expect(count).toBe(1);
 fail=false;
 await opening.getByRole('button',{name:'Try opening again'}).click();
 await expect(page.getByRole('region',{name:'Adventure opening'})).toHaveCount(0);
 await expect(page.getByLabel('Adventure',{exact:true})).toContainText('harbor bells welcome you');
 expect(count).toBe(2);
 await page.reload();
 await page.getByRole('button',{name:'Campaigns',exact:true}).click();
 await page.getByRole('button',{name:'Continue Adventure'}).click();
 await expect(page.getByLabel('Adventure',{exact:true})).toContainText('harbor bells welcome you');
 expect(count).toBe(2);
 await expect(page.getByRole('region',{name:'Adventuring consumables'})).toHaveCount(0);
 await navigate(page,'Player');
 await page.getByRole('button',{name:'Show Equipment'}).click();
 await expect(page.getByLabel('Equipment and inventory',{exact:true}).getByRole('region',{name:'Adventuring consumables'})).toBeVisible();
 expect((await saved(page)).journal.filter((entry:any)=>entry.id.endsWith('-dm-opening'))).toHaveLength(1);
});


test('iPhone adventure preserves reading position and message composer across Player and Map',async({page})=>{
 test.setTimeout(120000);
 await page.setViewportSize({width:390,height:844});
 await createAndImport(page,'rogue');
 await page.evaluate(()=>{localStorage.setItem('four-keeps-access-code','browser-test-code');localStorage.setItem('four-keeps-dm-mode','on');});
 const story=Array.from({length:14},(_,i)=>'Waterfront scene '+(i+1)+': The harbor bustles with merchants and sailors.').join('\n\n');
 await page.route('**/api/dm',route=>route.fulfill({status:200,contentType:'application/json',body:JSON.stringify({narration:story,newFacts:[],worldUpdates:{},mapActions:[]})}));
 await page.reload();
 await page.getByRole('button',{name:'Campaigns',exact:true}).click();
 await page.getByRole('button',{name:'Continue Adventure'}).click();
 await navigate(page,'Adventure');
 await expect(page.getByLabel('Message the Dungeon Master')).toBeVisible();
 const opening=page.getByLabel('Dungeon Master narration').first();
 await expect(opening).toBeVisible();
 await page.evaluate(()=>window.scrollTo(0,Math.min(350,document.documentElement.scrollHeight-innerHeight)));
 await page.waitForTimeout(180);
 const before=await page.evaluate(()=>window.scrollY);
 await navigate(page,'Player');
 await navigate(page,'Map');
 await expect(page.getByTestId('world-map-pane').getByRole('img',{name:'Anchamida world map'})).toBeVisible();
 await navigate(page,'Adventure');
 await expect(page.getByLabel('Message the Dungeon Master')).toBeVisible();
 const after=await page.evaluate(()=>window.scrollY);
 expect(Math.abs(after-before)).toBeLessThan(80);
 await expect(opening).toBeVisible();
});


test('iPhone compact adventure header uses system wordmark and map shows saved player location',async({page})=>{
 test.setTimeout(120000);
 await page.setViewportSize({width:390,height:844});
 await createAndImport(page,'rogue');
 await navigate(page,'Adventure');
 const header=page.locator('header').first();
 await expect(header.getByRole('heading',{name:'Four Keeps'})).toBeVisible();
 await expect(header.locator('img[alt="Four Keeps"]')).toHaveCount(0);
 await expect(header.getByText('Adventure',{exact:true})).toHaveCount(0);
 await expect(header.getByText(/Nighthawk.*2026|Dasahi/)).toHaveCount(0);
 const heading=header.getByRole('heading',{name:'Four Keeps'});
 expect(await heading.evaluate(el=>getComputedStyle(el).fontFamily)).toContain('system-ui');
 await navigate(page,'Map');
 await expect(page.getByTestId('world-map-pane').getByRole('img',{name:'Anchamida world map'})).toBeVisible();
 await page.reload();
 await page.getByRole('button',{name:'Campaigns',exact:true}).click();
 await page.getByRole('button',{name:'Continue Adventure'}).click();
 await navigate(page,'Map');
 await expect(page.getByTestId('world-map-pane').getByRole('img',{name:'Anchamida world map'})).toBeVisible();
});


test('iPhone Dasahi arrival keeps the dock separate from voluntary inland storefront browsing',async({page})=>{
 test.setTimeout(120000);
 await page.setViewportSize({width:390,height:844});
 await createAndImport(page,'rogue');
 await page.evaluate(()=>{localStorage.setItem('four-keeps-access-code','browser-test-code');localStorage.setItem('four-keeps-dm-mode','on');});
 const opening='You step off the boat into Dasahi’s busy harbor. The salt wind snaps at painted sails, and distant market bells carry from streets farther inland. Porters argue about stacked crates at the quay while a fishmonger calls prices into the mist. A stone road curves uphill toward several districts, but no merchant stands at the gangplank.\n\nToma: “New to Dasahi? Mind your footing on those wet boards.”\n\nA notice board sits near the watch post on a distant square; a broad avenue also leads toward an inland market.';
 const leads=[
  {id:'beacon-watch',title:'Beacon Repairs',lead:'Deliver lamp oil to three harbor signals.',contact:'Signal keeper',district:'North quay',risk:'modest',requiresCompanion:false},
  {id:'lost-barge',title:'Lost Barge',lead:'Find why a river barge vanished near the marsh.',contact:'Watch officer',district:'Watch office',risk:'challenging',requiresCompanion:false}
 ];
 const dmCalls:any[]=[];
 await page.route('**/api/dm',route=>{
  const payload=route.request().postDataJSON();dmCalls.push(payload);
  const visiting=/walk (?:inland )?into the general store/i.test(payload.message??'');
  const narration=payload.opening?opening:visiting?'You walk inland to The Copper Thread. Neris Wold welcomes you inside.':'The harbor bustles in the salt breeze.';
  return route.fulfill({status:200,contentType:'application/json',body:JSON.stringify({
    narration,newFacts:[],worldUpdates:{},mapActions:[],
    ...(payload.opening?{openingOpportunities:leads}:{merchantVisit:visiting?{type:'general',storeName:'The Copper Thread',keeperName:'Neris Wold'}:null})
  })});
 });
 await page.reload();await page.getByRole('button',{name:'Campaigns',exact:true}).click();await page.getByRole('button',{name:'Continue Adventure'}).click();
 const narration=page.getByLabel('Dungeon Master narration').first();
 await expect(narration).toBeVisible();await narration.click();
 await expect(narration.locator('blockquote')).toHaveCount(1);
 await expect(narration.locator('blockquote')).toContainText('Toma');
 expect(await narration.locator('p').count()).toBeGreaterThanOrEqual(3);
 expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
 const before=await saved(page);
 await page.screenshot({path:'test-results/iphone-dasahi-open-waterfront.png',fullPage:false});
 expect(before.merchantShopOpen).not.toBe(true);
 expect(before.merchantStores?.['dasahi:general']).toBeUndefined();
 expect(before.openingOpportunities).toHaveLength(2);
 expect(before.openingOpportunities[0].risk).toBe('modest');
 expect(before.openingOpportunities[1].risk).toBe('challenging');
 const input=page.getByLabel('Message the Dungeon Master');
 await input.fill('I walk inland into the general store, and ask to browse.');
 await page.getByRole('button',{name:'Send message to Dungeon Master'}).click();
 await expect.poll(async()=> (await saved(page))?.merchantStores?.['dasahi:general']?.storeName).toBe('The Copper Thread');
 expect(dmCalls.at(-1).gameState.openingOpportunities).toHaveLength(2);
 await expect(page.getByRole('button',{name:'Browse Shop'})).toBeVisible();
 await expect(page.getByLabel('Dasahi marketplace')).toHaveCount(0);
 await page.getByRole('button',{name:'Browse Shop'}).click();
 await expect(page.getByLabel('Dasahi marketplace')).toBeVisible();
 const inventory=page.getByRole('region',{name:'Merchant inventory'});
 await expect(inventory).toHaveCSS('overflow-y','auto');
 expect(await inventory.evaluate(list=>list.scrollTop)).toBe(0);
 await expect(inventory).toHaveCSS('background-color','rgb(36, 42, 48)');
 expect(await inventory.evaluate(list=>list.scrollHeight-list.clientHeight)).toBeGreaterThan(1);
 await inventory.focus();
 await expect(inventory).toBeFocused();
 await page.getByLabel('Search merchandise').fill('Torch');
 const torch=page.getByLabel('Torch',{exact:true});
 await expect(torch.getByLabel('Torch availability')).toContainText(/Torch.*\d+ owned · \d+ in stock/);
 await expect(torch.getByLabel('Torch description')).toBeVisible();
 await expect(torch.getByText('Bright Light out to 20 feet',{exact:false})).toBeVisible();
 await expect(torch.getByText('1 lb.',{exact:true})).toBeVisible();
 await expect(torch.getByRole('button',{name:'Add Torch'})).toBeEnabled();
 const torchName=await torch.getByText('Torch',{exact:true}).boundingBox();
 const torchCounts=await torch.getByText(/\d+ owned · \d+ in stock/).boundingBox();
 expect(torchCounts!.x).toBeGreaterThan(torchName!.x + torchName!.width);
 expect(Math.abs(torchCounts!.y-torchName!.y)).toBeLessThan(5);
 expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
 const after=await saved(page);
 expect(after.pendingMerchantPurchase).toBeUndefined();
 expect(after.completedMerchantPurchaseIds??[]).toEqual(before.completedMerchantPurchaseIds??[]);
 await page.reload();await page.getByRole('button',{name:'Campaigns',exact:true}).click();await page.getByRole('button',{name:'Continue Adventure'}).click();
 await expect(page.getByLabel('Dasahi marketplace')).toBeVisible();
 expect((await saved(page)).journal.filter((entry:any)=>entry.id?.endsWith('-dm-opening'))).toHaveLength(1);
 expect((await saved(page)).openingOpportunities).toEqual(leads);
});


test('iPhone narration uses paragraphs, speaker dialogue and survives reload',async({page})=>{
 test.setTimeout(90000);
 await page.setViewportSize({width:390,height:844});
 await createAndImport(page,'rogue');
 await page.evaluate(()=>{localStorage.setItem('four-keeps-access-code','browser-test-code');localStorage.setItem('four-keeps-dm-mode','on');});
 const story='Morning settles over\nDasahi.\n\nMara: "Fresh figs!"\n\nThe cart moves on.\n\nGuard: "Keep moving."';
 let calls=0;
 await page.route('**/api/dm',async route=>{
  calls++;
  await route.fulfill({status:200,contentType:'application/json',body:JSON.stringify({narration:story,newFacts:[],worldUpdates:{},mapActions:[]})});
 });
 await page.reload();
 await page.getByRole('button',{name:'Campaigns',exact:true}).click();
 await page.getByRole('button',{name:'Continue Adventure'}).click();
 const narration=page.getByLabel('Dungeon Master narration').first();
 await expect(narration).toBeVisible();
 await expect(narration.locator('p').first()).toContainText('Morning');
 // Each progressive unit is a measured visual line within its paragraph.
 expect(await narration.locator('span.dm-narration-line').count()).toBeGreaterThan(0);
 await narration.click();
 await expect(narration.locator('p')).toHaveCount(4);
 await expect(narration.locator('blockquote')).toHaveCount(2);
 await expect(narration.locator('blockquote').first()).toContainText('Mara');
 await expect(narration.locator('blockquote').last()).toContainText('Guard');
 await expect(narration.locator('p').first()).toHaveText('Morning settles over Dasahi.');
 expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
 const original=(await saved(page)).journal.find((entry:any)=>entry.id.endsWith('-dm-opening')).text;
 expect(original).toBe(story);
 await page.reload();
 await page.getByRole('button',{name:'Campaigns',exact:true}).click();
 await page.getByRole('button',{name:'Continue Adventure'}).click();
 await expect(page.getByLabel('Dungeon Master narration').first().locator('blockquote')).toHaveCount(2);
 expect(calls).toBe(1);
});

test('iPhone city supplier ordering confirms, persists, delivers and collects once',async({page})=>{
 test.setTimeout(120000);
 await createAndImport(page,'rogue');await navigate(page,'Adventure');
 await page.evaluate(()=>{localStorage.setItem('four-keeps-access-code','browser-test-code');localStorage.setItem('four-keeps-dm-mode','on');});
 await page.route('**/api/dm',route=>route.fulfill({status:200,contentType:'application/json',body:JSON.stringify({narration:'You enter Brass and Briar. Harl Mesk checks the outfitter supplier ledger.',merchantVisit:{type:'outfitter',storeName:'Brass and Briar',keeperName:'Harl Mesk'},worldUpdates:{},newFacts:[]})}));
 await page.reload();await page.getByRole('button',{name:'Campaigns',exact:true}).click();await page.getByRole('button',{name:'Continue Adventure'}).click();
 await expect.poll(async()=> (await saved(page))?.journal?.some((entry:any)=>entry.id?.endsWith('-dm-opening'))).toBe(true);
 await page.evaluate(async()=>{
  const db=await new Promise<IDBDatabase>((resolve,reject)=>{const req=indexedDB.open('four-keeps-local',1);req.onsuccess=()=>resolve(req.result);req.onerror=()=>reject(req.error)});
  const tx=db.transaction('campaigns','readwrite');const store=tx.objectStore('campaigns');
  const all=await new Promise<any[]>((resolve,reject)=>{const req=store.getAll();req.onsuccess=()=>resolve(req.result);req.onerror=()=>reject(req.error)});
  const c=all[0];c.merchantStockRemaining={...c.merchantStockRemaining,'location:dasahi:city:outfitter:dagger':0};store.put(c);
  await new Promise<void>((resolve,reject)=>{tx.oncomplete=()=>resolve();tx.onerror=()=>reject(tx.error)});db.close();
 });
 await page.reload();await page.getByRole('button',{name:'Campaigns',exact:true}).click();await page.getByRole('button',{name:'Continue Adventure'}).click();
 const input=page.getByLabel('Message the Dungeon Master');
 await input.fill('Can the blacksmith special-order a dagger that is out of stock?');
 await page.getByRole('button',{name:'Send message to Dungeon Master'}).click();
 await expect(page.getByRole('button',{name:'Browse Shop'})).toBeVisible();
 await page.getByRole('button',{name:'Browse Shop'}).click();
 const shop=page.getByLabel('Dasahi marketplace');
 await expect(shop).toBeVisible();
 await expect(shop.getByLabel('City supplier orders')).toContainText('Dagger');
 const before=(await saved(page)).inventoryLedger;
 await shop.getByRole('button',{name:'Order',exact:true}).first().click();
 await expect(shop.getByLabel('Confirm supplier order')).toBeVisible();
 expect((await saved(page)).inventoryLedger).toEqual(before);
 await shop.getByLabel('Confirm supplier order').getByRole('button',{name:'Confirm order'}).click();
 await expect.poll(async()=> (await saved(page)).merchantSupplyOrders?.length).toBe(1);
 expect((await saved(page)).inventoryLedger.gear).toEqual(before.gear);
 const paid=(await saved(page)).inventoryLedger.currency;
 await page.reload();await page.getByRole('button',{name:'Campaigns',exact:true}).click();await page.getByRole('button',{name:'Continue Adventure'}).click();
 await expect(page.getByLabel('City supplier orders')).toContainText('Ready at minute');
 await page.evaluate(async()=>{
  const db=await new Promise<IDBDatabase>((resolve,reject)=>{const req=indexedDB.open('four-keeps-local',1);req.onsuccess=()=>resolve(req.result);req.onerror=()=>reject(req.error)});
  const tx=db.transaction('campaigns','readwrite');const store=tx.objectStore('campaigns');
  const all=await new Promise<any[]>((resolve,reject)=>{const req=store.getAll();req.onsuccess=()=>resolve(req.result);req.onerror=()=>reject(req.error)});
  const c=all[0];c.elapsedMinutes=c.merchantSupplyOrders[0].readyAtMinutes;store.put(c);
  await new Promise<void>((resolve,reject)=>{tx.oncomplete=()=>resolve();tx.onerror=()=>reject(tx.error)});db.close();
 });
 await page.reload();await page.getByRole('button',{name:'Campaigns',exact:true}).click();await page.getByRole('button',{name:'Continue Adventure'}).click();
 await page.getByLabel('City supplier orders').getByRole('button',{name:'Collect'}).click();
 await expect.poll(async()=> (await saved(page)).merchantSupplyOrders?.[0]?.status).toBe('collected');
 expect((await saved(page)).inventoryLedger.currency).toEqual(paid);
 await page.reload();await page.getByRole('button',{name:'Campaigns',exact:true}).click();await page.getByRole('button',{name:'Continue Adventure'}).click();
 await expect(page.getByLabel('City supplier orders').getByRole('button',{name:'Collect'})).toHaveCount(0);
 expect((await saved(page)).merchantSupplyOrders[0].status).toBe('collected');
});

test('iPhone traveling merchant registers a route and resupplies only after validated arrival',async({page})=>{
 test.setTimeout(120000);
 await createAndImport(page,'rogue');await navigate(page,'Adventure');
 await page.evaluate(()=>{localStorage.setItem('four-keeps-access-code','browser-test-code');localStorage.setItem('four-keeps-dm-mode','on');});
 await page.route('**/api/dm',route=>route.fulfill({status:200,contentType:'application/json',body:JSON.stringify({narration:'The trader follows the road.',worldUpdates:{},newFacts:[],travelDestination:'crossroads'})}));
 await page.reload();await page.getByRole('button',{name:'Campaigns',exact:true}).click();await page.getByRole('button',{name:'Continue Adventure'}).click();
 await expect.poll(async()=> (await saved(page))?.journal?.some((entry:any)=>entry.id?.endsWith('-dm-opening'))).toBe(true);
 await page.evaluate(async()=>{
  const db=await new Promise<IDBDatabase>((resolve,reject)=>{const req=indexedDB.open('four-keeps-local',1);req.onsuccess=()=>resolve(req.result);req.onerror=()=>reject(req.error)});
  const tx=db.transaction('campaigns','readwrite');const store=tx.objectStore('campaigns');
  const all=await new Promise<any[]>((resolve,reject)=>{const req=store.getAll();req.onsuccess=()=>resolve(req.result);req.onerror=()=>reject(req.error)});
  const c=all[0];c.merchantSettlementTier='traveling';c.merchantShopType='trader';c.merchantShopOpen=true;c.merchantStockRemaining={...c.merchantStockRemaining,['traveler:'+c.id+':traveling:trader:torch']:0};store.put(c);
  await new Promise<void>((resolve,reject)=>{tx.oncomplete=()=>resolve();tx.onerror=()=>reject(tx.error)});db.close();
 });
 await page.reload();await page.getByRole('button',{name:'Campaigns',exact:true}).click();await page.getByRole('button',{name:'Continue Adventure'}).click();
 const shop=page.getByLabel('Traveling merchant',{exact:true});await expect(shop).toBeVisible();
 await expect(shop.getByLabel('Traveling merchant supply route')).toBeVisible();
 expect((await saved(page)).merchantTraderResupply).toBeUndefined();
 await shop.getByRole('button',{name:'Begin verified supply route'}).click();
 await expect.poll(async()=> (await saved(page)).merchantTraderRoute?.nextStopIndex).toBe(1);
 expect((await saved(page)).merchantTraderResupply).toBeUndefined();
 await shop.getByRole('button',{name:'Leave shop'}).click();
 await expect(page.getByLabel('Message the Dungeon Master')).toBeVisible();
 await page.getByLabel('Message the Dungeon Master').fill('Travel along the road to the crossroads');
 await page.getByRole('button',{name:'Send message to Dungeon Master'}).click();
 await expect.poll(async()=> (await saved(page)).merchantTraderRoute?.nextStopIndex).toBe(2);
 const arrived=await saved(page);expect(Object.keys(arrived.merchantTraderResupply??{})).toHaveLength(1);
 expect(arrived.merchantStockRemaining['traveler:'+arrived.id+':traveling:trader:torch']).toBeGreaterThan(0);
 await page.reload();await page.getByRole('button',{name:'Campaigns',exact:true}).click();await page.getByRole('button',{name:'Continue Adventure'}).click();
 expect(Object.keys((await saved(page)).merchantTraderResupply??{})).toHaveLength(1);
});


test('iPhone merchant cart hands off an editable unsent message and preserves quoted order on send',async({page})=>{
 test.setTimeout(120000);
 await createAndImport(page,'rogue');await navigate(page,'Adventure');
 await page.evaluate(()=>{localStorage.setItem('four-keeps-access-code','browser-test-code');localStorage.setItem('four-keeps-dm-mode','on');});
 await page.route('**/api/dm',route=>route.fulfill({status:200,contentType:'application/json',body:JSON.stringify({narration:'The merchant presents the catalog.',merchantVisit:{type:'outfitter',storeName:'Brass and Briar',keeperName:'Harl Mesk'},worldUpdates:{},newFacts:[]})}));
 await page.reload();await page.getByRole('button',{name:'Campaigns',exact:true}).click();await page.getByRole('button',{name:'Continue Adventure'}).click();
 await expect.poll(async()=> (await saved(page))?.journal?.some((entry:any)=>entry.id?.endsWith('-dm-opening'))).toBe(true);
 const input=page.getByLabel('Message the Dungeon Master');
 await input.fill('Show me what you have for sale.');
 await page.getByRole('button',{name:'Send message to Dungeon Master'}).click();
 await expect(page.getByRole('button',{name:'Browse Shop'})).toBeVisible();
 await expect(page.getByRole('region',{name:'Adventure storefront'})).toHaveCount(0);
 await page.getByRole('button',{name:'Browse Shop'}).click();
 const shop=page.getByLabel('Dasahi marketplace');
 await expect(shop).toBeVisible();
 await shop.getByRole('button',{name:'Add Dagger'}).click();
 await expect(shop.getByLabel('Dagger',{exact:true})).toContainText('piercing');
 const before=(await saved(page)).inventoryLedger;
 await shop.getByRole('button',{name:'Discuss order with DM'}).click();
 await expect(shop).toHaveCount(0);
 await expect(input).toHaveValue(/I.ll take a dagger/i);
 expect((await saved(page)).inventoryLedger).toEqual(before);
 await input.fill((await input.inputValue())+' Can we discuss the price?');
 await page.getByRole('button',{name:'Send message to Dungeon Master'}).click();
 await expect.poll(async()=>Boolean((await saved(page)).pendingMerchantPurchase)).toBe(true);
 expect((await saved(page)).inventoryLedger).toEqual(before);
 await page.reload();await page.getByRole('button',{name:'Campaigns',exact:true}).click();await page.getByRole('button',{name:'Continue Adventure'}).click();
 expect((await saved(page)).pendingMerchantPurchase).toBeTruthy();
});


test('iPhone merchant negotiation hides DC, rolls, and keeps confirmation explicit',async({page})=>{
 test.setTimeout(120000);
 await createAndImport(page,'rogue');await navigate(page,'Adventure');
 await page.evaluate(()=>{localStorage.setItem('four-keeps-access-code','browser-test-code');localStorage.setItem('four-keeps-dm-mode','on');});
 await page.route('**/api/dm',route=>route.fulfill({status:200,contentType:'application/json',body:JSON.stringify({narration:'The merchant opens the catalog.',merchantVisit:{type:'outfitter',storeName:'Brass and Briar',keeperName:'Harl Mesk'},worldUpdates:{},newFacts:[]})}));
 await page.reload();await page.getByRole('button',{name:'Campaigns',exact:true}).click();await page.getByRole('button',{name:'Continue Adventure'}).click();
 await expect.poll(async()=> (await saved(page))?.journal?.some((entry:any)=>entry.id?.endsWith('-dm-opening'))).toBe(true);
 const input=page.getByLabel('Message the Dungeon Master');
 await input.fill('Show me what you have for sale.');
 await page.getByRole('button',{name:'Send message to Dungeon Master'}).click();
 await expect(page.getByRole('button',{name:'Browse Shop'})).toBeVisible();
 await expect(page.getByRole('region',{name:'Adventure storefront'})).toHaveCount(0);
 await page.getByRole('button',{name:'Browse Shop'}).click();
 const shop=page.getByLabel('Dasahi marketplace');await expect(shop).toBeVisible();
 await shop.getByRole('button',{name:'Add Dagger'}).click();
 await shop.getByRole('button',{name:'Discuss order with DM'}).click();
 await page.getByRole('button',{name:'Send message to Dungeon Master'}).click();
 await expect(page.getByLabel('Pending merchant order')).toBeVisible();
 const original=(await saved(page)).inventoryLedger;
 await input.fill('Could you give me 10% off?');
 await page.getByRole('button',{name:'Send message to Dungeon Master'}).click();
 await expect(page.getByLabel('Pending skill check')).toBeVisible();
 await expect(page.getByLabel('Pending skill check')).not.toContainText('DC 15');
 await expect(page.getByLabel('Pending merchant order').getByRole('button',{name:'Confirm Purchase'})).toBeDisabled();
 await page.getByRole('button',{name:'Roll Persuasion'}).click();
 await expect(page.getByLabel('Pending skill check')).toHaveCount(0);
 expect((await saved(page)).inventoryLedger).toEqual(original);
 expect((await saved(page)).merchantCartNegotiation?.attempted).toBe(true);
 await input.fill('Can I try for 5% off instead?');
 await page.getByRole('button',{name:'Send message to Dungeon Master'}).click();
 await expect(page.getByText(/cannot be renegotiated/i)).toBeVisible();
 await page.getByLabel('Pending merchant order').getByRole('button',{name:'Confirm Purchase'}).click();
 await expect(page.getByLabel('Pending merchant order')).toHaveCount(0);
 const after=await saved(page);
 expect(after.pendingMerchantPurchase).toBeUndefined();
 expect(after.completedMerchantPurchaseIds?.length).toBeGreaterThan(0);
 const transactionIds=after.completedMerchantPurchaseIds;
 await page.reload();await page.getByRole('button',{name:'Campaigns',exact:true}).click();await page.getByRole('button',{name:'Continue Adventure'}).click();
 expect((await saved(page)).completedMerchantPurchaseIds).toEqual(transactionIds);
});


test('iPhone natural merchant chat acceptance buys a pending cart exactly once after reload',async({page})=>{
 test.setTimeout(120000);
 await createAndImport(page,'rogue');await navigate(page,'Adventure');
 await page.evaluate(()=>{localStorage.setItem('four-keeps-access-code','browser-test-code');localStorage.setItem('four-keeps-dm-mode','on');});
 await page.route('**/api/dm',route=>route.fulfill({status:200,contentType:'application/json',body:JSON.stringify({narration:'The smith lays out the merchandise.',merchantVisit:{type:'outfitter',storeName:'Brass and Briar',keeperName:'Harl Mesk'},worldUpdates:{},newFacts:[]})}));
 await page.reload();await page.getByRole('button',{name:'Campaigns',exact:true}).click();await page.getByRole('button',{name:'Continue Adventure'}).click();
 await expect.poll(async()=> (await saved(page))?.journal?.some((entry:any)=>entry.id?.endsWith('-dm-opening'))).toBe(true);
 const input=page.getByLabel('Message the Dungeon Master');
 await input.fill('Show me what you have for sale.');
 await page.getByRole('button',{name:'Send message to Dungeon Master'}).click();
 await expect(page.getByRole('button',{name:'Browse Shop'})).toBeVisible();
 await expect(page.getByRole('region',{name:'Adventure storefront'})).toHaveCount(0);
 await page.getByRole('button',{name:'Browse Shop'}).click();
 const shop=page.getByLabel('Dasahi marketplace');await expect(shop).toBeVisible();
 await shop.getByRole('button',{name:'Add Dagger'}).click();
 await shop.getByRole('button',{name:'Add Club'}).click();
 await shop.getByRole('button',{name:'Discuss order with DM'}).click();
 await page.getByRole('button',{name:'Send message to Dungeon Master'}).click();
 await expect(page.getByLabel('Pending merchant order')).toBeVisible();
 const pending=(await saved(page)).pendingMerchantPurchase;
 expect(pending.lines).toHaveLength(2);
 const before=(await saved(page)).inventoryLedger;
 await page.reload();await page.getByRole('button',{name:'Campaigns',exact:true}).click();await page.getByRole('button',{name:'Continue Adventure'}).click();
 await input.fill('You have a deal.');
 await page.getByRole('button',{name:'Send message to Dungeon Master'}).click();
 await expect.poll(async()=> (await saved(page)).completedMerchantPurchaseIds?.includes(pending.id)).toBe(true);
 const paid=await saved(page);
 expect(paid.inventoryLedger).not.toEqual(before);
 expect(paid.journal.at(-1)?.text??'').not.toContain('DC ');
 await input.fill('You have a deal.');
 await page.getByRole('button',{name:'Send message to Dungeon Master'}).click();
 expect((await saved(page)).completedMerchantPurchaseIds.filter((id:string)=>id===pending.id)).toHaveLength(1);
});


test('iPhone canceling an editable merchant chat draft never creates an order or spends money',async({page})=>{
 test.setTimeout(120000);
 await createAndImport(page,'rogue');await navigate(page,'Adventure');
 await page.evaluate(()=>{localStorage.setItem('four-keeps-access-code','browser-test-code');localStorage.setItem('four-keeps-dm-mode','on');});
 await page.route('**/api/dm',route=>route.fulfill({status:200,contentType:'application/json',body:JSON.stringify({narration:'The smith shows the equipment.',merchantVisit:{type:'outfitter',storeName:'Brass and Briar',keeperName:'Harl Mesk'},worldUpdates:{},newFacts:[]})}));
 await page.reload();await page.getByRole('button',{name:'Campaigns',exact:true}).click();await page.getByRole('button',{name:'Continue Adventure'}).click();
 await expect.poll(async()=> (await saved(page))?.journal?.some((entry:any)=>entry.id?.endsWith('-dm-opening'))).toBe(true);
 const input=page.getByLabel('Message the Dungeon Master');
 await input.fill('Show me what you have for sale.');
 await page.getByRole('button',{name:'Send message to Dungeon Master'}).click();
 await expect(page.getByRole('button',{name:'Browse Shop'})).toBeVisible();
 await expect(page.getByRole('region',{name:'Adventure storefront'})).toHaveCount(0);
 await page.getByRole('button',{name:'Browse Shop'}).click();
 const shop=page.getByLabel('Dasahi marketplace');await expect(shop).toBeVisible();
 await shop.getByRole('button',{name:'Add Dagger'}).click();
 const before=await saved(page);
 await shop.getByRole('button',{name:'Discuss order with DM'}).click();
 await expect(input).toHaveValue(/I.ll take a dagger/i);
 await input.fill('Never mind.');
 await page.getByRole('button',{name:'Send message to Dungeon Master'}).click();
 await expect.poll(async()=> (await saved(page)).merchantCartDraft).toBeUndefined();
 await expect.poll(async()=> (await saved(page)).journal.at(-1)?.text).toContain('The smith shows the equipment.');
 expect((await saved(page)).journal.some((entry:any)=>entry.text==='Unsubmitted order canceled. No money was spent.')).toBe(false);
 const after=await saved(page);
 expect(after.pendingMerchantPurchase).toBeUndefined();
 expect(after.merchantCartDraft).toBeUndefined();
 expect(after.inventoryLedger).toEqual(before.inventoryLedger);
 await page.reload();await page.getByRole('button',{name:'Campaigns',exact:true}).click();await page.getByRole('button',{name:'Continue Adventure'}).click();
 expect((await saved(page)).pendingMerchantPurchase).toBeUndefined();
 expect((await saved(page)).merchantCartDraft).toBeUndefined();
});


test('iPhone abandoning an unsent merchant cart clears it without spending',async({page})=>{
 test.setTimeout(120000);
 await createAndImport(page,'rogue');await navigate(page,'Adventure');
 await page.evaluate(()=>{localStorage.setItem('four-keeps-access-code','browser-test-code');localStorage.setItem('four-keeps-dm-mode','on');});
 await page.route('**/api/dm',route=>route.fulfill({status:200,contentType:'application/json',body:JSON.stringify({narration:'The merchant offers to show you the goods.',merchantVisit:{type:'outfitter',storeName:'Brass and Briar',keeperName:'Harl Mesk'},worldUpdates:{},newFacts:[]})}));
 await page.reload();await page.getByRole('button',{name:'Campaigns',exact:true}).click();await page.getByRole('button',{name:'Continue Adventure'}).click();
 await expect.poll(async()=> (await saved(page))?.journal?.some((entry:any)=>entry.id?.endsWith('-dm-opening'))).toBe(true);
 const input=page.getByLabel('Message the Dungeon Master');
 await input.fill('Show me what you have for sale.');
 await page.getByRole('button',{name:'Send message to Dungeon Master'}).click();
 await expect(page.getByRole('button',{name:'Browse Shop'})).toBeVisible();
 await expect(page.getByRole('region',{name:'Adventure storefront'})).toHaveCount(0);
 await page.getByRole('button',{name:'Browse Shop'}).click();
 const shop=page.getByLabel('Dasahi marketplace');await expect(shop).toBeVisible();
 await shop.getByRole('button',{name:'Add Dagger'}).click();
 const before=(await saved(page)).inventoryLedger;
 await shop.getByRole('button',{name:'Discuss order with DM'}).click();
 expect((await saved(page)).merchantCartDraft).toBeTruthy();
 await navigate(page,'Player');
 await expect.poll(async()=> (await saved(page)).merchantCartDraft).toBeFalsy();
 expect((await saved(page)).pendingMerchantPurchase).toBeUndefined();
 expect((await saved(page)).inventoryLedger).toEqual(before);
 await page.reload();await page.getByRole('button',{name:'Campaigns',exact:true}).click();await page.getByRole('button',{name:'Continue Adventure'}).click();
 expect((await saved(page)).merchantCartDraft).toBeUndefined();
});

test('Four Keeps uses its approved castle for menu, opening screen and Home Screen installation',async({page})=>{
 await page.setViewportSize({width:390,height:844});
 await page.goto('/');
 await expect(page.locator('link[rel="manifest"]')).toHaveAttribute('href','/manifest.webmanifest');
 await expect(page.locator('link[rel="apple-touch-icon"]')).toHaveAttribute('href','/apple-touch-icon.png');
 await expect(page.locator('link[rel="icon"]')).toHaveAttribute('href','/four-keeps-app-icon.svg');
 const manifest=await (await page.request.get('/manifest.webmanifest')).json();
 expect(manifest.name).toBe('Four Keeps');
 expect(manifest.display).toBe('standalone');
 expect(manifest.icons.some((icon:{src:string})=>icon.src==='/four-keeps-app-icon.svg')).toBe(true);
 const touch=await page.request.get('/apple-touch-icon.png');
 expect(touch.ok()).toBe(true);
 expect(touch.headers()['content-type']).toContain('image/png');
 const emblem=await page.request.get('/four-keeps-emblem.svg');
 expect(emblem.ok()).toBe(true);
 expect(await emblem.text()).toContain('fill-rule="evenodd"');
 await expect(page.locator('img[src="/four-keeps-emblem.svg"]').first()).toBeVisible();
 await page.screenshot({path:'test-results/v19-four-keeps-approved-logo-iphone.png',fullPage:false});
});

test('Dasahi merchant offer opens catalog on affirmative reply without a Shop button',async({page})=>{
 test.setTimeout(90000);
 await createAndImport(page,'rogue');
 await navigate(page,'Adventure');
 await page.evaluate(()=>{localStorage.setItem('four-keeps-access-code','browser-test-code');localStorage.setItem('four-keeps-dm-mode','on');});
 let dmCalls=0;
 await page.route('**/api/dm',async route=>{
  dmCalls++;
  await route.fulfill({status:200,contentType:'application/json',body:JSON.stringify({merchantVisit:{type:'outfitter',storeName:'Brass and Briar',keeperName:'Harl Mesk'},narration:'Harl Mesk welcomes you into Brass and Briar. Weapons and armor I stock, though the general store handles ordinary supplies. Would you like to browse the outfitter’s wares?',merchantVisit:{type:'outfitter',storeName:'Brass and Briar',keeperName:'Harl Mesk'},worldUpdates:{},newFacts:[]})});
 });
 await page.reload();
 await page.getByRole('button',{name:'Campaigns',exact:true}).click();
 await page.getByRole('button',{name:'Continue Adventure'}).click();
 await expect.poll(async()=> (await saved(page))?.journal?.some((entry:any)=>entry.id?.endsWith('-dm-opening'))).toBe(true);
 await expect(page.getByRole('button',{name:'Browse Shop'})).toHaveCount(0);
 await page.getByLabel('Message the Dungeon Master').fill('I walk inland into Brass and Briar, the outfitter.');
 await page.getByRole('button',{name:'Send message to Dungeon Master'}).click();
 await expect.poll(async()=> (await saved(page))?.merchantStores?.['dasahi:outfitter']?.storeName).toBe('Brass and Briar');
 await expect(page.getByRole('button',{name:'Browse Shop'})).toBeVisible();
 const before=await saved(page);
 const calls=dmCalls;
 await page.getByLabel('Message the Dungeon Master').fill('Yes please');
 await page.getByRole('button',{name:'Send message to Dungeon Master'}).click();
 await expect(page.getByRole('button',{name:'Browse Shop'})).toBeVisible();
 await expect(page.getByRole('region',{name:'Adventure storefront'})).toHaveCount(0);
 await page.getByRole('button',{name:'Browse Shop'}).click();
 await expect(page.getByRole('region',{name:'Adventure storefront'})).toBeVisible();
 await expect(page.getByPlaceholder('Search items')).toBeVisible();
 await expect(page.getByLabel('Compact purchase summary')).toBeVisible();
  await expect(page.getByRole('region',{name:'Merchant inventory'}).getByRole('region',{name:/Armor/})).toBeVisible();
  await expect(page.getByLabel('Plate Armor armor classification',{exact:true})).toContainText('HEAVY ARMOR');
  await page.getByLabel('Sort items within categories').selectOption('price-up');
  await expect(page.getByLabel('Sort items within categories')).toHaveValue('price-up');
  await page.getByPlaceholder('Search items').fill('healing potion');
  await expect(page.getByLabel('Potion of Healing description')).toHaveCount(0);
  await page.getByPlaceholder('Search items').fill('plate');
  await expect(page.getByLabel('Plate Armor armor classification',{exact:true})).toContainText('STR 15');
  await page.getByPlaceholder('Search items').clear();
  expect(dmCalls).toBe(calls);
 const after=await saved(page);
 expect(after.inventoryLedger).toEqual(before.inventoryLedger);
 expect(after.merchantShopOpen).toBe(true);
 await page.screenshot({path:'test-results/dasahi-browse-shop.png',fullPage:true});
});

test('iPhone persistent Dasahi merchant dialogue opens catalog after long chat and reload',async({page})=>{
 test.setTimeout(120000);
 await createAndImport(page,'rogue');
 await navigate(page,'Adventure');
 await page.evaluate(()=>{localStorage.setItem('four-keeps-access-code','browser-test-code');localStorage.setItem('four-keeps-dm-mode','on');});
 let dmCalls=0;
 await page.route('**/api/dm',async route=>{
  dmCalls++;
  await route.fulfill({status:200,contentType:'application/json',body:JSON.stringify({narration:dmCalls===1?'The merchant invites you to browse her goods.':'The merchant tells you about the harbor and its visitors.',merchantVisit:{type:'outfitter',storeName:'Brass and Briar',keeperName:'Harl Mesk'},worldUpdates:{},newFacts:[]})});
 });
 await page.reload();
 await page.getByRole('button',{name:'Campaigns',exact:true}).click();
 await page.getByRole('button',{name:'Continue Adventure'}).click();
 await expect.poll(async()=> (await saved(page))?.journal?.some((entry:any)=>entry.id?.endsWith('-dm-opening'))).toBe(true);
 for(let i=0;i<7;i++){
  await page.getByLabel('Message the Dungeon Master').fill('How is the harbor today?');
  await page.getByRole('button',{name:'Send message to Dungeon Master'}).click();
  await expect.poll(async()=> (await saved(page)).journal.filter((e:any)=>e.kind==='player'&&e.text==='How is the harbor today?').length).toBe(i+1);
 }
 const before=await saved(page);
 expect(before.merchantConversation?.active).toBe(true);
 await page.reload();
 await page.getByRole('button',{name:'Campaigns',exact:true}).click();
 await page.getByRole('button',{name:'Continue Adventure'}).click();
 const calls=dmCalls;
 await page.getByLabel('Message the Dungeon Master').fill('Not sure, what do you have?');
 await page.getByRole('button',{name:'Send message to Dungeon Master'}).click();
 await expect(page.getByRole('button',{name:'Browse Shop'})).toBeVisible();
 await expect(page.getByRole('region',{name:'Adventure storefront'})).toHaveCount(0);
 await page.getByRole('button',{name:'Browse Shop'}).click();
 await expect(page.getByRole('region',{name:'Adventure storefront'})).toBeVisible();
 const shop=page.getByRole('region',{name:'Adventure storefront'});
 await expect(shop.getByRole('button',{name:'Training warning for Chain Mail'})).toBeVisible();
 await expect(shop.getByRole('button',{name:'Training warning for Leather Armor'})).toHaveCount(0);
 await shop.getByRole('button',{name:'Training warning for Chain Mail'}).click();
 await expect(shop.getByLabel('Chain Mail training explanation')).toContainText('Heavy Armor training');
 await shop.getByRole('button',{name:'Training warning for Chain Mail'}).click();
 await expect(shop.getByLabel('Chain Mail training explanation')).toHaveCount(0);
 await expect(shop.getByRole('button',{name:'Training warning for Longsword'})).toBeVisible();
 await shop.getByRole('button',{name:'Training warning for Longsword'}).click();
 await expect(shop.getByLabel('Longsword training explanation')).toContainText('do not add your Proficiency Bonus');
 const inventory=shop.getByRole('region',{name:'Merchant inventory'});
 const categoryNav=shop.getByRole('navigation',{name:'Jump to merchandise sections'});
 const ammo=categoryNav.getByRole('button',{name:/^Ammunition/});
 await ammo.click();
 await expect(ammo).toHaveAttribute('aria-current','location');
 expect(dmCalls).toBe(calls);
 expect((await saved(page)).inventoryLedger).toEqual(before.inventoryLedger);
 await page.screenshot({path:'test-results/persistent-dasahi-merchant-iphone.png',fullPage:true});
});

test('iPhone shop sells ordinary gear with confirmation and persists gold and weight',async({page})=>{
 test.setTimeout(120000);
 await page.setViewportSize({width:390,height:844});
 await createAndImport(page,'rogue');await navigate(page,'Adventure');
 await page.evaluate(()=>{localStorage.setItem('four-keeps-access-code','browser-test-code');localStorage.setItem('four-keeps-dm-mode','on');});
 await page.route('**/api/dm',route=>route.fulfill({status:200,contentType:'application/json',body:JSON.stringify({narration:'The general store is open.',worldUpdates:{},newFacts:[]})}));
 await page.reload();await page.getByRole('button',{name:'Campaigns',exact:true}).click();await page.getByRole('button',{name:'Continue Adventure'}).click();
 await expect.poll(async()=> (await saved(page))?.journal?.some((entry:any)=>entry.id?.endsWith('-dm-opening'))).toBe(true);
 await page.evaluate(async()=>{
  const db=await new Promise<IDBDatabase>((resolve,reject)=>{const req=indexedDB.open('four-keeps-local',1);req.onsuccess=()=>resolve(req.result);req.onerror=()=>reject(req.error)});
  const tx=db.transaction('campaigns','readwrite'),store=tx.objectStore('campaigns');
  const all=await new Promise<any[]>((resolve,reject)=>{const req=store.getAll();req.onsuccess=()=>resolve(req.result);req.onerror=()=>reject(req.error)});
  const c=all[0];c.location='Frontier Village';c.merchantSettlementTier='village';c.merchantShopType='general';c.merchantShopOpen=true;c.inventoryLedger.gear=[{name:'Dagger',quantity:2},{name:'Rope',quantity:1}];c.encounterLoadout={};store.put(c);
  await new Promise<void>((resolve,reject)=>{tx.oncomplete=()=>resolve();tx.onerror=()=>reject(tx.error)});db.close();
 });
 await page.reload();await page.getByRole('button',{name:'Campaigns',exact:true}).click();await page.getByRole('button',{name:'Continue Adventure'}).click();
 const shop=page.getByLabel('Frontier Village general store',{exact:true});await expect(shop).toBeVisible();
 // Compact but finger-friendly shop controls on narrow iPhone viewports.
 for(const label of ['Buy','Sell'])expect(await shop.getByRole('tab',{name:label}).evaluate(el=>el.getBoundingClientRect().height)).toBeGreaterThanOrEqual(36);
 expect(await shop.getByRole('button',{name:'Leave shop'}).evaluate(el=>el.getBoundingClientRect().height)).toBeGreaterThanOrEqual(36);
 await expect(shop.getByRole('button',{name:'Add five Rope'})).toHaveCount(0);
 await expect(shop.getByRole('button',{name:'Maximum affordable Rope'})).toHaveCount(0);
 for(const label of ['Add Rope','Remove Rope']){
  const button=shop.getByRole('button',{name:label,exact:true});
  const size=await button.evaluate(el=>({height:el.getBoundingClientRect().height,width:el.getBoundingClientRect().width}));
  expect(size.height).toBe(40);
  expect(size.width).toBe(40);
 }
 await shop.getByRole('button',{name:'Add Rope',exact:true}).click();
 await shop.getByText(/Cart details/).click();
 await expect(shop.getByLabel('Cart item details')).toContainText('Rope');
 await expect(shop.getByLabel('Projected wallet')).toBeVisible();
 await shop.getByRole('tab',{name:'Sell'}).click();
 expect(await shop.getByRole('tabpanel',{name:'Sell equipment'}).evaluate(el=>getComputedStyle(el).overflowY)).toBe('auto');
 await expect(page.getByLabel('Message the Dungeon Master')).toHaveCount(0);
 await expect(shop.getByRole('tabpanel',{name:'Sell equipment'}).getByText(/Dagger · Owned 2/)).toBeVisible();
 await shop.getByRole('button',{name:'Sell · 1 GP'}).first().click();
 await expect(shop.getByRole('alertdialog',{name:'Confirm equipment sale'})).toBeVisible();
 await shop.getByRole('button',{name:'Confirm sale'}).click();
 await expect.poll(async()=> (await saved(page)).inventoryLedger.gear.find((x:any)=>x.name==='Dagger')?.quantity).toBe(1);
 await page.reload();await page.getByRole('button',{name:'Campaigns',exact:true}).click();await page.getByRole('button',{name:'Continue Adventure'}).click();
 expect((await saved(page)).inventoryLedger.gear.find((x:any)=>x.name==='Dagger')?.quantity).toBe(1);
});

test('iPhone equipment changes survive a campaign reload',async({page},testInfo)=>{
 await createAndImport(page,'rogue');
 await navigate(page,'Player');
 await page.getByRole('button',{name:'Show Equipment'}).click();
 const inventory=page.getByLabel('Equipment and inventory',{exact:true});
 const equip=inventory.getByRole('button',{name:'Equip Leather Armor',exact:true});
 const unequip=inventory.getByRole('button',{name:'Unequip Leather Armor',exact:true});
 if(await unequip.isVisible())await unequip.click();
 await equip.click();
 await expect(unequip).toBeVisible();
 await page.reload();
 await page.getByRole('button',{name:'Campaigns',exact:true}).click();
 await page.getByRole('button',{name:'Continue Adventure'}).click();
 await navigate(page,'Player');
 await page.getByRole('button',{name:'Show Equipment'}).click();
 await expect(unequip).toBeVisible();
 await unequip.scrollIntoViewIfNeeded();
 await page.screenshot({path:testInfo.outputPath('iphone-equipment.png')});
 await unequip.click();
 await expect(equip).toBeVisible();
 expect((await saved(page)).encounterLoadout.armorId).toBe('');
});

test('iPhone adventure equipment confirmation consumes a candle once and persists it',async({page})=>{
 await createAndImport(page,'rogue');
 await navigate(page,'Adventure');
 await page.evaluate(()=>{localStorage.setItem('four-keeps-access-code','browser-test-code');localStorage.setItem('four-keeps-dm-mode','on');});
 await page.route('**/api/dm',route=>route.fulfill({status:200,contentType:'application/json',body:JSON.stringify({narration:'The room is dark.',worldUpdates:{},newFacts:[]})}));
 await page.reload();await page.getByRole('button',{name:'Campaigns',exact:true}).click();await page.getByRole('button',{name:'Continue Adventure'}).click();
 await expect.poll(async()=> (await saved(page))?.journal?.some((entry:any)=>entry.id?.endsWith('-dm-opening'))).toBe(true);
 const count=async()=> (await saved(page)).inventoryLedger.gear.find((row:any)=>row.name==='Candle')?.quantity;
 const starting=await count();
 expect(starting).toBeGreaterThan(0);
 const input=page.getByLabel('Message the Dungeon Master');
 await input.fill('I light a candle');
 await page.getByRole('button',{name:'Send message to Dungeon Master'}).click();
 const confirm=page.getByLabel('Confirm equipment use');
 await expect(confirm).toBeVisible();
 expect(await count()).toBe(starting);
 await confirm.getByRole('button',{name:'Use equipment'}).click();
 await expect.poll(count).toBe(starting-1);
 await page.reload();await page.getByRole('button',{name:'Campaigns',exact:true}).click();await page.getByRole('button',{name:'Continue Adventure'}).click();
 expect(await count()).toBe(starting-1);
 expect((await saved(page)).equipmentLights.Candle.remainingSeconds).toBe(3600);
});

test('iPhone consumable use updates healing, resistance and individual wand copies across reload',async({page},testInfo)=>{
 await createAndImport(page,'rogue');
 await page.evaluate(async()=>{
  const db=await new Promise<IDBDatabase>((resolve,reject)=>{
   const request=indexedDB.open('four-keeps-local',1);
   request.onsuccess=()=>resolve(request.result);
   request.onerror=()=>reject(request.error);
  });
  await new Promise<void>((resolve,reject)=>{
   const tx=db.transaction('campaigns','readwrite'),store=tx.objectStore('campaigns'),rows=store.getAll();
   rows.onsuccess=()=>{
    const campaign=rows.result[0];
    campaign.character.currentHitPoints=1;
    campaign.inventoryLedger.gear=[...campaign.inventoryLedger.gear,{name:'Potion of Healing',quantity:1},
     {name:'Potion of Resistance',quantity:1},{name:'Wand of Magic Missiles',quantity:2}];
    store.put(campaign);
   };
   tx.oncomplete=()=>resolve();
   tx.onerror=()=>reject(tx.error);
  });
  db.close();
  localStorage.setItem('four-keeps-access-code','browser-test-code');
  localStorage.setItem('four-keeps-dm-mode','on');
 });
 await page.route('**/api/dm',route=>route.fulfill({json:{narration:'The camp is quiet.',worldUpdates:{},newFacts:[]}}));
 await page.reload();
 await page.getByRole('button',{name:'Campaigns',exact:true}).click();
 await page.getByRole('button',{name:'Continue Adventure'}).click();
 await expect.poll(async()=> (await saved(page))?.journal?.some((entry:any)=>entry.id?.endsWith('-dm-opening'))).toBe(true);
 for(const command of ['I drink a potion of healing','I drink a potion of fire resistance']){
  await page.getByLabel('Message the Dungeon Master').fill(command);
  await page.getByRole('button',{name:'Send message to Dungeon Master'}).click();
  await page.getByLabel('Confirm equipment use').getByRole('button',{name:'Use equipment'}).click();
  await expect(page.getByLabel('Confirm equipment use')).toHaveCount(0);
 }
 expect((await saved(page)).character.currentHitPoints).toBeGreaterThan(1);
 await navigate(page,'Player');
 await page.getByRole('button',{name:'Show Equipment'}).click();
 await page.getByLabel('Details for Wand of Magic Missiles').locator('summary').first().click();
 const wand=page.getByLabel('Wand of Magic Missiles charges',{exact:true});
 await wand.locator('summary').click();
 await wand.getByLabel('Wand copy').selectOption('1');
 await wand.getByRole('button',{name:'Hold this copy'}).click();
 await wand.getByLabel('Target or area').fill('The guard');
 await wand.getByLabel('DM confirmed the use and target').check();
 await wand.getByRole('button',{name:'Spend charges for Magic Missile'}).click();
 await expect.poll(async()=> (await saved(page)).magicEquipment?.['wand-of-magic-missiles']?.copies?.map((copy:any)=>copy.charges)).toEqual([7,6]);
 await page.reload();
 await page.getByRole('button',{name:'Campaigns',exact:true}).click();
 await page.getByRole('button',{name:'Continue Adventure'}).click();
 await navigate(page,'Player');
 await page.getByRole('button',{name:'Show Equipment'}).click();
 await page.getByLabel('Details for Wand of Magic Missiles').locator('summary').first().click();
 await expect(page.getByText('You · Fire resistance · 60 min remaining',{exact:true})).toBeVisible();
 await wand.locator('summary').click();
 await expect(wand.getByLabel('Wand copy')).toHaveValue('1');
 await expect(wand.locator('summary')).toHaveText('6 / 7 charges');
 await wand.scrollIntoViewIfNeeded();
 await page.screenshot({path:testInfo.outputPath('iphone-consumables-phase-two.png')});
 const record=await saved(page);
 for(const name of ['Potion of Resistance','Potion of Healing'])
  expect(record.inventoryLedger.gear.filter((row:any)=>row.name===name).reduce((sum:number,row:any)=>sum+row.quantity,0)).toBe(0);
});

test('iPhone Stealth check resolution opens original practice encounter instead of Phase 3 battlefield',async({page})=>{
 test.setTimeout(90000);
 await createAndImport(page,'rogue');
 await page.evaluate(()=>{localStorage.setItem('four-keeps-access-code','browser-test-code');localStorage.setItem('four-keeps-dm-mode','on');});
 await page.route('**/api/dm',async route=>{
  const request=route.request().postDataJSON(),shared={worldUpdates:{},newFacts:[]};
  if(request.opening){await route.fulfill({json:{...shared,narration:'Dasahi warehouses are busy.'}});return;}
  if(request.checkToken){await route.fulfill({json:{...shared,narration:'Two giant rats rush you. Roll initiative.',
   checkResult:{skill:'Stealth',dice:request.dice,kept:request.dice[0],modifier:7,total:request.dice[0]+7,success:true},
   combatStart:{enemyName:'Warehouse rats',templateId:'warehouse-vermin'}}});return;}
  await route.fulfill({json:{...shared,narration:'Approach quietly. Make a Stealth check.',
   checkRequest:{skill:'Stealth',mode:'normal',reason:'Approach quietly',token:'signed-test-token'}}});
 });
 await page.reload();await page.getByRole('button',{name:'Campaigns',exact:true}).click();
 await page.getByRole('button',{name:'Continue Adventure'}).click();
 await expect.poll(async()=> (await saved(page))?.journal?.some((entry:any)=>entry.id?.endsWith('-dm-opening'))).toBe(true);
 await page.getByLabel('Message the Dungeon Master').fill('I approach quietly and ready my bow.');
 await page.getByRole('button',{name:'Send message to Dungeon Master'}).click();
 await page.getByRole('button',{name:'Roll Stealth'}).click();
 await expect.poll(async()=> Boolean((await saved(page))?.combat?.classicAdventure)).toBe(true);
 const state=await saved(page);
 expect(state.pendingCheck).toBeUndefined();
 expect(state.combat.classicAdventure.second).toBeDefined();
 await expect(page.getByRole('button',{name:'Roll initiative (d20 + DEX)'})).toBeVisible();
 await page.getByRole('button',{name:'Roll initiative (d20 + DEX)'}).click();
 await expect(page.getByLabel('Combat movement grid')).toBeVisible();
 await expect(page.getByRole('region',{name:'Tactical battlefield'})).toHaveCount(0);
 await page.reload();await page.getByRole('button',{name:'Campaigns',exact:true}).click();
 await page.getByRole('button',{name:'Continue Adventure'}).click();
 await expect(page.getByLabel('Compact initiative order')).toBeVisible();
});
/** Pinch through actual touch events: the player UI has no camera toolbar. */
async function pinchCombatMap(page:Page,mode:'in'|'out'){
 const board=page.getByRole('grid',{name:'Combat movement grid'});
 const camera=board.locator('..');
 await camera.scrollIntoViewIfNeeded();
 const rect=await camera.boundingBox();
 if(!rect)throw Error('Missing combat map frame');
 const x=rect.x+rect.width/2,y=rect.y+rect.height/2;
 const start=mode==='out'?Math.min(110,rect.width/3):34;
 const end=mode==='out'?5:76;
 const client=await page.context().newCDPSession(page);
 await client.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x:x-start,y},{x:x+start,y}]});
 await page.waitForTimeout(65);
 await client.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x:x-end,y},{x:x+end,y}]});
 await page.waitForTimeout(65);
 await client.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
 await page.waitForTimeout(100);
}
async function focusCombatPlayer(page:Page){
 const c=(await saved(page)).combat,board=page.getByRole('grid',{name:'Combat movement grid'});
 const camera=board.locator('..'),p=c.playerPosition;
 await camera.evaluate((el,{x,y,w,h})=>{
  const cellW=el.scrollWidth/w,cellH=el.scrollHeight/h;
  el.scrollTo({left:(x+.5)*cellW-el.clientWidth/2,top:(y+.5)*cellH-el.clientHeight/2});
 },{x:p.x,y:p.y,w:c.battlefield?.width??13,h:c.battlefield?.height??13});
}
test('iPhone DM warehouse template restores exact original practice combat controls',async({page})=>{
 test.setTimeout(90000);
 await createAndImport(page,'rogue');
 await page.evaluate(()=>{localStorage.setItem('four-keeps-access-code','browser-test-code');localStorage.setItem('four-keeps-dm-mode','on');});
 await page.route('**/api/dm',async route=>{
  const request=route.request().postDataJSON(),shared={worldUpdates:{},newFacts:[]};
  if(request.opening){await route.fulfill({json:{...shared,narration:'The city of Dasahi wakes around you.'}});return;}
  await route.fulfill({json:{...shared,narration:'Two giant rats emerge from the warehouse crates.',
   combatStart:{enemyName:'Warehouse rats',templateId:'warehouse-vermin'}}});
 });
 await page.reload();await page.getByRole('button',{name:'Campaigns',exact:true}).click();
 await page.getByRole('button',{name:'Continue Adventure'}).click();
 await expect.poll(async()=> (await saved(page))?.journal?.some((entry:any)=>entry.id?.endsWith('-dm-opening'))).toBe(true);
 await page.getByLabel('Message the Dungeon Master').fill('I enter the warehouse and the rats attack.');
 await page.getByRole('button',{name:'Send message to Dungeon Master'}).click();
 await expect.poll(async()=> Boolean((await saved(page))?.combat?.classicAdventure)).toBe(true);
 await expect(page.getByRole('button',{name:'Roll initiative (d20 + DEX)'})).toBeVisible();
 // Force the initiative roll only; preserve normal randomness elsewhere.
 await page.evaluate(()=>{const original=crypto.getRandomValues.bind(crypto);let count=0;crypto.getRandomValues=((a:ArrayBufferView|null)=>{if(a instanceof Uint32Array&&a.length===1&&count<2){a[0]=count++===0?19:0;return a;}return original(a);}) as typeof crypto.getRandomValues;});
 await page.getByRole('button',{name:'Roll initiative (d20 + DEX)'}).click();
 await expect(page.getByLabel('Combat movement grid')).toBeVisible();
 await expect(page.getByLabel('Compact initiative order')).toBeVisible();
 await expect(page.getByRole('region',{name:'Tactical battlefield'})).toHaveCount(0);
 const board=page.getByRole('grid',{name:'Combat movement grid'});
 await expect.poll(async()=>board.getByRole('gridcell').count()).toBeLessThan(700);
 await expect.poll(async()=>board.getByRole('gridcell').count()).toBeGreaterThan(70);
 expect(await board.getAttribute('data-battlefield-theme')).toBe('warehouse');
 const stateBefore=await saved(page);
 expect(stateBefore.combat.battlefield).toMatchObject({width:40,height:32});
 const camera=board.locator('..');
 await board.scrollIntoViewIfNeeded();
 await expect.poll(async()=>camera.evaluate(el=>el.scrollWidth/el.clientWidth)).toBeGreaterThan(3);
 const cellWidth=await board.getByRole('gridcell').first().evaluate(el=>el.getBoundingClientRect().width);
 expect(cellWidth).toBeGreaterThan(24);
 expect(cellWidth).toBeLessThan(50);
 await page.screenshot({path:'test-results/dynamic-warehouse-iphone.png'});
 await pinchCombatMap(page,'out');
 await expect.poll(async()=>board.getByRole('gridcell').count()).toBeLessThanOrEqual(1280);
 await expect.poll(async()=>camera.evaluate(el=>el.scrollWidth-el.clientWidth)).toBeLessThan(3);
 await expect.poll(async()=>camera.evaluate(el=>el.scrollHeight-el.clientHeight)).toBeLessThan(3);
 await page.screenshot({path:'test-results/dynamic-warehouse-fit-iphone.png'});
 // Double tap and drag no longer zooms; it behaves only as a normal drag.
 await camera.scrollIntoViewIfNeeded();
 const rect=await camera.boundingBox();
 if(!rect)throw Error('Missing map frame');
 const client=await page.context().newCDPSession(page);
 const x=rect.x+rect.width/2,y=rect.y+rect.height/2;
 const sizeBeforeDouble=await board.getByRole('gridcell').first().evaluate(el=>el.getBoundingClientRect().width);
 await client.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x,y}]});
 await page.waitForTimeout(65);
 await client.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
 await page.waitForTimeout(100);
 await client.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x,y}]});
 await page.waitForTimeout(65);
 await client.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x,y:y-65}]});
 await page.waitForTimeout(65);
 await client.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
 const sizeAfterDouble=await board.getByRole('gridcell').first().evaluate(el=>el.getBoundingClientRect().width);
 expect(sizeAfterDouble).toBeCloseTo(sizeBeforeDouble,1);
 // Pinch is the only zoom gesture; a separate two-finger pan is preserved.
 await pinchCombatMap(page,'in');
 await expect.poll(async()=>camera.evaluate(el=>el.scrollWidth/el.clientWidth)).toBeGreaterThan(2);
 // Actual two-finger pinch must zoom while the original grid stays interactive.
 const sizeBeforePinch=await board.getByRole('gridcell').first().evaluate(el=>el.getBoundingClientRect().width);
 await client.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x:x-34,y},{x:x+34,y}]});
 await client.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x:x-76,y},{x:x+76,y}]});
 await client.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
 await expect.poll(async()=>board.getByRole('gridcell').first().evaluate(el=>el.getBoundingClientRect().width)).toBeGreaterThan(sizeBeforePinch*1.1);
 // Two fingers moving together pan the camera without selecting a combat square.
 await camera.evaluate(el=>el.scrollTo(440,340));
 await expect.poll(async()=>camera.evaluate(el=>el.scrollLeft)).toBe(440);
 await client.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x:x-30,y},{x:x+30,y}]});
 await client.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x:x-85,y:y-25},{x:x-25,y:y-25}]});
 await client.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
 await expect.poll(async()=>camera.evaluate(el=>el.scrollLeft)).toBeGreaterThan(455);
 await focusCombatPlayer(page);
 // Actual one-finger drag, followed by deterministic persistence coordinates.
 await client.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x,y}]});
 await client.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x:x-100,y:y-40}]});
 await client.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
 await expect.poll(async()=>camera.evaluate(el=>el.scrollLeft)).toBeGreaterThan(25);
 await camera.evaluate(el=>el.scrollTo(140,200));
 await expect.poll(async()=>page.evaluate(()=>Object.keys(localStorage).filter(k=>k.startsWith('four-keeps-camera:')).map(k=>JSON.parse(localStorage.getItem(k)??'{}'))[0]?.left)).toBe(140);
 await page.reload();await page.getByRole('button',{name:'Campaigns',exact:true}).click();
 await page.getByRole('button',{name:'Continue Adventure'}).click();
 await expect(board).toBeVisible();
 // Reopening combat intentionally centers on the saved player, not the previous
 // manually panned location. Zoom preference is retained.
 await expect.poll(async()=>board.getByRole('gridcell',{name:/^Nighthawk/}).evaluate(el=>{
   const marker=el.getBoundingClientRect(),frame=el.closest('[data-classic-combat-grid]')?.parentElement?.getBoundingClientRect();
   return !!frame&&marker.left>=frame.left-1&&marker.right<=frame.right+1&&
     marker.top>=frame.top-1&&marker.bottom<=frame.bottom+1;
 })).toBe(true);
 expect((await saved(page)).combat.battlefield).toEqual(stateBefore.combat.battlefield);
 await focusCombatPlayer(page);
 const p=stateBefore.combat.playerPosition;
 await board.locator(`[data-battlefield-x="${p.x+1}"][data-battlefield-y="${p.y}"]`).click();
 await expect(page.getByRole('button',{name:'Confirm Move',exact:true})).toBeVisible();
 await page.getByRole('button',{name:'Confirm Move',exact:true}).click();
 await expect.poll(async()=> (await saved(page)).combat.playerPosition).toEqual({x:p.x+1,y:p.y});
 const enemy=stateBefore.combat.enemyPosition;
 // Viewport culling intentionally removes distant squares. Pan to the enemy
 // using authoritative geometry rather than the removed Fit toolbar.
 await camera.evaluate((el,{x,y,w,h})=>{
  el.scrollTo({left:(x+.5)*el.scrollWidth/w-el.clientWidth/2,top:(y+.5)*el.scrollHeight/h-el.clientHeight/2});
 },{x:enemy.x,y:enemy.y,w:40,h:32});
 await page.waitForTimeout(400);
 await board.locator('[data-battlefield-x="'+enemy.x+'"][data-battlefield-y="'+enemy.y+'"]').click();
 await expect.poll(async()=> (await saved(page)).combat.selectedEnemy).toBe('first');


 await navigate(page,'Journal');await page.getByRole('button',{name:'Bestiary'}).click();
 await expect(page.getByLabel('Bestiary')).toContainText('Creatures you encounter');
});
test('Combat Lab replenishes depleted HP, arrows, daggers, consumables and hit dice on every new encounter',async({page})=>{
 test.setTimeout(110000);
 await createAndImport(page,'rogue');
 const original=await saved(page);
 await page.evaluate(async()=>{
  const db=await new Promise<IDBDatabase>((resolve,reject)=>{const r=indexedDB.open('four-keeps-local',1);r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(r.error);});
  const tx=db.transaction('campaigns','readwrite'),store=tx.objectStore('campaigns');
  const all=await new Promise<any[]>(resolve=>{const r=store.getAll();r.onsuccess=()=>resolve(r.result);});
  const c=all[0];
  c.character.currentHitPoints=1;c.hitDiceRemaining=0;c.equipment.arrows=0;c.equipment.daggers=0;
  for(const row of c.inventoryLedger.gear)if(row.name==='Arrows'||row.name==='Dagger')row.quantity=0;
  c.inventoryLedger.gear.push({name:'Potion of Healing',quantity:0});
  store.put(c);await new Promise<void>((resolve,reject)=>{tx.oncomplete=()=>resolve();tx.onerror=()=>reject(tx.error);});db.close();
 });
 await page.reload();
 await page.getByRole('button',{name:'Campaigns',exact:true}).click();
 await page.getByRole('button',{name:'Continue Adventure'}).click();
 const depleted=await saved(page);
 expect(depleted.id).toBe(original.id);
 expect(depleted.character.currentHitPoints).toBe(1);
 await navigate(page,'Developer');
 const button=page.getByLabel('Combat Lab').getByRole('button',{name:'Generate Random Encounter'});
 for(let cycle=0;cycle<2;cycle++){
  await button.click();
  await expect(page.getByRole('button',{name:'Roll initiative (d20 + DEX)'})).toBeVisible();
  const lab=await page.evaluate(id=>JSON.parse(localStorage.getItem('four-keeps-combat-lab-session:'+id)??'null'),original.id);
  expect(lab).toBeTruthy();
  expect(lab.character.currentHitPoints).toBe(lab.character.maxHitPoints);
  expect(lab.equipment.arrows).toBeGreaterThanOrEqual(20);
  expect(lab.equipment.daggers).toBeGreaterThanOrEqual(2);
  expect(lab.combat.arrowsRemaining).toBeGreaterThanOrEqual(20);
  expect(lab.combat.daggersAvailable).toBeGreaterThanOrEqual(2);
  expect(lab.hitDiceRemaining).toBe(lab.character.level);
  const gear=Object.fromEntries(lab.inventoryLedger.gear.map((r:{name:string;quantity:number})=>[r.name,r.quantity]));
  expect(gear.Arrows).toBeGreaterThanOrEqual(20);
  expect(gear.Dagger).toBeGreaterThanOrEqual(2);
  expect(gear['Potion of Healing']).toBeGreaterThanOrEqual(1);
  await page.getByRole('button',{name:'Roll initiative (d20 + DEX)'}).click();
  // Full HP is verified above before initiative. The enemy may beat the
  // player's initiative and legitimately deal damage immediately afterward.
  await expect(page.getByLabel('Scene combat resources')).toContainText('HP ');
  if(cycle===0){
   await page.getByRole('button',{name:'Open navigation menu'}).click();
   await page.getByRole('navigation',{name:'Primary navigation'}).getByRole('button',{name:'Developer',exact:true}).click();
  }
  expect(await saved(page)).toEqual(depleted);
 }
});
test('iPhone illustrated warehouse door opens, persists, and ignores corrupted camera storage',async({page})=>{
 test.setTimeout(90000);
 await createAndImport(page,'rogue');
 await page.evaluate(()=>{localStorage.setItem('four-keeps-access-code','browser-test-code');localStorage.setItem('four-keeps-dm-mode','on');});
 await page.route('**/api/dm',async route=>{
  const request=route.request().postDataJSON(),shared={worldUpdates:{},newFacts:[]};
  await route.fulfill({json:{...shared,narration:request.opening?'The warehouse waits.':'Two giant rats emerge.',
   ...(request.opening?{}:{combatStart:{enemyName:'Warehouse rats',templateId:'warehouse-vermin'}})}});
 });
 await page.reload();await page.getByRole('button',{name:'Campaigns',exact:true}).click();
 await page.getByRole('button',{name:'Continue Adventure'}).click();
 await expect.poll(async()=> (await saved(page))?.journal?.some((entry:any)=>entry.id?.endsWith('-dm-opening'))).toBe(true);
 await page.getByLabel('Message the Dungeon Master').fill('I enter the warehouse.');
 await page.getByRole('button',{name:'Send message to Dungeon Master'}).click();
 await expect(page.getByRole('button',{name:'Roll initiative (d20 + DEX)'})).toBeVisible();
 await page.evaluate(()=>{const original=crypto.getRandomValues.bind(crypto);let count=0;crypto.getRandomValues=((a:ArrayBufferView|null)=>{if(a instanceof Uint32Array&&a.length===1&&count<2){a[0]=count++===0?19:0;return a;}return original(a);}) as typeof crypto.getRandomValues;});
 await page.getByRole('button',{name:'Roll initiative (d20 + DEX)'}).click();
 const board=page.getByRole('grid',{name:'Combat movement grid'});
 const door=board.locator('[data-terrain-art="door"]');
 await expect(door).toHaveCount(1);
 const imageUrl=await door.evaluate(el=>getComputedStyle(el).backgroundImage.slice(5,-2));
 expect(imageUrl).toMatch(/^data:image\/svg\+xml/);
 await expect(board.locator('[data-terrain-art="floor-warehouse"]').first()).toBeVisible();
 // The loading door is part of the actual west perimeter, not a stray
 // obstruction on the floor. Walk into reach before opening it.
 await board.locator('[data-battlefield-x="1"][data-battlefield-y="16"]').click();
 await expect(page.getByRole('button',{name:'Confirm Move',exact:true})).toBeVisible();
 await page.getByRole('button',{name:'Confirm Move',exact:true}).click();
 await expect.poll(async()=> (await saved(page)).combat.playerPosition).toEqual({x:1,y:16});
 await expect(board.getByRole('gridcell',{name:'Open door at 1, 16'})).toBeEnabled();
 await board.getByRole('gridcell',{name:'Open door at 1, 16'}).click();
 await expect(board.locator('[data-terrain-art="door-open"]')).toHaveCount(1);
 await expect.poll(async()=> (await saved(page)).combat.battlefield.objects.some((o:any)=>o.kind==='door'&&o.open)).toBe(true);
 expect((await saved(page)).combat.objectInteractionUsed).toBe(true);
 const savedCampaign=await saved(page);
 const cameraKey='four-keeps-camera:'+savedCampaign.id+':'+(savedCampaign.combat.classicAdventure?.actionId??'practice');
 await page.evaluate(key=>localStorage.setItem(key,JSON.stringify({zoom:100000,left:-300,top:NaN})),cameraKey);
 await page.screenshot({path:'test-results/illustrated-warehouse-door-iphone.png'});
 await page.reload();await page.getByRole('button',{name:'Campaigns',exact:true}).click();
 await page.getByRole('button',{name:'Continue Adventure'}).click();
 await expect(board.locator('[data-terrain-art="door-open"]')).toHaveCount(1);
 expect((await saved(page)).combat.battlefield).toEqual(savedCampaign.combat.battlefield);
 await expect.poll(async()=>board.getByRole('gridcell').first().evaluate(el=>el.getBoundingClientRect().width)).toBeGreaterThan(22);
 await expect(page.getByLabel('Compact initiative order')).toBeVisible();
});
test('iPhone opens a window and virtualizes a 256×256 illustrated battlefield at Fit',async({page})=>{
 test.setTimeout(90000);
 await createAndImport(page,'rogue');
 await page.evaluate(()=>{localStorage.setItem('four-keeps-access-code','browser-test-code');localStorage.setItem('four-keeps-dm-mode','on');});
 await page.route('**/api/dm',async route=>{
  const request=route.request().postDataJSON(),shared={worldUpdates:{},newFacts:[]};
  await route.fulfill({json:{...shared,narration:request.opening?'The warehouse waits.':'Rats emerge near the crates.',
   ...(request.opening?{}:{combatStart:{enemyName:'Warehouse rats',templateId:'warehouse-vermin'}})}});
 });
 await page.reload();await page.getByRole('button',{name:'Campaigns',exact:true}).click();
 await page.getByRole('button',{name:'Continue Adventure'}).click();
 await expect.poll(async()=> (await saved(page))?.journal?.some((entry:any)=>entry.id?.endsWith('-dm-opening'))).toBe(true);
 await page.getByLabel('Message the Dungeon Master').fill('Approach the warehouse.');
 await page.getByRole('button',{name:'Send message to Dungeon Master'}).click();
 await expect(page.getByRole('button',{name:'Roll initiative (d20 + DEX)'})).toBeVisible();
 await page.evaluate(()=>{const original=crypto.getRandomValues.bind(crypto);let count=0;crypto.getRandomValues=((a:ArrayBufferView|null)=>{if(a instanceof Uint32Array&&a.length===1&&count<2){a[0]=count++===0?19:0;return a;}return original(a);}) as typeof crypto.getRandomValues;});
 await page.getByRole('button',{name:'Roll initiative (d20 + DEX)'}).click();
 // Change only the physical encounter's persisted geometry; game state, actor
 // locations and original classic combat controls remain the same.
 await page.evaluate(async()=>{
  const db=await new Promise<IDBDatabase>((resolve,reject)=>{const r=indexedDB.open('four-keeps-local',1);r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(r.error);});
  const tx=db.transaction('campaigns','readwrite'),store=tx.objectStore('campaigns');
  const campaigns=await new Promise<any[]>(resolve=>{const r=store.getAll();r.onsuccess=()=>resolve(r.result);});
  const c=campaigns[0];
  c.combat.battlefield.objects.push({id:'nearby-casement',kind:'window',x:3,y:15,width:1,height:1});
  store.put(c);
  await new Promise<void>((resolve,reject)=>{tx.oncomplete=()=>resolve();tx.onerror=()=>reject(tx.error);});
  db.close();
 });
 await page.reload();await page.getByRole('button',{name:'Campaigns',exact:true}).click();
 await page.getByRole('button',{name:'Continue Adventure'}).click();
 const board=page.getByRole('grid',{name:'Combat movement grid'});
 await expect(board.getByRole('gridcell',{name:'Open window at 4, 16'})).toBeEnabled();
 await board.getByRole('gridcell',{name:'Open window at 4, 16'}).click();
 await expect.poll(async()=> (await saved(page)).combat.battlefield.objects.find((o:any)=>o.id==='nearby-casement')?.open).toBe(true);
 await expect(board.locator('[data-terrain-art="window-open"]')).toHaveCount(1);
 // A 256-square-wide, 65,536-cell map can be navigated without 65,536 DOM nodes.
 await page.evaluate(async()=>{
  const db=await new Promise<IDBDatabase>((resolve,reject)=>{const r=indexedDB.open('four-keeps-local',1);r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(r.error);});
  const tx=db.transaction('campaigns','readwrite'),store=tx.objectStore('campaigns');
  const campaigns=await new Promise<any[]>(resolve=>{const r=store.getAll();r.onsuccess=()=>resolve(r.result);});
  campaigns[0].combat.battlefield.width=256;
  campaigns[0].combat.battlefield.height=256;
  store.put(campaigns[0]);
  await new Promise<void>((resolve,reject)=>{tx.oncomplete=()=>resolve();tx.onerror=()=>reject(tx.error);});
  db.close();
 });
 await page.reload();await page.getByRole('button',{name:'Campaigns',exact:true}).click();
 await page.getByRole('button',{name:'Continue Adventure'}).click();
 await expect(board).toBeVisible();
 await expect.poll(async()=>board.getByRole('gridcell').count()).toBeLessThan(800);
 await expect(board.getByRole('gridcell',{name:'Nighthawk',exact:true})).toBeVisible();
 const camera=board.locator('..');
 await camera.evaluate(el=>el.scrollTo(100000,100000));
 await expect.poll(async()=>board.locator('[data-battlefield-x="255"][data-battlefield-y="255"]').count()).toBe(1);
 await expect.poll(async()=>board.getByRole('gridcell').count()).toBeLessThan(800);
 await expect(board.locator('[data-battlefield-x="0"]')).toHaveCount(0);
 await focusCombatPlayer(page);
 await expect(board.getByRole('gridcell',{name:'Nighthawk',exact:true})).toBeVisible();
 await pinchCombatMap(page,'out');
 await expect.poll(async()=>board.getByRole('gridcell').count()).toBeLessThan(2500);
 await expect.poll(async()=>board.locator('[data-battlefield-object]').count()).toBeGreaterThan(4);
 await expect(board.locator('[data-battlefield-marker="player"]')).toHaveCount(1);
 await expect.poll(async()=>board.locator('[data-battlefield-marker="enemy"]').count()).toBeGreaterThanOrEqual(1);
 await expect(board.getByRole('gridcell',{name:'Nighthawk',exact:true})).toBeVisible();
 await expect(page.getByLabel('Compact initiative order')).toBeVisible();
 await board.scrollIntoViewIfNeeded();
 await page.screenshot({path:'test-results/dynamic-virtualized-256-iphone.png'});
 await board.screenshot({path:'test-results/dynamic-virtualized-256-board.png'});
 expect((await saved(page)).combat.battlefield).toMatchObject({width:256,height:256});
});
async function fixtureWarehouse(page:Page){
 await createAndImport(page,'rogue');
 await page.evaluate(()=>{localStorage.setItem('four-keeps-access-code','browser-test-code');localStorage.setItem('four-keeps-dm-mode','on');});
 await page.route('**/api/dm',async route=>{
  const request=route.request().postDataJSON(),shared={worldUpdates:{},newFacts:[]};
  await route.fulfill({json:{...shared,narration:request.opening?'Warehouse forecourt.':'Rats emerge from the storage bays.',
   ...(request.opening?{}:{combatStart:{enemyName:'Warehouse rats',templateId:'warehouse-vermin'}})}});
 });
 await page.reload();await page.getByRole('button',{name:'Campaigns',exact:true}).click();
 await page.getByRole('button',{name:'Continue Adventure'}).click();
 await expect.poll(async()=> (await saved(page))?.journal?.some((entry:any)=>entry.id?.endsWith('-dm-opening'))).toBe(true);
 await page.getByLabel('Message the Dungeon Master').fill('I approach the store room.');
 await page.getByRole('button',{name:'Send message to Dungeon Master'}).click();
 await expect(page.getByRole('button',{name:'Roll initiative (d20 + DEX)'})).toBeVisible();
 await page.evaluate(()=>{const original=crypto.getRandomValues.bind(crypto);let count=0;crypto.getRandomValues=((a:ArrayBufferView|null)=>{
  if(a instanceof Uint32Array&&a.length===1&&count<2){a[0]=count++===0?19:0;return a;}return original(a);
 }) as typeof crypto.getRandomValues;});
 await page.getByRole('button',{name:'Roll initiative (d20 + DEX)'}).click();
 const board=page.getByRole('grid',{name:'Combat movement grid'});
 await expect(board).toBeVisible();
 return board;
}
async function provisionFixtureScenario(page:Page,kind:'lock'|'window'){
 await page.evaluate(async kind=>{
  const db=await new Promise<IDBDatabase>((resolve,reject)=>{const r=indexedDB.open('four-keeps-local',1);r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(r.error);});
  const tx=db.transaction('campaigns','readwrite'),store=tx.objectStore('campaigns'),entries=await new Promise<any[]>(resolve=>{const r=store.getAll();r.onsuccess=()=>resolve(r.result);});
  const c=entries[0];
  if(kind==='lock'){
   const door=c.combat.battlefield.objects.find((o:any)=>o.kind==='door');
   Object.assign(door,{locked:true,lockDC:15,forceDC:15,material:'wood',hp:18});
   c.inventoryLedger=c.inventoryLedger??{currency:{CP:0,SP:0,EP:0,GP:0,PP:0},gear:[]};
   c.inventoryLedger.gear.push({name:"Thieves' Tools",quantity:1});
  }else c.combat.battlefield.objects.push({id:'fragile-pane',kind:'window',x:3,y:15,width:1,height:1,hp:4,material:'glass'});
  store.put(c);
  await new Promise<void>((resolve,reject)=>{tx.oncomplete=()=>resolve();tx.onerror=()=>reject(tx.error);});db.close();
 },kind);
 await page.reload();await page.getByRole('button',{name:'Campaigns',exact:true}).click();
 await page.getByRole('button',{name:'Continue Adventure'}).click();
}
test('iPhone Rogue can Hide with bonus action after spending Action behind a solid wall',async({page})=>{
 test.setTimeout(100000);
 await fixtureWarehouse(page);
 // Give the imported Rogue the screenshot's remaining resource state:
 // Action already spent, Bonus Action ready, both opponents beyond opaque wall.
 await page.evaluate(async()=>{
  const db=await new Promise<IDBDatabase>((resolve,reject)=>{const r=indexedDB.open('four-keeps-local',1);r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(r.error);});
  const tx=db.transaction('campaigns','readwrite'),store=tx.objectStore('campaigns');
  const all=await new Promise<any[]>(resolve=>{const r=store.getAll();r.onsuccess=()=>resolve(r.result);});
  const c=all[0];
  c.character.level=3;
  c.combat.playerPosition={x:3,y:16};
  c.combat.enemyPosition={x:17,y:16};
  c.combat.secondEnemy={name:'Goblin Warrior 2',position:{x:19,y:19},initiative:8,hp:12,maxHp:12,detected:true};
  c.combat.battlefield.objects.push({id:'visibility-wall-regression',kind:'wall',x:10,y:8,width:1,height:19});
  c.combat.actionUsed=true;c.combat.bonusActionUsed=false;c.combat.playerHidden=false;
  c.combat.order=['Nighthawk',c.combat.enemyName,'Goblin Warrior 2'];c.combat.turnIndex=0;
  store.put(c);
  await new Promise<void>((resolve,reject)=>{tx.oncomplete=()=>resolve();tx.onerror=()=>reject(tx.error);});db.close();
 });
 await page.reload();await page.getByRole('button',{name:'Campaigns',exact:true}).click();
 await page.getByRole('button',{name:'Continue Adventure'}).click();
 await expect(page.getByLabel('Scene combat resources')).toContainText('B');
 const hide=page.getByRole('button',{name:'Scene action: Hide'});
 await expect(hide).toBeEnabled();
 await hide.click();
 await expect(page.getByText(/Hide available \(DC 15 Dexterity/)).toBeVisible();
 await page.evaluate(()=>{const original=crypto.getRandomValues.bind(crypto);crypto.getRandomValues=((a:ArrayBufferView|null)=>{
  if(a instanceof Uint32Array&&a.length===1){a[0]=19;return a;}return original(a);
 }) as typeof crypto.getRandomValues;});
 await page.getByRole('button',{name:'Confirm',exact:true}).click();
 await expect.poll(async()=> (await saved(page)).combat.playerHidden).toBe(true);
 const result=(await saved(page)).combat;
 expect(result.actionUsed).toBe(true);
 expect(result.bonusActionUsed).toBe(true);
 await expect(page.getByLabel('Scene combat resources')).toContainText('B');
 // The button remains discoverable and explains why another Hide is needless.
 await hide.click();
 await expect(page.getByText('Already Hidden — no new check needed')).toBeVisible();
 await expect(page.getByRole('button',{name:'Confirm',exact:true})).toBeDisabled();
 await page.screenshot({path:'test-results/rogue-cunning-hide-behind-wall-iphone.png'});
});
test('iPhone locked door cannot be opened or picked without owned Thieves’ Tools',async({page})=>{
 test.setTimeout(90000);
 await fixtureWarehouse(page);
 await provisionFixtureScenario(page,'lock');
 await page.evaluate(async()=>{
  const db=await new Promise<IDBDatabase>((resolve,reject)=>{const r=indexedDB.open('four-keeps-local',1);r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(r.error);});
  const tx=db.transaction('campaigns','readwrite'),store=tx.objectStore('campaigns');
  const all=await new Promise<any[]>(resolve=>{const r=store.getAll();r.onsuccess=()=>resolve(r.result);});
  const c=all[0];c.inventoryLedger.gear=c.inventoryLedger.gear.filter((r:{name:string})=>!r.name.toLowerCase().includes('thieves'));
  store.put(c);await new Promise<void>((resolve,reject)=>{tx.oncomplete=()=>resolve();tx.onerror=()=>reject(tx.error);});db.close();
 });
 await page.reload();await page.getByRole('button',{name:'Campaigns',exact:true}).click();await page.getByRole('button',{name:'Continue Adventure'}).click();
 const board=page.getByRole('grid',{name:'Combat movement grid'});
 await board.locator('[data-battlefield-x="1"][data-battlefield-y="16"]').click();
 await page.getByRole('button',{name:'Confirm Move',exact:true}).click();
 await expect.poll(async()=> (await saved(page)).combat.playerPosition).toEqual({x:1,y:16});
 await board.getByRole('gridcell',{name:'Inspect locked door at 1, 16'}).click();
 const controls=page.getByRole('dialog',{name:'Selected battlefield object'});
 await expect(controls).toContainText('You need Thieves’ Tools');
 await expect(controls.getByRole('button',{name:'Roll Thieves’ Tools (Action)'})).toBeDisabled();
 await expect(controls.getByRole('button',{name:'Open (Free)'})).toHaveCount(0);
 expect((await saved(page)).combat.battlefield.objects.find((o:any)=>o.kind==='door').locked).toBe(true);
});
test('iPhone locked wooden door requires an Action to pick, then a free interaction to open',async({page})=>{
 test.setTimeout(90000);
 await fixtureWarehouse(page);
 await provisionFixtureScenario(page,'lock');
 const board=page.getByRole('grid',{name:'Combat movement grid'});
 await board.scrollIntoViewIfNeeded();
 // The locked loading door is now structurally anchored in the west wall;
 // approach it before exercising lockpicking and free-open action economy.
 await board.locator('[data-battlefield-x="1"][data-battlefield-y="16"]').click();
 await expect(page.getByRole('button',{name:'Confirm Move',exact:true})).toBeVisible();
 await page.getByRole('button',{name:'Confirm Move',exact:true}).click();
 await expect.poll(async()=> (await saved(page)).combat.playerPosition).toEqual({x:1,y:16});
 const target=board.getByRole('gridcell',{name:'Inspect locked door at 1, 16'});
 await expect(target).toBeEnabled();
 await target.click();
 const controls=page.getByRole('dialog',{name:'Selected battlefield object'});
 await expect(controls).toContainText('Locked door');
 await page.evaluate(()=>{const original=crypto.getRandomValues.bind(crypto);crypto.getRandomValues=((a:ArrayBufferView|null)=>{
  if(a instanceof Uint32Array&&a.length===1){a[0]=19;return a;}return original(a);
 }) as typeof crypto.getRandomValues;});
 await expect(controls).toContainText('Dexterity (Sleight of Hand)');
 await expect(controls).toContainText('DC 15');
 await expect(controls.getByRole('button',{name:'Open (Free)'})).toHaveCount(0);
 await controls.getByRole('button',{name:'Roll Thieves’ Tools (Action)'}).click();
 await expect(controls.getByRole('status',{name:'Fixture roll result'})).toContainText('vs DC 15');
 await expect.poll(async()=> (await saved(page)).combat.battlefield.objects.find((o:any)=>o.kind==='door')?.locked).toBe(false);
 await expect(controls).toContainText('Unlocked door');
 expect((await saved(page)).combat.actionUsed).toBe(true);
 expect((await saved(page)).combat.objectInteractionUsed).toBeFalsy();
 await expect(controls.getByRole('button',{name:'Strike object (Action)'})).toBeDisabled();
 await controls.getByRole('button',{name:'Open (Free)'}).click();
 await expect.poll(async()=> (await saved(page)).combat.battlefield.objects.find((o:any)=>o.kind==='door')?.open).toBe(true);
 await expect(board.locator('[data-terrain-art="door-open"]')).toHaveCount(1);
 await board.screenshot({path:'test-results/fixture-locked-open-iphone.png'});
 await page.reload();await page.getByRole('button',{name:'Campaigns',exact:true}).click();await page.getByRole('button',{name:'Continue Adventure'}).click();
 await expect(board.locator('[data-terrain-art="door-open"]')).toHaveCount(1);
 await expect(page.getByLabel('Compact initiative order')).toBeVisible();
});
test('iPhone dagger attack shatters a glass window and removes physical cover',async({page})=>{
 test.setTimeout(90000);
 await fixtureWarehouse(page);
 await provisionFixtureScenario(page,'window');
 const board=page.getByRole('grid',{name:'Combat movement grid'});
 await board.scrollIntoViewIfNeeded();
 const controls=page.getByRole('dialog',{name:'Selected battlefield object'});
 await board.locator('[data-battlefield-x="3"][data-battlefield-y="15"]').click();
 await expect(controls).toContainText('window');
 await page.evaluate(()=>{const original=crypto.getRandomValues.bind(crypto);crypto.getRandomValues=((a:ArrayBufferView|null)=>{
  if(a instanceof Uint32Array&&a.length===1){a[0]=19;return a;}return original(a);
 }) as typeof crypto.getRandomValues;});
 await controls.getByRole('button',{name:'Strike object (Action)'}).click();
 await expect.poll(async()=> (await saved(page)).combat.battlefield.objects.find((o:any)=>o.id==='fragile-pane')?.destroyed).toBe(true);
 const c=await saved(page);expect(c.combat.actionUsed).toBe(true);
 expect(c.combat.battlefield.objects.find((o:any)=>o.id==='fragile-pane').hp).toBe(0);
 await expect(board.locator('[data-terrain-art="window-shattered"]')).toHaveCount(1);
 await board.screenshot({path:'test-results/fixture-glass-shattered-iphone.png'});
 await page.reload();await page.getByRole('button',{name:'Campaigns',exact:true}).click();await page.getByRole('button',{name:'Continue Adventure'}).click();
 await expect(board.locator('[data-terrain-art="window-shattered"]')).toHaveCount(1);
 await expect(page.getByLabel('Scene combat resources')).toBeVisible();
});
for(const scenario of [
 {id:'roadside-bandit',width:32,height:60,label:'roadside'},
 {id:'ruins-goblin-scouts',width:48,height:40,label:'ruins'}
] as const){
 test('iPhone dynamic '+scenario.label+' rectangular battlefield keeps classic controls, camera and save',async({page})=>{
  test.setTimeout(90000);
  await createAndImport(page,'rogue');
  await page.evaluate(()=>{localStorage.setItem('four-keeps-access-code','browser-test-code');localStorage.setItem('four-keeps-dm-mode','on');});
  await page.route('**/api/dm',async route=>{
   const request=route.request().postDataJSON(),shared={worldUpdates:{},newFacts:[]};
   if(request.opening){await route.fulfill({json:{...shared,narration:'The city wakes.'}});return;}
   await route.fulfill({json:{...shared,narration:'Enemies emerge from cover.',
    combatStart:{enemyName:'Ambushers',templateId:scenario.id}}});
  });
  await page.reload();
  await page.getByRole('button',{name:'Campaigns',exact:true}).click();
  await page.getByRole('button',{name:'Continue Adventure'}).click();
  await expect.poll(async()=> (await saved(page))?.journal?.some((entry:any)=>entry.id?.endsWith('-dm-opening'))).toBe(true);
  await page.getByLabel('Message the Dungeon Master').fill('I approach the encounter.');
  await page.getByRole('button',{name:'Send message to Dungeon Master'}).click();
  await expect.poll(async()=>Boolean((await saved(page))?.combat?.classicAdventure)).toBe(true);
  const before=await saved(page);
  expect(before.combat.battlefield).toMatchObject({width:scenario.width,height:scenario.height});
  await page.getByRole('button',{name:'Roll initiative (d20 + DEX)'}).click();
  const board=page.getByRole('grid',{name:'Combat movement grid'});
  await expect.poll(async()=>board.getByRole('gridcell').count()).toBeLessThan(1100);
  await expect(board.locator('[data-terrain-art="floor-'+scenario.label+'"]').first()).toBeVisible();
  await expect(page.getByLabel('Compact initiative order')).toBeVisible();
  await expect(page.getByRole('region',{name:'Tactical battlefield'})).toHaveCount(0);
  const frame=board.locator('..');
  await board.scrollIntoViewIfNeeded();
  await page.screenshot({path:'test-results/dynamic-'+scenario.label+'-iphone.png'});
  await pinchCombatMap(page,'out');
  await expect.poll(async()=>board.getByRole('gridcell').count()).toBeLessThanOrEqual(scenario.width*scenario.height);
  await expect.poll(async()=>frame.evaluate(el=>el.scrollWidth-el.clientWidth)).toBeLessThan(3);
  await expect.poll(async()=>frame.evaluate(el=>el.scrollHeight-el.clientHeight)).toBeLessThan(3);
  await page.screenshot({path:'test-results/dynamic-'+scenario.label+'-fit-iphone.png'});
  await focusCombatPlayer(page);
  await page.reload();
  await page.getByRole('button',{name:'Campaigns',exact:true}).click();
  await page.getByRole('button',{name:'Continue Adventure'}).click();
  await expect(board).toBeVisible();
  expect((await saved(page)).combat.battlefield).toEqual(before.combat.battlefield);
 });
}
test('iPhone existing mapless warehouse rat job reopens in original practice combat without reset',async({page})=>{
 test.setTimeout(90000);
 await createAndImport(page,'rogue');
 await page.evaluate(()=>{localStorage.setItem('four-keeps-access-code','browser-test-code');localStorage.setItem('four-keeps-dm-mode','on');});
 await page.route('**/api/dm',async route=>{
  const request=route.request().postDataJSON(),shared={worldUpdates:{},newFacts:[]};
  if(request.opening){await route.fulfill({json:{...shared,narration:'Dasahi warehouses are ready for investigation.'}});return;}
  await route.fulfill({json:{...shared,narration:'Inside the warehouse behind a pallet stack, the enormous dockside rat sees your shortbow. Combat begins.',
   combatStart:{enemyName:'Giant rat'}}});
 });
 await page.reload();await page.getByRole('button',{name:'Campaigns',exact:true}).click();
 await page.getByRole('button',{name:'Continue Adventure'}).click();
 await expect.poll(async()=> (await saved(page))?.journal?.some((entry:any)=>entry.id?.endsWith('-dm-opening'))).toBe(true);
 await page.getByLabel('Message the Dungeon Master').fill('I move until I see the rat so I can attack.');
 await page.getByRole('button',{name:'Send message to Dungeon Master'}).click();
 await expect.poll(async()=> Boolean((await saved(page))?.combat?.classicAdventure)).toBe(true);
 await expect(page.getByRole('button',{name:'Roll initiative (d20 + DEX)'})).toBeVisible();
 await page.getByRole('button',{name:'Roll initiative (d20 + DEX)'}).click();
 await expect(page.getByLabel('Combat movement grid')).toBeVisible();
 await page.reload();await page.getByRole('button',{name:'Campaigns',exact:true}).click();
 await page.getByRole('button',{name:'Continue Adventure'}).click();
 await expect(page.getByLabel('Compact initiative order')).toBeVisible();
});
test('iPhone practice combat uses original initiative tracker, action economy, and tactical map',async({page})=>{
 test.setTimeout(90000);
 await page.setViewportSize({width:390,height:844});
 await createAndImport(page,'rogue');
 await page.evaluate(()=>{localStorage.setItem('four-keeps-access-code','browser-test-code');localStorage.setItem('four-keeps-dm-mode','on');});
 await page.route('**/api/dm',async route=>{
  const request=route.request().postDataJSON(),shared={worldUpdates:{},newFacts:[]};
  if(request.opening){await route.fulfill({json:{...shared,narration:'Dasahi welcomes you.'}});return;}
  await route.fulfill({json:{...shared,narration:'Two giant rats lunge from warehouse cargo.',
   combatStart:{enemyName:'Warehouse rats',templateId:'warehouse-vermin'}}});
 });
 await page.reload();await page.getByRole('button',{name:'Campaigns',exact:true}).click();
 await page.getByRole('button',{name:'Continue Adventure'}).click();
 await expect.poll(async()=> (await saved(page))?.journal?.some((entry:any)=>entry.id?.endsWith('-dm-opening'))).toBe(true);
 await page.getByLabel('Message the Dungeon Master').fill('I draw my bow as the rats charge.');
 await page.getByRole('button',{name:'Send message to Dungeon Master'}).click();
 await expect.poll(async()=> Boolean((await saved(page))?.combat?.classicAdventure)).toBe(true);
 await expect(page.getByRole('button',{name:'Roll initiative (d20 + DEX)'})).toBeVisible();
 await page.getByRole('button',{name:'Roll initiative (d20 + DEX)'}).click();
 await expect(page.getByLabel('Combat movement grid')).toBeVisible();
 await page.screenshot({path:'/tmp/fk-practice-restored-iphone.png',fullPage:true});
 await expect(page.getByLabel('Compact initiative order')).toBeVisible();
 await expect(page.getByLabel('Scene combat resources')).toBeVisible();
 await page.getByRole('button',{name:'Expand initiative and combat history'}).click();
 await expect(page.getByLabel('Expanded initiative and combat roll history').getByLabel('Initiative order',{exact:true})).toContainText('Nighthawk');
 await page.getByRole('button',{name:'Expand initiative and combat history'}).click();
 await expect.poll(async()=> (await saved(page))?.combat?.order?.length).toBe(3);
 await page.reload();await page.getByRole('button',{name:'Campaigns',exact:true}).click();
 await page.getByRole('button',{name:'Continue Adventure'}).click();
 await expect(page.getByLabel('Compact initiative order')).toBeVisible();
 await expect(page.getByLabel('Combat movement grid')).toBeVisible();
});
test('iPhone tactical combat opens from Adventure, previews movement, runs NPC turns and persists escape' ,async({page})=>{
 test.setTimeout(90000);
 await page.setViewportSize({width:390,height:844});
 await page.addInitScript(()=>{Math.random=()=>0.5;});
 await createAndImport(page,'rogue');
 await page.evaluate(()=>{
  localStorage.setItem('four-keeps-access-code','browser-test-code');
  localStorage.setItem('four-keeps-dm-mode','on');
 });
 const npcTurns:string[]=[];
 await page.route('**/api/dm',async route=>{
  const request=route.request().postDataJSON();
  const shared={worldUpdates:{},newFacts:[]};
  if(request.tacticalTurn){
   const actor=request.gameState.tactical.active;
   npcTurns.push(actor);
   await route.fulfill({json:{...shared,narration:'They take a defensive stance.',tacticalActions:[{kind:'action',actor,action:'Dodge'},{kind:'end',actor}]}});
   return;
  }
  if(request.opening){await route.fulfill({json:{...shared,narration:'You reach a guarded woodland path.'}});return;}
  await route.fulfill({json:{...shared,narration:'The bandit draws steel. The watchguard holds the path.',
   combatStart:{enemyName:'Road bandit',battlefield:{size:8,objective:'Escape through the west exit.',artwork:'forest-ruins-test.svg',
    actors:[{id:'bandit',label:'Road bandit',profile:'bandit',side:'enemies',square:{x:5,y:1}},
     {id:'guard',label:'Watchguard',profile:'guard',side:'allies',square:{x:6,y:5}}],
    starts:[{x:1,y:1},{x:1,y:2}],difficult:[{x:2,y:1}],obstacles:[{x:3,y:3}],exits:[{x:0,y:1}]}}}});
 });
 async function reopen(){
  await page.reload();
  await page.getByRole('button',{name:'Campaigns',exact:true}).click();
  await page.getByRole('button',{name:'Continue Adventure'}).click();
 }
 await reopen();
 await expect.poll(async()=> (await saved(page))?.journal?.some((entry:any)=>entry.id?.endsWith('-dm-opening'))).toBe(true);
 const composer=page.getByLabel('Message the Dungeon Master');
 await composer.fill('I stand my ground when the bandit draws steel.');
 await page.getByRole('button',{name:'Send message to Dungeon Master'}).click();
 const panel=page.getByRole('region',{name:'Tactical battlefield'});
 const map=panel.getByRole('group',{name:'Battle map',exact:true});
 const square=(x:number,y:number)=>map.getByRole('button',{name:new RegExp('^Square '+x+', '+y+'(?:,|$)')});
 await expect(map).toBeVisible();
 await expect(panel.getByRole('button',{name:'Roll initiative'})).toBeEnabled();
 await expect(panel.getByRole('button',{name:'Position 1 · Selected'})).toBeVisible();
 await square(1,1).click();
 await panel.getByRole('button',{name:'Roll initiative'}).click();
 await expect(panel.getByLabel('Initiative order')).toContainText('You:');
 await expect(panel.getByLabel('Combat initiative tracker')).toBeVisible();
 await expect(panel.locator('[data-classic-initiative="true"]')).toHaveCount(1);
 await expect(panel.locator('[data-classic-combat-grid="true"]')).toHaveCount(1);
 const classicBoardY=await panel.locator('[data-classic-combat-grid="true"]').evaluate(element=>element.getBoundingClientRect().top);
 expect(classicBoardY).toBeLessThan(650);
 await expect(panel.getByRole('button',{name:'Attack target'})).toBeVisible();
 await expect(panel.getByRole('button',{name:'Find character or enemies'})).toHaveAttribute('aria-expanded','false');
 await panel.getByRole('button',{name:'Find character or enemies'}).click();
 await expect(panel.getByRole('button',{name:'Find me'})).toBeVisible();
 await expect(panel.getByRole('button',{name:'Show whole map'})).toBeVisible();
 await panel.getByRole('button',{name:'Focus Road bandit 1'}).click();
 await expect(panel.getByLabel('Selected creature details')).toContainText('Road bandit');
 await panel.getByRole('button',{name:'Find me'}).click();
 await expect(panel.getByRole('button',{name:'Confirm move'})).toBeVisible();
 await expect(panel.getByRole('button',{name:'Finish turn'})).toBeVisible();
 const tileWidth=await square(1,1).evaluate(element=>element.getBoundingClientRect().width);
 expect(tileWidth).toBeGreaterThan(30);
 expect(tileWidth).toBeLessThan(52);
 const viewportSize=await panel.getByLabel('Battle map viewport').evaluate(element=>({scrollWidth:element.scrollWidth,clientWidth:element.clientWidth}));
 expect(viewportSize.scrollWidth-viewportSize.clientWidth).toBeLessThanOrEqual(2);
 await page.screenshot({path:'/tmp/fk-classic-combat-iphone.png',fullPage:true});
 await square(2,1).click();
 await expect(panel.getByLabel('Movement preview')).toContainText('10 ft');
 await square(2,1).click();
 await expect.poll(async()=> (await saved(page))?.companionEncounter?.participants?.nighthawk?.x).toBe(2);
 await panel.getByRole('button',{name:'Zoom in'}).click();
 await panel.getByRole('button',{name:'Zoom out'}).click();
 await square(5,1).click();
 await panel.getByLabel('Attack mode').selectOption('thrown');
 await panel.getByRole('button',{name:'Attack',exact:true}).click();
 await expect.poll(async()=> (await saved(page))?.companionEncounter?.phaseThree?.lastRoll?.actor).toBe('nighthawk');
 await panel.getByRole('button',{name:'End turn'}).click();
 await expect.poll(async()=> (await saved(page))?.companionEncounter?.round).toBe(2);
 expect(new Set(npcTurns)).toEqual(new Set(['bandit','guard']));
 await reopen();
 await expect(map).toBeVisible();
 await expect.poll(async()=> (await saved(page))?.companionEncounter?.participants?.nighthawk?.x).toBe(2);
 await expect(page.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth)).resolves.toBe(true);
 await page.screenshot({path:'test-results/iphone-phase-three-combat.png',fullPage:false});
 await square(0,1).click();
 await square(0,1).click();
 await panel.getByRole('button',{name:'Escape',exact:true}).click();
 await expect(panel).toHaveCount(0);
 await expect(composer).toBeVisible();
 await reopen();
 await expect(panel).toHaveCount(0);
 await expect.poll(async()=> (await saved(page))?.companionEncounter?.status).toBe('completed');
 await navigate(page,'Journal');
 await page.getByRole('button',{name:'Bestiary'}).click();
 await expect(page.getByLabel('Bestiary')).toContainText('Bandit');
 await expect(page.getByLabel('Bestiary')).not.toContainText('AC 12');
 await page.reload();
 await page.getByRole('button',{name:'Campaigns',exact:true}).click();
 await page.getByRole('button',{name:'Continue Adventure'}).click();
 await navigate(page,'Journal');
 await page.getByRole('button',{name:'Bestiary'}).click();
 await expect(page.getByLabel('Bestiary')).toContainText('Bandit');
});

test('iPhone completed warehouse fight receives one DM aftermath without a phantom player turn',async({page})=>{
 test.setTimeout(90000);
 await page.setViewportSize({width:390,height:844});
 await createAndImport(page,'rogue');
 await page.evaluate(()=>{
   localStorage.setItem('four-keeps-access-code','browser-test-code');
   localStorage.setItem('four-keeps-dm-mode','on');
 });
 let postCombatCalls=0;
 await page.route('**/api/dm',async route=>{
   const request=route.request().postDataJSON();
   if(request.postCombat){
     postCombatCalls++;
     expect(request.message).toContain('encounter complete');
     await route.fulfill({json:{narration:'The warehouse falls silent. The surviving dockworker gestures toward a loading manifest and waits for your decision.'}});
     return;
   }
   await route.fulfill({json:{narration:'The streets outside the warehouse are busy.',worldUpdates:{},newFacts:[]}});
 });
 // Simulate the persisted result of a previously completed original-engine encounter.
 // The DM should resume the story without forcing the player to repeat combat.
 await page.evaluate(async()=>{
   const db=await new Promise<IDBDatabase>((resolve,reject)=>{
     const r=indexedDB.open('four-keeps-local',1);r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(r.error);
   });
   const tx=db.transaction('campaigns','readwrite'),store=tx.objectStore('campaigns');
   const data=await new Promise<any[]>(resolve=>{const r=store.getAll();r.onsuccess=()=>resolve(r.result);});
   const campaign=data[0];
   campaign.adventureSession={...(campaign.adventureSession??{site:'frontier',characterSource:'campaign-character',visited:[],interactions:[]}),status:'exploring',pendingEncounter:undefined};
   campaign.combat=undefined;
   campaign.postCombatFollowUp=undefined;
   campaign.journal.push({id:'test-victory-recap',kind:'system',createdAt:new Date().toISOString(),text:'A giant rat falls. The shortbow is lowered.'});
   campaign.journal.push({id:'test-victory-handoff',kind:'system',createdAt:new Date().toISOString(),text:'The encounter is won. Exploration resumes; the DM may adjudicate recovered loot and rewards.'});
   store.put(campaign);
   await new Promise<void>((resolve,reject)=>{tx.oncomplete=()=>resolve();tx.onerror=()=>reject(tx.error);});
   db.close();
 });
 await page.reload();
 await page.getByRole('button',{name:'Campaigns',exact:true}).click();
 await page.getByRole('button',{name:'Continue Adventure'}).click();
 await expect.poll(async()=> (await saved(page))?.journal?.filter((entry:any)=>entry.id==='dm-post-combat-legacy-test-victory-handoff').length).toBe(1);
 await expect(page.getByText('The warehouse falls silent.',{exact:false})).toBeVisible();
 await page.screenshot({path:'/tmp/fk-postcombat-iphone.png',fullPage:true});
 const first=await saved(page);
 expect(first.combat).toBeUndefined();
 expect(first.postCombatFollowUp).toBeUndefined();
 expect(first.journal.filter((entry:any)=>entry.kind==='player')).toHaveLength(0);
 expect(postCombatCalls).toBe(1);
 await page.reload();
 await page.getByRole('button',{name:'Campaigns',exact:true}).click();
 await page.getByRole('button',{name:'Continue Adventure'}).click();
 await expect(page.getByText('The warehouse falls silent.',{exact:false})).toBeVisible();
 expect(postCombatCalls).toBe(1);
 await expect(page.getByLabel('Message the Dungeon Master')).toBeEnabled();
});

test('iPhone post-combat DM outage keeps the recap saved and offers an exact retry',async({page})=>{
 test.setTimeout(90000);
 await page.setViewportSize({width:390,height:844});
 await createAndImport(page,'rogue');
 await page.evaluate(()=>{localStorage.setItem('four-keeps-access-code','browser-test-code');localStorage.setItem('four-keeps-dm-mode','on');});
 let followUps=0;
 await page.route('**/api/dm',async route=>{
  const request=route.request().postDataJSON();
  if(request.postCombat){
   followUps++;
   if(followUps===1){await route.fulfill({status:503,json:{error:'The DM is temporarily unavailable.'}});return;}
   await route.fulfill({json:{narration:'The rat is down; the warehouse door opens onto a bustling street. What would you like to do?'}});
   return;
  }
  await route.fulfill({json:{narration:'Welcome to Dasahi.',worldUpdates:{},newFacts:[]}});
 });
 await page.evaluate(async()=>{
  const db=await new Promise<IDBDatabase>((resolve,reject)=>{const r=indexedDB.open('four-keeps-local',1);r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(r.error);});
  const tx=db.transaction('campaigns','readwrite'),store=tx.objectStore('campaigns');
  const data=await new Promise<any[]>(resolve=>{const r=store.getAll();r.onsuccess=()=>resolve(r.result);});
  const item=data[0];
  item.adventureSession={...(item.adventureSession??{site:'frontier',characterSource:'campaign-character',visited:[],interactions:[]}),status:'exploring'};
  item.postCombatFollowUp={id:'warehouse-retry',outcome:'victory',opponent:'Giant rat',recap:'The rat was defeated and the encounter ended.'};
  store.put(item);
  await new Promise<void>((resolve,reject)=>{tx.oncomplete=()=>resolve();tx.onerror=()=>reject(tx.error)});
  db.close();
 });
 await page.reload();
 await page.getByRole('button',{name:'Campaigns',exact:true}).click();
 await page.getByRole('button',{name:'Continue Adventure'}).click();
 await expect.poll(async()=>followUps).toBe(1);
 await expect(page.getByRole('button',{name:'Continue with DM'})).toBeEnabled();
 expect((await saved(page)).postCombatFollowUp.id).toBe('warehouse-retry');
 await page.getByRole('button',{name:'Continue with DM'}).click();
 await expect.poll(async()=> (await saved(page))?.journal?.filter((entry:any)=>entry.id==='dm-post-combat-warehouse-retry').length).toBe(1);
 expect((await saved(page)).postCombatFollowUp).toBeUndefined();
 expect(followUps).toBe(2);
});

test('iPhone completed warehouse contract awards 50 XP once and allows a clear 5 GP payout',async({page})=>{
 test.setTimeout(90000);
 await page.setViewportSize({width:390,height:844});
 await createAndImport(page,'rogue');
 await page.evaluate(async()=>{
  const db=await new Promise<IDBDatabase>((resolve,reject)=>{const r=indexedDB.open('four-keeps-local',1);r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(r.error);});
  const tx=db.transaction('campaigns','readwrite'),store=tx.objectStore('campaigns');
  const all=await new Promise<any[]>(resolve=>{const r=store.getAll();r.onsuccess=()=>resolve(r.result);});
  const c=all[0];
  c.location='Dasahi';
  c.adventureSession={...(c.adventureSession??{site:'frontier',characterSource:'campaign-character',visited:[],interactions:[]}),status:'exploring',pendingEncounter:undefined};
  c.combat=undefined;
  c.postCombatFollowUp=undefined;
  const now=new Date().toISOString();
  c.journal.push({id:'warehouse-open',kind:'system',text:'Encounter opened in the original practice-combat interface. Giant Rat and Giant Rat are present.',createdAt:now});
  c.journal.push({id:'warehouse-victory',kind:'system',text:'The encounter is won. Exploration resumes; the DM may adjudicate recovered loot and rewards.',createdAt:now});
  c.journal.push({id:'harl-dialogue',kind:'dm',text:'Harl Mesk frowns at your request for fifty gold.',createdAt:now});
  store.put(c);
  await new Promise<void>((resolve,reject)=>{tx.oncomplete=()=>resolve();tx.onerror=()=>reject(tx.error);});db.close();
 });
 await page.reload();
 await page.getByRole('button',{name:'Campaigns',exact:true}).click();
 await page.getByRole('button',{name:'Continue Adventure'}).click();
 await expect.poll(async()=> (await saved(page))?.xp).toBe(50);
 await expect(page.getByLabel('Earned quest rewards')).toContainText('Harl Mesk · 5 GP owed');
 await expect(page.getByRole('button',{name:'Collect 5 GP'})).toBeVisible();
 const before=await saved(page);
 const startingGold=before.inventoryLedger?.currency.GP??0;
 expect(before.xpAwards.filter((award:any)=>award.id==='classic-encounter-warehouse-victory')).toHaveLength(1);
 await page.screenshot({path:'/tmp/fk-warehouse-rewards-iphone.png',fullPage:true});
 await page.getByRole('button',{name:'Collect 5 GP'}).click();
 await expect.poll(async()=> (await saved(page))?.inventoryLedger?.currency.GP).toBe(startingGold+5);
 await expect(page.getByLabel('Earned quest rewards')).toHaveCount(0);
 await page.reload();
 await page.getByRole('button',{name:'Campaigns',exact:true}).click();
 await page.getByRole('button',{name:'Continue Adventure'}).click();
 const again=await saved(page);
 expect(again.xp).toBe(50);
 expect(again.inventoryLedger.currency.GP).toBe(startingGold+5);
 expect(again.questPayouts.filter((p:any)=>p.status==='collected')).toHaveLength(1);
 expect(again.xpAwards.filter((award:any)=>award.id==='classic-encounter-warehouse-victory')).toHaveLength(1);
});


test('iPhone DM presents a persistent exploration map inside conversation and keeps it for matching combat',async({page})=>{
 test.setTimeout(100000);
 await createAndImport(page,'rogue');
 await page.evaluate(()=>{localStorage.setItem('four-keeps-access-code','browser-test-code');localStorage.setItem('four-keeps-dm-mode','on');});
 let messages:string[]=[];
 await page.route('**/api/dm',async route=>{
  const request=route.request().postDataJSON(),message=String(request.message??'');
  const shared={worldUpdates:{},newFacts:[]};
  if(request.opening){await route.fulfill({json:{...shared,narration:'The waterfront of Dasahi comes alive around you.'}});return;}
  messages.push(message);
  const sceneAction=message.includes('enter the warehouse')?{type:'show',id:'test-warehouse',title:'Dockside Warehouse',templateId:'warehouse-vermin'}:null;
  const combatStart=message.includes('I attack the rat')?{enemyName:'Giant Rat',templateId:'warehouse-vermin'}:null;
  await route.fulfill({json:{...shared,narration:combatStart?'The rat lunges. Roll initiative.':'The warehouse is quiet except for dripping water.',
   sceneAction,combatStart}});
 });
 await page.reload();await page.getByRole('button',{name:'Campaigns',exact:true}).click();
 await page.getByRole('button',{name:'Continue Adventure'}).click();
 await expect.poll(async()=> (await saved(page))?.journal?.some((entry:any)=>entry.id?.endsWith('-dm-opening'))).toBe(true);
 await page.getByLabel('Message the Dungeon Master').fill('I enter the warehouse and look around.');
 await page.getByRole('button',{name:'Send message to Dungeon Master'}).click();
 const scene=page.getByLabel('DM scene map');
 await expect(scene).toBeVisible();
 await expect(scene.getByRole('grid',{name:'DM-presented exploration map'})).toBeVisible();
 await expect(scene).toContainText('Dockside Warehouse');
 await scene.scrollIntoViewIfNeeded();
 await page.screenshot({path:'test-results/conversational-exploration-scene.png'});
 const first=await saved(page);
 expect(first.explorationScene.visible).toBe(true);
 expect(first.combat).toBeUndefined();
 expect(first.explorationScene.battlefield.objects.length).toBeGreaterThan(0);
 await scene.getByRole('button',{name:'Fit scene map'}).click();
 const target=scene.getByRole('gridcell',{name:/Inspect .* at \d+, \d+/}).first();
 await target.click();
 await expect(scene.getByLabel('Selected exploration object')).toBeVisible();
 await scene.getByRole('button',{name:'Ask DM'}).click();
 await expect(page.getByLabel('Message the Dungeon Master')).toHaveValue(/I want to inspect/);
 await page.getByRole('button',{name:'Send message to Dungeon Master'}).click();
 await expect(scene).toBeVisible();
 await expect.poll(()=>messages.some(message=>message.startsWith('I want to inspect'))).toBe(true);
 await expect.poll(async()=>{const c=await saved(page);return !c?.pendingAdventureAction&&c?.journal?.filter((e:any)=>e.kind==='dm').length>=3;}).toBe(true);
 await page.reload();await page.getByRole('button',{name:'Campaigns',exact:true}).click();
 await page.getByRole('button',{name:'Continue Adventure'}).click();
 await expect(scene).toBeVisible();
 expect((await saved(page)).explorationScene.battlefield).toEqual(first.explorationScene.battlefield);
 await page.getByLabel('Message the Dungeon Master').fill('I attack the rat!');
 await page.getByRole('button',{name:'Send message to Dungeon Master'}).click();
 await expect.poll(async()=>{const c=await saved(page);return Boolean(c?.combat?.battlefield??c?.adventureSession?.pendingEncounter?.scenario?.battlefield);}).toBe(true);
 await expect(page.getByRole('button',{name:'Roll initiative (d20 + DEX)'})).toBeVisible({timeout:15000});
 const fighting=await saved(page);
 expect(fighting.combat?.battlefield??fighting.adventureSession?.pendingEncounter?.scenario?.battlefield).toEqual(first.explorationScene.battlefield);
});


test('iPhone conversation moves on verified geometry and discovers and disarms scene features through DM checks',async({page})=>{
 test.setTimeout(130000);
 await createAndImport(page,'rogue');
 // An explicitly owned tool is required by both DM check request and client binding.
 await page.evaluate(async()=>{
  const db=await new Promise<IDBDatabase>((resolve,reject)=>{const r=indexedDB.open('four-keeps-local',1);r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(r.error);});
  const tx=db.transaction('campaigns','readwrite'),store=tx.objectStore('campaigns');
  const list=await new Promise<any[]>(resolve=>{const r=store.getAll();r.onsuccess=()=>resolve(r.result);});
  const c=list[0],ledger=c.inventoryLedger??{currency:{CP:0,SP:0,EP:0,GP:0,PP:0},gear:[]};
  if(!ledger.gear.some((g:any)=>g.name==='Thieves’ Tools'&&g.quantity>0))ledger.gear.push({name:'Thieves’ Tools',quantity:1});
  c.inventoryLedger=ledger;store.put(c);
  await new Promise<void>((resolve,reject)=>{tx.oncomplete=()=>resolve();tx.onerror=()=>reject(tx.error);});db.close();
 });
 await page.evaluate(()=>{localStorage.setItem('four-keeps-access-code','browser-test-code');localStorage.setItem('four-keeps-dm-mode','on');});
 const requests:string[]=[];
 await page.route('**/api/dm',async route=>{
  const body=route.request().postDataJSON(),message=String(body.message??'');
  const shared={newFacts:[],worldUpdates:{}};
  if(body.opening){await route.fulfill({json:{...shared,narration:'The docks of Dasahi are busy.'}});return;}
  if(body.checkToken){
   const dice=body.dice;
   await route.fulfill({json:{...shared,narration:'The check is resolved. You make careful progress.',
    checkResult:{skill:body.checkToken==='clue-token'?'Investigation':body.checkToken==='trap-token'?'Perception':'Sleight of Hand',
    tool:body.checkToken==='disarm-token'?'Thieves’ Tools':undefined,dice,kept:dice[0],modifier:20,total:dice[0]+20,success:true}}});
   return;
  }
  requests.push(message);
  const sceneId='mapped-cellar';
  const action=message.startsWith('I enter the cellar')?{type:'show',id:sceneId,title:'The Locked Cellar',
   battlefield:{width:8,height:6,objects:[{id:'supply-crate',kind:'crate',x:5,y:3,width:1,height:1}]},
   features:[{id:'ledger',kind:'clue',label:'Hidden ledger',position:{x:2,y:1},dc:15,skill:'Investigation'},
     {id:'tripwire',kind:'trap',label:'Fine tripwire',position:{x:2,y:0},dc:15,skill:'Perception'}]}:
    message.startsWith('I move to square')?{type:'move',id:sceneId,x:1,y:0}:
    message.startsWith('I leave the cellar')?{type:'hide'}:null;
  const checkRequest=message.startsWith('I search the desk')?
     {skill:'Investigation',mode:'normal',reason:'Search the desk',token:'clue-token',sceneCheck:{sceneId,featureId:'ledger',goal:'discover'}}:
    message.startsWith('I check the floor')?
     {skill:'Perception',mode:'normal',reason:'Look for hazards',token:'trap-token',sceneCheck:{sceneId,featureId:'tripwire',goal:'discover'}}:
    message.startsWith('I disarm')?
     {skill:'Sleight of Hand',tool:'Thieves’ Tools',mode:'normal',reason:'Disarm trap',token:'disarm-token',
      sceneCheck:{sceneId,featureId:'tripwire',goal:'disarm'}}:null;
  await route.fulfill({json:{...shared,narration:'The Dungeon Master describes what you can perceive.',sceneAction:action,checkRequest}});
 });
 await page.reload();await page.getByRole('button',{name:'Campaigns',exact:true}).click();
 await page.getByRole('button',{name:'Continue Adventure'}).click();
 await expect.poll(async()=> (await saved(page))?.journal?.some((j:any)=>j.id?.endsWith('-dm-opening'))).toBe(true);
 async function say(message:string){
  const input=page.getByLabel('Message the Dungeon Master');
  await input.fill(message);await page.getByRole('button',{name:'Send message to Dungeon Master'}).click();
 }
 await say('I enter the cellar cautiously.');
 const scene=page.getByLabel('DM scene map');
 await expect(scene).toBeVisible();
 const c0=await saved(page);
 expect(c0.explorationScene.features.every((f:any)=>f.discovered===false)).toBe(true);
 expect(await scene.getByRole('gridcell',{name:/Examine (clue|trap)/}).count()).toBe(0);
 await scene.getByRole('gridcell',{name:'Explore square 2, 1'}).click();
 await scene.getByRole('button',{name:'Ask DM to move'}).click();
 await expect(page.getByLabel('Message the Dungeon Master')).toHaveValue(/I move to square 2, 1/);
 await page.getByRole('button',{name:'Send message to Dungeon Master'}).click();
 await expect.poll(async()=> (await saved(page))?.explorationScene?.playerPosition).toEqual({x:1,y:0});
 await say('I search the desk for hidden writing.');
 await expect(page.getByRole('button',{name:'Roll Investigation'})).toBeVisible();
 expect((await saved(page)).explorationScene.features[0].discovered).toBe(false);
 await page.getByRole('button',{name:'Roll Investigation'}).click();
 await expect.poll(async()=> (await saved(page))?.explorationScene?.features?.[0]?.discovered).toBe(true);
 await expect(scene.getByRole('gridcell',{name:'Examine clue Hidden ledger'})).toBeVisible();
 await say('I check the floor for a trap.');
 await expect(page.getByRole('button',{name:'Roll Perception'})).toBeVisible();
 await page.getByRole('button',{name:'Roll Perception'}).click();
 await expect.poll(async()=> (await saved(page))?.explorationScene?.features?.[1]?.discovered).toBe(true);
 expect((await saved(page)).explorationScene.features[1].disarmed).toBeUndefined();
 await say('I disarm the fine tripwire using my Thieves’ Tools.');
 await expect(page.getByRole('button',{name:'Roll Sleight of Hand'})).toBeVisible();
 await page.getByRole('button',{name:'Roll Sleight of Hand'}).click();
 await expect.poll(async()=> (await saved(page))?.explorationScene?.features?.[1]?.disarmed).toBe(true);
 await scene.getByRole('gridcell',{name:'Examine trap Fine tripwire'}).click();
 await expect(scene.getByLabel('Selected exploration square')).toContainText('Disarmed trap');
 await expect(scene.getByRole('button',{name:'Ask DM about feature'})).toBeVisible();
 await scene.scrollIntoViewIfNeeded();
 await page.screenshot({path:'test-results/conversational-scene-checks.png'});
 await page.reload();await page.getByRole('button',{name:'Campaigns',exact:true}).click();
 await page.getByRole('button',{name:'Continue Adventure'}).click();
 const persisted=await saved(page);
 expect(persisted.explorationScene.playerPosition).toEqual({x:1,y:0});
 expect(persisted.explorationScene.features.map((f:any)=>f.discovered)).toEqual([true,true]);
 expect(persisted.explorationScene.features[1].disarmed).toBe(true);
 expect(requests.some(m=>m.includes('search the desk'))).toBe(true);
});


test('iPhone mapped travel stops at an armed trap, saves damage and resumes after the saving throw',async({page})=>{
 test.setTimeout(115000);
 await createAndImport(page,'rogue');
 await page.evaluate(()=>{localStorage.setItem('four-keeps-access-code','browser-test-code');localStorage.setItem('four-keeps-dm-mode','on');});
 await page.route('**/api/dm',async route=>{
  const request=route.request().postDataJSON(),message=String(request.message??'');
  const shared={newFacts:[],worldUpdates:{}};
  if(request.opening){await route.fulfill({json:{...shared,narration:'The town is quiet.'}});return;}
  const sceneId='trapped-passage';
  const sceneAction=message.includes('enter the passage')?
   {type:'show',id:sceneId,title:'Old Passage',battlefield:{width:7,height:1,objects:[]},
    features:[{id:'floor-spikes',kind:'trap',label:'Spiked floor plate',position:{x:3,y:0},
     dc:15,skill:'Perception',trapEffect:{saveAbility:'dex',saveDC:15,damageDice:'2d4',damageType:'piercing',onSave:'half'}}]}:
   /(?:walk|continue) to the exit/.test(message)?{type:'move',id:sceneId,x:6,y:0}:null;
  await route.fulfill({json:{...shared,sceneAction,narration:'You proceed cautiously through the old passage.'}});
 });
 await page.reload();await page.getByRole('button',{name:'Campaigns',exact:true}).click();
 await page.getByRole('button',{name:'Continue Adventure'}).click();
 await expect.poll(async()=> (await saved(page))?.journal?.some((j:any)=>j.id?.endsWith('-dm-opening'))).toBe(true);
 async function say(message:string){
  await page.getByLabel('Message the Dungeon Master').fill(message);
  await page.getByRole('button',{name:'Send message to Dungeon Master'}).click();
 }
 await say('I enter the passage carefully.');
 await expect(page.getByLabel('DM scene map')).toBeVisible();
 const initial=await saved(page),originalHp=initial.character.currentHitPoints;
 // Max 2d4 = 8 damage: this journey tests resuming movement while alive, not the separate 0-HP rules.
 expect(originalHp).toBeGreaterThan(8);
 expect(initial.explorationScene.features[0].discovered).toBe(false);
 await say('I walk to the exit.');
 await expect.poll(async()=> (await saved(page))?.pendingTrapSave?.stage).toBe('hazard');
 const trapped=await saved(page);
 expect(trapped.explorationScene.playerPosition).toEqual({x:3,y:0});
 expect(trapped.explorationScene.features[0]).toMatchObject({triggered:true,discovered:true});
 expect(trapped.character.currentHitPoints).toBe(originalHp);
 const prompt=page.getByRole('group',{name:'Triggered trap saving throw'});
 await expect(prompt).toContainText('Dexterity saving throw');
 await expect(page.getByLabel('DM scene map').getByRole('gridcell',{name:'Examine trap Spiked floor plate'})).toBeVisible();
 await expect(prompt.getByRole('button',{name:'Roll saving throw'})).toBeVisible();
 await prompt.scrollIntoViewIfNeeded();
 await page.screenshot({path:'test-results/triggered-trap-before-saving-iphone.png'});
 await say('I continue to the exit.');
 expect((await saved(page)).pendingTrapSave?.stage).toBe('hazard');
 expect((await saved(page)).explorationScene.playerPosition).toEqual({x:3,y:0});
 // Further travel is blocked until the dice are resolved, even if narration suggests otherwise.
 await prompt.getByRole('button',{name:'Roll saving throw'}).click();
 await expect.poll(async()=> (await saved(page))?.pendingTrapSave).toBeUndefined();
 const resolved=await saved(page);
 expect(resolved.character.currentHitPoints).toBeLessThan(originalHp); // 2d6, save halves damage: at least 1
 expect(resolved.journal.some((j:any)=>j.id==='trap-hazard-trapped-passage-floor-spikes')).toBe(true);
 await say('I continue to the exit.');
 await expect.poll(async()=> (await saved(page))?.explorationScene?.playerPosition).toEqual({x:6,y:0});
 expect((await saved(page)).pendingTrapSave).toBeUndefined();
 await page.reload();await page.getByRole('button',{name:'Campaigns',exact:true}).click();
 await page.getByRole('button',{name:'Continue Adventure'}).click();
 const again=await saved(page);
 expect(again.character.currentHitPoints).toEqual(resolved.character.currentHitPoints);
 expect(again.explorationScene.features[0].triggered).toBe(true);
 expect(again.explorationScene.playerPosition).toEqual({x:6,y:0});
});


test('iPhone clue-gated mechanism unlocks a trapped door with saved consequences',async({page})=>{
 test.setTimeout(130000);
 await createAndImport(page,'rogue');
 await page.evaluate(()=>{localStorage.setItem('four-keeps-access-code','browser-test-code');localStorage.setItem('four-keeps-dm-mode','on');});
 await page.route('**/api/dm',async route=>{
  const body=route.request().postDataJSON(),message=String(body.message??'');
  const shared={newFacts:[],worldUpdates:{}};
  if(body.opening){await route.fulfill({json:{...shared,narration:'A path leads toward an old workshop.'}});return;}
  if(body.checkToken){const dice=body.dice;await route.fulfill({json:{...shared,narration:'You decipher the runes correctly.',
   checkResult:{skill:'Investigation',dice,kept:dice[0],modifier:20,total:dice[0]+20,success:true}}});return;}
  const sceneId='clockwork-workshop';
  const sceneAction=message.startsWith('I enter the workshop')?
   {type:'show',id:sceneId,title:'Clockwork Workshop',battlefield:{width:8,height:3,
      objects:[{id:'bronze-door',kind:'door',x:5,y:1,width:1,height:1,locked:true,lockDC:15}]},
    features:[
     {id:'rune-key',kind:'clue',label:'Runic sequence',position:{x:1,y:1},dc:15,skill:'Investigation'},
     {id:'brass-wheel',kind:'mechanism',label:'Brass wheel',position:{x:1,y:0},dc:10,skill:'Investigation',
      linkedObjectId:'bronze-door',requiresFeatureId:'rune-key'},
     {id:'hinge-needle',kind:'trap',label:'Hinge needle',position:{x:5,y:1},dc:15,skill:'Perception',
      targetObjectId:'bronze-door',trapEffect:{saveAbility:'dex',saveDC:15,damageDice:'1d6',damageType:'poison',onSave:'half'}}
    ]}:
   message.startsWith('I pull the Brass wheel')?
    {type:'activate',id:sceneId,featureId:'brass-wheel'}:
   message.startsWith('I move to square')?
    {type:'move',id:sceneId,x:4,y:0}:
   message.startsWith('I open the door')?
    {type:'open',id:sceneId,objectId:'bronze-door'}:null;
  const checkRequest=message.startsWith('I investigate the runes')?
    {skill:'Investigation',mode:'normal',reason:'Study the runic sequence',token:'rune-token',
     sceneCheck:{sceneId,featureId:'rune-key',goal:'discover'}}:null;
  await route.fulfill({json:{...shared,narration:'The workshop mechanism responds to your actions.',sceneAction,checkRequest}});
 });
 await page.reload();await page.getByRole('button',{name:'Campaigns',exact:true}).click();
 await page.getByRole('button',{name:'Continue Adventure'}).click();
 await expect.poll(async()=>(await saved(page))?.journal?.some((e:any)=>e.id?.endsWith('-dm-opening'))).toBe(true);
 async function say(message:string){await page.getByLabel('Message the Dungeon Master').fill(message);
  await page.getByRole('button',{name:'Send message to Dungeon Master'}).click();}
 await say('I enter the workshop carefully.');
 const scene=page.getByLabel('DM scene map');await expect(scene).toBeVisible();
 const first=await saved(page);
 expect(first.explorationScene.features.map((f:any)=>f.discovered)).toEqual([false,true,false]);
 await scene.getByRole('gridcell',{name:'Examine mechanism Brass wheel'}).click();
 await expect(scene.getByRole('button',{name:'Use mechanism'})).toBeVisible();
 await say('I investigate the runes on the wall.');
 await expect(page.getByRole('button',{name:'Roll Investigation'})).toBeVisible();
 await page.getByRole('button',{name:'Roll Investigation'}).click();
 await expect.poll(async()=> (await saved(page))?.explorationScene?.features?.[0]?.discovered).toBe(true);
 await scene.getByRole('gridcell',{name:'Examine mechanism Brass wheel'}).click();
 await scene.getByRole('button',{name:'Use mechanism'}).click();
 await expect(page.getByLabel('Message the Dungeon Master')).toHaveValue(/I pull the Brass wheel/);
 await page.getByRole('button',{name:'Send message to Dungeon Master'}).click();
 await expect.poll(async()=>(await saved(page))?.explorationScene?.features?.[1]?.activated).toBe(true);
 expect((await saved(page)).explorationScene.battlefield.objects[0]).toMatchObject({locked:false});
 await scene.getByRole('gridcell',{name:'Explore square 5, 1'}).click();
 await scene.getByRole('button',{name:'Ask DM to move'}).click();
 await page.getByRole('button',{name:'Send message to Dungeon Master'}).click();
 await expect.poll(async()=>(await saved(page))?.explorationScene?.playerPosition).toEqual({x:4,y:0});
 await scene.getByRole('gridcell',{name:'Inspect door at 6, 2'}).click();
 await scene.getByRole('button',{name:'Open'}).click();
 await page.getByRole('button',{name:'Send message to Dungeon Master'}).click();
 await expect.poll(async()=>(await saved(page))?.pendingTrapSave?.featureId).toBe('hinge-needle');
 const sprung=await saved(page);
 expect(sprung.explorationScene.battlefield.objects[0].open).not.toBe(true);
 expect(sprung.explorationScene.features[2]).toMatchObject({triggered:true,discovered:true});
 const trap=page.getByRole('group',{name:'Triggered trap saving throw'});
 await expect(trap.getByRole('button',{name:'Roll saving throw'})).toBeVisible();
 await page.screenshot({path:'test-results/clockwork-door-trap-iphone.png'});
 await trap.getByRole('button',{name:'Roll saving throw'}).click();
 await expect.poll(async()=>(await saved(page))?.pendingTrapSave).toBeUndefined();
 await say('I open the door bronze-door.');
 await expect.poll(async()=>(await saved(page))?.explorationScene?.battlefield?.objects?.[0]?.open).toBe(true);
 await page.reload();await page.getByRole('button',{name:'Campaigns',exact:true}).click();
 await page.getByRole('button',{name:'Continue Adventure'}).click();
 const persisted=await saved(page);
 expect(persisted.explorationScene.features.map((f:any)=>[f.discovered,f.activated??false,f.triggered??false]))
  .toEqual([[true,false,false],[true,true,false],[true,false,true]]);
 expect(persisted.explorationScene.battlefield.objects[0]).toMatchObject({locked:false,open:true});
});

test('iPhone failed disarm triggers a persisted trap once and requires a saving throw',async({page})=>{
 test.setTimeout(110000);
 await createAndImport(page,'rogue');
 // Give the imported rogue the tool through its actual inventory ledger, not a mocked rule shortcut.
 await page.evaluate(async()=>{
  const db=await new Promise<IDBDatabase>((resolve,reject)=>{const r=indexedDB.open('four-keeps-local',1);
   r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(r.error);});
  const tx=db.transaction('campaigns','readwrite'),store=tx.objectStore('campaigns');
  const list=await new Promise<any[]>(resolve=>{const r=store.getAll();r.onsuccess=()=>resolve(r.result);});
  const c=list[0],ledger=c.inventoryLedger??{currency:{CP:0,SP:0,EP:0,GP:0,PP:0},gear:[]};
  if(!ledger.gear.some((g:any)=>g.name==='Thieves’ Tools'&&g.quantity>0))ledger.gear.push({name:'Thieves’ Tools',quantity:1});
  c.inventoryLedger=ledger;store.put(c);
  await new Promise<void>((resolve,reject)=>{tx.oncomplete=()=>resolve();tx.onerror=()=>reject(tx.error);});db.close();
 });
 await page.evaluate(()=>{localStorage.setItem('four-keeps-access-code','browser-test-code');localStorage.setItem('four-keeps-dm-mode','on');});
 await page.route('**/api/dm',async route=>{
  const body=route.request().postDataJSON(),message=String(body.message??'');
  const shared={newFacts:[],worldUpdates:{}};
  if(body.opening){await route.fulfill({json:{...shared,narration:'A stone alcove waits.'}});return;}
  if(body.checkToken){const dice=body.dice,failed=body.checkToken==='fail-disarm';
   await route.fulfill({json:{...shared,narration:failed?'The delicate mechanism springs!':'You find the small mechanism.',
   checkResult:{skill:failed?'Sleight of Hand':'Perception',tool:failed?'Thieves’ Tools':undefined,
    dice,kept:dice[0],modifier:failed?0:20,total:dice[0]+(failed?0:20),success:!failed}}});
   return;}
  const sceneId='alcove-failure';
  const sceneAction=message.startsWith('I enter the alcove')?
   {type:'show',id:sceneId,title:'Stone Alcove',battlefield:{width:5,height:2,objects:[]},
    features:[{id:'needle',kind:'trap',label:'Spring needle',position:{x:1,y:0},dc:15,skill:'Perception',
     trapEffect:{saveAbility:'dex',saveDC:15,damageDice:'1d4',damageType:'piercing',onSave:'none'}}]}:null;
  const checkRequest=message.startsWith('I search the floor')?
   {skill:'Perception',mode:'normal',reason:'Check for a trap',token:'find-needle',
    sceneCheck:{sceneId,featureId:'needle',goal:'discover'}}:
    message.startsWith('I disarm the Spring needle')?
   {skill:'Sleight of Hand',tool:'Thieves’ Tools',mode:'normal',reason:'Disarm the needle',token:'fail-disarm',
    sceneCheck:{sceneId,featureId:'needle',goal:'disarm'}}:null;
  await route.fulfill({json:{...shared,narration:'You examine the alcove.',sceneAction,checkRequest}});
 });
 await page.reload();await page.getByRole('button',{name:'Campaigns',exact:true}).click();
 await page.getByRole('button',{name:'Continue Adventure'}).click();
 await expect.poll(async()=>(await saved(page))?.journal?.some((e:any)=>e.id?.endsWith('-dm-opening'))).toBe(true);
 async function say(message:string){await page.getByLabel('Message the Dungeon Master').fill(message);
  await page.getByRole('button',{name:'Send message to Dungeon Master'}).click();}
 await say('I enter the alcove.');
 await expect(page.getByLabel('DM scene map')).toBeVisible();
 await say('I search the floor for traps.');
 await expect(page.getByRole('button',{name:'Roll Perception'})).toBeVisible();
 await page.getByRole('button',{name:'Roll Perception'}).click();
 await expect.poll(async()=>(await saved(page))?.explorationScene?.features?.[0]?.discovered).toBe(true);
 const originalHp=(await saved(page)).character.currentHitPoints;
 await say('I disarm the Spring needle using my Thieves’ Tools.');
 await expect(page.getByRole('button',{name:'Roll Sleight of Hand'})).toBeVisible();
 await page.getByRole('button',{name:'Roll Sleight of Hand'}).click();
 await expect.poll(async()=>(await saved(page))?.pendingTrapSave?.featureId).toBe('needle');
 const triggered=await saved(page);
 expect(triggered.explorationScene.features[0]).toMatchObject({triggered:true,disarmed:undefined});
 expect(triggered.character.currentHitPoints).toBe(originalHp);
 await page.getByRole('group',{name:'Triggered trap saving throw'}).getByRole('button',{name:'Roll saving throw'}).click();
 await expect.poll(async()=>(await saved(page))?.pendingTrapSave).toBeUndefined();
 const concluded=await saved(page);
 expect(concluded.journal.filter((e:any)=>e.id==='trap-disarm-alcove-failure-needle')).toHaveLength(1);
 await page.reload();await page.getByRole('button',{name:'Campaigns',exact:true}).click();
 await page.getByRole('button',{name:'Continue Adventure'}).click();
 const again=await saved(page);
 expect(again.explorationScene.features[0]).toMatchObject({triggered:true});
 expect(again.journal.filter((e:any)=>e.id==='trap-disarm-alcove-failure-needle')).toHaveLength(1);
 expect(again.pendingTrapSave).toBeUndefined();
});


test('iPhone pushing a crate updates persistent physical exploration geometry',async({page})=>{
 test.setTimeout(100000);
 await createAndImport(page,'rogue');
 await page.evaluate(()=>{localStorage.setItem('four-keeps-access-code','browser-test-code');localStorage.setItem('four-keeps-dm-mode','on');});
 await page.route('**/api/dm',async route=>{
  const body=route.request().postDataJSON(),message=String(body.message??'');
  const shared={newFacts:[],worldUpdates:{}};
  if(body.opening){await route.fulfill({json:{...shared,narration:'You approach the pantry.'}});return;}
  const sceneAction=message.startsWith('I enter the pantry')?
   {type:'show',id:'crate-pantry',title:'Pantry',battlefield:{width:5,height:3,
     objects:[{id:'spare-crate',kind:'crate',x:1,y:0,width:1,height:1}]}}:
   message.startsWith('I push the crate spare-crate one square south')?
    {type:'shift',id:'crate-pantry',objectId:'spare-crate',x:1,y:1}:null;
  await route.fulfill({json:{...shared,narration:'The crate scrapes along the stone floor.',sceneAction}});
 });
 await page.reload();await page.getByRole('button',{name:'Campaigns',exact:true}).click();
 await page.getByRole('button',{name:'Continue Adventure'}).click();
 await expect.poll(async()=>(await saved(page))?.journal?.some((e:any)=>e.id?.endsWith('-dm-opening'))).toBe(true);
 await page.getByLabel('Message the Dungeon Master').fill('I enter the pantry.');
 await page.getByRole('button',{name:'Send message to Dungeon Master'}).click();
 const map=page.getByLabel('DM scene map');await expect(map).toBeVisible();
 await expect(map.getByTestId('exploration-scene-map-frame')).toHaveCSS('height','156px');
 await map.getByRole('gridcell',{name:'Inspect crate at 2, 1'}).click();
 await expect(map.getByRole('button',{name:'Push crate south'})).toBeVisible();
 await map.getByRole('button',{name:'Push crate south'}).click();
 await expect(page.getByLabel('Message the Dungeon Master')).toHaveValue(/one square south/);
 await page.getByRole('button',{name:'Send message to Dungeon Master'}).click();
 await expect.poll(async()=>(await saved(page))?.explorationScene?.battlefield?.objects?.[0]?.y).toBe(1);
 await expect(map.getByRole('gridcell',{name:'Inspect crate at 2, 2'})).toBeVisible();
 await map.scrollIntoViewIfNeeded();
 await page.screenshot({path:'test-results/scene-movable-crate-iphone.png'});
 await page.reload();await page.getByRole('button',{name:'Campaigns',exact:true}).click();
 await page.getByRole('button',{name:'Continue Adventure'}).click();
 expect((await saved(page)).explorationScene.battlefield.objects[0]).toMatchObject({x:1,y:1});
});


test('iPhone sealed lockpicking check unlocks a door and persists it without bypassing opening',async({page})=>{
 test.setTimeout(110000);
 await createAndImport(page,'rogue');
 await page.evaluate(async()=>{
  const db=await new Promise<IDBDatabase>((resolve,reject)=>{const r=indexedDB.open('four-keeps-local',1);
   r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(r.error);});
  const tx=db.transaction('campaigns','readwrite'),store=tx.objectStore('campaigns');
  const list=await new Promise<any[]>(resolve=>{const r=store.getAll();r.onsuccess=()=>resolve(r.result);});
  const c=list[0],ledger=c.inventoryLedger??{currency:{CP:0,SP:0,EP:0,GP:0,PP:0},gear:[]};
  if(!ledger.gear.some((g:any)=>g.name==='Thieves’ Tools'&&g.quantity>0))ledger.gear.push({name:'Thieves’ Tools',quantity:1});
  c.inventoryLedger=ledger;store.put(c);
  await new Promise<void>((resolve,reject)=>{tx.oncomplete=()=>resolve();tx.onerror=()=>reject(tx.error);});db.close();
 });
 await page.evaluate(()=>{localStorage.setItem('four-keeps-access-code','browser-test-code');localStorage.setItem('four-keeps-dm-mode','on');});
 await page.route('**/api/dm',async route=>{
  const body=route.request().postDataJSON(),message=String(body.message??'');
  const shared={newFacts:[],worldUpdates:{}};
  if(body.opening){await route.fulfill({json:{...shared,narration:'The cellar is nearby.'}});return;}
  if(body.checkToken){const dice=body.dice;await route.fulfill({json:{...shared,
    narration:'The tumblers click into place.',
    checkResult:{skill:'Sleight of Hand',tool:'Thieves’ Tools',dice,kept:dice[0],
      modifier:20,total:dice[0]+20,success:true}}});return;}
  const sceneId='locked-cellar';
  const sceneAction=message.startsWith('I enter the locked cellar')?
    {type:'show',id:sceneId,title:'Locked Cellar',battlefield:{width:4,height:2,
      objects:[{id:'small-door',kind:'door',x:1,y:0,width:1,height:1,locked:true,lockDC:15}]}}:
    message.startsWith('I open the door small-door')?
    {type:'open',id:sceneId,objectId:'small-door'}:null;
  const checkRequest=message.startsWith('I use my Thieves’ Tools to pick')?
    {skill:'Sleight of Hand',tool:'Thieves’ Tools',mode:'normal',reason:'Pick the cellar lock',
     token:'sealed-cellar-lock',sceneCheck:{sceneId,featureId:'small-door',goal:'unlock'}}:null;
  await route.fulfill({json:{...shared,sceneAction,checkRequest,narration:'The door remains in front of you.'}});
 });
 await page.reload();await page.getByRole('button',{name:'Campaigns',exact:true}).click();
 await page.getByRole('button',{name:'Continue Adventure'}).click();
 await expect.poll(async()=>(await saved(page))?.journal?.some((e:any)=>e.id?.endsWith('-dm-opening'))).toBe(true);
 await page.getByLabel('Message the Dungeon Master').fill('I enter the locked cellar.');
 await page.getByRole('button',{name:'Send message to Dungeon Master'}).click();
 const map=page.getByLabel('DM scene map');await expect(map).toBeVisible();
 await map.getByRole('gridcell',{name:'Inspect Locked door at 2, 1'}).click();
 await map.getByRole('button',{name:'Pick lock'}).click();
 await expect(page.getByLabel('Message the Dungeon Master')).toHaveValue(/Thieves. Tools to pick/);
 await page.getByRole('button',{name:'Send message to Dungeon Master'}).click();
 await expect.poll(async()=>(await saved(page))?.pendingSceneCheck?.goal).toBe('unlock');
 await expect(page.getByRole('button',{name:'Roll Sleight of Hand'})).toBeVisible();
 await page.getByRole('button',{name:'Roll Sleight of Hand'}).click();
 await expect.poll(async()=>(await saved(page))?.explorationScene?.battlefield?.objects?.[0]?.locked).toBe(false);
 const unlocked=await saved(page);expect(unlocked.explorationScene.battlefield.objects[0].open).not.toBe(true);
 await map.getByRole('gridcell',{name:'Inspect door at 2, 1'}).click();
 await map.getByRole('button',{name:'Open'}).click();
 await page.getByRole('button',{name:'Send message to Dungeon Master'}).click();
 await expect.poll(async()=>(await saved(page))?.explorationScene?.battlefield?.objects?.[0]?.open).toBe(true);
 await page.reload();await page.getByRole('button',{name:'Campaigns',exact:true}).click();
 await page.getByRole('button',{name:'Continue Adventure'}).click();
 expect((await saved(page)).explorationScene.battlefield.objects[0]).toMatchObject({locked:false,open:true});
});

test('iPhone multi-stage sun temple puzzle persists discovered key, statue rotations and unlocked door',async({page})=>{
 test.setTimeout(160000);
 await createAndImport(page,'rogue');
 await page.evaluate(()=>{localStorage.setItem('four-keeps-access-code','browser-test-code');localStorage.setItem('four-keeps-dm-mode','on');});
 const temple='sun-temple-steps';
 await page.route('**/api/dm',async route=>{
  const body=route.request().postDataJSON(),message=String(body.message??'');
  const shared={newFacts:[],worldUpdates:{}};
  if(body.opening){await route.fulfill({json:{...shared,narration:'A sun temple stands in the distance.'}});return;}
  if(body.checkToken){const dice=body.dice;
   await route.fulfill({json:{...shared,narration:'Your investigation reveals what was concealed.',
    checkResult:{skill:'Investigation',dice,kept:dice[0],modifier:20,total:dice[0]+20,success:true}}});return;}
  const movement=message.match(/I walk to square (\d+), (\d+)/);
  const sceneAction=message==='I enter the sun temple.'?
   {type:'show',id:temple,title:'Sun Temple',battlefield:{width:7,height:4,
     objects:[{id:'sun-door',kind:'door',x:5,y:1,width:1,height:1,locked:true,lockDC:20}]},
    features:[
     {id:'star-inscription',kind:'clue',label:'Star inscription',position:{x:1,y:1},dc:10,skill:'Investigation'},
     {id:'copper-key',kind:'key',label:'Copper Sun Key',position:{x:1,y:0},dc:10,skill:'Investigation'},
     {id:'north-statue',kind:'mechanism',label:'North statue',position:{x:2,y:1},dc:10,skill:'Investigation',
      requiresFeatureId:'star-inscription',rotation:{positions:4,current:0,target:2}},
     {id:'south-statue',kind:'mechanism',label:'South statue',position:{x:3,y:1},dc:10,skill:'Investigation',
      requiresFeatureId:'star-inscription',rotation:{positions:4,current:0,target:3}},
     {id:'sun-latch',kind:'mechanism',label:'Sun latch',position:{x:4,y:1},dc:10,skill:'Investigation',
      linkedObjectId:'sun-door',requiresMechanismIds:['north-statue','south-statue'],requiresKeyId:'copper-key'}
    ]}:
   movement?{type:'move',id:temple,x:Number(movement[1])-1,y:Number(movement[2])-1}:
   message.startsWith('I pick up the Copper Sun Key')?{type:'take',id:temple,featureId:'copper-key'}:
   message.includes('rotate the North statue')?{type:'activate',id:temple,featureId:'north-statue'}:
   message.includes('rotate the South statue')?{type:'activate',id:temple,featureId:'south-statue'}:
   message.includes('pull the Sun latch')?{type:'activate',id:temple,featureId:'sun-latch'}:
   message.includes('open the door sun-door')?{type:'open',id:temple,objectId:'sun-door'}:null;
  const checkId=message.startsWith('I investigate the inscription')?'star-inscription':
   message.startsWith('I investigate beneath the statue')?'copper-key':null;
  const checkRequest=checkId?{skill:'Investigation',mode:'normal',reason:'Discover '+checkId,
   token:'temple-'+checkId,sceneCheck:{sceneId:temple,featureId:checkId,goal:'discover'}}:null;
  await route.fulfill({json:{...shared,narration:'The sun temple responds to your attempt.',sceneAction,checkRequest}});
 });
 await page.reload();await page.getByRole('button',{name:'Campaigns',exact:true}).click();
 await page.getByRole('button',{name:'Continue Adventure'}).click();
 await expect.poll(async()=>(await saved(page))?.journal?.some((e:any)=>e.id?.endsWith('-dm-opening'))).toBe(true);
 async function say(message:string){
  await page.getByLabel('Message the Dungeon Master').fill(message);
  await page.getByRole('button',{name:'Send message to Dungeon Master'}).click();
 }
 const get=(id:string)=>saved(page).then(c=>c?.explorationScene?.features?.find((f:any)=>f.id===id));
 await say('I enter the sun temple.');
 const map=page.getByLabel('DM scene map');await expect(map).toBeVisible();
 await expect(map.getByRole('gridcell',{name:'Examine mechanism North statue'})).toBeVisible();
 await say('I walk to square 2, 2');
 await expect.poll(async()=>(await saved(page))?.explorationScene?.playerPosition).toEqual({x:1,y:1});
 await say('I investigate the inscription.');
 await page.getByRole('button',{name:'Roll Investigation'}).click();
 await expect.poll(async()=> (await get('star-inscription'))?.discovered).toBe(true);
 await say('I investigate beneath the statue.');
 await page.getByRole('button',{name:'Roll Investigation'}).click();
 await expect.poll(async()=> (await get('copper-key'))?.discovered).toBe(true);
 await map.getByRole('gridcell',{name:'Examine key Copper Sun Key'}).click();
 await map.getByRole('button',{name:'Take key'}).click();
 await expect(page.getByLabel('Message the Dungeon Master')).toHaveValue(/I pick up the Copper Sun Key/);
 await page.getByRole('button',{name:'Send message to Dungeon Master'}).click();
 await expect.poll(async()=> (await get('copper-key'))?.collected).toBe(true);
 await say('I walk to square 3, 2');
 await expect.poll(async()=>(await saved(page))?.explorationScene?.playerPosition).toEqual({x:2,y:1});
 await map.getByRole('gridcell',{name:'Examine mechanism North statue'}).click();
 await map.getByRole('button',{name:'Rotate',exact:true}).click();
 await page.getByRole('button',{name:'Send message to Dungeon Master'}).click();
 await expect.poll(async()=> (await get('north-statue'))?.rotation?.current).toBe(1);
 await say('I rotate the North statue one step clockwise.');
 await expect.poll(async()=> (await get('north-statue'))?.activated).toBe(true);
 await expect(map.getByRole('button',{name:'Aligned'})).toBeDisabled();
 await say('I rotate the South statue one step counterclockwise.');
 await expect.poll(async()=> (await get('south-statue'))?.activated).toBe(true);
 await say('I walk to square 4, 2');
 await expect.poll(async()=>(await saved(page))?.explorationScene?.playerPosition).toEqual({x:3,y:1});
 await say('I pull the Sun latch.');
 await expect.poll(async()=> (await get('sun-latch'))?.activated).toBe(true);
 expect((await saved(page)).explorationScene.battlefield.objects[0].locked).toBe(false);
 await say('I walk to square 5, 2');
 await expect.poll(async()=>(await saved(page))?.explorationScene?.playerPosition).toEqual({x:4,y:1});
 await say('I open the door sun-door.');
 await expect.poll(async()=>(await saved(page))?.explorationScene?.battlefield?.objects?.[0]?.open).toBe(true);
 await page.screenshot({path:'test-results/sun-temple-multistage-iphone.png'});
 await page.reload();await page.getByRole('button',{name:'Campaigns',exact:true}).click();
 await page.getByRole('button',{name:'Continue Adventure'}).click();
 const persisted=await saved(page);
 expect(persisted.explorationScene.features.find((f:any)=>f.id==='copper-key').collected).toBe(true);
 expect(persisted.explorationScene.features.find((f:any)=>f.id==='north-statue').rotation.current).toBe(2);
 expect(persisted.explorationScene.battlefield.objects[0]).toMatchObject({open:true,locked:false});
});

test('iPhone Athletics moves a heavy statue and raises a gate through sealed checks with saved scene geometry',async({page})=>{
 test.setTimeout(160000);
 await createAndImport(page,'rogue');
 await page.evaluate(()=>{localStorage.setItem('four-keeps-access-code','browser-test-code');localStorage.setItem('four-keeps-dm-mode','on');});
 const sceneId='heavy-gate-hall';
 await page.route('**/api/dm',async route=>{
  const body=route.request().postDataJSON(),message=String(body.message??'');
  const shared={newFacts:[],worldUpdates:{}};
  if(body.opening){await route.fulfill({json:{...shared,narration:'A forgotten gatehouse lies ahead.'}});return;}
  if(body.checkToken){const dice=body.dice;await route.fulfill({json:{...shared,narration:'Your Athletics check succeeds.',
    checkResult:{skill:'Athletics',dice,kept:dice[0],modifier:20,total:dice[0]+20,success:true}}});return;}
  const sceneAction=message==='I enter the heavy gate hall.'?
   {type:'show',id:sceneId,title:'Heavy Gate Hall',battlefield:{width:8,height:4,
    objects:[
     {id:'stone-statue',kind:'statue',x:2,y:1,width:1,height:1,material:'stone'},
     {id:'iron-gate',kind:'door',x:5,y:1,width:1,height:1,locked:true,forceDC:15,lockDC:15,material:'iron'}
    ]},features:[
     {id:'statue-effort',kind:'obstacle',label:'Stone Sentinel',position:{x:2,y:1},dc:15,
      skill:'Athletics',targetObjectId:'stone-statue',obstacleMode:'shift',weightLb:210},
     {id:'gate-effort',kind:'obstacle',label:'Iron Portcullis',position:{x:5,y:1},dc:15,
      skill:'Athletics',targetObjectId:'iron-gate',obstacleMode:'lift',weightLb:200}
    ]}:
   message.startsWith('I walk to square 2, 2')?{type:'move',id:sceneId,x:1,y:1}:
   message.startsWith('I walk to square 5, 2')?{type:'move',id:sceneId,x:4,y:1}:null;
  const checkRequest=message.startsWith('I push the Stone Sentinel one square east')?
   {skill:'Athletics',mode:'normal',reason:'Push Stone Sentinel',token:'heavy-shift-token',
    sceneCheck:{sceneId,featureId:'statue-effort',goal:'heavy-shift',x:3,y:1}}:
   message.startsWith('I heave and lift the Iron Portcullis')?
   {skill:'Athletics',mode:'normal',reason:'Lift Iron Portcullis',token:'heavy-lift-token',
    sceneCheck:{sceneId,featureId:'gate-effort',goal:'heavy-lift'}}:null;
  await route.fulfill({json:{...shared,narration:'You assess the massive stone and iron obstacles.',sceneAction,checkRequest}});
 });
 await page.reload();await page.getByRole('button',{name:'Campaigns',exact:true}).click();
 await page.getByRole('button',{name:'Continue Adventure'}).click();
 await expect.poll(async()=>(await saved(page))?.journal?.some((e:any)=>e.id?.endsWith('-dm-opening'))).toBe(true);
 async function say(message:string){await page.getByLabel('Message the Dungeon Master').fill(message);
  await page.getByRole('button',{name:'Send message to Dungeon Master'}).click();}
 await say('I enter the heavy gate hall.');
 const map=page.getByLabel('DM scene map');await expect(map).toBeVisible();
 await expect(map.getByRole('gridcell',{name:'Inspect statue at 3, 2'})).toBeVisible();
 await say('I walk to square 2, 2');
 await expect.poll(async()=>(await saved(page))?.explorationScene?.playerPosition).toEqual({x:1,y:1});
 await map.getByRole('gridcell',{name:'Inspect statue at 3, 2'}).click();
 await expect(page.getByRole('group',{name:'Heavy obstacle'})).toContainText('Stone Sentinel');
 await page.getByRole('button',{name:'Push heavy Stone Sentinel east'}).click();
 await expect(page.getByLabel('Message the Dungeon Master')).toHaveValue(/push the Stone Sentinel one square east/);
 await page.getByRole('button',{name:'Send message to Dungeon Master'}).click();
 await expect(page.getByRole('button',{name:'Roll Athletics'})).toBeVisible();
 expect((await saved(page)).explorationScene.battlefield.objects[0]).toMatchObject({x:2,y:1});
 await page.getByRole('button',{name:'Roll Athletics'}).click();
 await expect.poll(async()=> (await saved(page))?.explorationScene?.battlefield?.objects?.[0]?.x).toBe(3);
 await say('I walk to square 5, 2');
 await expect.poll(async()=>(await saved(page))?.explorationScene?.playerPosition).toEqual({x:4,y:1});
 await map.getByRole('gridcell',{name:'Inspect Locked door at 6, 2'}).click();
 await page.getByRole('button',{name:'Lift gate'}).click();
 await expect(page.getByLabel('Message the Dungeon Master')).toHaveValue(/lift the Iron Portcullis/);
 await page.getByRole('button',{name:'Send message to Dungeon Master'}).click();
 await expect(page.getByRole('button',{name:'Roll Athletics'})).toBeVisible();
 expect((await saved(page)).explorationScene.battlefield.objects[1].locked).toBe(true);
 await page.getByRole('button',{name:'Roll Athletics'}).click();
 await expect.poll(async()=> (await saved(page))?.explorationScene?.battlefield?.objects?.[1]?.open).toBe(true);
 await page.screenshot({path:'test-results/heavy-statue-gate-iphone.png'});
 await page.reload();await page.getByRole('button',{name:'Campaigns',exact:true}).click();
 await page.getByRole('button',{name:'Continue Adventure'}).click();
 const persisted=await saved(page);
 expect(persisted.explorationScene.battlefield.objects[0]).toMatchObject({x:3,y:1,kind:'statue'});
 expect(persisted.explorationScene.battlefield.objects[1]).toMatchObject({open:true,locked:false});
 expect(persisted.explorationScene.features.find((f:any)=>f.id==='gate-effort').completed).toBe(true);
});

test('iPhone multi-square heavy dais with named helper and prebuilt winch persists both results',async({page})=>{
 test.setTimeout(160000);
 await createAndImport(page,'rogue');
 await page.evaluate(()=>{localStorage.setItem('four-keeps-access-code','browser-test-code');localStorage.setItem('four-keeps-dm-mode','on');});
 const sceneId='dais-and-winch';
 await page.route('**/api/dm',async route=>{
  const body=route.request().postDataJSON(),message=String(body.message??'');
  const shared={newFacts:[],worldUpdates:{}};
  if(body.opening){await route.fulfill({json:{...shared,narration:'A sealed gatehouse awaits.'}});return;}
  if(body.checkToken){const dice=body.dice;await route.fulfill({json:{...shared,narration:'You exert yourself successfully.',
   checkResult:{skill:'Athletics',dice,kept:dice[0],modifier:20,total:dice[0]+20,success:true}}});return;}
  const sceneAction=message==='I enter the old quarry.'?
   {type:'show',id:sceneId,title:'Old Quarry',battlefield:{width:10,height:5,objects:[
     {id:'quarry-dais',kind:'cargo',x:2,y:1,width:2,height:2},
     {id:'counterweight-gate',kind:'door',x:8,y:2,width:1,height:1,locked:true,forceDC:15}
    ]},features:[
     {id:'quarry-dais-effort',kind:'obstacle',label:'Stone Dais',position:{x:2,y:1},dc:15,
      skill:'Athletics',targetObjectId:'quarry-dais',obstacleMode:'shift',weightLb:400,
      helper:{label:'Mara Vell',strength:10,position:{x:1,y:2}}},
     {id:'counterweight-effort',kind:'obstacle',label:'Quarry Gate',position:{x:8,y:2},dc:15,
      skill:'Athletics',targetObjectId:'counterweight-gate',obstacleMode:'lift',weightLb:400,
      rig:{label:'Counterweight Winch',multiplier:2}}
    ]}:
   message.startsWith('I walk to square 2, 2')?{type:'move',id:sceneId,x:1,y:1}:
   message.startsWith('I walk to square 8, 3')?{type:'move',id:sceneId,x:7,y:2}:null;
  const checkRequest=message.startsWith('I push the Stone Dais one square east')?
   {skill:'Athletics',mode:'advantage',reason:'Cooperative effort',token:'help-dais-token',
    sceneCheck:{sceneId,featureId:'quarry-dais-effort',goal:'heavy-shift',x:3,y:1,method:'helper'}}:
   message.startsWith('I heave and lift the Quarry Gate')?
   {skill:'Athletics',mode:'normal',reason:'Use the winch',token:'rig-gate-token',
    sceneCheck:{sceneId,featureId:'counterweight-effort',goal:'heavy-lift',method:'rig'}}:null;
  await route.fulfill({json:{...shared,narration:'The quarry machinery groans.',sceneAction,checkRequest}});
 });
 await page.reload();await page.getByRole('button',{name:'Campaigns',exact:true}).click();
 await page.getByRole('button',{name:'Continue Adventure'}).click();
 await expect.poll(async()=>(await saved(page))?.journal?.some((e:any)=>e.id?.endsWith('-dm-opening'))).toBe(true);
 async function say(message:string){await page.getByLabel('Message the Dungeon Master').fill(message);
  await page.getByRole('button',{name:'Send message to Dungeon Master'}).click();}
 await say('I enter the old quarry.');
 const map=page.getByLabel('DM scene map');await expect(map).toBeVisible();
 await say('I walk to square 2, 2');
 await expect.poll(async()=>(await saved(page))?.explorationScene?.playerPosition).toEqual({x:1,y:1});
 await map.getByRole('gridcell',{name:'Inspect cargo at 3, 2'}).click();
 await expect(page.getByRole('group',{name:'Heavy interaction approach'})).toBeVisible();
 await page.getByRole('button',{name:'Help: Mara Vell'}).click();
 await page.getByRole('button',{name:'Push heavy Stone Dais east'}).click();
 await expect(page.getByLabel('Message the Dungeon Master')).toHaveValue(/with help from Mara Vell/);
 await page.getByRole('button',{name:'Send message to Dungeon Master'}).click();
 await expect(page.getByRole('button',{name:'Roll Athletics'})).toBeVisible();
 expect((await saved(page)).explorationScene.battlefield.objects[0]).toMatchObject({x:2,y:1,width:2,height:2});
 await page.getByRole('button',{name:'Roll Athletics'}).click();
 await expect.poll(async()=> (await saved(page))?.explorationScene?.battlefield?.objects?.[0]?.x).toBe(3);
 await say('I walk to square 8, 3');
 await expect.poll(async()=>(await saved(page))?.explorationScene?.playerPosition).toEqual({x:7,y:2});
 await map.getByRole('gridcell',{name:'Inspect Locked door at 9, 3'}).click();
 await page.getByRole('button',{name:'Counterweight Winch'}).click();
 await page.getByRole('button',{name:'Lift gate'}).click();
 await expect(page.getByLabel('Message the Dungeon Master')).toHaveValue(/using the Counterweight Winch/);
 await page.getByRole('button',{name:'Send message to Dungeon Master'}).click();
 await expect(page.getByRole('button',{name:'Roll Athletics'})).toBeVisible();
 await page.getByRole('button',{name:'Roll Athletics'}).click();
 await expect.poll(async()=> (await saved(page))?.explorationScene?.battlefield?.objects?.[1]?.open).toBe(true);
 await expect(page.getByRole('group',{name:'Heavy interaction approach'})).toHaveCount(0);
 await page.screenshot({path:'test-results/extended-heavy-quarry-iphone.png'});
 await page.reload();await page.getByRole('button',{name:'Campaigns',exact:true}).click();
 await page.getByRole('button',{name:'Continue Adventure'}).click();
 const persisted=await saved(page);
 expect(persisted.explorationScene.battlefield.objects[0]).toMatchObject({x:3,y:1,width:2,height:2});
 expect(persisted.explorationScene.battlefield.objects[1]).toMatchObject({open:true,locked:false});
 expect(persisted.explorationScene.features.find((f:any)=>f.id==='counterweight-effort').completed).toBe(true);
});

test('iPhone persistent NPC can speak, rotate a mechanism, follow and help move a heavy block',async({page})=>{
 test.setTimeout(180000);
 await createAndImport(page,'rogue');
 await page.evaluate(()=>{localStorage.setItem('four-keeps-access-code','browser-test-code');localStorage.setItem('four-keeps-dm-mode','on');});
 const sceneId='npcs-quarry-hall';
 const npc={name:'Mara Vell',role:'Guide',location:'Dasahi',relationship:'Guarded but curious',notes:['Knows the quarry']};
 await page.route('**/api/dm',async route=>{
  const body=route.request().postDataJSON(),message=String(body.message??'');
  const shared={newFacts:[],worldUpdates:{}};
  if(body.opening){await route.fulfill({json:{...shared,narration:'The old quarry stands a short walk away.'}});return;}
  if(body.checkToken){const dice=body.dice;await route.fulfill({json:{...shared,narration:'Together you shift the stone.',
   checkResult:{skill:'Athletics',dice,kept:dice[0],modifier:20,total:dice[0]+20,success:true}}});return;}
  const movement=message.match(/^I walk to square (\d+), (\d+)/);
  const sceneAction=message==='I enter the quarry with Mara Vell.'?
   {type:'show',id:sceneId,title:'Old Quarry',battlefield:{width:9,height:6,objects:[
    {id:'quarry-block',kind:'cargo',x:3,y:3,width:1,height:1},
    {id:'sealed-gate',kind:'door',x:7,y:2,width:1,height:1,locked:true,lockDC:20}
   ]},features:[
    {id:'north-statue',kind:'mechanism',label:'North Statue',position:{x:3,y:2},
      dc:15,skill:'Investigation',rotation:{positions:4,current:0,target:2}},
    {id:'stone-effort',kind:'obstacle',label:'Stone Block',position:{x:3,y:3},
      dc:15,skill:'Athletics',targetObjectId:'quarry-block',obstacleMode:'shift',
      weightLb:340,helperNpcId:'mara-vell'}
   ],npcs:[{npcId:'mara-vell',position:{x:2,y:2},strength:12}]}:
   movement?{type:'move',id:sceneId,x:Number(movement[1])-1,y:Number(movement[2])-1}:
   message.startsWith('I ask Mara Vell to rotate the North Statue')?
     {type:'npc',id:sceneId,npcId:'mara-vell',behavior:'operate',featureId:'north-statue'}:
   message.startsWith('I ask Mara Vell to follow me.')?
     {type:'npc',id:sceneId,npcId:'mara-vell',behavior:'follow'}:
   message.startsWith('I ask Mara Vell to move to square 4, 2.')?
     {type:'npc',id:sceneId,npcId:'mara-vell',behavior:'move',x:3,y:1}:null;
  const checkRequest=message.startsWith('I push the Stone Block one square east')?
    {skill:'Athletics',mode:'advantage',reason:'Mara assists the stone push',token:'mara-heavy-assist',
     sceneCheck:{sceneId,featureId:'stone-effort',goal:'heavy-shift',x:4,y:3,method:'helper'}}:null;
  const worldUpdates=message==='I enter the quarry with Mara Vell.'?{npcs:[npc]}:
   message.startsWith('I speak with Mara Vell')?{npcs:[{...npc,relationship:'Trusting and helpful',notes:['Agreed to assist the player']}]}:{};
  await route.fulfill({json:{...shared,narration:'Mara studies the old quarry machinery.',sceneAction,checkRequest,worldUpdates}});
 });
 await page.reload();await page.getByRole('button',{name:'Campaigns',exact:true}).click();
 await page.getByRole('button',{name:'Continue Adventure'}).click();
 await expect.poll(async()=>(await saved(page))?.journal?.some((e:any)=>e.id?.endsWith('-dm-opening'))).toBe(true);
 async function say(message:string){await page.getByLabel('Message the Dungeon Master').fill(message);
  await page.getByRole('button',{name:'Send message to Dungeon Master'}).click();}
 await say('I enter the quarry with Mara Vell.');
 const map=page.getByLabel('DM scene map');
 await expect(map).toBeVisible();
 await expect(map.getByRole('gridcell',{name:'Talk to Mara Vell at 3, 3'})).toBeVisible();
 await map.getByRole('gridcell',{name:'Talk to Mara Vell at 3, 3'}).click();
 await page.getByRole('button',{name:'Speak',exact:true}).click();
 await expect(page.getByLabel('Message the Dungeon Master')).toHaveValue(/speak with Mara Vell/);
 await page.getByRole('button',{name:'Send message to Dungeon Master'}).click();
 await expect.poll(async()=> (await saved(page))?.world?.npcs?.find((n:any)=>n.id==='mara-vell')?.relationship).toBe('Trusting and helpful');
 await map.getByRole('gridcell',{name:'Examine mechanism North Statue'}).click();
 await page.getByRole('button',{name:'Ask to operate'}).click();
 await expect(page.getByLabel('Message the Dungeon Master')).toHaveValue(/rotate the North Statue/);
 await page.getByRole('button',{name:'Send message to Dungeon Master'}).click();
 await expect.poll(async()=> (await saved(page))?.explorationScene?.features?.find((f:any)=>f.id==='north-statue')?.rotation?.current).toBe(1);
 await say('I ask Mara Vell to rotate the North Statue one step clockwise.');
 await expect.poll(async()=> (await saved(page))?.explorationScene?.features?.find((f:any)=>f.id==='north-statue')?.activated).toBe(true);
 await map.getByRole('gridcell',{name:'Talk to Mara Vell at 3, 3'}).click();
 await page.getByRole('button',{name:'Ask to follow'}).click();
 await page.getByRole('button',{name:'Send message to Dungeon Master'}).click();
 await expect.poll(async()=> (await saved(page))?.explorationScene?.npcs?.[0]?.following).toBe(true);
 await say('I walk to square 3, 4');
 await expect.poll(async()=>(await saved(page))?.explorationScene?.playerPosition).toEqual({x:2,y:3});
 await map.getByRole('gridcell',{name:'Inspect cargo at 4, 4'}).click();
 await page.getByRole('button',{name:'Help: Mara Vell'}).click();
 await page.getByRole('button',{name:'Push heavy Stone Block east'}).click();
 await expect(page.getByLabel('Message the Dungeon Master')).toHaveValue(/with help from Mara Vell/);
 await page.getByRole('button',{name:'Send message to Dungeon Master'}).click();
 await expect(page.getByRole('button',{name:'Roll Athletics'})).toBeVisible();
 expect((await saved(page)).explorationScene.battlefield.objects[0]).toMatchObject({x:3,y:3});
 await page.getByRole('button',{name:'Roll Athletics'}).click();
 await expect.poll(async()=> (await saved(page))?.explorationScene?.battlefield?.objects?.[0]?.x).toBe(4);
 await page.screenshot({path:'test-results/persistent-exploration-npc-iphone.png'});
 await page.reload();await page.getByRole('button',{name:'Campaigns',exact:true}).click();
 await page.getByRole('button',{name:'Continue Adventure'}).click();
 const persisted=await saved(page);
 expect(persisted.explorationScene.features.find((f:any)=>f.id==='north-statue').activated).toBe(true);
 expect(persisted.explorationScene.battlefield.objects[0].x).toBe(4);
 expect(persisted.explorationScene.npcs[0].following).toBe(true);
 expect(persisted.world.npcs.find((n:any)=>n.id==='mara-vell').relationship).toBe('Trusting and helpful');
});

test('iPhone NPC independently rolls sealed Investigation, discovers clue and persists without borrowing player modifier',async({page})=>{
 test.setTimeout(170000);
 await createAndImport(page,'rogue');
 await page.evaluate(()=>{localStorage.setItem('four-keeps-access-code','browser-test-code');localStorage.setItem('four-keeps-dm-mode','on');});
 const sceneId='quarry-archives';
 await page.route('**/api/dm',async route=>{
  const body=route.request().postDataJSON(),message=String(body.message??'');
  const shared={newFacts:[],worldUpdates:{}};
  if(body.opening){await route.fulfill({json:{...shared,narration:'A sealed archive lies beyond the quarry.'}});return;}
  if(body.checkToken){
   const dice=body.dice;
   await route.fulfill({json:{...shared,narration:'Mara spots a concealed ledger under the shelves.',
    checkResult:{skill:'Investigation',npcId:'mara-vell',mode:'normal',
     dice,kept:dice[0],modifier:5,total:dice[0]+5,success:true}}});
   return;
  }
  if(message==='I enter the quarry archives with Mara Vell.'){
   await route.fulfill({json:{...shared,narration:'Mara Vell joins you inside the quiet archive.',
    worldUpdates:{npcs:[{name:'Mara Vell',role:'Guide',location:'Dasahi',
     relationship:'Cautious but prepared to investigate',
     skillBonuses:{Investigation:5,Perception:3},notes:['Willing to examine old archives']}]},
    sceneAction:{type:'show',id:sceneId,title:'Quarry Archives',battlefield:{
      width:8,height:5,objects:[]},
     npcs:[{npcId:'mara-vell',position:{x:2,y:1},strength:12}],
     features:[{id:'hidden-ledger',kind:'clue',label:'Hidden Ledger',
       position:{x:3,y:2},dc:15,skill:'Investigation'}]}}});return;
  }
  if(message==='I ask Mara Vell to investigate this area for clues and hazards.'){
   await route.fulfill({json:{...shared,narration:'Mara agrees to search for hidden evidence.',
    checkRequest:{skill:'Investigation',mode:'normal',reason:'Mara searches the archives',
     token:'sealed-mara-investigation',
     sceneCheck:{sceneId,featureId:'hidden-ledger',goal:'discover',npcId:'mara-vell'}}}});return;
  }
  await route.fulfill({json:{...shared,narration:'Mara considers your request and declines to investigate further.',sceneAction:null}});
 });
 await page.reload();await page.getByRole('button',{name:'Campaigns',exact:true}).click();
 await page.getByRole('button',{name:'Continue Adventure'}).click();
 await expect.poll(async()=>(await saved(page))?.journal?.some((e:any)=>e.id?.endsWith('-dm-opening'))).toBe(true);
 async function say(message:string){await page.getByLabel('Message the Dungeon Master').fill(message);
  await page.getByRole('button',{name:'Send message to Dungeon Master'}).click();}
 await say('I enter the quarry archives with Mara Vell.');
 const map=page.getByLabel('DM scene map');await expect(map).toBeVisible();
 expect((await saved(page)).world.npcs.find((n:any)=>n.id==='mara-vell').skillBonuses).toEqual({
  Investigation:5,Perception:3});
 expect((await saved(page)).explorationScene.features[0].discovered).toBe(false);
 await map.getByRole('gridcell',{name:'Talk to Mara Vell at 3, 2'}).click();
 await page.getByRole('button',{name:'Ask to search'}).click();
 await expect(page.getByLabel('Message the Dungeon Master')).toHaveValue(/ask Mara Vell to investigate/);
 await page.getByRole('button',{name:'Send message to Dungeon Master'}).click();
 await expect(page.getByRole('button',{name:'Roll Mara Vell · Investigation'})).toBeVisible();
 expect((await saved(page)).explorationScene.features[0].discovered).toBe(false);
 await page.getByRole('button',{name:'Roll Mara Vell · Investigation'}).click();
 await expect.poll(async()=>(await saved(page))?.explorationScene?.features?.[0]?.discovered).toBe(true);
 const result=await saved(page);
 expect(result.journal.some((entry:any)=>entry.text.includes('Mara Vell · Investigation')&&entry.text.includes('+5'))).toBe(true);
 await page.screenshot({path:'test-results/npc-independent-investigation-iphone.png'});
 await page.reload();await page.getByRole('button',{name:'Campaigns',exact:true}).click();
 await page.getByRole('button',{name:'Continue Adventure'}).click();
 const restored=await saved(page);
 expect(restored.explorationScene.features[0].discovered).toBe(true);
 expect(restored.world.npcs.find((n:any)=>n.id==='mara-vell').skillBonuses).toEqual({
  Investigation:5,Perception:3});
 await say('I ask Mara Vell to investigate this area again.');
 expect((await saved(page)).pendingSceneCheck).toBeUndefined();
});

test('iPhone text-first Bastion establishes a level-five headquarters, constructs and saves rooms and orders',async({page})=>{
 test.setTimeout(160000);
 await createAndImport(page,'rogue');
 await navigate(page,'Keep');
 const place=page.getByLabel('Bastion location');
 await expect(place).toContainText('The future stronghold');
 await place.getByLabel('Bastion name').fill('Stonewatch Keep');
 await place.getByLabel('Bastion region').fill('Dasahi');
 await place.getByLabel('Bastion biome').selectOption('Mountain');
 await place.getByLabel('Bastion description').fill('An old watchtower above a mountain road.');
 await place.getByRole('button',{name:'Save property'}).click();
 await expect.poll(async()=>(await saved(page))?.bastion?.name).toBe('Stonewatch Keep');
 expect((await saved(page)).bastion.status).toBe('prospective');
 await expect(place).toContainText('Bastion facilities unlock at level 5');
 await page.evaluate(async()=>{
  const db=await new Promise<IDBDatabase>((resolve,reject)=>{const request=indexedDB.open('four-keeps-local',1);request.onsuccess=()=>resolve(request.result);request.onerror=()=>reject(request.error);});
  const tx=db.transaction('campaigns','readwrite'),store=tx.objectStore('campaigns');
  const c:any=await new Promise(resolve=>{const request=store.getAll();request.onsuccess=()=>resolve(request.result[0]);});
  c.character.level=5;c.location='Dasahi';
  c.inventoryLedger.currency={CP:5,SP:2,EP:0,GP:12000,PP:0};
  store.put(c);
  await new Promise<void>((resolve,reject)=>{tx.oncomplete=()=>resolve();tx.onerror=()=>reject(tx.error);});
  db.close();
 });
 await page.reload();await page.getByRole('button',{name:'Campaigns',exact:true}).click();
 await page.getByRole('button',{name:'Continue Adventure'}).click();
 await navigate(page,'Keep');
 await expect(place).toContainText('Establish your Bastion');
 await place.getByLabel('Starting Cramped room').selectOption('Bedroom');
 await place.getByLabel('Starting Roomy room').selectOption('Storage');
 await place.getByLabel('First special facility').selectOption('library');
 await place.getByLabel('Second special facility').selectOption('workshop');
 await place.getByRole('button',{name:'Confirm free Bastion facilities'}).click();
 await expect.poll(async()=>(await saved(page)).bastion?.status).toBe('established');
 const founded=await saved(page);
 expect(founded.bastion.facilities).toHaveLength(4);
 expect(founded.inventoryLedger.currency).toMatchObject({GP:12000,SP:2,CP:5});
 await expect(place).toContainText('Explore the property');
 await place.getByRole('button',{name:'Enter Bastion'}).click();
 await expect.poll(async()=>(await saved(page)).location).toBe('Stonewatch Keep');
 await place.getByRole('button',{name:/Open Library/}).click();
 await place.getByLabel('Name a Bastion hireling').fill('Tessa Marr');
 await place.getByRole('button',{name:'Name',exact:true}).click();
 await expect.poll(async()=> (await saved(page)).world?.npcs?.some((n:any)=>n.name==='Tessa Marr'&&n.location==='Stonewatch Keep')).toBe(true);
 await place.getByLabel('Bastion order task').fill('Research ancient runes in the Calderian Mountains');
 await place.getByRole('button',{name:'Issue Research order'}).click();
 await expect.poll(async()=> (await saved(page)).bastion.orders.length).toBe(1);
 await expect(place.getByRole('button',{name:'Issue Research order'})).toBeDisabled();
 await place.getByLabel('New basic room type').selectOption('Kitchen');
 await place.getByLabel('New basic room size').selectOption('Roomy');
 await place.getByRole('button',{name:/Build · 1,000 GP/}).click();
 await expect.poll(async()=>(await saved(page)).bastion.construction.length).toBe(1);
 await place.getByLabel('Wall section location').fill('North gate');
 await place.getByRole('button',{name:/Build 5-foot wall section/}).click();
 await expect.poll(async()=>(await saved(page)).bastion.construction.length).toBe(2);
 const built=await saved(page);
 expect(built.bastion.wallSections).toHaveLength(1);
 expect(built.inventoryLedger.currency).toMatchObject({GP:10750,SP:2,CP:5});
 await page.locator('#main-content').evaluate(element=>{element.scrollTop=0});
 await page.screenshot({path:'test-results/text-first-bastion-level5-iphone.png'});
 await page.reload();await page.getByRole('button',{name:'Campaigns',exact:true}).click();
 await page.getByRole('button',{name:'Continue Adventure'}).click();
 await navigate(page,'Keep');
 await expect(place).toContainText('Stonewatch Keep');
 await expect(place).toContainText('Kitchen');
 await expect(place).toContainText('Ongoing work');
 await expect(place).toContainText('Research ancient runes');
 // Advancing the campaign clock while away resolves construction and queues the unimplemented Research outcome for the DM.
 await navigate(page,'Adventure');
 await page.evaluate(async()=>{
  const db=await new Promise<IDBDatabase>((resolve,reject)=>{const req=indexedDB.open('four-keeps-local',1);req.onsuccess=()=>resolve(req.result);req.onerror=()=>reject(req.error)});
  const tx=db.transaction('campaigns','readwrite'),store=tx.objectStore('campaigns');
  const c:any=await new Promise(resolve=>{const req=store.getAll();req.onsuccess=()=>resolve(req.result[0])});
  c.elapsedMinutes=45*1440;store.put(c);
  await new Promise<void>((resolve,reject)=>{tx.oncomplete=()=>resolve();tx.onerror=()=>reject(tx.error)});db.close();
 });
 await page.reload();await page.getByRole('button',{name:'Campaigns',exact:true}).click();
 await page.getByRole('button',{name:'Continue Adventure'}).click();
 await navigate(page,'Keep');
 await expect.poll(async()=> (await saved(page)).bastion.construction.length).toBe(0);
 const elapsed=await saved(page);
 expect(elapsed.bastion.facilities.find((x:any)=>x.name==='Kitchen')?.size).toBe('Roomy');
 expect(elapsed.bastion.orders[0].status).toBe('awaiting-dm');
 await expect(place.getByRole('button',{name:'Discuss finished order'})).toBeVisible();
});

test('iPhone Garden harvest produces stored supplies that must be collected at the physical Bastion',async({page})=>{
 test.setTimeout(150000);
 await createAndImport(page,'rogue');
 await page.evaluate(async()=>{
  const db=await new Promise<IDBDatabase>((resolve,reject)=>{const req=indexedDB.open('four-keeps-local',1);req.onsuccess=()=>resolve(req.result);req.onerror=()=>reject(req.error)});
  const tx=db.transaction('campaigns','readwrite'),store=tx.objectStore('campaigns');
  const c:any=await new Promise(resolve=>{const req=store.getAll();req.onsuccess=()=>resolve(req.result[0])});
  c.character.level=5;c.location='Dasahi';c.inventoryLedger.currency={CP:0,SP:0,EP:0,GP:3000,PP:0};
  store.put(c);
  await new Promise<void>((resolve,reject)=>{tx.oncomplete=()=>resolve();tx.onerror=()=>reject(tx.error)});db.close();
 });
 await page.reload();await page.getByRole('button',{name:'Campaigns',exact:true}).click();
 await page.getByRole('button',{name:'Continue Adventure'}).click();
 await navigate(page,'Keep');
 const place=page.getByLabel('Bastion location');
 await place.getByLabel('Bastion name').fill('Wayfarer Lodge');
 await place.getByLabel('Bastion region').fill('Dasahi');
 await place.getByLabel('Bastion biome').selectOption('Forest');
 await place.getByRole('button',{name:'Save property'}).click();
 await expect.poll(async()=>(await saved(page)).bastion?.status).toBe('prospective');
 await place.getByLabel('First special facility').selectOption('garden');
 await place.getByLabel('First Garden type').selectOption('Herb');
 await place.getByLabel('Second special facility').selectOption('library');
 await place.getByRole('button',{name:'Confirm free Bastion facilities'}).click();
 await place.getByRole('button',{name:'Enter Bastion'}).click();
 await place.getByRole('button',{name:/Open Garden/}).click();
 await expect(place).toContainText('Garden plots: Herb');
 await place.getByLabel('Garden harvest plot 1').selectOption('Potion');
 await place.getByRole('button',{name:'Issue Harvest order'}).click();
 await expect.poll(async()=>(await saved(page)).bastion?.orders?.length).toBe(1);
 await expect(place.getByRole('button',{name:'Issue Harvest order'})).toBeDisabled();
 await navigate(page,'Adventure');
 await page.evaluate(async()=>{
  const db=await new Promise<IDBDatabase>((resolve,reject)=>{const req=indexedDB.open('four-keeps-local',1);req.onsuccess=()=>resolve(req.result);req.onerror=()=>reject(req.error)});
  const tx=db.transaction('campaigns','readwrite'),store=tx.objectStore('campaigns');
  const c:any=await new Promise(resolve=>{const req=store.getAll();req.onsuccess=()=>resolve(req.result[0])});
  c.elapsedMinutes=7*1440;store.put(c);
  await new Promise<void>((resolve,reject)=>{tx.oncomplete=()=>resolve();tx.onerror=()=>reject(tx.error)});db.close();
 });
 await page.reload();await page.getByRole('button',{name:'Campaigns',exact:true}).click();
 await page.getByRole('button',{name:'Continue Adventure'}).click();
 await navigate(page,'Keep');
 await expect.poll(async()=>(await saved(page)).bastion.stores?.[0]?.name).toBe('Potion of Healing');
 const harvested=await saved(page);
 expect(harvested.bastion.orders[0].status).toBe('resolved');
 await expect(place.getByLabel('Bastion projects')).toHaveCount(0);
 expect(harvested.inventoryLedger.gear.filter((x:any)=>x.name==='Potion of Healing')).toHaveLength(0);
 await expect(place.getByLabel('Bastion storage')).toContainText('Potion of Healing');
 await place.getByRole('button',{name:'Collect'}).click();
 await expect.poll(async()=>(await saved(page)).inventoryLedger.gear.some((x:any)=>x.name==='Potion of Healing')).toBe(true);
 expect((await saved(page)).bastion.stores).toHaveLength(0);
 await page.screenshot({path:'test-results/text-first-bastion-garden-iphone.png'});
});

test('iPhone normal tactical Rogue draws a carried Dagger while keeping a Shortbow in hand',async({page})=>{
 test.setTimeout(90000);
 await page.setViewportSize({width:390,height:844});
 await page.addInitScript(()=>{Math.random=()=>0.5;});
 await createAndImport(page,'rogue');
 await page.evaluate(async()=>{
  const db=await new Promise<IDBDatabase>((resolve,reject)=>{
   const r=indexedDB.open('four-keeps-local',1);
   r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(r.error);
  });
  const tx=db.transaction('campaigns','readwrite'),store=tx.objectStore('campaigns');
  const campaigns=await new Promise<any[]>(resolve=>{const r=store.getAll();r.onsuccess=()=>resolve(r.result);});
  const c=campaigns[0];
  const gear=c.inventoryLedger?.gear??[];
  for(const [name,count] of [['Shortbow',1],['Dagger',2],['Arrows',20]] as const){
   const existing=gear.find((row:{name:string})=>row.name===name);
   if(existing)existing.quantity=Math.max(existing.quantity,count);
   else gear.push({name,quantity:count});
  }
  c.inventoryLedger={...(c.inventoryLedger??{currency:{CP:0,SP:0,EP:0,GP:0,PP:0}}),gear};
  c.encounterLoadout={...c.encounterLoadout,weaponId:'shortbow',offhandWeaponId:undefined,shieldId:undefined};
  store.put(c);
  await new Promise<void>((resolve,reject)=>{tx.oncomplete=()=>resolve();tx.onerror=()=>reject(tx.error);});
  db.close();
  localStorage.setItem('four-keeps-access-code','browser-test-code');
  localStorage.setItem('four-keeps-dm-mode','on');
 });
 await page.route('**/api/dm',async route=>{
  const request=route.request().postDataJSON();
  const shared={worldUpdates:{},newFacts:[]};
  if(request.tacticalTurn){
   const actor=request.gameState.tactical.active;
   await route.fulfill({json:{...shared,narration:'The enemy holds position.',tacticalActions:[
    {kind:'action',actor,action:'Dodge'},{kind:'end',actor}
   ]}});return;
  }
  if(request.opening){await route.fulfill({json:{...shared,narration:'A bandit guards a narrow path.'}});return;}
  await route.fulfill({json:{...shared,narration:'The bandit approaches with a weapon ready.',
   combatStart:{enemyName:'Road bandit',battlefield:{
    size:8,objective:'Survive the bandit.',artwork:'forest-ruins-test.svg',
    actors:[{id:'bandit',label:'Road bandit',profile:'bandit',side:'enemies',square:{x:2,y:1}},
     {id:'guard',label:'Watchguard',profile:'guard',side:'allies',square:{x:6,y:5}}],
    starts:[{x:1,y:1}],difficult:[],obstacles:[],exits:[{x:0,y:1}]
   }}
  }});
 });
 await page.reload();
 await page.getByRole('button',{name:'Campaigns',exact:true}).click();
 await page.getByRole('button',{name:'Continue Adventure'}).click();
 await expect.poll(async()=> (await saved(page))?.journal?.some((entry:any)=>entry.id?.endsWith('-dm-opening'))).toBe(true);
 const composer=page.getByLabel('Message the Dungeon Master');
 await composer.fill('The bandit advances. I prepare to fight.');
 await page.getByRole('button',{name:'Send message to Dungeon Master'}).click();
 const panel=page.getByRole('region',{name:'Tactical battlefield'});
 await expect(panel.getByRole('button',{name:'Roll initiative'})).toBeVisible();
 await panel.getByRole('button',{name:'Roll initiative'}).click();
 const select=panel.getByLabel('Tactical attack weapon');
 await expect(select).toBeVisible();
 await expect(select.locator('option[value="dagger"]')).toHaveCount(1);
 await expect(select.locator('option[value="dagger:thrown"]')).toHaveCount(1);
 await select.selectOption('dagger');
 await expect(panel.getByLabel('Tactical held hands')).toContainText('Shortbow / Empty');
 await expect(panel.getByLabel('Tactical weapon interaction')).toContainText('draw Dagger');
 await panel.screenshot({path:'test-results/iphone-unified-carried-dagger-selector.png'});
 await panel.getByRole('button',{name:'Attack target'}).click();
 await expect.poll(async()=> (await saved(page))?.companionEncounter?.weaponHands?.off).toBe('dagger');
 const c=await saved(page);
 expect(c.encounterLoadout.weaponId).toBe('shortbow');
 expect(c.companionEncounter.weaponObjectInteractionUsed).toBe(false);
 expect(c.inventoryLedger.gear.find((g:{name:string})=>g.name==='Dagger').quantity).toBeGreaterThanOrEqual(2);
 await page.reload();
 const reloaded=await saved(page);
 expect(reloaded.companionEncounter.weaponHands).toMatchObject({main:'shortbow',off:'dagger'});
});

test('iPhone DM-approved bottle is picked up and thrown on the actual tactical map',async({page})=>{
 test.setTimeout(90000);
 await page.setViewportSize({width:390,height:844});
 await page.addInitScript(()=>{Math.random=()=>0.5;});
 await createAndImport(page,'rogue');
 await page.evaluate(async()=>{
  const db=await new Promise<IDBDatabase>((resolve,reject)=>{
   const r=indexedDB.open('four-keeps-local',1);
   r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(r.error);
  });
  const tx=db.transaction('campaigns','readwrite'),store=tx.objectStore('campaigns');
  const campaigns=await new Promise<any[]>(resolve=>{const r=store.getAll();r.onsuccess=()=>resolve(r.result);});
  const c=campaigns[0];
  const gear=c.inventoryLedger?.gear??[];
  for(const [name,count] of [['Shortbow',1],['Dagger',2],['Arrows',20]] as const){
   const existing=gear.find((row:{name:string})=>row.name===name);
   if(existing)existing.quantity=Math.max(existing.quantity,count);
   else gear.push({name,quantity:count});
  }
  c.inventoryLedger={...(c.inventoryLedger??{currency:{CP:0,SP:0,EP:0,GP:0,PP:0}}),gear};
  c.encounterLoadout={...c.encounterLoadout,weaponId:'shortbow',offhandWeaponId:undefined,shieldId:undefined};
  store.put(c);
  await new Promise<void>((resolve,reject)=>{tx.oncomplete=()=>resolve();tx.onerror=()=>reject(tx.error);});
  db.close();
  localStorage.setItem('four-keeps-access-code','browser-test-code');
  localStorage.setItem('four-keeps-dm-mode','on');
 });
 await page.route('**/api/dm',async route=>{
  const request=route.request().postDataJSON();
  const shared={worldUpdates:{},newFacts:[]};
  if(request.tacticalTurn){
   const actor=request.gameState.tactical.active;
   await route.fulfill({json:{...shared,narration:'The enemy holds position.',tacticalActions:[
    {kind:'action',actor,action:'Dodge'},{kind:'end',actor}
   ]}});return;
  }
  if(request.opening){await route.fulfill({json:{...shared,narration:'A bandit guards a narrow path.'}});return;}
  await route.fulfill({json:{...shared,narration:'The bandit approaches with a weapon ready.',
   combatStart:{enemyName:'Road bandit',battlefield:{
    size:8,objective:'Survive the bandit.',artwork:'forest-ruins-test.svg',
    actors:[{id:'bandit',label:'Road bandit',profile:'bandit',side:'enemies',square:{x:2,y:1}},
     {id:'guard',label:'Watchguard',profile:'guard',side:'allies',square:{x:6,y:5}}],
    starts:[{x:1,y:1}],difficult:[],obstacles:[],exits:[{x:0,y:1}],
    improvisedObjects:[{id:'bottle',name:'Glass bottle',square:{x:1,y:2},hp:2,damageType:'Piercing'}]
   }}
  }});
 });
 await page.reload();
 await page.getByRole('button',{name:'Campaigns',exact:true}).click();
 await page.getByRole('button',{name:'Continue Adventure'}).click();
 await expect.poll(async()=> (await saved(page))?.journal?.some((entry:any)=>entry.id?.endsWith('-dm-opening'))).toBe(true);
 const composer=page.getByLabel('Message the Dungeon Master');
 await composer.fill('The bandit advances. I prepare to fight.');
 await page.getByRole('button',{name:'Send message to Dungeon Master'}).click();
 const panel=page.getByRole('region',{name:'Tactical battlefield'});
 await expect(panel.getByRole('button',{name:'Roll initiative'})).toBeVisible();
 await panel.getByRole('button',{name:'Roll initiative'}).click();

 const improv=panel.getByLabel('Improvised weapon controls');
 await improv.locator('summary').click();
 await expect(improv.getByRole('button',{name:'Pick up Glass bottle'})).toBeVisible();
 await improv.getByRole('button',{name:'Pick up Glass bottle'}).click();
 await expect.poll(async()=> (await saved(page))?.companionEncounter?.improvisedScene?.bottle?.state).toBe('held');
 await expect(panel.getByLabel('Tactical held hands')).toContainText('Glass bottle');
 await improv.getByLabel('Choose improvised weapon').selectOption('scene:bottle:thrown');
 await expect(improv).toContainText('DM-approved: Piercing');
 await panel.screenshot({path:'test-results/iphone-improvised-bottle-picker.png'});
 await improv.getByRole('button',{name:'Improvised attack',exact:true}).click();
 await expect.poll(async()=> (await saved(page))?.companionEncounter?.improvisedScene?.bottle?.state).toBe('ground');
 const attacked=await saved(page);
 expect(attacked.companionEncounter.objects.bottle).toMatchObject({x:2,y:1,hp:2});
 expect(attacked.companionEncounter.weaponHands.off).toBeUndefined();
 expect(attacked.companionEncounter.participants.nighthawk.actionUsed).toBe(true);
 expect(attacked.encounterLoadout.weaponId).toBe('shortbow');
 expect(attacked.inventoryLedger.gear.find((g:{name:string})=>g.name==='Arrows').quantity).toBeGreaterThanOrEqual(20);
 await page.reload();
 const reloaded=await saved(page);
 expect(reloaded.companionEncounter.improvisedScene.bottle.state).toBe('ground');
 expect(reloaded.companionEncounter.objects.bottle.hp).toBe(2);
});

test('iPhone tactical Ready weapon and Opportunity reaction use real held gear',async({page})=>{
 test.setTimeout(90000);
 await page.setViewportSize({width:390,height:844});
 await page.addInitScript(()=>{Math.random=()=>0.5;});
 await createAndImport(page,'rogue');
 await page.evaluate(async()=>{
  const db=await new Promise<IDBDatabase>((resolve,reject)=>{
   const r=indexedDB.open('four-keeps-local',1);
   r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(r.error);
  });
  const tx=db.transaction('campaigns','readwrite'),store=tx.objectStore('campaigns');
  const campaigns=await new Promise<any[]>(resolve=>{const r=store.getAll();r.onsuccess=()=>resolve(r.result);});
  const c=campaigns[0];
  const gear=c.inventoryLedger?.gear??[];
  for(const [name,count] of [['Shortbow',1],['Dagger',2],['Arrows',20]] as const){
   const existing=gear.find((row:{name:string})=>row.name===name);
   if(existing)existing.quantity=Math.max(existing.quantity,count);
   else gear.push({name,quantity:count});
  }
  c.inventoryLedger={...(c.inventoryLedger??{currency:{CP:0,SP:0,EP:0,GP:0,PP:0}}),gear};
  c.encounterLoadout={...c.encounterLoadout,weaponId:'shortbow',offhandWeaponId:undefined,shieldId:undefined};
  store.put(c);
  await new Promise<void>((resolve,reject)=>{tx.oncomplete=()=>resolve();tx.onerror=()=>reject(tx.error);});
  db.close();
  localStorage.setItem('four-keeps-access-code','browser-test-code');
  localStorage.setItem('four-keeps-dm-mode','on');
 });
 await page.route('**/api/dm',async route=>{
  const request=route.request().postDataJSON();
  const shared={worldUpdates:{},newFacts:[]};
  if(request.tacticalTurn){
   const actor=request.gameState.tactical.active;
   await route.fulfill({json:{...shared,narration:'The enemy holds position.',tacticalActions:[
    {kind:'action',actor,action:'Dodge'},{kind:'end',actor}
   ]}});return;
  }
  if(request.opening){await route.fulfill({json:{...shared,narration:'A bandit guards a narrow path.'}});return;}
  await route.fulfill({json:{...shared,narration:'The bandit approaches with a weapon ready.',
   combatStart:{enemyName:'Road bandit',battlefield:{
    size:8,objective:'Survive the bandit.',artwork:'forest-ruins-test.svg',
    actors:[{id:'bandit',label:'Road bandit',profile:'bandit',side:'enemies',square:{x:2,y:1}},
     {id:'guard',label:'Watchguard',profile:'guard',side:'allies',square:{x:6,y:5}}],
    starts:[{x:1,y:1}],difficult:[],obstacles:[],exits:[{x:0,y:1}]
   }}
  }});
 });
 await page.reload();
 await page.getByRole('button',{name:'Campaigns',exact:true}).click();
 await page.getByRole('button',{name:'Continue Adventure'}).click();
 await expect.poll(async()=> (await saved(page))?.journal?.some((entry:any)=>entry.id?.endsWith('-dm-opening'))).toBe(true);
 const composer=page.getByLabel('Message the Dungeon Master');
 await composer.fill('The bandit advances. I prepare to fight.');
 await page.getByRole('button',{name:'Send message to Dungeon Master'}).click();
 const panel=page.getByRole('region',{name:'Tactical battlefield'});
 await expect(panel.getByRole('button',{name:'Roll initiative'})).toBeVisible();
 await panel.getByRole('button',{name:'Roll initiative'}).click();

 const actions=panel.locator('#tactical-action');
 await actions.selectOption('Ready');
 const readyWeapon=panel.getByLabel('Choose ready attack weapon');
 await expect(readyWeapon).toBeVisible();
 await expect(readyWeapon.locator('option[value="dagger"]')).toHaveCount(1);
 await readyWeapon.selectOption('dagger');
 await panel.screenshot({path:'test-results/iphone-held-readied-reaction-select.png'});
 await panel.getByRole('button',{name:'Use Action'}).click();
 await expect.poll(async()=> (await saved(page))?.companionEncounter?.phaseThree?.readiedWeaponId).toBe('dagger');
 const prepared=await saved(page);
 expect(prepared.companionEncounter.weaponHands).toMatchObject({main:'shortbow'});
 expect(prepared.companionEncounter.participants.nighthawk.actionUsed).toBe(true);
 await page.reload();
 expect((await saved(page)).companionEncounter.phaseThree.readiedWeaponId).toBe('dagger');
 // Inject the already-verifiable interruption state to test the compact
 // reaction UI; real enemy movement and 2024 reach logic have deterministic unit tests.
 await page.evaluate(async()=>{
  const db=await new Promise<IDBDatabase>((resolve,reject)=>{
   const r=indexedDB.open('four-keeps-local',1);
   r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(r.error);
  });
  const tx=db.transaction('campaigns','readwrite'),store=tx.objectStore('campaigns');
  const campaigns=await new Promise<any[]>(resolve=>{const r=store.getAll();r.onsuccess=()=>resolve(r.result);});
  const c=campaigns[0],battle=c.companionEncounter;
  battle.weaponHands={main:'shortbow',off:'dagger'};
  battle.participants.bandit.x=2;battle.participants.bandit.y=1;
  battle.phaseThree.readied=undefined;battle.phaseThree.readiedWeaponId=undefined;
  battle.pendingOpportunity={moverId:'bandit',attackerIds:['nighthawk'],
   from:{x:2,y:1},to:{x:3,y:1},destination:{x:3,y:1}};
  store.put(c);
  await new Promise<void>((resolve,reject)=>{tx.oncomplete=()=>resolve();tx.onerror=()=>reject(tx.error);});
  db.close();
 });
 await page.reload();
 await page.getByRole('button',{name:'Campaigns',exact:true}).click();
 await page.getByRole('button',{name:'Continue Adventure'}).click();
 const activePanel=page.getByRole('region',{name:'Tactical battlefield'});
 const opportunity=activePanel.getByRole('group',{name:'Opportunity attack reaction'});
 await expect(opportunity).toBeVisible();
 const reactionWeapon=opportunity.getByLabel('Opportunity weapon');
 await expect(reactionWeapon.locator('option[value="dagger"]')).toHaveCount(1);
 await expect(reactionWeapon.locator('option[value="longsword"]')).toHaveCount(0);
 await reactionWeapon.selectOption('dagger');
 await activePanel.screenshot({path:'test-results/iphone-held-opportunity-weapon-picker.png'});
 await opportunity.getByRole('button',{name:'Opportunity attack'}).click();
 await expect.poll(async()=> (await saved(page))?.companionEncounter?.participants?.nighthawk?.reactionUsed).toBe(true);
 const hit=await saved(page);
 expect(hit.companionEncounter.weaponHands).toMatchObject({main:'shortbow',off:'dagger'});
 expect(hit.encounterLoadout.weaponId).toBe('shortbow');
 await page.reload();
 expect((await saved(page)).companionEncounter.participants.nighthawk.reactionUsed).toBe(true);
});

test('iPhone Fighter uses held Scimitar Nick and Dual Wielder without extra Light attack',async({page})=>{
 test.setTimeout(90000);
 await page.setViewportSize({width:390,height:844});
 await page.addInitScript(()=>{Math.random=()=>0.01;});
 await createAndImport(page,'fighter');
 await page.evaluate(async()=>{
  const db=await new Promise<IDBDatabase>((resolve,reject)=>{
   const r=indexedDB.open('four-keeps-local',1);
   r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(r.error);
  });
  const tx=db.transaction('campaigns','readwrite'),store=tx.objectStore('campaigns');
  const campaigns=await new Promise<any[]>(resolve=>{const r=store.getAll();r.onsuccess=()=>resolve(r.result);});
  const c=campaigns[0];
  const gear=c.inventoryLedger?.gear??[];
  for(const [name,count] of [['Shortbow',1],['Shortsword',1],['Scimitar',1],['Arrows',20]] as const){
   const existing=gear.find((row:{name:string})=>row.name===name);
   if(existing)existing.quantity=Math.max(existing.quantity,count);
   else gear.push({name,quantity:count});
  }
  c.inventoryLedger={...(c.inventoryLedger??{currency:{CP:0,SP:0,EP:0,GP:0,PP:0}}),gear};
  c.encounterLoadout={...c.encounterLoadout,weaponId:'shortsword',offhandWeaponId:'scimitar',shieldId:undefined};
  c.character={...c.character,level:4,proficiencyBonus:2};
  c.characterBuild.selections.classChoices={
   ...c.characterBuild.selections.classChoices,
   'weapon-mastery':['Scimitar','Shortsword','Dagger'],
   'fighting-style':['Two-Weapon Fighting']
  };
  c.importedEarnedFeats=[{level:4,name:'Dual Wielder',legacyApproved:true}];
  store.put(c);
  await new Promise<void>((resolve,reject)=>{tx.oncomplete=()=>resolve();tx.onerror=()=>reject(tx.error);});
  db.close();
  localStorage.setItem('four-keeps-access-code','browser-test-code');
  localStorage.setItem('four-keeps-dm-mode','on');
 });
 await page.route('**/api/dm',async route=>{
  const request=route.request().postDataJSON();
  const shared={worldUpdates:{},newFacts:[]};
  if(request.tacticalTurn){
   const actor=request.gameState.tactical.active;
   await route.fulfill({json:{...shared,narration:'The enemy holds position.',tacticalActions:[
    {kind:'action',actor,action:'Dodge'},{kind:'end',actor}
   ]}});return;
  }
  if(request.opening){await route.fulfill({json:{...shared,narration:'A bandit guards a narrow path.'}});return;}
  await route.fulfill({json:{...shared,narration:'The bandit approaches with a weapon ready.',
   combatStart:{enemyName:'Road bandit',battlefield:{
    size:8,objective:'Survive the bandit.',artwork:'forest-ruins-test.svg',
    actors:[{id:'bandit',label:'Road bandit',profile:'bandit',side:'enemies',square:{x:2,y:1}},
     {id:'guard',label:'Watchguard',profile:'guard',side:'allies',square:{x:6,y:5}}],
    starts:[{x:1,y:1}],difficult:[],obstacles:[],exits:[{x:0,y:1}]
   }}
  }});
 });
 await page.reload();
 await page.getByRole('button',{name:'Campaigns',exact:true}).click();
 await page.getByRole('button',{name:'Continue Adventure'}).click();
 await expect.poll(async()=> (await saved(page))?.journal?.some((entry:any)=>entry.id?.endsWith('-dm-opening'))).toBe(true);
 const composer=page.getByLabel('Message the Dungeon Master');
 await composer.fill('The bandit advances. I prepare to fight.');
 await page.getByRole('button',{name:'Send message to Dungeon Master'}).click();
 const panel=page.getByRole('region',{name:'Tactical battlefield'});
 await expect(panel.getByRole('button',{name:'Roll initiative'})).toBeVisible();
 await panel.getByRole('button',{name:'Roll initiative'}).click();
 const chosen=panel.getByLabel('Tactical attack weapon');
 await expect(chosen.locator('option[value="shortsword"]')).toHaveCount(1);
 await chosen.selectOption('shortsword');
 await expect(panel.getByLabel('Tactical held hands')).toContainText('Shortsword / Scimitar');
 await panel.getByRole('button',{name:'Attack target'}).click();
 const extra=panel.getByLabel('Light and Dual Wielder extra attacks');
 await expect(extra).toBeVisible();
 const select=extra.getByLabel('Choose Light extra attack');
 await expect(select.locator('option[value="nick:scimitar"]')).toHaveCount(1);
 await select.selectOption('nick:scimitar');
 await panel.screenshot({path:'test-results/iphone-light-nick-held-weapon.png'});
 await extra.getByRole('button',{name:'Nick strike'}).click();
 await expect.poll(async()=> (await saved(page))?.companionEncounter?.lightAttack?.used).toBe(true);
 const nick=await saved(page);
 expect(nick.companionEncounter.participants.nighthawk.bonusActionUsed).toBe(false);
 expect(nick.encounterLoadout.weaponId).toBe('shortsword');
 expect(nick.companionEncounter.weaponHands).toMatchObject({main:'shortsword',off:'scimitar'});
 await expect(select.locator('option[value="nick:scimitar"]')).toHaveCount(0);
 await select.selectOption('dual-wielder:scimitar');
 await extra.getByRole('button',{name:'Dual Wielder strike'}).click();
 await expect.poll(async()=> (await saved(page))?.companionEncounter?.lightAttack?.dualWielderUsed).toBe(true);
 const after=await saved(page);
 expect(after.companionEncounter.participants.nighthawk.bonusActionUsed).toBe(true);
 expect(after.companionEncounter.weaponHands).toMatchObject({main:'shortsword',off:'scimitar'});
 expect(after.inventoryLedger.gear.find((g:{name:string})=>g.name==='Scimitar').quantity).toBeGreaterThanOrEqual(1);
 expect(after.encounterLoadout.weaponId).toBe('shortsword');
 await page.reload();
 expect((await saved(page)).companionEncounter.lightAttack).toMatchObject({used:true,dualWielderUsed:true});
});

test('iPhone Dual Wielder Quick Draw equips two actual weapons then throws a Nick dagger',async({page})=>{
 test.setTimeout(90000);
 await page.setViewportSize({width:390,height:844});
 await page.addInitScript(()=>{Math.random=()=>0.01;});
 await createAndImport(page,'fighter');
 await page.evaluate(async()=>{
  const db=await new Promise<IDBDatabase>((resolve,reject)=>{
   const r=indexedDB.open('four-keeps-local',1);
   r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(r.error);
  });
  const tx=db.transaction('campaigns','readwrite'),store=tx.objectStore('campaigns');
  const campaigns=await new Promise<any[]>(resolve=>{const r=store.getAll();r.onsuccess=()=>resolve(r.result);});
  const c=campaigns[0];
  const gear=c.inventoryLedger?.gear??[];
  for(const [name,count] of [['Shortbow',1],['Shortsword',1],['Dagger',2],['Scimitar',1],['Arrows',20]] as const){
   const existing=gear.find((row:{name:string})=>row.name===name);
   if(existing)existing.quantity=Math.max(existing.quantity,count);
   else gear.push({name,quantity:count});
  }
  c.inventoryLedger={...(c.inventoryLedger??{currency:{CP:0,SP:0,EP:0,GP:0,PP:0}}),gear};
  c.encounterLoadout={...c.encounterLoadout,weaponId:'shortsword',offhandWeaponId:'scimitar',shieldId:undefined};
  c.character={...c.character,level:4,proficiencyBonus:2};
  c.characterBuild.selections.classChoices={
   ...c.characterBuild.selections.classChoices,
   'weapon-mastery':['Scimitar','Shortsword','Dagger'],
   'fighting-style':['Two-Weapon Fighting']
  };
  c.importedEarnedFeats=[{level:4,name:'Dual Wielder',legacyApproved:true}];
  store.put(c);
  await new Promise<void>((resolve,reject)=>{tx.oncomplete=()=>resolve();tx.onerror=()=>reject(tx.error);});
  db.close();
  localStorage.setItem('four-keeps-access-code','browser-test-code');
  localStorage.setItem('four-keeps-dm-mode','on');
 });
 await page.route('**/api/dm',async route=>{
  const request=route.request().postDataJSON();
  const shared={worldUpdates:{},newFacts:[]};
  if(request.tacticalTurn){
   const actor=request.gameState.tactical.active;
   await route.fulfill({json:{...shared,narration:'The enemy holds position.',tacticalActions:[
    {kind:'action',actor,action:'Dodge'},{kind:'end',actor}
   ]}});return;
  }
  if(request.opening){await route.fulfill({json:{...shared,narration:'A bandit guards a narrow path.'}});return;}
  await route.fulfill({json:{...shared,narration:'The bandit approaches with a weapon ready.',
   combatStart:{enemyName:'Road bandit',battlefield:{
    size:8,objective:'Survive the bandit.',artwork:'forest-ruins-test.svg',
    actors:[{id:'bandit',label:'Road bandit',profile:'bandit',side:'enemies',square:{x:2,y:1}},
     {id:'guard',label:'Watchguard',profile:'guard',side:'allies',square:{x:6,y:5}}],
    starts:[{x:1,y:1}],difficult:[],obstacles:[],exits:[{x:0,y:1}]
   }}
  }});
 });
 await page.reload();
 await page.getByRole('button',{name:'Campaigns',exact:true}).click();
 await page.getByRole('button',{name:'Continue Adventure'}).click();
 await expect.poll(async()=> (await saved(page))?.journal?.some((entry:any)=>entry.id?.endsWith('-dm-opening'))).toBe(true);
 const composer=page.getByLabel('Message the Dungeon Master');
 await composer.fill('The bandit advances. I prepare to fight.');
 await page.getByRole('button',{name:'Send message to Dungeon Master'}).click();
 const panel=page.getByRole('region',{name:'Tactical battlefield'});
 await expect(panel.getByRole('button',{name:'Roll initiative'})).toBeVisible();
 await panel.getByRole('button',{name:'Roll initiative'}).click();
 await page.evaluate(async()=>{
  const db=await new Promise<IDBDatabase>((resolve,reject)=>{
   const r=indexedDB.open('four-keeps-local',1);
   r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(r.error);
  });
  const tx=db.transaction('campaigns','readwrite'),store=tx.objectStore('campaigns');
  const items=await new Promise<any[]>(resolve=>{const r=store.getAll();r.onsuccess=()=>resolve(r.result);});
  const c=items[0],b=c.companionEncounter;
  b.order=['nighthawk','bandit','guard'];b.turnIndex=0;
  b.participants.bandit.hp=120;b.participants.bandit.maxHp=120;
  b.participants.guard.x=3;b.participants.guard.y=1;
  b.weaponHands={};b.weaponObjectInteractionUsed=false;
  store.put(c);
  await new Promise<void>((resolve,reject)=>{tx.oncomplete=()=>resolve();tx.onerror=()=>reject(tx.error);});
  db.close();
 });
 await page.reload();
 await page.getByRole('button',{name:'Campaigns',exact:true}).click();
 await page.getByRole('button',{name:'Continue Adventure'}).click();
 const tactical=page.getByRole('region',{name:'Tactical battlefield'});

 const controls=tactical.getByLabel('Dual Wielder Quick Draw controls');
 await controls.locator('summary').click();
 await controls.getByLabel('Quick Draw first weapon').selectOption('shortsword');
 await controls.getByLabel('Quick Draw second weapon').selectOption('dagger');
 await controls.getByRole('button',{name:'Draw both'}).click();
 await expect.poll(async()=> (await saved(page))?.companionEncounter?.weaponObjectInteractionUsed).toBe(true);
 await expect(tactical.getByLabel('Tactical held hands')).toContainText('Shortsword / Dagger');
 await tactical.getByLabel('Tactical attack weapon').selectOption('shortsword');
 await tactical.getByRole('button',{name:'Attack target'}).click();
 const extra=tactical.getByLabel('Light and Dual Wielder extra attacks');
 const picker=extra.getByLabel('Choose Light extra attack');
 await expect(picker.locator('option[value="nick:dagger:thrown"]')).toHaveCount(1);
 await picker.selectOption('nick:dagger:thrown');
 await tactical.screenshot({path:'test-results/iphone-quick-draw-thrown-nick.png'});
 await extra.getByRole('button',{name:'Nick strike'}).click();
 await expect.poll(async()=> (await saved(page))?.companionEncounter?.thrownWeaponsPendingRecovery?.Dagger).toBe(1);
 const after=await saved(page);
 expect(after.companionEncounter.lightAttack.used).toBe(true);
 expect(after.companionEncounter.participants.nighthawk.bonusActionUsed).toBe(false);
 expect(after.inventoryLedger.gear.find((g:{name:string})=>g.name==='Dagger').quantity).toBe(1);
 expect(after.companionEncounter.weaponHands).toMatchObject({main:'shortsword'});
 expect(after.companionEncounter.weaponHands.off).toBeUndefined();
 await page.reload();
 expect((await saved(page)).companionEncounter.thrownWeaponsPendingRecovery.Dagger).toBe(1);
});

test('iPhone Rogue Sneak Attack on held Nick dagger uses real action economy',async({page})=>{
 test.setTimeout(90000);
 await page.setViewportSize({width:390,height:844});
 await page.addInitScript(()=>{Math.random=()=>0.65;});
 await createAndImport(page,'rogue');
 await page.evaluate(async()=>{
  const db=await new Promise<IDBDatabase>((resolve,reject)=>{
   const r=indexedDB.open('four-keeps-local',1);
   r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(r.error);
  });
  const tx=db.transaction('campaigns','readwrite'),store=tx.objectStore('campaigns');
  const campaigns=await new Promise<any[]>(resolve=>{const r=store.getAll();r.onsuccess=()=>resolve(r.result);});
  const c=campaigns[0];
  const gear=c.inventoryLedger?.gear??[];
  for(const [name,count] of [['Shortbow',1],['Shortsword',1],['Dagger',1],['Arrows',20]] as const){
   const existing=gear.find((row:{name:string})=>row.name===name);
   if(existing)existing.quantity=Math.max(existing.quantity,count);
   else gear.push({name,quantity:count});
  }
  c.inventoryLedger={...(c.inventoryLedger??{currency:{CP:0,SP:0,EP:0,GP:0,PP:0}}),gear};
  c.encounterLoadout={...c.encounterLoadout,weaponId:'shortsword',offhandWeaponId:'dagger',shieldId:undefined};
  c.character={...c.character,level:3,proficiencyBonus:2};
  // Preserve the Rogue's valid imported class choices and trained Dagger Nick mastery.
  store.put(c);
  await new Promise<void>((resolve,reject)=>{tx.oncomplete=()=>resolve();tx.onerror=()=>reject(tx.error);});
  db.close();
  localStorage.setItem('four-keeps-access-code','browser-test-code');
  localStorage.setItem('four-keeps-dm-mode','on');
 });
 await page.route('**/api/dm',async route=>{
  const request=route.request().postDataJSON();
  const shared={worldUpdates:{},newFacts:[]};
  if(request.tacticalTurn){
   const actor=request.gameState.tactical.active;
   await route.fulfill({json:{...shared,narration:'The enemy holds position.',tacticalActions:[
    {kind:'action',actor,action:'Dodge'},{kind:'end',actor}
   ]}});return;
  }
  if(request.opening){await route.fulfill({json:{...shared,narration:'A bandit guards a narrow path.'}});return;}
  await route.fulfill({json:{...shared,narration:'The bandit approaches with a weapon ready.',
   combatStart:{enemyName:'Road bandit',battlefield:{
    size:8,objective:'Survive the bandit.',artwork:'forest-ruins-test.svg',
    actors:[{id:'bandit',label:'Road bandit',profile:'bandit',side:'enemies',square:{x:2,y:1}},
     {id:'guard',label:'Watchguard',profile:'guard',side:'allies',square:{x:6,y:5}}],
    starts:[{x:1,y:1}],difficult:[],obstacles:[],exits:[{x:0,y:1}]
   }}
  }});
 });
 await page.reload();
 await page.getByRole('button',{name:'Campaigns',exact:true}).click();
 await page.getByRole('button',{name:'Continue Adventure'}).click();
 await expect.poll(async()=> (await saved(page))?.journal?.some((entry:any)=>entry.id?.endsWith('-dm-opening'))).toBe(true);
 const composer=page.getByLabel('Message the Dungeon Master');
 await composer.fill('The bandit advances. I prepare to fight.');
 await page.getByRole('button',{name:'Send message to Dungeon Master'}).click();
 const panel=page.getByRole('region',{name:'Tactical battlefield'});
 await expect(panel.getByRole('button',{name:'Roll initiative'})).toBeVisible();
 await panel.getByRole('button',{name:'Roll initiative'}).click();
 await page.evaluate(async()=>{
  const db=await new Promise<IDBDatabase>((resolve,reject)=>{
   const r=indexedDB.open('four-keeps-local',1);
   r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(r.error);
  });
  const tx=db.transaction('campaigns','readwrite'),store=tx.objectStore('campaigns');
  const items=await new Promise<any[]>(resolve=>{const r=store.getAll();r.onsuccess=()=>resolve(r.result);});
  const c=items[0],b=c.companionEncounter;
  b.order=['nighthawk','bandit','guard'];b.turnIndex=0;
  b.participants.bandit.hp=120;b.participants.bandit.maxHp=120;
  b.participants.guard.x=3;b.participants.guard.y=1;
  b.weaponHands={main:'shortsword',off:'dagger'};b.weaponObjectInteractionUsed=false;
  store.put(c);
  await new Promise<void>((resolve,reject)=>{tx.oncomplete=()=>resolve();tx.onerror=()=>reject(tx.error);});
  db.close();
 });
 await page.reload();
 await page.getByRole('button',{name:'Campaigns',exact:true}).click();
 await page.getByRole('button',{name:'Continue Adventure'}).click();
 const tactical=page.getByRole('region',{name:'Tactical battlefield'});

 await tactical.getByLabel('Tactical attack weapon').selectOption('shortsword');
 await tactical.getByRole('button',{name:'Attack target'}).click();
 const extra=tactical.getByLabel('Light and Dual Wielder extra attacks');
 const picker=extra.getByLabel('Choose Light extra attack');
 await expect(picker.locator('option[value="nick:dagger"]')).toHaveCount(1);
 await picker.selectOption('nick:dagger');
 await extra.getByLabel('Sneak Attack on Light extra').check();
 await tactical.screenshot({path:'test-results/iphone-rogue-offhand-sneak.png'});
 await extra.getByRole('button',{name:'Nick strike'}).click();
 await expect.poll(async()=> (await saved(page))?.companionEncounter?.participants?.nighthawk?.rogueSneakUsed).toBe(true);
 const after=await saved(page);
 expect(after.companionEncounter.lightAttack.used).toBe(true);
 expect(after.companionEncounter.participants.nighthawk.bonusActionUsed).toBe(false);
 expect(after.companionEncounter.weaponHands).toMatchObject({main:'shortsword',off:'dagger'});
 expect(after.encounterLoadout.weaponId).toBe('shortsword');
 await page.reload();
 expect((await saved(page)).companionEncounter.participants.nighthawk.rogueSneakUsed).toBe(true);
});

test('iPhone Attack-action Quick Draw pair and physical thrown dagger pickup',async({page})=>{
 test.setTimeout(90000);
 await page.setViewportSize({width:390,height:844});
 await page.addInitScript(()=>{Math.random=()=>0.01;});
 await createAndImport(page,'fighter');
 await page.evaluate(async()=>{
  const db=await new Promise<IDBDatabase>((resolve,reject)=>{
   const r=indexedDB.open('four-keeps-local',1);
   r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(r.error);
  });
  const tx=db.transaction('campaigns','readwrite'),store=tx.objectStore('campaigns');
  const campaigns=await new Promise<any[]>(resolve=>{const r=store.getAll();r.onsuccess=()=>resolve(r.result);});
  const c=campaigns[0];
  const gear=c.inventoryLedger?.gear??[];
  for(const [name,count] of [['Shortbow',1],['Shortsword',1],['Dagger',2],['Scimitar',1],['Arrows',20]] as const){
   const existing=gear.find((row:{name:string})=>row.name===name);
   if(existing)existing.quantity=Math.max(existing.quantity,count);
   else gear.push({name,quantity:count});
  }
  c.inventoryLedger={...(c.inventoryLedger??{currency:{CP:0,SP:0,EP:0,GP:0,PP:0}}),gear};
  c.encounterLoadout={...c.encounterLoadout,weaponId:'shortsword',offhandWeaponId:'scimitar',shieldId:undefined};
  c.character={...c.character,level:4,proficiencyBonus:2};
  c.characterBuild.selections.classChoices={
   ...c.characterBuild.selections.classChoices,
   'weapon-mastery':['Scimitar','Shortsword','Dagger'],
   'fighting-style':['Two-Weapon Fighting']
  };
  c.importedEarnedFeats=[{level:4,name:'Dual Wielder',legacyApproved:true}];
  store.put(c);
  await new Promise<void>((resolve,reject)=>{tx.oncomplete=()=>resolve();tx.onerror=()=>reject(tx.error);});
  db.close();
  localStorage.setItem('four-keeps-access-code','browser-test-code');
  localStorage.setItem('four-keeps-dm-mode','on');
 });
 await page.route('**/api/dm',async route=>{
  const request=route.request().postDataJSON();
  const shared={worldUpdates:{},newFacts:[]};
  if(request.tacticalTurn){
   const actor=request.gameState.tactical.active;
   await route.fulfill({json:{...shared,narration:'The enemy holds position.',tacticalActions:[
    {kind:'action',actor,action:'Dodge'},{kind:'end',actor}
   ]}});return;
  }
  if(request.opening){await route.fulfill({json:{...shared,narration:'A bandit guards a narrow path.'}});return;}
  await route.fulfill({json:{...shared,narration:'The bandit approaches with a weapon ready.',
   combatStart:{enemyName:'Road bandit',battlefield:{
    size:8,objective:'Survive the bandit.',artwork:'forest-ruins-test.svg',
    actors:[{id:'bandit',label:'Road bandit',profile:'bandit',side:'enemies',square:{x:2,y:1}},
     {id:'guard',label:'Watchguard',profile:'guard',side:'allies',square:{x:6,y:5}}],
    starts:[{x:1,y:1}],difficult:[],obstacles:[],exits:[{x:0,y:1}]
   }}
  }});
 });
 await page.reload();
 await page.getByRole('button',{name:'Campaigns',exact:true}).click();
 await page.getByRole('button',{name:'Continue Adventure'}).click();
 await expect.poll(async()=> (await saved(page))?.journal?.some((entry:any)=>entry.id?.endsWith('-dm-opening'))).toBe(true);
 const composer=page.getByLabel('Message the Dungeon Master');
 await composer.fill('The bandit advances. I prepare to fight.');
 await page.getByRole('button',{name:'Send message to Dungeon Master'}).click();
 const panel=page.getByRole('region',{name:'Tactical battlefield'});
 await expect(panel.getByRole('button',{name:'Roll initiative'})).toBeVisible();
 await panel.getByRole('button',{name:'Roll initiative'}).click();
 await page.evaluate(async()=>{
  const db=await new Promise<IDBDatabase>((resolve,reject)=>{
   const r=indexedDB.open('four-keeps-local',1);
   r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(r.error);
  });
  const tx=db.transaction('campaigns','readwrite'),store=tx.objectStore('campaigns');
  const items=await new Promise<any[]>(resolve=>{const r=store.getAll();r.onsuccess=()=>resolve(r.result);});
  const c=items[0],b=c.companionEncounter;
  b.order=['nighthawk','bandit','guard'];b.turnIndex=0;
  b.participants.bandit.hp=120;b.participants.bandit.maxHp=120;
  b.participants.guard.x=3;b.participants.guard.y=1;
  b.weaponHands={};b.weaponObjectInteractionUsed=false;
  store.put(c);
  await new Promise<void>((resolve,reject)=>{tx.oncomplete=()=>resolve();tx.onerror=()=>reject(tx.error);});
  db.close();
 });
 await page.reload();
 await page.getByRole('button',{name:'Campaigns',exact:true}).click();
 await page.getByRole('button',{name:'Continue Adventure'}).click();
 const tactical=page.getByRole('region',{name:'Tactical battlefield'});


 const controls=tactical.getByLabel('Dual Wielder Quick Draw controls');
 await controls.locator('summary').click();
 await tactical.getByLabel('Tactical attack weapon').selectOption('shortsword');
 await controls.getByLabel('Attack Quick Draw partner').selectOption('dagger');
 await tactical.getByRole('button',{name:'Attack target'}).click();
 await expect.poll(async()=> (await saved(page))?.companionEncounter?.weaponHands?.off).toBe('dagger');
 const paired=await saved(page);
 expect(paired.companionEncounter.weaponHands).toMatchObject({main:'shortsword',off:'dagger'});
 expect(paired.companionEncounter.weaponObjectInteractionUsed).toBe(false);
 expect(paired.companionEncounter.log.some((l:string)=>l.includes('Quick Draw Attack interaction'))).toBe(true);
 const extra=tactical.getByLabel('Light and Dual Wielder extra attacks');
 const picker=extra.getByLabel('Choose Light extra attack');
 await picker.selectOption('nick:dagger:thrown');
 await extra.getByRole('button',{name:'Nick strike'}).click();
 await expect.poll(async()=> (await saved(page))?.companionEncounter?.thrownWeaponsPendingRecovery?.Dagger).toBe(1);
 const thrown=await saved(page);
 const landed=Object.entries(thrown.companionEncounter.improvisedThrownLocations??{})
  .find(([key])=>key.startsWith('ordinary:')) as [string,{name:string;x:number;y:number;recovered?:boolean}]|undefined;
 expect(landed).toBeDefined();
 expect(landed?.[1]).toMatchObject({name:'Dagger',x:2,y:1});
 expect(thrown.inventoryLedger.gear.find((g:{name:string})=>g.name==='Dagger').quantity).toBe(1);
 await tactical.screenshot({path:'test-results/iphone-attack-quickdraw-ordinary-thrown-pickup.png'});
 const improvised=tactical.getByLabel('Improvised weapon controls');
 await improvised.locator('summary').click();
 await improvised.getByRole('button',{name:'Recover Dagger'}).click();
 await expect.poll(async()=> (await saved(page))?.companionEncounter?.thrownWeaponsPendingRecovery?.Dagger).toBe(0);
 const recovered=await saved(page);
 expect(recovered.inventoryLedger.gear.find((g:{name:string})=>g.name==='Dagger').quantity).toBe(2);
 expect(recovered.companionEncounter.improvisedThrownLocations[landed![0]].recovered).toBe(true);
 expect(recovered.companionEncounter.weaponObjectInteractionUsed).toBe(true);
 await page.reload();
 expect((await saved(page)).companionEncounter.improvisedThrownLocations[landed![0]].recovered).toBe(true);
});

test('iPhone reaction Topple mastery resolves within original tactical screen',async({page})=>{
 test.setTimeout(90000);
 await page.setViewportSize({width:390,height:844});
 await page.addInitScript(()=>{Math.random=()=>0.6;});
 await createAndImport(page,'fighter');
 await page.evaluate(async()=>{
  const db=await new Promise<IDBDatabase>((resolve,reject)=>{
   const r=indexedDB.open('four-keeps-local',1);
   r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(r.error);
  });
  const tx=db.transaction('campaigns','readwrite'),store=tx.objectStore('campaigns');
  const campaigns=await new Promise<any[]>(resolve=>{const r=store.getAll();r.onsuccess=()=>resolve(r.result);});
  const c=campaigns[0];
  const gear=c.inventoryLedger?.gear??[];
  for(const [name,count] of [['Shortbow',1],['Shortsword',1],['Dagger',2],['Quarterstaff',1],['Scimitar',1],['Arrows',20]] as const){
   const existing=gear.find((row:{name:string})=>row.name===name);
   if(existing)existing.quantity=Math.max(existing.quantity,count);
   else gear.push({name,quantity:count});
  }
  c.inventoryLedger={...(c.inventoryLedger??{currency:{CP:0,SP:0,EP:0,GP:0,PP:0}}),gear};
  c.encounterLoadout={...c.encounterLoadout,weaponId:'shortsword',offhandWeaponId:'scimitar',shieldId:undefined};
  c.character={...c.character,level:4,proficiencyBonus:2};
  c.characterBuild.selections.classChoices={
   ...c.characterBuild.selections.classChoices,
   'weapon-mastery':['Quarterstaff','Shortsword','Dagger'],
   'fighting-style':['Two-Weapon Fighting']
  };
  c.importedEarnedFeats=[{level:4,name:'Dual Wielder',legacyApproved:true}];
  store.put(c);
  await new Promise<void>((resolve,reject)=>{tx.oncomplete=()=>resolve();tx.onerror=()=>reject(tx.error);});
  db.close();
  localStorage.setItem('four-keeps-access-code','browser-test-code');
  localStorage.setItem('four-keeps-dm-mode','on');
 });
 await page.route('**/api/dm',async route=>{
  const request=route.request().postDataJSON();
  const shared={worldUpdates:{},newFacts:[]};
  if(request.tacticalTurn){
   const actor=request.gameState.tactical.active;
   await route.fulfill({json:{...shared,narration:'The enemy holds position.',tacticalActions:[
    {kind:'action',actor,action:'Dodge'},{kind:'end',actor}
   ]}});return;
  }
  if(request.opening){await route.fulfill({json:{...shared,narration:'A bandit guards a narrow path.'}});return;}
  await route.fulfill({json:{...shared,narration:'The bandit approaches with a weapon ready.',
   combatStart:{enemyName:'Road bandit',battlefield:{
    size:8,objective:'Survive the bandit.',artwork:'forest-ruins-test.svg',
    actors:[{id:'bandit',label:'Road bandit',profile:'bandit',side:'enemies',square:{x:2,y:1}},
     {id:'guard',label:'Watchguard',profile:'guard',side:'allies',square:{x:6,y:5}}],
    starts:[{x:1,y:1}],difficult:[],obstacles:[],exits:[{x:0,y:1}]
   }}
  }});
 });
 await page.reload();
 await page.getByRole('button',{name:'Campaigns',exact:true}).click();
 await page.getByRole('button',{name:'Continue Adventure'}).click();
 await expect.poll(async()=> (await saved(page))?.journal?.some((entry:any)=>entry.id?.endsWith('-dm-opening'))).toBe(true);
 const composer=page.getByLabel('Message the Dungeon Master');
 await composer.fill('The bandit advances. I prepare to fight.');
 await page.getByRole('button',{name:'Send message to Dungeon Master'}).click();
 const panel=page.getByRole('region',{name:'Tactical battlefield'});
 await expect(panel.getByRole('button',{name:'Roll initiative'})).toBeVisible();
 await panel.getByRole('button',{name:'Roll initiative'}).click();
 await page.evaluate(async()=>{
  const db=await new Promise<IDBDatabase>((resolve,reject)=>{
   const r=indexedDB.open('four-keeps-local',1);
   r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(r.error);
  });
  const tx=db.transaction('campaigns','readwrite'),store=tx.objectStore('campaigns');
  const items=await new Promise<any[]>(resolve=>{const r=store.getAll();r.onsuccess=()=>resolve(r.result);});
  const c=items[0],b=c.companionEncounter;
  b.order=['nighthawk','bandit','guard'];b.turnIndex=0;
  b.participants.bandit.hp=120;b.participants.bandit.maxHp=120;
  b.participants.guard.x=3;b.participants.guard.y=1;
  b.weaponHands={};b.weaponObjectInteractionUsed=false;
  store.put(c);
  await new Promise<void>((resolve,reject)=>{tx.oncomplete=()=>resolve();tx.onerror=()=>reject(tx.error);});
  db.close();
 });
 await page.reload();
 await page.getByRole('button',{name:'Campaigns',exact:true}).click();
 await page.getByRole('button',{name:'Continue Adventure'}).click();
 const tactical=page.getByRole('region',{name:'Tactical battlefield'});


 await page.evaluate(async()=>{
  const db=await new Promise<IDBDatabase>((resolve,reject)=>{
   const r=indexedDB.open('four-keeps-local',1);
   r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(r.error);
  });
  const tx=db.transaction('campaigns','readwrite'),store=tx.objectStore('campaigns');
  const c=(await new Promise<any[]>(resolve=>{const r=store.getAll();r.onsuccess=()=>resolve(r.result);}))[0];
  const b=c.companionEncounter;
  b.weaponHands={main:'quarterstaff',off:undefined};
  b.participants.nighthawk.reactionUsed=false;
  b.participants.bandit.x=2;b.participants.bandit.y=1;
  b.pendingOpportunity={moverId:'bandit',attackerIds:['nighthawk'],
   from:{x:2,y:1},to:{x:3,y:1},destination:{x:3,y:1}};
  store.put(c);
  await new Promise<void>((resolve,reject)=>{tx.oncomplete=()=>resolve();tx.onerror=()=>reject(tx.error);});
  db.close();
 });
 await page.reload();
 await page.getByRole('button',{name:'Campaigns',exact:true}).click();
 await page.getByRole('button',{name:'Continue Adventure'}).click();
 const field=page.getByRole('region',{name:'Tactical battlefield'});
 const opportunity=field.getByRole('group',{name:'Opportunity attack reaction'});
 await expect(opportunity).toBeVisible();
 const choice=opportunity.getByLabel('Opportunity weapon');
 await choice.selectOption('quarterstaff');
 await opportunity.getByRole('button',{name:'Opportunity attack'}).click();
 await expect.poll(async()=> (await saved(page))?.companionEncounter?.weaponFollowup?.kind).toBe('Topple');
 const followup=field.getByLabel('Tactical weapon mastery follow-up');
 await expect(followup).toContainText('Topple mastery');
 await field.screenshot({path:'test-results/iphone-reaction-topple-followup.png'});
 await followup.getByRole('button',{name:'Roll target Constitution save'}).click();
 await expect.poll(async()=> (await saved(page))?.companionEncounter?.weaponFollowup).toBeUndefined();
 const after=await saved(page);
 expect(after.companionEncounter.participants.nighthawk.reactionUsed).toBe(true);
 expect(after.companionEncounter.log.some((l:string)=>l.includes('Topple · Constitution save'))).toBe(true);
 await page.reload();
 expect((await saved(page)).companionEncounter.weaponFollowup).toBeUndefined();
});


test('iPhone Nighthawk Wayfarer earns Lucky and preserves its spendable pool on reload',async({page})=>{
 test.setTimeout(90000);
 await page.setViewportSize({width:390,height:844});
 await createAndImport(page,'rogue',true);
 await navigate(page,'Player');
 await page.getByRole('button',{name:'Show Features & Spells'}).click();
 const sheet=page.getByLabel('Imported player character');
 const pool=page.getByLabel('Player class resources');
 await expect(sheet.getByLabel('Earned feats')).toContainText('Lucky');
 await expect(pool).toContainText('Luck Points');
 await expect(pool).toContainText('2 / 2 remaining');
 await expect(pool.getByRole('button',{name:'Spend Luck Points use'})).toHaveCount(0);
 await page.screenshot({path:'screenshots/iphone-nighthawk-lucky-resource.png',fullPage:false});
 await page.reload();
 await page.getByRole('button',{name:'Campaigns',exact:true}).click();
 await page.getByRole('button',{name:'Continue Adventure'}).click();
 await navigate(page,'Player');
 await page.getByRole('button',{name:'Show Features & Spells'}).click();
 await expect(page.getByLabel('Player class resources')).toContainText('2 / 2 remaining');
});

test('iPhone Feat Lab grants temporary feats and leaves the campaign unchanged',async({page})=>{
 test.setTimeout(90000);
 await page.setViewportSize({width:390,height:844});
 await createAndImport(page,'rogue');
 await navigate(page,'Developer');
 const lab=page.getByLabel('Developer Feat Lab');
 await lab.locator('summary').click();
 await lab.getByLabel('Feat Lab level').selectOption('9');
 await lab.getByLabel('Feat Lab d20').fill('12');
 await lab.getByRole('button',{name:'Grant to test character'}).click();
 await lab.getByRole('button',{name:'Evaluate test'}).click();
 await expect(lab.getByLabel('Feat Lab result')).toContainText('Initiative modifier from feat: +4');
 await lab.getByLabel('Feat Lab feat').selectOption('lucky');
 await lab.getByRole('button',{name:'Grant to test character'}).click();
 await lab.getByLabel('Feat Lab d20').fill('2');
 await lab.getByLabel('Feat Lab second d20').fill('19');
 await lab.getByRole('button',{name:'Evaluate test'}).click();
 await expect(lab.getByLabel('Feat Lab result')).toContainText('Highest: 19');
 await expect(lab).toContainText('Test Luck Points remaining: 3');
 await page.screenshot({path:'screenshots/iphone-developer-feat-lab.png',fullPage:false});
 await lab.getByLabel('Feat Lab feat').selectOption('healer');
 await lab.getByRole('button',{name:'Grant to test character'}).click();
 await lab.getByLabel('Feat Lab Hit Die').fill('5');
 await lab.getByRole('button',{name:'Evaluate test'}).click();
 await expect(lab.getByLabel('Feat Lab Origin mechanics')).toContainText('Battle Medic');
 await lab.getByLabel('Feat Lab feat').selectOption('musician');
 await lab.getByRole('button',{name:'Grant to test character'}).click();
 await lab.getByRole('button',{name:'Evaluate test'}).click();
 await expect(lab.getByLabel('Feat Lab Origin mechanics')).toContainText('up to 4');
 await lab.getByRole('button',{name:'Reset Lab'}).click();
 await expect(lab.getByLabel('Feat Lab grants')).toContainText('None');
 await navigate(page,'Player');
 await page.getByRole('button',{name:'Show Features & Spells'}).click();
 await expect(page.getByLabel('Earned feats')).not.toContainText('Lucky');
 await expect(page.getByLabel('Earned feats')).toContainText('Alert');
});

test('iPhone Skilled origin choice grants three additional proficiencies',async({page})=>{
 test.setTimeout(90000);
 await page.setViewportSize({width:390,height:844});
 await createAndImport(page,'rogue',false,true);
 await navigate(page,'Player');
 await page.getByRole('button',{name:'Show Features & Spells'}).click();
 const sheet=page.getByLabel('Imported player character');
 await expect(sheet.getByLabel('Earned feats')).toContainText('Skilled');
 await page.getByRole('button',{name:'Show Character'}).click();
 await expect(sheet).toContainText('Arcana');
 await expect(sheet).toContainText('Athletics');
 await expect(sheet).toContainText('Survival');
 await page.screenshot({path:'screenshots/iphone-skilled-origin-feat.png',fullPage:false});
});

test('iPhone Heroic Inspiration rerolls an already locked skill-check die and persists original roll',async({page})=>{
 test.setTimeout(90000);
 await page.setViewportSize({width:390,height:844});
 await createAndImport(page,'rogue');
 await page.evaluate(async()=>{
  const db=await new Promise<IDBDatabase>((resolve,reject)=>{
   const r=indexedDB.open('four-keeps-local',1);r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(r.error);
  });
  const tx=db.transaction('campaigns','readwrite'),store=tx.objectStore('campaigns');
  const records=await new Promise<any[]>(resolve=>{const r=store.getAll();r.onsuccess=()=>resolve(r.result)});
  const c=records[0];
  c.heroicInspiration={nighthawk:true};
  c.pendingCheck={token:'heroic-inspiration-playtest',skill:'Stealth',mode:'advantage',reason:'Test an inspired stealth check',dice:[18,5]};
  store.put(c);
  await new Promise<void>((resolve,reject)=>{tx.oncomplete=()=>resolve();tx.onerror=()=>reject(tx.error)});
  db.close();
  localStorage.setItem('four-keeps-access-code','browser-test-code');
  localStorage.setItem('four-keeps-dm-mode','on');
 });
 await page.reload();
 await page.getByRole('button',{name:'Campaigns',exact:true}).click();
 await page.getByRole('button',{name:'Continue Adventure'}).click();
 await navigate(page,'Adventure');
 const check=page.getByLabel('Pending skill check');
 await expect(check).toBeVisible();
 await expect(check.getByLabel('Heroic Inspiration reroll')).toContainText('18 / 5');
 await check.getByLabel('Choose inspiration die').selectOption('0');
 await check.getByRole('button',{name:'Reroll with Heroic Inspiration'}).click();
 await expect.poll(async()=>Boolean((await saved(page))?.pendingCheck?.inspirationUsed)).toBe(true);
 const state=await saved(page);
 expect(state.heroicInspiration.nighthawk).toBe(false);
 expect(state.pendingCheck.inspirationOriginalDice).toEqual([18,5]);
 await expect(check).toContainText('Inspiration spent');
 await page.screenshot({path:'test-results/iphone-heroic-inspiration-locked-roll.png',fullPage:false});
});

test('iPhone Rogue can travel from Dasahi with saved pace, navigation, weather and foraging',async({page})=>{
 test.setTimeout(120000);
 await page.setViewportSize({width:390,height:844});
 await createAndImport(page,'rogue');
 await navigate(page,'Adventure');
 await expect(page.getByLabel('Wilderness travel')).toHaveCount(0);
 await navigate(page,'Developer');
 const panel=page.getByLabel('Wilderness travel');
 await expect(panel).toBeVisible();
 await panel.locator('summary').click();
 await panel.getByRole('button',{name:'Start local travel'}).click();
 await expect.poll(async()=> (await saved(page))?.adventureSession?.site).toBe('frontier');
 const initialized=page.getByLabel('Wilderness travel');
 if(!(await initialized.getByLabel('Wilderness destination').isVisible()))await initialized.locator('summary').click();
 await expect(initialized.getByLabel('Wilderness destination')).toHaveValue('crossroads');
 await panel.getByLabel('Wilderness pace').selectOption('normal');
 await panel.getByLabel('Wilderness weather').selectOption('rain');
 await expect(panel).toContainText('40 minutes');
 await panel.getByRole('button',{name:'Travel this stage'}).click();
 await expect.poll(async()=> (await saved(page))?.wilderness?.legs?.length).toBe(1);
 let state=await saved(page);
 expect(state.adventureSession.site).toBe('crossroads');
 expect(state.elapsedMinutes).toBe(40);
 expect(state.wilderness.legs[0]).toMatchObject({arrived:true,goodRoad:true,weather:'rain',minutes:40});
 await page.reload();await page.getByRole('button',{name:'Campaigns',exact:true}).click();await page.getByRole('button',{name:'Continue Adventure'}).click();await navigate(page,'Adventure');
 await expect(page.getByLabel('Wilderness travel')).toHaveCount(0);
 await navigate(page,'Developer');
 const next=page.getByLabel('Wilderness travel');
 await next.locator('summary').click();
 await expect(next.getByLabel('Wilderness destination')).toHaveValue('frontier');
 await next.getByLabel('Wilderness destination').selectOption('watchtower');
 await next.getByLabel('Wilderness pace').selectOption('fast');
 await next.getByRole('checkbox',{name:/Leave the known road/}).check();
 await expect(next.getByRole('button',{name:'Travel this stage'})).toBeDisabled();
 await next.getByLabel('Wilderness pace').selectOption('slow');
 await next.getByRole('checkbox',{name:/Forage for food/}).check();
 await next.getByRole('button',{name:'Travel this stage'}).click();
 await expect.poll(async()=> (await saved(page))?.wilderness?.legs?.length).toBe(2);
 state=await saved(page);
 expect(state.elapsedMinutes).toBe(130);
 expect(state.wilderness.legs[1]).toMatchObject({terrain:'Forest',weather:'rain',minutes:90,goodRoad:false});
 expect(state.wilderness.legs[1].navigation.dice).toHaveLength(2);
 expect(state.wilderness.legs[1].foraging.dice).toHaveLength(2);
 expect(state.journal.some((entry:any)=>entry.id===state.wilderness.legs[1].id)).toBe(true);
 await page.screenshot({path:'test-results/iphone-rogue-wilderness-travel.png',fullPage:false});
});

test('iPhone Rogue records severe weather hourly saves and preserves exhaustion after reload',async({page})=>{
 test.setTimeout(120000);
 await page.setViewportSize({width:390,height:844});
 await createAndImport(page,'rogue');
 await navigate(page,'Developer');
 const panel=page.getByLabel('Wilderness travel');
 await panel.locator('summary').click();
 await panel.getByRole('button',{name:'Start local travel'}).click();
 await expect.poll(async()=> (await saved(page))?.adventureSession?.site).toBe('frontier');
 const travel=page.getByLabel('Wilderness travel');
 if(!(await travel.getByLabel('Wilderness destination').isVisible()))
  await travel.locator('summary').click();
 await travel.getByLabel('Wilderness pace').selectOption('slow');
 await travel.getByLabel('Wilderness weather').selectOption('extreme-cold');
 await expect(travel).toContainText('1 hourly Constitution save(s) at DC 10');
 await expect(travel.getByRole('button',{name:'Travel this stage'})).toBeDisabled();
 await travel.getByRole('checkbox',{name:/Roll and record 1 severe weather save/}).check();
 await travel.getByRole('button',{name:'Travel this stage'}).click();
 await expect.poll(async()=> (await saved(page))?.wilderness?.legs?.length).toBe(1);
 const recorded=await saved(page);
 expect(recorded.wilderness.legs[0].exposure).toMatchObject({exposed:true,
  checks:[{dc:10}],priorExposureMinutes:0});
 expect(recorded.wilderness.legs[0].exposure.exhaustionGained).toBe(
  recorded.wilderness.legs[0].exposure.checks[0].success?0:1);
 await expect(travel.getByLabel('Last wilderness travel result')).toContainText('Weather exposure: 1 save(s)');
 await page.screenshot({path:'test-results/iphone-severe-weather-travel.png',fullPage:false});
 await page.reload();
 await page.getByRole('button',{name:'Campaigns',exact:true}).click();
 await page.getByRole('button',{name:'Continue Adventure'}).click();
 await navigate(page,'Adventure');
 expect((await saved(page)).wilderness.legs[0].exposure).toEqual(recorded.wilderness.legs[0].exposure);
});


test('iPhone DM can recruit named NPC companion, save party membership, and keep their options separate from PC progression',async({page})=>{
 test.setTimeout(120000);
 await page.setViewportSize({width:390,height:844});
 await createAndImport(page,'rogue');
 await navigate(page,'Player');
 const party=page.getByLabel('Party companions');
 await expect(party).toBeVisible();
 await party.locator('summary').first().click();
 const classOptions=await party.getByLabel('Companion class').locator('option').evaluateAll(items=>items.map(i=>(i as HTMLOptionElement).value));
 expect(classOptions).toEqual(['barbarian','bard','cleric','druid','fighter','monk','paladin','ranger','rogue','sorcerer','warlock','wizard']);
 expect((await saved(page)).partyAllies??[]).toHaveLength(0);
 await party.getByLabel('Companion name').fill('Mara');
 await party.getByLabel('Companion class').selectOption('ranger');
 await expect(party.getByRole('button',{name:'Invite selected character'})).toBeDisabled();
 await party.getByRole('checkbox',{name:/NPC has agreed to join/}).check();
 await party.getByRole('button',{name:'Invite selected character'}).click();
 await expect.poll(async()=> (await saved(page))?.partyAllies?.length).toBe(1);
 let c=await saved(page);
 expect(c.partyAllies[0]).toMatchObject({name:'Mara',classId:'ranger',profile:'npc-ranger',level:1,active:true,maxHp:12,currentHp:12});
 await page.screenshot({path:'test-results/iphone-party-npc-recruitment.png',fullPage:false});
 await page.reload();
 await page.getByRole('button',{name:'Campaigns',exact:true}).click();
 await page.getByRole('button',{name:'Continue Adventure'}).click();
 await navigate(page,'Player');
 const stored=page.getByLabel('Party companions');
 await expect(stored.locator('summary').first()).toContainText('1/3');
 await stored.locator('summary').first().click();
 await expect(stored.getByLabel('Companion Mara')).toContainText('HP 12/12');
 await stored.getByRole('checkbox',{name:'Travels with party'}).click();
 await expect.poll(async()=> (await saved(page))?.partyAllies?.[0]?.active).toBe(false);
 await expect(page.getByLabel('Imported player character')).toBeVisible();
});


test('iPhone can prepare and enter a low-level battle with a recruited NPC without reverting to solo combat',async({page})=>{
 test.setTimeout(120000);
 await page.setViewportSize({width:390,height:844});
 await createAndImport(page,'rogue');
 await navigate(page,'Player');
 const party=page.getByLabel('Party companions');
 await party.locator('summary').first().click();
 await party.getByLabel('Companion name').fill('Mara');
 await party.getByLabel('Companion class').selectOption('ranger');
 await party.getByRole('checkbox',{name:/NPC has agreed to join/}).check();
 await party.getByRole('button',{name:'Invite selected character'}).click();
 await expect.poll(async()=> (await saved(page))?.partyAllies?.length).toBe(1);
 const practice=party.getByLabel('Practice party combat');
 await practice.locator('summary').click();
 await practice.getByLabel('Practice difficulty').selectOption('Moderate');
 await practice.getByLabel('Practice environment').selectOption('warehouse-vermin');
 await practice.getByRole('button',{name:'Prepare party encounter'}).click();
 await expect.poll(async()=> (await saved(page))?.adventureSession?.pendingEncounter?.scenario?.actors?.length).toBeGreaterThan(0);
 const pending=await saved(page);
 expect(pending.combat).toBeUndefined();
 expect(pending.partyAllies[0]).toMatchObject({name:'Mara',active:true});
 await navigate(page,'Adventure');
 await expect(page.getByRole('button',{name:'Roll initiative and begin combat'})).toBeVisible();
 // Deployment is a single map-first interaction: no empty initiative history
 // and no off-screen start button above the map.
 const map=page.getByRole('group',{name:'Battle map',exact:true});
 const start=page.getByLabel('Combat setup controls');
 await expect(map).toBeVisible();
 await expect(start).toBeVisible();
 await expect(page.getByLabel('Combat turn summary')).toHaveCount(0);
 expect(await page.getByLabel('Battle map viewport').evaluate(el=>Boolean(el.compareDocumentPosition(document.querySelector('[aria-label="Combat setup controls"]')!)&Node.DOCUMENT_POSITION_FOLLOWING))).toBe(true);
 await start.scrollIntoViewIfNeeded();
 await page.screenshot({path:'test-results/iphone-party-encounter-entry.png',fullPage:false});
 await page.getByRole('button',{name:'Roll initiative and begin combat'}).click();
 await expect.poll(async()=> (await saved(page))?.companionEncounter?.phaseThree?.scenario?.actors?.filter((a:any)=>a.side==='allies').length).toBe(1);
 const c=await saved(page);
 expect(c.companionEncounter.participants[pending.partyAllies[0].id]).toMatchObject({hp:12,faction:'allies'});
 expect(c.combat).toBeUndefined();
});


test('iPhone warehouse combat entry hides foes, reports save failures inline and retries',async({page})=>{
 test.setTimeout(120000);
 await page.setViewportSize({width:390,height:844});
 await createAndImport(page,'rogue');
 await navigate(page,'Player');
 const party=page.getByLabel('Party companions');
 await party.locator('summary').first().click();
 await party.getByLabel('Companion name').fill('Mara');
 await party.getByLabel('Companion class').selectOption('ranger');
 await party.getByRole('checkbox',{name:/NPC has agreed to join/}).check();
 await party.getByRole('button',{name:'Invite selected character'}).click();
 await expect.poll(async()=> (await saved(page))?.partyAllies?.length).toBe(1);
 const practice=party.getByLabel('Practice party combat');
 await practice.locator('summary').click();
 await practice.getByLabel('Practice environment').selectOption('warehouse-vermin');
 await practice.getByRole('button',{name:'Prepare party encounter'}).click();
 await expect.poll(async()=> (await saved(page))?.adventureSession?.pendingEncounter?.scenario?.actors?.length).toBeGreaterThan(0);
 await navigate(page,'Adventure');
 const setup=page.getByLabel('Combat setup controls');
 const begin=setup.getByRole('button',{name:'Roll initiative and begin combat'});
 await expect(begin).toBeEnabled();
 await expect(page.getByLabel('Battle map').locator('button[aria-label*="Giant rat" i]')).toHaveCount(0);
 await expect(page.getByLabel('Battle map').locator('button[aria-label*="enemy" i]')).toHaveCount(0);
 await page.screenshot({path:'test-results/iphone-warehouse-deployment-hidden-foes.png',fullPage:false});
 // Replicate an iPhone storage failure: the button must show the cause right
 // beside itself, not below a 40x32-square map off-screen.
 await page.evaluate(()=>{
  const original=IDBDatabase.prototype.transaction;
  (window as any).__combatOriginalTransaction=original;
  IDBDatabase.prototype.transaction=function(...args:any[]){
   if(args[1]==='readwrite')throw new DOMException('Test write failure','QuotaExceededError');
   return Reflect.apply(original,this,args);
  } as typeof original;
 });
 await begin.click();
 await expect(setup.getByRole('alert',{name:'Combat start error'})).toContainText('combat change could not be saved');
 await expect(begin).toBeEnabled();
 expect((await saved(page)).adventureSession?.status).toBe('exploring');
 await page.evaluate(()=>{IDBDatabase.prototype.transaction=(window as any).__combatOriginalTransaction;});
 await begin.click();
 await expect.poll(async()=> (await saved(page))?.adventureSession?.status).toBe('encounter');
 await expect(page.getByLabel('Combat setup controls')).toHaveCount(0);
 await expect(page.getByLabel('Tactical battlefield')).toBeVisible();
 await page.screenshot({path:'test-results/iphone-warehouse-combat-begun.png',fullPage:false});
});

test('iPhone narrative NPC invitations never recruit without the player pressing Invite',async({page})=>{
 test.setTimeout(120000);
 await page.addInitScript(()=>{localStorage.setItem('four-keeps-access-code','browser-test-code');localStorage.setItem('four-keeps-dm-mode','on');});
 await page.route('**/api/dm',async route=>{
  const body=route.request().postDataJSON();
  await route.fulfill({status:200,contentType:'application/json',body:JSON.stringify({
   narration:body.opening?'A cleric named Mara stands by the old well.':'Mara has agreed to accompany you if invited.',
   npcRecruitmentOffer:body.opening?null:{name:'Mara',classId:'cleric',willing:true,reason:'Mara wants to protect the north road.'},
   newFacts:[],worldUpdates:{},combatStart:null
  })});
 });
 await createAndImport(page,'rogue');
 await expect.poll(async()=> (await saved(page))?.journal?.some((entry:any)=>entry.id?.endsWith('-dm-opening'))).toBe(true);
 await page.getByLabel('Message the Dungeon Master').fill('Would Mara join my party?');
 await page.getByRole('button',{name:'Send message to Dungeon Master'}).click();
 await expect(page.getByLabel('NPC invitation')).toBeVisible();
 await expect.poll(async()=> (await saved(page))?.pendingNpcInvitation?.name).toBe('Mara');
 expect((await saved(page)).partyAllies??[]).toHaveLength(0);
 await page.getByLabel('NPC invitation').getByRole('button',{name:'Decline'}).click();
 await expect.poll(async()=> (await saved(page))?.pendingNpcInvitation).toBeUndefined();
 expect((await saved(page)).partyAllies??[]).toHaveLength(0);
 await page.getByLabel('Message the Dungeon Master').fill('I invite Mara after all.');
 await page.getByRole('button',{name:'Send message to Dungeon Master'}).click();
 await expect(page.getByLabel('NPC invitation')).toBeVisible();
 await expect(page.getByLabel('NPC invitation').getByLabel('Reason for joining')).toContainText('protect the north road');
 await page.getByLabel('NPC invitation').getByRole('button',{name:'Invite to party'}).click();
 await expect.poll(async()=> (await saved(page))?.partyAllies?.length).toBe(1);
 expect((await saved(page)).partyAllies[0]).toMatchObject({name:'Mara',classId:'cleric',level:1,active:true});
 expect((await saved(page)).pendingNpcInvitation).toBeUndefined();
 await expect.poll(async()=> (await saved(page)).journal.at(-1)?.text).toContain('Mara wants to protect the north road.');
 await page.screenshot({path:'test-results/iphone-npc-dialogue-invitation.png',fullPage:false});
});


test('iPhone player approves NPC level 2 and 3 and confirms resource recovery',async({page})=>{
 test.setTimeout(120000);
 await page.setViewportSize({width:390,height:844});
 await createAndImport(page,'rogue');
 await navigate(page,'Player');
 const party=page.getByLabel('Party companions');
 await party.locator('summary').first().click();
 await party.getByLabel('Companion name').fill('Kell');
 await party.getByLabel('Companion class').selectOption('fighter');
 await party.getByRole('checkbox',{name:/NPC has agreed to join/}).check();
 await party.getByRole('button',{name:'Invite selected character'}).click();
 await expect.poll(async()=> (await saved(page))?.partyAllies?.length).toBe(1);
 const ally=party.getByLabel('Companion Kell');
 await expect(ally).toContainText('Lv 1');
 await ally.getByRole('button',{name:'Advance to level 2'}).click();
 await expect(ally).toContainText('DM confirms Kell earned level 2');
 await ally.getByRole('button',{name:'Confirm level'}).click();
 await expect.poll(async()=> (await saved(page))?.partyAllies?.[0]?.level).toBe(2);
 await ally.getByRole('button',{name:'Advance to level 3'}).click();
 await ally.getByLabel('Companion subclass').selectOption('champion');
 await ally.getByRole('button',{name:'Confirm level'}).click();
 await expect.poll(async()=> (await saved(page))?.partyAllies?.[0]?.level).toBe(3);
 expect((await saved(page)).partyAllies[0].maxHp).toBeGreaterThan(12);
 await ally.getByRole('button',{name:'Recover short-rest resources'}).click();
 await expect(ally).toContainText('DM confirms Kell completed a Short Rest');
 await ally.getByRole('button',{name:'Confirm short rest'}).click();
 await expect.poll(async()=> (await saved(page))?.partyAllies?.[0]?.resourceUsed).toEqual({});
 await ally.getByRole('button',{name:'Restore class resources after long rest'}).click();
 await ally.getByRole('button',{name:'Confirm rest'}).click();
 await expect.poll(async()=> (await saved(page))?.partyAllies?.[0]?.resourceUsed).toEqual({});
 await page.screenshot({path:'test-results/iphone-npc-level3-resources.png',fullPage:false});
});


test('iPhone supports Nighthawk with three named traveling NPCs and group rest controls',async({page})=>{
 test.setTimeout(120000);
 await page.setViewportSize({width:390,height:844});
 await createAndImport(page,'rogue');
 await navigate(page,'Player');
 const panel=page.getByLabel('Party companions');
 await panel.locator('summary').first().click();
 for(const [name,classId] of [['Kell','fighter'],['Mara','cleric'],['Tess','ranger']] as const){
  await panel.getByLabel('Companion name').fill(name);
  await panel.getByLabel('Companion class').selectOption(classId);
  await panel.getByRole('checkbox',{name:/NPC has agreed to join/}).check();
  await panel.getByRole('button',{name:'Invite selected character'}).click();
  await expect.poll(async()=> (await saved(page))?.partyAllies?.length).toBe(
   name==='Kell'?1:name==='Mara'?2:3);
 }
 await expect(panel.getByLabel('Active adventuring party')).toContainText('Adventuring party · 4/4');
 for(const name of ['Player character','Kell','Mara','Tess'])await expect(panel.getByLabel('Active adventuring party')).toContainText(name);
 await expect(panel.locator('summary').first()).toContainText('4/4 traveling');
 await expect(panel.getByRole('button',{name:'Invite selected character'})).toHaveCount(0);
 await panel.getByRole('button',{name:'Recover traveling NPCs after short rest'}).click();
 await panel.getByRole('button',{name:'Confirm party NPC rest'}).click();
 await expect.poll(async()=> (await saved(page))?.partyAllies?.length).toBe(3);
 await page.screenshot({path:'test-results/iphone-four-member-party.png',fullPage:false});
 await page.reload();
 await page.getByRole('button',{name:'Campaigns',exact:true}).click();
 await page.getByRole('button',{name:'Continue Adventure'}).click();
 await navigate(page,'Player');
 const stored=page.getByLabel('Party companions');
 await stored.locator('summary').first().click();
 await expect(stored.getByLabel('Active adventuring party')).toContainText('Adventuring party · 4/4');
 const mara=stored.getByLabel('Companion Mara');
 await mara.getByRole('checkbox',{name:'Travels with party'}).click();
 await expect.poll(async()=> (await saved(page))?.partyAllies?.find((a:any)=>a.name==='Mara')?.active).toBe(false);
 await expect(stored.getByLabel('Active adventuring party')).toContainText('Adventuring party · 3/4');
 await expect(stored.getByLabel('Active adventuring party')).toContainText('Reserve');
});


test('iPhone campaign creation starts solo and Combat Lab isolates four-character party',async({page})=>{
 test.setTimeout(120000);
 await page.setViewportSize({width:390,height:844});
 await createAndImport(page,'rogue');
 await expect.poll(async()=> (await saved(page))?.partyAllies?.length??0).toBe(0);
 await navigate(page,'Developer');
 const lab=page.getByLabel('Combat Lab');
 await expect(lab.getByLabel('Test party size')).toHaveValue('1');
 await lab.getByLabel('Test party size').selectOption('4');
 await expect(lab.getByLabel('Starting party style')).toHaveValue('dm-generated');
 await lab.getByRole('button',{name:'Generate Random Encounter'}).click();
 await expect(page.getByLabel('Tactical battlefield')).toBeVisible();
 const draft=await page.evaluate(()=>Object.entries(localStorage).filter(([k])=>k.startsWith('four-keeps-combat-lab-session:')).map(([,v])=>JSON.parse(v))[0]);
 expect(draft.partyAllies).toHaveLength(3);
 expect(draft.combat).toBeUndefined();
 expect(draft.adventureSession.pendingEncounter.scenario).toBeDefined();
 expect((await saved(page)).partyAllies??[]).toHaveLength(0);
 await page.getByRole('button',{name:'Roll initiative and begin combat'}).click();
 await expect(page.getByLabel('Tactical battlefield')).toBeVisible();
 const launched=await page.evaluate(()=>Object.entries(localStorage).filter(([k])=>k.startsWith('four-keeps-combat-lab-session:')).map(([,v])=>JSON.parse(v))[0]);
 expect(launched.companionEncounter.phaseThree.scenario.actors.filter((a:any)=>a.side==='allies')).toHaveLength(3);
 await page.getByRole('button',{name:'Open navigation menu'}).click();
 await page.getByRole('button',{name:'Return to adventure'}).click();
 await expect.poll(async()=> (await saved(page))?.partyAllies?.length??0).toBe(0);
});

test('iPhone custom Combat Lab supports two companions and saves initial styles without changing adventure',async({page})=>{
 test.setTimeout(120000);
 await page.setViewportSize({width:390,height:844});
 await createAndImport(page,'rogue');
 await navigate(page,'Developer');
 const lab=page.getByLabel('Combat Lab');
 await lab.getByLabel('Test party size').selectOption('3');
 await lab.getByLabel('Starting party style').selectOption('custom');
 await lab.getByLabel('Companion 1 role').selectOption('defender');
 await lab.getByLabel('Companion 2 role').selectOption('support');
 await lab.getByLabel('Companion 2 initial style').selectOption('reactive');
 await lab.getByRole('button',{name:'Generate Random Encounter'}).click();
 await expect(page.getByLabel('Tactical battlefield')).toBeVisible();
 const record=await page.evaluate(()=>Object.entries(localStorage).filter(([k])=>k.startsWith('four-keeps-combat-lab-session:')).map(([,v])=>JSON.parse(v))[0]);
 expect(record.partyAllies.map((a:any)=>a.preferredRole)).toEqual(['defender','support']);
 expect(record.partyAllies.map((a:any)=>a.temperamentMode)).toEqual(['dm','custom']);
 expect(record.partyAllies[1].temperament.proactive).toBe(20);
 expect((await saved(page)).partyAllies??[]).toHaveLength(0);
});


test('iPhone Rogue recruits three companions naturally, plans at Table, and enters unified combat',async({page})=>{
 test.setTimeout(150000);
 await page.addInitScript(()=>{
  localStorage.setItem('four-keeps-access-code','browser-test-code');
  localStorage.setItem('four-keeps-dm-mode','on');
 });
 const recruits=[
  {name:'Mara',classId:'cleric',reason:'Mara wants to protect travelers on the northern road.'},
  {name:'Kell',classId:'fighter',reason:'Kell wants to investigate the missing caravan.'},
  {name:'Tess',classId:'ranger',reason:'Tess knows the wilderness trail and wants to help.'}
 ];
 const adventureRequests:any[]=[];
 const tacticalTurns:any[]=[];
 await page.route('**/api/dm',async route=>{
  const body=route.request().postDataJSON();
  adventureRequests.push(body);
  if(body.tacticalTurn){
   const actor=body.gameState.tactical.active;
   tacticalTurns.push({actor,request:body});
   await route.fulfill({status:200,contentType:'application/json',body:JSON.stringify({
     narration:'The combatant chooses to protect the party.',tacticalActions:[
       {kind:'action',actor,action:'Dodge'},{kind:'end',actor}
     ]
   })});
   return;
  }
  const message=String(body.message??'');
  const npc=recruits.find(a=>message.includes(a.name));
  const isCombat=message.includes('ambushed');
  await route.fulfill({status:200,contentType:'application/json',body:JSON.stringify({
   narration:body.opening?'You reach the Dasahi crossroads, where a caravan has disappeared.':
    isCombat?'Bandits block the narrow road. Everyone draws their weapons.':
    npc?npc.name+' offers to accompany you. '+npc.reason:
    'Mara, Kell and Tess quietly consider the northern trail before setting out.',
   npcRecruitmentOffer:body.opening||isCombat?null:npc?{...npc,willing:true}:null,
   worldUpdates:npc?{npcs:[{name:npc.name,role:npc.classId,location:'Dasahi',
     relationship:'Willing to travel',notes:[npc.reason]}]}:{},
   combatStart:isCombat?{enemyName:'Roadside Bandits',templateId:'roadside-bandit'}:null,
   newFacts:[]
  })});
 });
 await createAndImport(page,'rogue');
 await expect.poll(async()=> (await saved(page))?.journal?.some((e:any)=>e.id?.endsWith('-dm-opening'))).toBe(true);
 for(const [index,npc] of recruits.entries()){
  await page.getByLabel('Message the Dungeon Master').fill('Would '+npc.name+' join our party?');
  await page.getByRole('button',{name:'Send message to Dungeon Master'}).click();
  const invitation=page.getByLabel('NPC invitation');
  await expect(invitation).toBeVisible();
  await expect(invitation).toContainText(npc.reason);
  expect((await saved(page)).partyAllies??[]).toHaveLength(index);
  await invitation.getByRole('button',{name:'Invite to party'}).click();
  await expect.poll(async()=> (await saved(page))?.partyAllies?.length).toBe(index+1);
  await expect.poll(async()=> (await saved(page)).pendingNpcInvitation).toBeUndefined();
 }
 const together=await saved(page);
 expect(together.partyAllies.map((a:any)=>a.name)).toEqual(['Mara','Kell','Tess']);
 expect(together.world.npcs.map((n:any)=>n.name)).toEqual(expect.arrayContaining(['Mara','Kell','Tess']));
 await page.reload();
 await page.getByRole('button',{name:'Campaigns',exact:true}).click();
 await page.getByRole('button',{name:'Continue Adventure'}).click();
 await expect.poll(async()=> (await saved(page))?.partyAllies?.filter((a:any)=>a.active).length).toBe(3);
 await navigate(page,'Table');
 const players=page.getByLabel('Players at the table');
 for(const npc of recruits)await expect(players).toContainText(npc.name+"'s Player");
 await expect(page.getByRole('button',{name:'Meet the Players'})).toBeVisible();
 let tableCalls=0;
 await page.route('**/api/table',async route=>{
  tableCalls++;
  const body=route.request().postDataJSON();
  expect(body.companions.map((a:any)=>a.name)).toEqual(['Mara','Kell','Tess']);
  for(const npc of recruits)expect(body.companions.find((a:any)=>a.name===npc.name).identity.notes).toContain(npc.reason);
  const replies=tableCalls===1?
   recruits.map(npc=>({speaker:npc.name+"'s Player",text:'I play '+npc.name+'. I can help on the road.'})):
   [{speaker:"Mara's Player",text:'I would stay near anyone injured.'},
    {speaker:"Kell's Player",text:'I will protect the front, but adjust if the road changes.'}];
  await route.fulfill({status:200,contentType:'application/json',body:JSON.stringify({
   replies,plan:tableCalls===1?'':'Scout quietly, then protect the caravan'
  })});
 });
 await page.getByRole('button',{name:'Meet the Players'}).click();
 await expect(page.getByRole('textbox',{name:'Talk to the table'})).toContainText('introduce');
 await page.getByRole('button',{name:'Send to Table'}).click();
 await expect(page.getByText('I play Tess. I can help on the road.')).toBeVisible();
 await page.getByRole('textbox',{name:'Talk to the table'}).fill('Should we scout the road before crossing?');
 await page.getByRole('button',{name:'Send to Table'}).click();
 await expect(page.getByText('Scout quietly, then protect the caravan')).toBeVisible();
 await navigate(page,'Adventure');
 await page.getByLabel('Message the Dungeon Master').fill('We follow the agreed plan toward the northern road.');
 await page.getByRole('button',{name:'Send message to Dungeon Master'}).click();
 await expect.poll(()=>adventureRequests.some(x=>String(x.message).includes('agreed plan'))).toBe(true);
 const partyRequest=adventureRequests.find(x=>String(x.message).includes('agreed plan'));
 expect(partyRequest.gameState.tableStrategy).toBe('Scout quietly, then protect the caravan');
 expect(partyRequest.gameState.partyAllies.filter((a:any)=>a.active).map((a:any)=>a.name)).toEqual(['Mara','Kell','Tess']);
 expect(partyRequest.gameState.partyInteractions.companions.map((a:any)=>a.name)).toEqual(['Mara','Kell','Tess']);
 await page.getByLabel('Message the Dungeon Master').fill('We are ambushed by bandits on the roadside!');
 await page.getByRole('button',{name:'Send message to Dungeon Master'}).click();
 await expect(page.getByRole('button',{name:'Roll initiative and begin combat'})).toBeVisible();
 await page.getByRole('button',{name:'Roll initiative and begin combat'}).click();
 await expect.poll(async()=> (await saved(page))?.companionEncounter?.phaseThree?.scenario?.actors?.filter((a:any)=>a.side==='allies').length).toBe(3);
 const battle=await saved(page);
 for(const npc of recruits)expect(battle.companionEncounter.participants[battle.partyAllies.find((a:any)=>a.name===npc.name).id]).toBeDefined();
 expect(battle.combat).toBeUndefined();
 // An NPC should make a rules-validated independent choice, informed by
 // the Table strategy but never treated as a scripted player command.
 const panel=page.getByRole('region',{name:'Tactical battlefield'});
 await expect(panel.getByLabel('Combat initiative tracker')).toContainText('Nighthawk’s turn',{timeout:20000});
 await panel.getByRole('button',{name:'End turn'}).click();
 await expect.poll(()=>tacticalTurns.length,{timeout:20000}).toBeGreaterThan(0);
 const companionIds=new Set(battle.partyAllies.map((a:any)=>a.id));
 await expect.poll(()=>new Set(tacticalTurns.filter(t=>companionIds.has(t.actor)).map(t=>t.actor)).size,{timeout:30000}).toBe(3);
 const companionDecision=tacticalTurns.find(t=>companionIds.has(t.actor));
 expect(companionDecision).toBeDefined();
 expect(companionDecision.request.gameState.tableStrategy).toBe('Scout quietly, then protect the caravan');
 expect(companionDecision.request.gameState.partyDecision.actorId).toBe(companionDecision.actor);
 await page.screenshot({path:'test-results/iphone-four-person-organic-party.png',fullPage:false});
});

test('iPhone uses the same saved warehouse for exploration and same-turn tactical combat',async({page})=>{
 test.setTimeout(120000);
 await page.setViewportSize({width:390,height:844});
 await createAndImport(page,'rogue');
 await page.evaluate(()=>{localStorage.setItem('four-keeps-access-code','browser-test-code');localStorage.setItem('four-keeps-dm-mode','on');});
 await page.route('**/api/dm',async route=>{
  const body=route.request().postDataJSON();
  const opening=body.opening===true;
  const text=opening?'Dasahi wakes beneath the winter sun.':'Two giant rats rush you inside the warehouse.';
  await route.fulfill({status:200,contentType:'application/json',body:JSON.stringify({
   narration:text,narrationSegments:[{kind:'narration',text}],
   newFacts:[],worldUpdates:{},combatStart:opening?null:{enemyName:'Giant rat',templateId:'warehouse-vermin'},
   sceneAction:opening?null:{type:'show',id:'warehouse-harl',title:'Harl Mesk’s Warehouse',templateId:'warehouse-vermin'}
  })});
 });
 await page.reload();
 await page.getByRole('button',{name:'Campaigns',exact:true}).click();
 await page.getByRole('button',{name:'Continue Adventure'}).click();
 await expect.poll(async()=> (await saved(page))?.journal?.some((entry:any)=>entry.id?.endsWith('-dm-opening'))).toBe(true);
 await page.getByLabel('Message the Dungeon Master').fill('I enter the warehouse, where the rats attack me.');
 await page.getByRole('button',{name:'Send message to Dungeon Master'}).click();
 // Solo Rogues use the original classic combat engine, not the party tactical UI.
 // The bridge must preserve this exact map and the scene identity.
 await expect.poll(async()=> (await saved(page))?.combat?.status).toBe('awaiting-initiative');
 const entry=await saved(page);
 expect(entry.adventureSession.encounterSceneId).toBe('warehouse-harl');
 expect(entry.combat.battlefield).toEqual(entry.explorationScene.battlefield);
 expect(entry.combat.playerPosition).toEqual(entry.explorationScene.playerPosition);
 const deployment=page.getByLabel('Continue explored position');
 await expect(deployment).toContainText('Same room: Harl Mesk’s Warehouse');
 await page.screenshot({path:'test-results/iphone-continuous-warehouse-entry.png',fullPage:false});
 await page.reload();
 await page.getByRole('button',{name:'Campaigns',exact:true}).click();
 await page.getByRole('button',{name:'Continue Adventure'}).click();
 await expect(page.getByLabel('Continue explored position')).toBeVisible();
 await page.getByRole('button',{name:'Roll initiative (d20 + DEX)'}).click();
 await expect.poll(async()=> (await saved(page))?.combat?.status).toBe('initiative-set');
 const active=await saved(page);
 expect(active.adventureSession.encounterSceneId).toBe('warehouse-harl');
 expect(active.combat.battlefield).toEqual(entry.explorationScene.battlefield);
 await expect(page.getByLabel('Battlefield scene')).toBeVisible();
});

test('iPhone Four Keeps city stores are DM-named, persisted and category-bound after travel',async({page})=>{
 test.setTimeout(120000);
 await createAndImport(page,'rogue');
 await page.evaluate(()=>{localStorage.setItem('four-keeps-access-code','browser-test-code');localStorage.setItem('four-keeps-dm-mode','on');});
 await page.route('**/api/dm',async route=>{
  const payload=route.request().postDataJSON();
  const opening=payload.opening===true;
  const atOutfitter=/walk into the outfitter/i.test(payload.message??'');
  const askingDirections=/where can i buy armor/i.test(payload.message??'');
  const atGeneral=/walk into the general store/i.test(payload.message??'');
  const text=opening?'A boat lands at the public waterfront of Dasahi. Inland streets lead to the market.':
   atGeneral?'You walk up to The Copper Thread. Neris Wold greets you.':
   askingDirections?'The outfitter is across the market. You are still at The Copper Thread.':
   atOutfitter?'You enter Brass and Briar and meet Harl Mesk.':
    'The merchant gestures to the shelves.';
  const merchantVisit=atGeneral?{type:'general',storeName:'The Copper Thread',keeperName:'Neris Wold'}:
   atOutfitter?{type:'outfitter',storeName:'Brass and Briar',keeperName:'Harl Mesk'}:null;
  await route.fulfill({status:200,contentType:'application/json',body:JSON.stringify({
   narration:text,narrationSegments:[{kind:'narration',text}],worldUpdates:{},newFacts:[],merchantVisit
  })});
 });
 await navigate(page,'Adventure');
 await page.reload();
 await page.getByRole('button',{name:'Campaigns',exact:true}).click();
 await page.getByRole('button',{name:'Continue Adventure'}).click();
 expect((await saved(page)).merchantStores?.['dasahi:general']).toBeUndefined();
 const input=page.getByLabel('Message the Dungeon Master');
 await input.fill('I walk into the general store and greet the proprietor.');
 await page.getByRole('button',{name:'Send message to Dungeon Master'}).click();
 await expect.poll(async()=> (await saved(page))?.merchantStores?.['dasahi:general']?.storeName).toBe('The Copper Thread');
 await input.fill('Where can I buy armor?');
 await page.getByRole('button',{name:'Send message to Dungeon Master'}).click();
 await expect.poll(async()=> (await saved(page))?.journal?.at(-1)?.text).toContain('market');
 expect((await saved(page)).merchantShopType).toBe('general');
 expect((await saved(page)).merchantStores?.['dasahi:outfitter']).toBeUndefined();
 await input.fill('I leave the general store and walk into the outfitter.');
 await page.getByRole('button',{name:'Send message to Dungeon Master'}).click();
 await expect.poll(async()=> (await saved(page))?.merchantStores?.['dasahi:outfitter']?.storeName).toBe('Brass and Briar');
 const after=await saved(page);
 expect(after.merchantStores['dasahi:general'].keeperName).toBe('Neris Wold');
 expect(after.merchantStores['dasahi:outfitter'].keeperName).toBe('Harl Mesk');
 await expect(page.getByRole('button',{name:'Browse Shop'})).toBeVisible();
 await page.getByRole('button',{name:'Browse Shop'}).click();
 const shop=page.getByLabel('Dasahi marketplace');
 await expect(shop).toContainText('Brass and Briar');
 await expect(shop).toContainText('Harl Mesk');
 await expect(shop.getByRole('button',{name:'Add Dagger'})).toBeVisible();
 await expect(shop.getByRole('button',{name:'Add Rope'})).toHaveCount(0);
 await page.screenshot({path:'test-results/iphone-dasahi-named-outfitter.png',fullPage:false});
 await page.reload();
 await page.getByRole('button',{name:'Campaigns',exact:true}).click();
 await page.getByRole('button',{name:'Continue Adventure'}).click();
 await expect(page.getByLabel('Dasahi marketplace')).toContainText('Brass and Briar');
 expect((await saved(page)).merchantStores['dasahi:general'].storeName).toBe('The Copper Thread');
});
