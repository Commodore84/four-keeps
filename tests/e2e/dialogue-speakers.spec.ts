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
 // Populate a longer saved journal to verify the initial iPhone viewport,
 // history expansion, and one-tap navigation without a nested scroll view.
 await page.evaluate(async()=>{
   const db=await new Promise<IDBDatabase>((ok,bad)=>{const r=indexedDB.open('four-keeps-local');r.onsuccess=()=>ok(r.result);r.onerror=()=>bad(r.error)});
   const rows=await new Promise<any[]>((ok,bad)=>{const r=db.transaction('campaigns','readonly').objectStore('campaigns').getAll();r.onsuccess=()=>ok(r.result);r.onerror=()=>bad(r.error)});
   const c=rows.find(v=>v.title==='Known speakers test');if(!c)throw Error('Missing campaign');
   c.journal=Array.from({length:22},(_,i)=>({id:'scroll-turn-'+i,kind:'dm',createdAt:new Date().toISOString(),text:'Conversation '+i+'. The waterfront and old buildings are visible beyond the marketplace. '.repeat(8)}));
   await new Promise<void>((ok,bad)=>{const tx=db.transaction('campaigns','readwrite');tx.objectStore('campaigns').put(c);tx.oncomplete=()=>ok();tx.onerror=()=>bad(tx.error)});
   db.close();
 });
 await page.reload();
 await page.getByRole('button',{name:'Campaigns',exact:true}).click();
 await page.getByRole('button',{name:'Continue Adventure'}).click();
 const scroll=page.locator('#main-content');
 const position=()=>scroll.evaluate(el=>({top:el.scrollTop,bottom:el.scrollHeight-el.clientHeight-el.scrollTop}));
 await expect.poll(async()=> (await position()).bottom).toBeLessThan(8);
 await scroll.evaluate(el=>el.scrollTo({top:0,behavior:'instant'}));
 await expect(page.getByRole('button',{name:'Jump to latest conversation'})).toBeVisible();
 await page.getByRole('button',{name:'Jump to latest conversation'}).click();
 await expect.poll(async()=> (await position()).bottom).toBeLessThan(8);
 await scroll.evaluate(el=>el.scrollTo({top:0,behavior:'instant'}));
 await page.getByRole('button',{name:'Scroll to top of conversation'}).click();
 await expect.poll(async()=> (await position()).top).toBeLessThan(8);
 await scroll.evaluate(el=>el.scrollTo({top:el.scrollHeight,behavior:'instant'}));
 await expect.poll(async()=> (await position()).bottom).toBeLessThan(8);
 // The history control is above the messages. Playwright click scrolls it into
 // view, destroying the bottom-position precondition on WebKit. Dispatch the
 // activation without that helper scroll to exercise the existing intent.
 await page.getByRole('button',{name:/View full conversation history/}).dispatchEvent('click');
 await expect.poll(async()=> (await position()).bottom).toBeLessThan(8);
 await page.screenshot({path:'test-results/iphone-adventure-jump-to-latest.png',fullPage:false});
 // Regression: the model may provide narration-only segments even while a
 // previously introduced NPC speaks in quoted prose.
 await page.evaluate(async()=>{
  const db=await new Promise<IDBDatabase>((ok,bad)=>{const r=indexedDB.open('four-keeps-local');r.onsuccess=()=>ok(r.result);r.onerror=()=>bad(r.error)});
  const rows=await new Promise<any[]>((ok,bad)=>{const r=db.transaction('campaigns','readonly').objectStore('campaigns').getAll();r.onsuccess=()=>ok(r.result);r.onerror=()=>bad(r.error)});
  const c=rows.find(v=>v.title==='Known speakers test');if(!c)throw Error('Missing campaign');
  const narration='Harl Mesk gives you a quick once-over, taking in the bow and the cautious stance. He nods, apparently satisfied.\n\n"Good," he says. "Then I’ll keep this plain. Something’s gotten into the warehouse."\n\nHe jerks a thumb toward the warped door. "Posted pay is five gold when the job’s done."';
  c.journal=[{id:'harl-follow-up',kind:'dm',createdAt:new Date().toISOString(),text:narration,segments:[{kind:'narration',text:narration}]}];
  c.knownNpcNames=['Harl Mesk'];
  await new Promise<void>((ok,bad)=>{const tx=db.transaction('campaigns','readwrite');tx.objectStore('campaigns').put(c);tx.oncomplete=()=>ok();tx.onerror=()=>bad(tx.error)});
  db.close();
 });
 await page.reload();
 await page.getByRole('button',{name:'Campaigns',exact:true}).click();
 await page.getByRole('button',{name:'Continue Adventure'}).click();
 const followup=page.getByLabel('Adventure').getByRole('article').last();
 await followup.getByLabel('Dungeon Master narration').click();
 await expect(followup.locator('blockquote').getByText('Harl Mesk',{exact:true})).toHaveCount(3);
 await page.screenshot({path:'test-results/iphone-known-harl-dialogue.png',fullPage:false});
 // A historical reply may already show Harl's name while the campaign still
 // lacks the newer known-name ledger. This must format after refresh too.
 await page.evaluate(async()=>{
  const db=await new Promise<IDBDatabase>((ok,bad)=>{const r=indexedDB.open('four-keeps-local');r.onsuccess=()=>ok(r.result);r.onerror=()=>bad(r.error)});
  const rows=await new Promise<any[]>((ok,bad)=>{const r=db.transaction('campaigns','readonly').objectStore('campaigns').getAll();r.onsuccess=()=>ok(r.result);r.onerror=()=>bad(r.error)});
  const c=rows.find(v=>v.title==='Known speakers test');if(!c)throw Error('Missing campaign');
  c.knownNpcNames=[];
  await new Promise<void>((ok,bad)=>{const tx=db.transaction('campaigns','readwrite');tx.objectStore('campaigns').put(c);tx.oncomplete=()=>ok();tx.onerror=()=>bad(tx.error)});
  db.close();
 });
 await page.reload();
 await page.getByRole('button',{name:'Campaigns',exact:true}).click();
 await page.getByRole('button',{name:'Continue Adventure'}).click();
 const legacy=page.getByLabel('Adventure').getByRole('article').last();
 await legacy.getByLabel('Dungeon Master narration').click();
 await expect(legacy.locator('blockquote').getByText('Harl Mesk',{exact:true})).toHaveCount(3);
 // NPC introduction in a prior visible turn should correct stale "Woman"
 // speaker segments in the following turn, even with no knownNpcNames ledger.
 await page.evaluate(async()=>{
  const db=await new Promise<IDBDatabase>((ok,bad)=>{const r=indexedDB.open('four-keeps-local');r.onsuccess=()=>ok(r.result);r.onerror=()=>bad(r.error)});
  const rows=await new Promise<any[]>((ok,bad)=>{const r=db.transaction('campaigns','readonly').objectStore('campaigns').getAll();r.onsuccess=()=>ok(r.result);r.onerror=()=>bad(r.error)});
  const c=rows.find(v=>v.title==='Known speakers test');if(!c)throw Error('Missing campaign');
  const text='Mara Vell studies you over the rim of her mug for a moment, weighing the question rather than pouncing on it. “Possibly,” she says. “I’ve worked beside worse prospects than a stranger who knows enough to ask for help after getting chewed on.” She sets the mug down. “I don’t sign on to madness, cruelty, or vague heroics with no coin behind them.\\n\\nBut honest danger? That I understand.” Her gaze flicks to your condition, then back to your face. “What job are you taking, and what share are you offering?”';
  c.knownNpcNames=[];
  c.journal=[
   {id:'mara-introduction',kind:'dm',createdAt:new Date().toISOString(),text:'The woman takes a sip of ale. “My name is Mara Vell.”'},
   {id:'nighthawk-recruitment',kind:'player',createdAt:new Date().toISOString(),text:'I’m looking for adventurers to join me. Are you interested in fighting alongside me?'},
   {id:'mara-response',kind:'dm',createdAt:new Date().toISOString(),text,segments:[{kind:'narration',text},{kind:'dialogue',speaker:'Woman',text:'“Possibly,”'}]}
  ];
  await new Promise<void>((ok,bad)=>{const tx=db.transaction('campaigns','readwrite');tx.objectStore('campaigns').put(c);tx.oncomplete=()=>ok();tx.onerror=()=>bad(tx.error)});
  db.close();
 });
 await page.reload();
 await page.getByRole('button',{name:'Campaigns',exact:true}).click();
 await page.getByRole('button',{name:'Continue Adventure'}).click();
 const mara=page.getByLabel('Adventure').getByRole('article').last();
 await mara.getByLabel('Dungeon Master narration').click();
 await expect(mara.locator('blockquote').getByText('Mara Vell',{exact:true})).toHaveCount(4);
 await expect(mara.locator('blockquote').getByText('Woman',{exact:true})).toHaveCount(0);
 await expect(mara.getByText('But honest danger? That I understand.',{exact:false})).toBeVisible();
 await page.screenshot({path:'test-results/iphone-mara-vell-dialogue.png',fullPage:false});


 // V44 canonical blocks must survive persistence and must not be reparsed.
 // One turn includes multiple speakers, narration interruption, and long speech.
 await page.evaluate(async()=>{
  const db=await new Promise<IDBDatabase>((ok,bad)=>{const r=indexedDB.open('four-keeps-local');r.onsuccess=()=>ok(r.result);r.onerror=()=>bad(r.error)});
  const rows=await new Promise<any[]>((ok,bad)=>{const r=db.transaction('campaigns','readonly').objectStore('campaigns').getAll();r.onsuccess=()=>ok(r.result);r.onerror=()=>bad(r.error)});
  const c=rows.find(v=>v.title==='Known speakers test');if(!c)throw Error('Missing campaign');
  const parts=[
   {kind:'narration',text:'Mara Vell points to the road.',canonical:true},
   {kind:'dialogue',speaker:'Mara Vell',text:'“First, we need supplies.\n\nSecond, we should travel before sunset.”',canonical:true},
   {kind:'narration',text:'Harl Mesk closes the ledger.',canonical:true},
   {kind:'dialogue',speaker:'Harl Mesk',text:'“Agreed.”',canonical:true},
   {kind:'narration',text:'Outside, rain begins.',canonical:true}
  ];
  c.knownNpcNames=['Mara Vell','Harl Mesk'];
  c.journal=[{id:'canonical-v44',kind:'dm',createdAt:new Date().toISOString(),text:parts.map(x=>x.text).join(' '),segments:parts}];
  await new Promise<void>((ok,bad)=>{const tx=db.transaction('campaigns','readwrite');tx.objectStore('campaigns').put(c);tx.oncomplete=()=>ok();tx.onerror=()=>bad(tx.error)});
  db.close();
 });
 await page.reload();
 await page.getByRole('button',{name:'Campaigns',exact:true}).click();
 await page.getByRole('button',{name:'Continue Adventure'}).click();
 const canonical=page.getByLabel('Adventure').getByRole('article').last();
 await canonical.getByLabel('Dungeon Master narration').click();
 await expect(canonical.locator('blockquote')).toHaveCount(2);
 await expect(canonical.locator('blockquote').first().getByText('Mara Vell',{exact:true})).toBeVisible();
 await expect(canonical.locator('blockquote').last().getByText('Harl Mesk',{exact:true})).toBeVisible();
 await expect(canonical.getByText('Outside, rain begins.')).toBeVisible();
 await page.screenshot({path:'test-results/iphone-v44-canonical-dialogue.png',fullPage:false});




 // Pending decisions appear directly after the DM reply that created them,
 // never in a banner above earlier player messages or the history control.
 await page.evaluate(async()=>{
  const db=await new Promise<IDBDatabase>((ok,bad)=>{const r=indexedDB.open('four-keeps-local');r.onsuccess=()=>ok(r.result);r.onerror=()=>bad(r.error)});
  const rows=await new Promise<any[]>((ok,bad)=>{const r=db.transaction('campaigns','readonly').objectStore('campaigns').getAll();r.onsuccess=()=>ok(r.result);r.onerror=()=>bad(r.error)});
  const c=rows.find(v=>v.title==='Known speakers test');if(!c)throw Error('Missing campaign');
  const now=new Date().toISOString();
  c.journal=[{id:'request-recruit',kind:'player',text:'Will you come with me?',createdAt:now},
    {id:'dm-recruit',kind:'dm',text:'Mara Vell agrees to travel together.',createdAt:now}];
  c.pendingNpcInvitation={offerId:'npc-offer-regression123',name:'Mara Vell',classId:'cleric',
    willing:true,offeredAt:now,reason:'Mara is willing to travel.'};
  await new Promise<void>((ok,bad)=>{const tx=db.transaction('campaigns','readwrite');tx.objectStore('campaigns').put(c);tx.oncomplete=()=>ok();tx.onerror=()=>bad(tx.error)});
  db.close();
 });
 await page.reload();
 await page.getByRole('button',{name:'Campaigns',exact:true}).click();
 await page.getByRole('button',{name:'Continue Adventure'}).click();
 const conversation=page.getByLabel('Adventure');
 await expect(conversation.getByLabel('NPC invitation')).toHaveCount(1);
 await expect(conversation.getByRole('article').last().getByLabel('NPC invitation')).toBeVisible();
 await expect(conversation.getByRole('article').first().getByLabel('NPC invitation')).toHaveCount(0);
 await page.screenshot({path:'test-results/iphone-inline-companion-offer.png',fullPage:false});
 await conversation.getByLabel('NPC invitation').getByRole('button',{name:'Decline'}).click();
 await expect(conversation.getByLabel('NPC invitation')).toHaveCount(0);
});
